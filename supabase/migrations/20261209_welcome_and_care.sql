begin;
alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf','running','riding','meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide','member_care'));

create table public.organization_welcome_guides (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 rules text not null default '' check (char_length(rules)<=2500),
 dues text not null default '' check (char_length(dues)<=2500),
 schedule text not null default '' check (char_length(schedule)<=2500),
 revision integer not null default 1 check (revision>0),
 check (char_length(btrim(rules||dues||schedule))>0)
);
create table public.organization_welcome_checks (
 organization_id uuid not null references public.organization_welcome_guides(organization_id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 revision integer not null check (revision>0),
 section text not null check (section in ('rules','dues','schedule')),
 primary key (organization_id,user_id,revision,section)
);
create index welcome_checks_user_idx on public.organization_welcome_checks(user_id);

create table public.organization_care_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 category text not null check (category in ('celebration','condolence','other')),
 event_date date not null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 announcement text not null default '' check (char_length(announcement)<=2000),
 shared boolean not null default false,
 unique (organization_id,id)
);
create index care_events_org_date_idx on public.organization_care_events(organization_id,event_date desc,id);
create table public.organization_care_handling (
 organization_id uuid not null,
 event_id uuid not null,
 assignee_user_id uuid,
 amount integer check (amount between 0 and 1000000000),
 status text not null default 'pending' check (status in ('pending','working','done')),
 memo text not null default '' check (char_length(memo)<=1000),
 primary key (organization_id,event_id),
 foreign key (organization_id,event_id) references public.organization_care_events(organization_id,id) on delete cascade,
 foreign key (organization_id,assignee_user_id)
  references public.organization_memberships(organization_id,user_id) on delete set null (assignee_user_id)
);
create index care_handling_assignee_idx on public.organization_care_handling(organization_id,assignee_user_id);

alter table public.organization_welcome_guides enable row level security;
alter table public.organization_welcome_checks enable row level security;
alter table public.organization_care_events enable row level security;
alter table public.organization_care_handling enable row level security;
revoke all on public.organization_welcome_guides,public.organization_welcome_checks,public.organization_care_events,public.organization_care_handling from anon,authenticated;
grant select,insert on public.organization_welcome_guides,public.organization_welcome_checks,public.organization_care_events to authenticated;
grant update(rules,dues,schedule,revision) on public.organization_welcome_guides to authenticated;
grant update(category,event_date,title,announcement,shared) on public.organization_care_events to authenticated;
grant select,insert,update on public.organization_care_handling to authenticated;

create policy welcome_guide_read on public.organization_welcome_guides for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy welcome_guide_insert on public.organization_welcome_guides for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy welcome_guide_update on public.organization_welcome_guides for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy welcome_checks_read on public.organization_welcome_checks for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']) or
  (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
create policy welcome_checks_insert on public.organization_welcome_checks for insert to authenticated
 with check (user_id=(select auth.uid()) and exists (
  select 1 from public.organization_welcome_guides g where g.organization_id=organization_welcome_checks.organization_id
   and g.revision=organization_welcome_checks.revision
   and char_length(btrim(case section when 'rules' then g.rules when 'dues' then g.dues when 'schedule' then g.schedule end))>0
 ));

create policy care_events_read on public.organization_care_events for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']) or
  (shared and private.has_org_role(organization_id,array['manager','member'])));
create policy care_events_insert on public.organization_care_events for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy care_events_update on public.organization_care_events for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy care_handling_admin on public.organization_care_handling for all to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
commit;
