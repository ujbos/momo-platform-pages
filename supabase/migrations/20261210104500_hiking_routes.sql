alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check CHECK ((module_key = ANY (ARRAY['members'::text, 'dues'::text, 'finance'::text, 'attendance'::text, 'schedule'::text, 'notices'::text, 'photos'::text, 'resources'::text, 'meals'::text, 'tournament'::text, 'offerings'::text, 'polls'::text, 'tasks'::text, 'event_expenses'::text, 'golf'::text, 'running'::text, 'riding'::text, 'meetings'::text, 'group_orders'::text, 'duty_roster'::text, 'volunteer_hours'::text, 'study'::text, 'welcome_guide'::text, 'member_care'::text, 'resource_booking'::text, 'subgroups'::text, 'activity_handover'::text, 'scripture'::text, 'class_passes'::text, 'operation_requests'::text, 'cooking'::text, 'hiking'::text])));
create table public.organization_hikes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 schedule_id uuid references public.organization_schedules(id) on delete set null,
 attendance_event_id uuid references public.attendance_events(id) on delete set null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 hike_date date not null,
 difficulty text not null check (difficulty in ('easy','moderate','hard')),
 trailhead text not null check (char_length(trailhead)<=200),
 finish text not null default '' check (char_length(finish)<=200),
 distance_km numeric check (distance_km>0 and distance_km<=1000),
 minutes integer check (minutes between 1 and 14400),
 notes text not null default '' check (char_length(notes)<=3000),
 track jsonb not null default '[]' check (jsonb_typeof(track)='array' and octet_length(track::text)<=200000),
 completed_ids uuid[] not null default '{}',
 attendance_count integer,
 updated_at timestamptz not null default clock_timestamp()
);
create index hikes_org_date_idx on public.organization_hikes(organization_id,hike_date desc,id);
create index hikes_schedule_idx on public.organization_hikes(schedule_id);
create index hikes_attendance_idx on public.organization_hikes(attendance_event_id);
alter table public.organization_hikes enable row level security;
revoke all on public.organization_hikes from anon,authenticated;
grant select on public.organization_hikes to authenticated;
grant insert(organization_id,schedule_id,title,hike_date,difficulty,trailhead,finish,distance_km,minutes,notes,track) on public.organization_hikes to authenticated;
grant update(schedule_id,title,hike_date,difficulty,trailhead,finish,distance_km,minutes,notes,track,attendance_event_id,completed_ids) on public.organization_hikes to authenticated;
create policy hike_read on public.organization_hikes for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy hike_create on public.organization_hikes for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy hike_update on public.organization_hikes for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));
create function private.check_hike_links() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.schedule_id is not null and not exists (
  select 1 from public.organization_schedules where organization_id=new.organization_id and id=new.schedule_id
 ) then raise exception '이 모임의 일정을 선택해 주세요.'; end if;
 if tg_op='UPDATE' then
  if new.attendance_event_id is distinct from old.attendance_event_id or new.completed_ids is distinct from old.completed_ids then
   if new.attendance_event_id is null then
    -- Preserve an existing result when its source event is deleted.
    if new.completed_ids is distinct from old.completed_ids then raise exception '행사 출석 기록을 선택해 주세요.'; end if;
   else
    if not exists(select 1 from public.attendance_events where organization_id=new.organization_id and id=new.attendance_event_id and event_date=new.hike_date)
    then raise exception '산행 날짜와 같은 날의 출석 기록을 선택해 주세요.'; end if;
    if cardinality(new.completed_ids)<>(select count(distinct id) from unnest(new.completed_ids) as ids(id))
     or exists(select 1 from unnest(new.completed_ids) as ids(id) where not exists (
      select 1 from public.attendance_records a where a.organization_id=new.organization_id
       and a.event_id=new.attendance_event_id and a.person_id=ids.id and a.is_present
     ))
    then raise exception '저장된 참석자 중에서 완주자를 선택해 주세요.'; end if;
    select count(*) into new.attendance_count from public.attendance_records
     where organization_id=new.organization_id and event_id=new.attendance_event_id and is_present;
   end if;
  elsif new.hike_date is distinct from old.hike_date and old.attendance_event_id is not null then
   raise exception '완주 기록이 있는 산행의 날짜는 변경할 수 없습니다.';
  end if;
 end if;
 new.updated_at:=clock_timestamp();
 return new;
end;
$$;
revoke all on function private.check_hike_links() from public,anon,authenticated;
create trigger hike_link_check before insert or update on public.organization_hikes for each row execute function private.check_hike_links();
