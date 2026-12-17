create or replace function private.beta_member_directory()
returns table(id uuid, organization_id uuid, full_name text, linked_user_id uuid, member_grade text, graduation_cohort integer, payment_plan text, is_active boolean, phone text, notes text)
language sql stable security definer set search_path = ''
as $$
 select p.id,p.organization_id,p.full_name,p.linked_user_id,p.member_grade,p.graduation_cohort,p.payment_plan,p.is_active,
 case when p.linked_user_id=auth.uid() or private.momo_access(p.organization_id,'phone') then p.phone else null end,
 case when private.has_org_role(p.organization_id,array['owner','admin']) then p.notes else null end
 from public.organization_people p
 where auth.uid() is not null and private.has_org_role(p.organization_id,array['owner','admin','manager','member'])
$$;
revoke all on function private.beta_member_directory() from public,anon,authenticated;
grant execute on function private.beta_member_directory() to authenticated;
create or replace view public.momo_directory with (security_invoker=true,security_barrier=true) as select * from private.beta_member_directory();
revoke all on public.momo_directory from public,anon,authenticated;
grant select on public.momo_directory to authenticated;
create or replace function private.beta_gear_status()
returns table(organization_id uuid,gear_id uuid,due_day date)
language sql stable security definer set search_path = ''
as $$
 select l.organization_id,l.gear_id,l.due_day from public.organization_gear_loans l
 where auth.uid() is not null and l.returned_on is null and private.club_enabled(l.organization_id,'gear')
$$;
revoke all on function private.beta_gear_status() from public,anon,authenticated;
grant execute on function private.beta_gear_status() to authenticated;
create or replace view public.club_gear_status with (security_invoker=true,security_barrier=true) as select * from private.beta_gear_status();
revoke all on public.club_gear_status from public,anon,authenticated;
grant select on public.club_gear_status to authenticated;
create table if not exists public.momo_beta_feedback (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 category text not null check(category in ('bug','suggestion','accessibility','other')),
 message text not null check(char_length(btrim(message)) between 5 and 1000),
 app_version text not null default '0.9-prebeta' check(char_length(app_version)<=40),
 created_at timestamptz not null default now()
);
alter table public.momo_beta_feedback enable row level security;
revoke all on public.momo_beta_feedback from public,anon,authenticated;
grant insert(category,message,app_version) on public.momo_beta_feedback to authenticated;
grant select(id,user_id,category,message,app_version,created_at) on public.momo_beta_feedback to authenticated;
create policy beta_feedback_own_insert on public.momo_beta_feedback for insert to authenticated with check(user_id=(select auth.uid()));
create policy beta_feedback_own_read on public.momo_beta_feedback for select to authenticated using(user_id=(select auth.uid()));
