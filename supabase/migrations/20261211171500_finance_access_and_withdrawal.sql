alter table public.organization_dues enable row level security;
alter table public.religious_offering_records enable row level security;
create policy dues_owner_admin_insert on public.organization_dues as restrictive for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy dues_owner_admin_update on public.organization_dues as restrictive for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy dues_owner_admin_delete on public.organization_dues as restrictive for delete to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']));
create policy offerings_active_members_only on public.religious_offering_records as restrictive for all to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create table public.account_withdrawal_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
alter table public.account_withdrawal_requests enable row level security;
revoke all on public.account_withdrawal_requests from anon,authenticated;
grant select on public.account_withdrawal_requests to authenticated;
grant insert(user_id) on public.account_withdrawal_requests to authenticated;
create policy withdrawal_read_own on public.account_withdrawal_requests for select to authenticated
 using (user_id=(select auth.uid()));
create policy withdrawal_create_own on public.account_withdrawal_requests for insert to authenticated
 with check (user_id=(select auth.uid()));
