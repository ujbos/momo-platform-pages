alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check CHECK ((module_key = ANY (ARRAY['members'::text, 'dues'::text, 'finance'::text, 'attendance'::text, 'schedule'::text, 'notices'::text, 'photos'::text, 'resources'::text, 'meals'::text, 'tournament'::text, 'offerings'::text, 'polls'::text, 'tasks'::text, 'event_expenses'::text, 'golf'::text, 'running'::text, 'riding'::text, 'meetings'::text, 'group_orders'::text, 'duty_roster'::text, 'volunteer_hours'::text, 'study'::text, 'welcome_guide'::text, 'member_care'::text, 'resource_booking'::text, 'subgroups'::text, 'activity_handover'::text, 'scripture'::text, 'class_passes'::text, 'operation_requests'::text, 'cooking'::text, 'hiking'::text, 'fishing'::text, 'equipment_shops'::text])));

create table public.organization_equipment_shops (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 100),
 url text not null check(char_length(url)<=2000 and url ~* '^https?://[^[:space:]/@?#]+([/?#][^[:space:]]*)?$'),
 created_at timestamptz not null default now()
);
create index equipment_shops_org_date_idx on public.organization_equipment_shops(organization_id,created_at desc,id);
alter table public.organization_equipment_shops enable row level security;
revoke all on public.organization_equipment_shops from anon,authenticated;
grant select,delete on public.organization_equipment_shops to authenticated;
grant insert(organization_id,title,url) on public.organization_equipment_shops to authenticated;
grant update(title,url) on public.organization_equipment_shops to authenticated;
create policy equipment_shops_read on public.organization_equipment_shops for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy equipment_shops_admin on public.organization_equipment_shops for all to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
