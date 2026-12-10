alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check CHECK ((module_key = ANY (ARRAY['members'::text, 'dues'::text, 'finance'::text, 'attendance'::text, 'schedule'::text, 'notices'::text, 'photos'::text, 'resources'::text, 'meals'::text, 'tournament'::text, 'offerings'::text, 'polls'::text, 'tasks'::text, 'event_expenses'::text, 'golf'::text, 'running'::text, 'riding'::text, 'meetings'::text, 'group_orders'::text, 'duty_roster'::text, 'volunteer_hours'::text, 'study'::text, 'welcome_guide'::text, 'member_care'::text, 'resource_booking'::text, 'subgroups'::text, 'activity_handover'::text, 'scripture'::text, 'class_passes'::text, 'operation_requests'::text, 'cooking'::text])));

create table public.organization_recipes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 author_id uuid references auth.users(id) on delete set null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 servings integer not null check (servings between 1 and 1000),
 ingredients jsonb not null check (
  case when jsonb_typeof(ingredients)='array' then
   jsonb_array_length(ingredients) between 1 and 40
   and not jsonb_path_exists(ingredients, '$[*] ? (@.type() != "object" || !exists(@.name) || @.name.type() != "string" || !exists(@.unit) || @.unit.type() != "string" || !exists(@.amount) || !(@.amount.type() == "null" || (@.amount.type() == "number" && @.amount > 0 && @.amount <= 1000000)))')
   and octet_length(ingredients::text)<=20000
  else false end
 ),
 steps text not null check (char_length(btrim(steps)) between 1 and 6000),
 notes text not null default '' check (char_length(notes)<=2000),
 created_at timestamptz not null default now()
);
create index organization_recipes_org_date_idx on public.organization_recipes(organization_id,created_at desc,id);
create index organization_recipes_author_idx on public.organization_recipes(author_id);
alter table public.organization_recipes enable row level security;
revoke all on public.organization_recipes from anon,authenticated;
grant select,delete on public.organization_recipes to authenticated;
grant insert(organization_id,author_id,title,servings,ingredients,steps,notes) on public.organization_recipes to authenticated;
grant update(title,servings,ingredients,steps,notes) on public.organization_recipes to authenticated;
create policy recipes_read on public.organization_recipes for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy recipes_insert on public.organization_recipes for insert to authenticated
 with check (author_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy recipes_update on public.organization_recipes for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']) or
  (author_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])))
 with check (private.has_org_role(organization_id,array['owner','admin']) or
  (author_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
create policy recipes_delete on public.organization_recipes for delete to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']) or
  (author_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
