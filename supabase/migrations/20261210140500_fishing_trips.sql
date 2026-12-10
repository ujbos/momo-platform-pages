alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check CHECK ((module_key = ANY (ARRAY['members'::text, 'dues'::text, 'finance'::text, 'attendance'::text, 'schedule'::text, 'notices'::text, 'photos'::text, 'resources'::text, 'meals'::text, 'tournament'::text, 'offerings'::text, 'polls'::text, 'tasks'::text, 'event_expenses'::text, 'golf'::text, 'running'::text, 'riding'::text, 'meetings'::text, 'group_orders'::text, 'duty_roster'::text, 'volunteer_hours'::text, 'study'::text, 'welcome_guide'::text, 'member_care'::text, 'resource_booking'::text, 'subgroups'::text, 'activity_handover'::text, 'scripture'::text, 'class_passes'::text, 'operation_requests'::text, 'cooking'::text, 'hiking'::text, 'fishing'::text])));

create table public.organization_fishing_trips (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 schedule_id uuid references public.organization_schedules(id) on delete set null,
 title text not null check(char_length(btrim(title)) between 1 and 120),
 trip_date date not null,
 kind text not null check(kind in ('sea','fresh','boat')),
 meeting_place text not null default '' check(char_length(meeting_place)<=200),
 capacity integer check(capacity between 1 and 1000),
 check((kind='boat')=(capacity is not null)),
 unique(organization_id,id)
);
create table public.organization_fishing_bookings (
 organization_id uuid not null,
 trip_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_order bigint generated always as identity,
 primary key(organization_id,trip_id,user_id),
 foreign key(organization_id,trip_id) references public.organization_fishing_trips(organization_id,id) on delete cascade
);
create table public.organization_fishing_points (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 120),
 kind text not null check(kind in ('meeting','parking','spot')),
 latitude numeric not null check(latitude between -85 and 85),
 longitude numeric not null check(longitude between -180 and 180),
 shared boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.organization_fishing_catches (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 trip_id uuid not null,
 author_id uuid not null references auth.users(id) on delete cascade,
 species text not null default '' check(char_length(species)<=100),
 quantity integer not null check(quantity between 0 and 100000),
 length_cm numeric check(length_cm>0 and length_cm<=2000),
 tackle text not null default '' check(char_length(tackle)<=300),
 photo_path text,
 created_at timestamptz not null default now(),
 check(quantity=0 or char_length(btrim(species))>0),
 check(quantity>0 or length_cm is null),
 check(photo_path is null or photo_path ~ ('^'||organization_id::text||'/'||author_id::text||'/[a-f0-9-]+[.](jpg|png|webp)$')),
 foreign key(organization_id,trip_id) references public.organization_fishing_trips(organization_id,id) on delete cascade
);

create index fishing_trips_org_date on public.organization_fishing_trips(organization_id,trip_date,id);
create index fishing_booking_order on public.organization_fishing_bookings(organization_id,trip_id,joined_order);
create index fishing_points_org_date on public.organization_fishing_points(organization_id,created_at,id);
create index fishing_catches_trip on public.organization_fishing_catches(organization_id,trip_id,created_at,id);
alter table public.organization_fishing_trips enable row level security;
alter table public.organization_fishing_bookings enable row level security;
alter table public.organization_fishing_points enable row level security;
alter table public.organization_fishing_catches enable row level security;
revoke all on public.organization_fishing_trips,public.organization_fishing_bookings,public.organization_fishing_points,public.organization_fishing_catches from anon,authenticated;
grant select on public.organization_fishing_trips,public.organization_fishing_bookings,public.organization_fishing_points,public.organization_fishing_catches to authenticated;
grant insert(organization_id,schedule_id,title,trip_date,kind,meeting_place,capacity) on public.organization_fishing_trips to authenticated;
grant update(schedule_id,title,trip_date,meeting_place) on public.organization_fishing_trips to authenticated;
grant insert(organization_id,owner_id,title,kind,latitude,longitude,shared) on public.organization_fishing_points to authenticated;
grant update(title,kind,latitude,longitude,shared) on public.organization_fishing_points to authenticated;
grant insert(organization_id,trip_id,author_id,species,quantity,length_cm,tackle,photo_path) on public.organization_fishing_catches to authenticated;
grant update(species,quantity,length_cm,tackle) on public.organization_fishing_catches to authenticated;
grant delete on public.organization_fishing_points,public.organization_fishing_catches to authenticated;

create policy fishing_trip_read on public.organization_fishing_trips for select to authenticated using(private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy fishing_trip_create on public.organization_fishing_trips for insert to authenticated with check(
 private.has_org_role(organization_id,array['owner','admin']) and (schedule_id is null or exists(
 select 1 from public.organization_schedules s where s.id=schedule_id and s.organization_id=organization_fishing_trips.organization_id)));
create policy fishing_trip_update on public.organization_fishing_trips for update to authenticated using(private.has_org_role(organization_id,array['owner','admin']))
 with check(private.has_org_role(organization_id,array['owner','admin']) and (schedule_id is null or exists(
 select 1 from public.organization_schedules s where s.id=schedule_id and s.organization_id=organization_fishing_trips.organization_id)));
create policy fishing_queues on public.organization_fishing_bookings for select to authenticated using(private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy fishing_points_read on public.organization_fishing_points for select to authenticated using(
 (shared or owner_id=(select auth.uid())) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy fishing_points_manage on public.organization_fishing_points for all to authenticated using(
 owner_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check(owner_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy fishing_catches_read on public.organization_fishing_catches for select to authenticated using(private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy fishing_catches_manage on public.organization_fishing_catches for all to authenticated using(
 author_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check(author_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('momo-fishing','momo-fishing',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy fishing_photo_upload on storage.objects for insert to authenticated with check(
 bucket_id='momo-fishing' and (storage.foldername(name))[2]=(select auth.uid())::text
 and exists(select 1 from public.organizations o where o.id::text=(storage.foldername(name))[1]
 and private.has_org_role(o.id,array['owner','admin','manager','member'])));
create policy fishing_photo_read on storage.objects for select to authenticated using(
 bucket_id='momo-fishing' and ((storage.foldername(name))[2]=(select auth.uid())::text or
 exists(select 1 from public.organization_fishing_catches c where c.photo_path=name)));
create policy fishing_photo_remove on storage.objects for delete to authenticated using(
 bucket_id='momo-fishing' and (storage.foldername(name))[2]=(select auth.uid())::text);

create function private.set_fishing_booking(p_org uuid,p_trip uuid,p_join boolean) returns void
 language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); date_of_trip date;
begin
 if actor is null or p_join is null or not private.has_org_role(p_org,array['owner','admin','manager','member']) then
  raise exception '모임 구성원만 신청할 수 있습니다.' using errcode='42501';
 end if;
 select trip_date into date_of_trip from public.organization_fishing_trips
  where organization_id=p_org and id=p_trip for update;
 if not found then raise exception '출조 일정을 찾을 수 없습니다.'; end if;
 if date_of_trip < (now() at time zone 'Asia/Seoul')::date then raise exception '지난 출조입니다.'; end if;
 if p_join then
  insert into public.organization_fishing_bookings(organization_id,trip_id,user_id)
   values(p_org,p_trip,actor) on conflict(organization_id,trip_id,user_id) do nothing;
 else
  delete from public.organization_fishing_bookings where organization_id=p_org and trip_id=p_trip and user_id=actor;
 end if;
end;
$$;
revoke all on function private.set_fishing_booking(uuid,uuid,boolean) from public,anon;
grant execute on function private.set_fishing_booking(uuid,uuid,boolean) to authenticated;
create function public.set_fishing_booking(p_org uuid,p_trip uuid,p_join boolean) returns void
 language sql security invoker set search_path='' as $$
 select private.set_fishing_booking(p_org,p_trip,p_join);
$$;
revoke all on function public.set_fishing_booking(uuid,uuid,boolean) from public,anon;
grant execute on function public.set_fishing_booking(uuid,uuid,boolean) to authenticated;
