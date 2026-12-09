alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals',
  'tournament','offerings','polls','tasks','event_expenses','golf','running','riding',
  'meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide',
  'member_care','resource_booking','subgroups','activity_handover'));

create table public.organization_subgroups (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 100),
 description text not null default '' check (char_length(description)<=500),
 leader_user_id uuid,
 archived boolean not null default false,
 unique (organization_id,id),
 foreign key (organization_id,leader_user_id)
  references public.organization_memberships(organization_id,user_id) on delete set null (leader_user_id)
);

create unique index organization_subgroups_active_title_idx
 on public.organization_subgroups (organization_id, lower(btrim(title))) where not archived;
create index organization_subgroups_leader_idx on public.organization_subgroups(organization_id,leader_user_id);

create table public.organization_subgroup_members (
 organization_id uuid not null,
 subgroup_id uuid not null,
 user_id uuid not null,
 primary key (organization_id,subgroup_id,user_id),
 foreign key (organization_id,subgroup_id)
  references public.organization_subgroups(organization_id,id) on delete cascade,
 foreign key (organization_id,user_id)
  references public.organization_memberships(organization_id,user_id) on delete cascade
);
create index organization_subgroup_members_user_idx on public.organization_subgroup_members(organization_id,user_id);

create table public.organization_activity_entries (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 subgroup_id uuid,
 entry_date date not null,
 kind text not null check (kind in ('activity','notice','schedule')),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 details text not null check (char_length(btrim(details)) between 1 and 4000),
 next_steps text not null default '' check (char_length(next_steps)<=2000),
 participant_count integer check (participant_count between 0 and 100000),
 completed boolean not null default false,
 check (kind='activity' or (subgroup_id is not null and next_steps='' and participant_count is null and not completed)),
 check (next_steps<>'' or not completed),
 foreign key (organization_id,subgroup_id)
  references public.organization_subgroups(organization_id,id) on delete cascade
);
create index organization_activity_entries_org_date_idx on public.organization_activity_entries(organization_id,entry_date,id);
create index organization_activity_entries_subgroup_idx on public.organization_activity_entries(organization_id,subgroup_id);

alter table public.organization_subgroups enable row level security;
alter table public.organization_subgroup_members enable row level security;
alter table public.organization_activity_entries enable row level security;
revoke all on public.organization_subgroups,public.organization_subgroup_members,public.organization_activity_entries from anon,authenticated;
grant select,insert on public.organization_subgroups,public.organization_subgroup_members,public.organization_activity_entries to authenticated;
grant update(title,description,leader_user_id,archived) on public.organization_subgroups to authenticated;
grant update(subgroup_id,entry_date,title,details,next_steps,participant_count,completed) on public.organization_activity_entries to authenticated;
grant delete on public.organization_subgroup_members to authenticated;

do $$
declare
 table_name text;
 member_rule constant text := 'private.has_org_role(organization_id,array[''owner'',''admin'',''manager'',''member''])';
 admin_rule constant text := 'private.has_org_role(organization_id,array[''owner'',''admin''])';
begin
 foreach table_name in array array['organization_subgroups','organization_subgroup_members','organization_activity_entries']
 loop
  execute format('create policy member_read on public.%I for select to authenticated using (%s)',table_name,member_rule);
  execute format('create policy admin_insert on public.%I for insert to authenticated with check (%s)',table_name,admin_rule);
  if table_name='organization_subgroup_members' then
   execute format('create policy admin_remove on public.%I for delete to authenticated using (%s)',table_name,admin_rule);
  else
   execute format('create policy admin_update on public.%I for update to authenticated using (%s) with check (%s)',table_name,admin_rule,admin_rule);
  end if;
 end loop;
end;
$$;
