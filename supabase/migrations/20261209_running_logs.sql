begin;
alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf','running'));

create table public.organization_running_logs (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 run_date date not null,
 distance_m integer not null check (distance_m between 10 and 500000),
 duration_s integer not null check (duration_s between 1 and 172800),
 created_at timestamptz not null default now()
);
create index running_logs_month_idx on public.organization_running_logs(organization_id,run_date,id);
create index running_logs_user_idx on public.organization_running_logs(user_id);
alter table public.organization_running_logs enable row level security;
revoke all on public.organization_running_logs from anon,authenticated;
grant select,insert,delete on public.organization_running_logs to authenticated;
grant update(run_date,distance_m,duration_s) on public.organization_running_logs to authenticated;
create policy running_logs_own on public.organization_running_logs for all to authenticated
 using (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));

create function private.running_month_total(p_org uuid,p_month date)
 returns table(distance_m bigint, runs bigint)
 language sql stable security definer set search_path=''
 as $$
  select coalesce(sum(r.distance_m),0),count(*)
  from public.organization_running_logs r
  where r.organization_id=p_org and r.run_date>=p_month and r.run_date<(p_month+interval '1 month')::date
   and extract(day from p_month)=1
   and private.has_org_role(p_org,array['owner','admin','manager','member']);
 $$;
revoke all on function private.running_month_total(uuid,date) from public,anon,authenticated;
grant execute on function private.running_month_total(uuid,date) to authenticated;

create function public.running_month_total(p_org uuid,p_month date)
 returns table(distance_m bigint,runs bigint)
 language sql stable security invoker set search_path=''
 as $$ select * from private.running_month_total(p_org,p_month); $$;
revoke all on function public.running_month_total(uuid,date) from public,anon,authenticated;
grant execute on function public.running_month_total(uuid,date) to authenticated;
commit;
