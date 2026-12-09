alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals',
  'tournament','offerings','polls','tasks','event_expenses','golf','running','riding',
  'meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide',
  'member_care','resource_booking','subgroups','activity_handover','scripture','class_passes'));

create table public.organization_class_passes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 person_id uuid references public.organization_people(id) on delete set null,
 title text not null check (char_length(btrim(title)) between 1 and 100),
 starts_on date not null,
 ends_on date check (ends_on>=starts_on),
 session_limit integer check (session_limit between 1 and 1000),
 inactive boolean not null default false,
 created_at timestamptz not null default now(),
 unique (organization_id,id),
 check (ends_on is not null or session_limit is not null)
);

create table public.organization_class_pass_uses (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 pass_id uuid not null,
 event_id uuid not null,
 person_id uuid not null,
 attended_on date not null,
 event_title text not null,
 created_at timestamptz not null default now(),
 voided_at timestamptz,
 foreign key (organization_id,pass_id) references public.organization_class_passes(organization_id,id) on delete cascade
);
create index class_passes_person_idx on public.organization_class_passes(person_id,organization_id);
create index class_passes_org_date_idx on public.organization_class_passes(organization_id,created_at desc,id);
create index class_pass_uses_lookup_idx on public.organization_class_pass_uses(organization_id,pass_id,attended_on,id);
create unique index class_pass_uses_active_event_idx on public.organization_class_pass_uses(organization_id,event_id,person_id) where voided_at is null;

alter table public.organization_class_passes enable row level security;
alter table public.organization_class_pass_uses enable row level security;
revoke all on public.organization_class_passes,public.organization_class_pass_uses from anon,authenticated;
grant select on public.organization_class_passes,public.organization_class_pass_uses to authenticated;
grant insert(organization_id,person_id,title,starts_on,ends_on,session_limit) on public.organization_class_passes to authenticated;
grant update(inactive) on public.organization_class_passes to authenticated;
grant insert(organization_id,pass_id,event_id) on public.organization_class_pass_uses to authenticated;
grant update(voided_at) on public.organization_class_pass_uses to authenticated;

create policy class_pass_read on public.organization_class_passes for select to authenticated using (
 private.has_org_role(organization_id,array['owner','admin'])
 or (private.has_org_role(organization_id,array['manager','member']) and exists (
  select 1 from public.organization_people p
  where p.id=person_id and p.organization_id=organization_class_passes.organization_id
   and p.linked_user_id=(select auth.uid())
 ))
);
create policy class_pass_issue on public.organization_class_passes for insert to authenticated with check (
 private.has_org_role(organization_id,array['owner','admin']) and exists (
  select 1 from public.organization_people p
  where p.id=person_id and p.organization_id=organization_class_passes.organization_id and p.is_active
 )
);
create policy class_pass_admin_update on public.organization_class_passes for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy class_pass_use_read on public.organization_class_pass_uses for select to authenticated using (
 exists (select 1 from public.organization_class_passes p where p.organization_id=organization_class_pass_uses.organization_id and p.id=pass_id)
);
create policy class_pass_use_write on public.organization_class_pass_uses for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));
create policy class_pass_use_void on public.organization_class_pass_uses for update to authenticated
 using (voided_at is null and private.has_org_role(organization_id,array['owner','admin']))
 with check (voided_at is not null and private.has_org_role(organization_id,array['owner','admin']));

create function private.check_class_pass_use() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare
 pass public.organization_class_passes%rowtype;
 event public.attendance_events%rowtype;
 used integer;
begin
 if not private.has_org_role(new.organization_id,array['owner','admin']) then
  raise exception '관리자만 이용권에 출석을 반영할 수 있습니다.' using errcode='42501';
 end if;
 select * into pass from public.organization_class_passes
 where organization_id=new.organization_id and id=new.pass_id for update;
 if not found or pass.person_id is null or pass.inactive then
  raise exception '사용할 수 있는 이용권이 아닙니다.';
 end if;
 select * into event from public.attendance_events
 where organization_id=new.organization_id and id=new.event_id;
 if not found or not exists (
  select 1 from public.attendance_records r where r.organization_id=new.organization_id
   and r.event_id=new.event_id and r.person_id=pass.person_id and r.is_present
 ) then
  raise exception '이용권 보유자의 참석 기록이 없습니다.';
 end if;
 if event.event_date<pass.starts_on or (pass.ends_on is not null and event.event_date>pass.ends_on) then
  raise exception '수업 날짜가 이용권 유효기간 밖입니다.';
 end if;
 if exists(select 1 from public.organization_class_pass_uses u where u.organization_id=new.organization_id
  and u.event_id=new.event_id and u.person_id=pass.person_id and u.voided_at is null) then
  raise exception '이 출석은 이미 이용권에 반영되었습니다.' using errcode='23505';
 end if;
 if pass.session_limit is not null then
  select count(*) into used from public.organization_class_pass_uses
  where organization_id=new.organization_id and pass_id=new.pass_id and voided_at is null;
  if used>=pass.session_limit then raise exception '남은 이용 횟수가 없습니다.'; end if;
 end if;
 new.person_id:=pass.person_id;
 new.attended_on:=event.event_date;
 new.event_title:=event.title;
 return new;
end;
$$;
revoke all on function private.check_class_pass_use() from public,anon,authenticated;
create trigger class_pass_use_validation before insert on public.organization_class_pass_uses
 for each row execute function private.check_class_pass_use();
