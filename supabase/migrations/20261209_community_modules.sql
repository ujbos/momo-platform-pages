begin;
alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf','running','riding','meetings','group_orders','duty_roster','volunteer_hours','study'));

create table public.organization_duties (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 duty_date date not null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 assignee_user_id uuid,
 details text not null default '' check (char_length(details)<=500),
 created_by uuid not null references auth.users(id),
 foreign key (organization_id,assignee_user_id)
  references public.organization_memberships(organization_id,user_id) on delete set null (assignee_user_id)
);
create index duties_org_date_idx on public.organization_duties(organization_id,duty_date,id);
create index duties_assignee_idx on public.organization_duties(organization_id,assignee_user_id);

create table public.organization_volunteer_logs (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 activity_date date not null,
 activity text not null check (char_length(btrim(activity)) between 1 and 120),
 minutes smallint not null check (minutes between 1 and 1440),
 decision text not null default 'pending' check (decision in ('pending','approved','rejected'))
);
create index volunteer_logs_org_date_idx on public.organization_volunteer_logs(organization_id,activity_date,id);
create index volunteer_logs_user_idx on public.organization_volunteer_logs(user_id,organization_id);

create table public.organization_study_sessions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 session_date date not null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 material text not null check (char_length(btrim(material)) between 1 and 1000),
 material_url text check (char_length(material_url)<=1000 and material_url ~* '^https?://'),
 discussion text not null default '' check (char_length(discussion)<=2000),
 created_by uuid not null references auth.users(id),
 unique (organization_id,id)
);
create index study_sessions_org_date_idx on public.organization_study_sessions(organization_id,session_date,id);
create table public.organization_study_progress (
 organization_id uuid not null,
 session_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 progress text not null check (progress in ('started','done')),
 primary key (organization_id,session_id,user_id),
 foreign key (organization_id,session_id) references public.organization_study_sessions(organization_id,id) on delete cascade
);
create index study_progress_user_idx on public.organization_study_progress(user_id,organization_id);

alter table public.organization_duties enable row level security;
alter table public.organization_volunteer_logs enable row level security;
alter table public.organization_study_sessions enable row level security;
alter table public.organization_study_progress enable row level security;
revoke all on public.organization_duties,public.organization_volunteer_logs,public.organization_study_sessions,public.organization_study_progress from anon,authenticated;
grant select,insert on public.organization_duties,public.organization_study_sessions to authenticated;
grant update(duty_date,title,assignee_user_id,details) on public.organization_duties to authenticated;
grant update(session_date,title,material,material_url,discussion) on public.organization_study_sessions to authenticated;
grant select,delete on public.organization_volunteer_logs to authenticated;
grant insert(id,organization_id,user_id,activity_date,activity,minutes) on public.organization_volunteer_logs to authenticated;
grant update(decision) on public.organization_volunteer_logs to authenticated;
grant select,insert,update,delete on public.organization_study_progress to authenticated;

create policy duties_read on public.organization_duties for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy duties_create on public.organization_duties for insert to authenticated
 with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));
create policy duties_update on public.organization_duties for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy volunteer_read on public.organization_volunteer_logs for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin'])
  or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
create policy volunteer_submit on public.organization_volunteer_logs for insert to authenticated
 with check (user_id=(select auth.uid()) and decision='pending' and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy volunteer_cancel on public.organization_volunteer_logs for delete to authenticated
 using (user_id=(select auth.uid()) and decision='pending' and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy volunteer_review on public.organization_volunteer_logs for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy study_read on public.organization_study_sessions for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy study_create on public.organization_study_sessions for insert to authenticated
 with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));
create policy study_update on public.organization_study_sessions for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy study_progress_read on public.organization_study_progress for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin'])
  or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
create policy study_progress_human on public.organization_study_progress for all to authenticated
 using (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
commit;
