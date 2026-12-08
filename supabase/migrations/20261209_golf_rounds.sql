begin;
alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf'));

create table public.organization_golf_rounds (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 course text not null check (char_length(btrim(course)) between 1 and 120),
 round_date date not null,
 holes smallint not null check (holes in (9,18)),
 groups jsonb not null check (jsonb_typeof(groups)='array' and jsonb_array_length(groups) between 1 and 30),
 revision integer not null default 1 check (revision>0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create index golf_rounds_list_idx on public.organization_golf_rounds(organization_id,round_date desc,id);
alter table public.organization_golf_rounds enable row level security;
revoke all on public.organization_golf_rounds from anon,authenticated;
grant select,insert on public.organization_golf_rounds to authenticated;
grant update(title,course,round_date,holes,groups,revision) on public.organization_golf_rounds to authenticated;
create policy golf_rounds_read on public.organization_golf_rounds for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy golf_rounds_insert on public.organization_golf_rounds for insert to authenticated
 with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));
create policy golf_rounds_update on public.organization_golf_rounds for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
commit;
