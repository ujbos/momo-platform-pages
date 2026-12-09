alter table public.organization_operation_requests add column closing_report jsonb;

create function public.operation_finance_report(p_org uuid,p_start date,p_end date) returns jsonb
 language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if p_start is null or p_end is null or p_start>p_end then raise exception '결산 기간을 확인해 주세요.'; end if;
 if not private.has_org_role(p_org,array['owner','admin','manager','member']) then
  raise exception '해당 모임의 구성원만 재정을 조회할 수 있습니다.' using errcode='42501';
 end if;
 with selected as (
  select id,transaction_date,transaction_type,category,amount,description
  from public.finance_transactions where organization_id=p_org and transaction_date between p_start and p_end
 ), summary as (
  select coalesce(sum(amount) filter(where transaction_type='income'),0) as income,
   coalesce(sum(amount) filter(where transaction_type='expense'),0) as expense,
   coalesce(jsonb_agg(to_jsonb(s)-'id' order by transaction_date,id),'[]'::jsonb) as transactions
  from selected s
 ), balances as (
  select days.boundary, balance.effective_date, coalesce(balance.amount,0)+coalesce((
   select sum(case when t.transaction_type='income' then t.amount else -t.amount end)
   from public.finance_transactions t where t.organization_id=p_org and t.transaction_date<=days.boundary
    and (balance.effective_date is null or t.transaction_date>balance.effective_date)
  ),0) as amount
  from (values (p_start-1),(p_end)) days(boundary)
  left join lateral (
   select b.effective_date,b.amount from public.finance_opening_balances b
   where b.organization_id=p_org and b.effective_date<=days.boundary
   order by b.effective_date desc,b.created_at desc,b.id desc limit 1
  ) balance on true
 )
 select jsonb_build_object('income',summary.income,'expense',summary.expense,'net',summary.income-summary.expense,
  'opening',(select amount from balances where boundary=p_start-1),
  'ending',(select amount from balances where boundary=p_end),
  'ending_baseline_date',(select effective_date from balances where boundary=p_end),
  'transactions',summary.transactions,'captured_at',now())
 into result from summary;
 return result;
end;
$$;
revoke all on function public.operation_finance_report(uuid,date,date) from public,anon;
grant execute on function public.operation_finance_report(uuid,date,date) to authenticated;

create function private.capture_operation_finance_report() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if new.kind<>'closing' then return new; end if;
 if tg_op='INSERT' then
  new.closing_report:=public.operation_finance_report(new.organization_id,new.period_start,new.period_end);
 elsif old.closing_report is null and old.status='pending' and new.status in ('approved','rejected') then
  new.closing_report:=public.operation_finance_report(new.organization_id,new.period_start,new.period_end);
 end if;
 return new;
end;
$$;
revoke all on function private.capture_operation_finance_report() from public,anon,authenticated;
create trigger operation_finance_report_capture before insert or update on public.organization_operation_requests
 for each row execute function private.capture_operation_finance_report();