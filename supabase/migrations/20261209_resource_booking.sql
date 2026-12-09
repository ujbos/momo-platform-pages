begin;
create extension if not exists btree_gist with schema extensions;
set local search_path=public,extensions;

alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf','running','riding','meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide','member_care','resource_booking'));

create table public.organization_reservable_resources (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 100),
 kind text not null check (kind in ('place','equipment')),
 description text not null default '' check (char_length(description)<=500),
 opens_min smallint not null check (opens_min between 0 and 1438),
 closes_min smallint not null check (closes_min between 1 and 1439),
 active boolean not null default true,
 check (opens_min<closes_min),
 unique (organization_id,id)
);
create index reservable_resources_org_idx on public.organization_reservable_resources(organization_id,name,id);

create table public.organization_resource_bookings (
 id uuid primary key,
 organization_id uuid not null,
 resource_id uuid not null,
 booking_date date not null,
 start_min smallint not null check (start_min between 0 and 1438),
 end_min smallint not null check (end_min between 1 and 1439),
 purpose text not null default '' check (char_length(purpose)<=120),
 booked_by uuid not null references auth.users(id),
 blocked boolean not null default false,
 cancelled boolean not null default false,
 check (start_min<end_min),
 foreign key (organization_id,resource_id) references public.organization_reservable_resources(organization_id,id) on delete cascade,
 exclude using gist (resource_id with =, booking_date with =, int4range(start_min,end_min,'[)') with &&) where (not cancelled)
);
create index resource_bookings_lookup_idx on public.organization_resource_bookings(organization_id,resource_id,booking_date,start_min,id);
create index resource_bookings_user_idx on public.organization_resource_bookings(booked_by);

alter table public.organization_reservable_resources enable row level security;
alter table public.organization_resource_bookings enable row level security;
revoke all on public.organization_reservable_resources,public.organization_resource_bookings from anon,authenticated;
grant select,insert on public.organization_reservable_resources,public.organization_resource_bookings to authenticated;
grant update(name,kind,description,opens_min,closes_min,active) on public.organization_reservable_resources to authenticated;
grant update(cancelled) on public.organization_resource_bookings to authenticated;

create policy reservable_resources_read on public.organization_reservable_resources for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy reservable_resources_insert on public.organization_reservable_resources for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy reservable_resources_update on public.organization_reservable_resources for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy resource_bookings_read on public.organization_resource_bookings for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy resource_bookings_insert on public.organization_resource_bookings for insert to authenticated
 with check (
  booked_by=(select auth.uid()) and not cancelled
  and (not blocked or private.has_org_role(organization_id,array['owner','admin']))
  and booking_date+make_interval(mins=>start_min)>=date_trunc('minute',statement_timestamp() at time zone 'Asia/Seoul')
  and exists (
   select 1 from public.organization_reservable_resources r
   where r.organization_id=organization_resource_bookings.organization_id and r.id=resource_id
   and r.active and start_min>=r.opens_min and end_min<=r.closes_min
  )
 );
create policy resource_bookings_cancel on public.organization_resource_bookings for update to authenticated
 using (not cancelled and (
  private.has_org_role(organization_id,array['owner','admin'])
  or (booked_by=(select auth.uid()) and not blocked
      and private.has_org_role(organization_id,array['manager','member'])
      and booking_date+make_interval(mins=>start_min)>statement_timestamp() at time zone 'Asia/Seoul')
 ))
 with check (cancelled and (
  private.has_org_role(organization_id,array['owner','admin'])
  or (booked_by=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
 ));
commit;
