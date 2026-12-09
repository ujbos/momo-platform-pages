alter table public.organization_operation_requests
 add column approver_ids uuid[] not null default '{}',
 add column approval_steps jsonb not null default '{}',
 add constraint operation_request_closing_approvers_check check (
  cardinality(approver_ids)<=10 and (kind='closing' or cardinality(approver_ids)=0)
 );
grant update(approver_ids) on public.organization_operation_requests to authenticated;

create policy operation_requests_assignee_read on public.organization_operation_requests for select to authenticated
 using (kind='closing' and (select auth.uid())=any(approver_ids)
  and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy operation_requests_assignee_update on public.organization_operation_requests for update to authenticated
 using (kind='closing' and status='pending' and (select auth.uid())=any(approver_ids)
  and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check (kind='closing' and (select auth.uid())=any(approver_ids)
  and private.has_org_role(organization_id,array['owner','admin','manager','member']));

CREATE OR REPLACE FUNCTION private.transition_operation_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid();
begin
 if new.approver_ids is distinct from old.approver_ids then
  if old.kind<>'closing' or old.status<>'pending' or new.status<>old.status
   or not private.has_org_role(old.organization_id,array['owner','admin']) then
   raise exception '관리자만 검토 대기 중인 재정 결산의 결재자를 지정할 수 있습니다.' using errcode='42501';
  end if;
  if cardinality(new.approver_ids) not between 1 and 10
   or cardinality(new.approver_ids)<>(select count(distinct id) from unnest(new.approver_ids) as ids(id))
   or exists (
    select 1 from unnest(new.approver_ids) as ids(id)
    where not (id=any(old.approver_ids) and old.approval_steps ? id::text)
     and not exists (
      select 1 from public.organization_memberships m
      where m.organization_id=old.organization_id and m.user_id=ids.id and m.status='active'
     )
   )
   or exists (select 1 from jsonb_object_keys(old.approval_steps) as steps(id) where not (id::uuid=any(new.approver_ids)))
   or not exists (select 1 from unnest(new.approver_ids) as ids(id) where not (old.approval_steps ? id::text))
  then raise exception '활동 중인 결재자를 1~10명 지정하세요. 결재한 사람은 유지하고, 미결재자가 한 명 이상 있어야 합니다.'; end if;
  new.review_note:=old.review_note;
  new.completion_note:=old.completion_note;
  new.finance_id:=old.finance_id;
  new.event_expense_id:=old.event_expense_id;
  return new;
 end if;

 if old.kind='closing' and old.status='pending' and new.status in ('approved','rejected') then
  if actor is null or not (actor=any(old.approver_ids))
   or not private.has_org_role(old.organization_id,array['owner','admin','manager','member']) then
   raise exception '지정된 결재자만 승인 또는 반려할 수 있습니다.' using errcode='42501';
  end if;
  if old.approval_steps ? actor::text then raise exception '이미 결재한 요청입니다.'; end if;
  if new.status='rejected' and btrim(new.review_note)='' then raise exception '반려 사유를 입력해 주세요.'; end if;
  new.approval_steps:=old.approval_steps||jsonb_build_object(actor::text,
   jsonb_build_object('decision',new.status,'note',new.review_note,'at',now()));
  new.completion_note:=old.completion_note;
  new.finance_id:=old.finance_id;
  new.event_expense_id:=old.event_expense_id;
  if new.status='approved' and (select count(*) from jsonb_object_keys(new.approval_steps))<cardinality(old.approver_ids) then
   new.status:='pending';
   new.review_note:=old.review_note;
  else
   new.reviewed_by:=actor;
   new.reviewed_at:=now();
  end if;
  return new;
 end if;

 -- Account deletion may clear foreign keys without changing workflow fields.
 if (new.status,new.review_note,new.completion_note,new.finance_id,new.event_expense_id)
  is not distinct from (old.status,old.review_note,old.completion_note,old.finance_id,old.event_expense_id)
 then return new; end if;

 if old.status='pending' and new.status='withdrawn' and old.requester_id=actor then
  new.review_note:=old.review_note;
  new.completion_note:=old.completion_note;
  new.finance_id:=old.finance_id;
  new.event_expense_id:=old.event_expense_id;
  return new;
 end if;

 if not private.has_org_role(old.organization_id,array['owner','admin']) then
  raise exception '관리자만 승인, 반려, 완료 처리할 수 있습니다.' using errcode='42501';
 end if;

 if old.status='pending' and new.status in ('approved','rejected') then
  if new.status='rejected' and btrim(new.review_note)='' then
   raise exception '반려 사유를 입력해 주세요.';
  end if;
  new.reviewed_by:=actor;
  new.reviewed_at:=now();
  new.completion_note:=old.completion_note;
  new.finance_id:=old.finance_id;
  new.event_expense_id:=old.event_expense_id;
 elsif old.status='approved' and new.status='completed' then
  new.review_note:=old.review_note;
  new.completed_by:=actor;
  new.completed_at:=now();
  if new.finance_id is not null then
   select concat_ws(' · ', transaction_date::text, category, amount::text || '원') into new.linked_record_label
   from public.finance_transactions
   where organization_id=old.organization_id and id=new.finance_id and transaction_type='expense';
   if not found then raise exception '이 모임의 지출 내역을 선택해 주세요.'; end if;
  elsif new.event_expense_id is not null then
   select concat_ws(' · ', event_date::text, title, total_amount::text || '원') into new.linked_record_label
   from public.organization_event_expenses
   where organization_id=old.organization_id and id=new.event_expense_id;
   if not found then raise exception '이 모임의 행사비 정산을 선택해 주세요.'; end if;
  end if;
 else
  raise exception '요청 상태가 바뀌었습니다. 목록을 다시 열어 주세요.';
 end if;
 return new;
end;
$function$;
