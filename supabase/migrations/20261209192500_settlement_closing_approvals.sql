alter table public.organization_operation_requests
 drop constraint organization_operation_requests_kind_check,
 add constraint organization_operation_requests_kind_check
  check (kind in ('purchase','event','other','settlement','closing')),
 add column period_start date,
 add column period_end date,
 add constraint operation_request_closing_period_check check (
  (kind='closing' and period_start is not null and period_end is not null and period_end>=period_start)
  or (kind<>'closing' and period_start is null and period_end is null)
 );

grant insert(period_start,period_end) on public.organization_operation_requests to authenticated;

alter table public.organization_operation_requests add constraint operation_request_kind_link_check check (
 (kind<>'settlement' or finance_id is null)
 and (kind<>'closing' or (finance_id is null and event_expense_id is null))
);
