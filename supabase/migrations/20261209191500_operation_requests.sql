alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals',
  'tournament','offerings','polls','tasks','event_expenses','golf','running','riding',
  'meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide',
  'member_care','resource_booking','subgroups','activity_handover','scripture','class_passes','operation_requests'));

create table public.organization_operation_requests (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 requester_id uuid references auth.users(id) on delete set null,
 kind text not null check (kind in ('purchase','event','other')),
 title text not null check (length(btrim(title)) between 1 and 120),
 details text not null check (length(btrim(details)) between 1 and 3000),
 requested_amount integer check (requested_amount>0),
 status text not null default 'pending' check (status in ('pending','approved','rejected','completed','withdrawn')),
 review_note text not null default '' check (length(review_note)<=1000),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 completion_note text not null default '' check (length(completion_note)<=1000),
 completed_by uuid references auth.users(id) on delete set null,
 completed_at timestamptz,
 finance_id uuid,
 event_expense_id uuid,
 linked_record_label text,
 created_at timestamptz not null default now(),
 check (num_nonnulls(finance_id,event_expense_id)<=1)
);
create index operation_requests_org_created_idx on public.organization_operation_requests(organization_id,created_at desc,id);
create index operation_requests_requester_idx on public.organization_operation_requests(requester_id,organization_id);
create index operation_requests_reviewed_idx on public.organization_operation_requests(reviewed_by);
create index operation_requests_completed_idx on public.organization_operation_requests(completed_by);

alter table public.organization_operation_requests enable row level security;
revoke all on public.organization_operation_requests from anon,authenticated;
grant select on public.organization_operation_requests to authenticated;
grant insert(organization_id,requester_id,kind,title,details,requested_amount) on public.organization_operation_requests to authenticated;
grant update(status,review_note,completion_note,finance_id,event_expense_id) on public.organization_operation_requests to authenticated;

create policy operation_requests_read on public.organization_operation_requests for select to authenticated using (
 private.has_org_role(organization_id,array['owner','admin'])
 or (requester_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
);
create policy operation_requests_submit on public.organization_operation_requests for insert to authenticated with check (
 requester_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member'])
);
create policy operation_requests_transition on public.organization_operation_requests for update to authenticated using (
 private.has_org_role(organization_id,array['owner','admin'])
 or (requester_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
) with check (
 private.has_org_role(organization_id,array['owner','admin'])
 or (requester_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
);

create function private.transition_operation_request() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare
 actor uuid:=auth.uid();
begin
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
$$;
revoke all on function private.transition_operation_request() from public,anon,authenticated;
create trigger operation_request_transition before update on public.organization_operation_requests
 for each row execute function private.transition_operation_request();
