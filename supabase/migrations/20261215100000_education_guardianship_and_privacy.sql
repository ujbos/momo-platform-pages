begin;


create table private.edu_invites(
 organization_id uuid, student_id uuid, kind text check(kind in ('guardian','student')),
 code uuid unique default gen_random_uuid(), expires timestamptz default now()+interval '24 hours',
 primary key(organization_id,student_id,kind));
revoke all on private.edu_invites from public,anon,authenticated;
create function public.edu_issue(o uuid,s uuid,k text) returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
 if not exists(select from public.education_students where organization_id=o and id=s and private.has_org_role(o,array['owner','admin'])) then raise insufficient_privilege; end if;
 insert into private.edu_invites(organization_id,student_id,kind) values(o,s,k)
 on conflict(organization_id,student_id,kind) do update set code=excluded.code,expires=excluded.expires returning code into token;
 return token;
end $$;
revoke all on function public.edu_issue from public,anon;
grant execute on function public.edu_issue to authenticated;
alter table public.education_classes
  add column if not exists instructor_user_id uuid references auth.users(id) on delete set null;
create index if not exists education_classes_teacher_idx
  on public.education_classes(organization_id, instructor_user_id);
create table if not exists public.education_guardian_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null references public.education_students(id) on delete cascade,
  guardian_user_id uuid not null references auth.users(id) on delete cascade,
  relationship text not null default 'guardian'
    check (relationship in ('parent','guardian','other_caregiver')),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','revoked')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  unique (organization_id, student_id, guardian_user_id),
  foreign key (organization_id, student_id)
    references public.education_students(organization_id, id) on delete cascade
);
create index if not exists education_guardian_links_guardian_idx
  on public.education_guardian_links(organization_id, guardian_user_id, status);
create index if not exists education_guardian_links_student_idx
  on public.education_guardian_links(organization_id, student_id, status);

create table if not exists public.education_student_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null references public.education_students(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','revoked')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  unique (organization_id, student_id, user_id),
  unique (organization_id, user_id),
  foreign key (organization_id, student_id)
    references public.education_students(organization_id, id) on delete cascade
);
create index if not exists education_student_accounts_student_idx
  on public.education_student_accounts(organization_id, student_id, status);

create unique index edu_one_student_login on public.education_student_accounts(organization_id,student_id) where status='approved';
alter table public.education_guardian_links enable row level security;
alter table public.education_student_accounts enable row level security;
revoke all on public.education_guardian_links, public.education_student_accounts from anon, authenticated;
grant select on public.education_guardian_links to authenticated;
grant update(status, reviewed_at, reviewed_by) on public.education_guardian_links to authenticated;
grant select on public.education_student_accounts to authenticated;
grant update(status, reviewed_at, reviewed_by) on public.education_student_accounts to authenticated;

create policy education_guardian_links_owner_admin on public.education_guardian_links
  for all to authenticated
  using (private.has_org_role(organization_id, array['owner','admin']))
  with check (private.has_org_role(organization_id, array['owner','admin']));
create policy education_guardian_links_self_read on public.education_guardian_links
  for select to authenticated using (guardian_user_id = (select auth.uid()));


create policy education_student_accounts_owner_admin on public.education_student_accounts
  for all to authenticated
  using (private.has_org_role(organization_id, array['owner','admin']))
  with check (private.has_org_role(organization_id, array['owner','admin']));
create policy education_student_accounts_self_read on public.education_student_accounts
  for select to authenticated using (user_id = (select auth.uid()));


create or replace function private.education_claim_guardian(p_organization_id uuid, p_code text, p_relationship text default 'parent')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_student_id uuid;
begin
  if (select auth.uid()) is null
    or not coalesce(private.has_org_role(p_organization_id, array['owner','admin','manager','member']),false) then
    raise exception '모임 회원만 연결을 신청할 수 있습니다.' using errcode = '42501';
  end if;
  if p_relationship not in ('parent','guardian','other_caregiver') then
    raise exception '관계를 확인해 주세요.' using errcode = '22023';
  end if;
  delete from private.edu_invites where organization_id=p_organization_id and kind='guardian' and code=btrim(p_code)::uuid and expires>now() returning student_id into v_student_id;
  if v_student_id is null then
    raise exception '연결 코드를 확인할 수 없습니다. 교육기관에 문의해 주세요.' using errcode = 'P0002';
  end if;
  insert into public.education_guardian_links(organization_id, student_id, guardian_user_id, relationship, status)
  values (p_organization_id, v_student_id, (select auth.uid()), p_relationship, 'pending')
  on conflict (organization_id, student_id, guardian_user_id) do update
    set relationship = excluded.relationship, status = 'pending', requested_at = now(),
        reviewed_at = null, reviewed_by = null;
  return 'pending';
end;
$$;

create or replace function private.education_claim_student(p_organization_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_student_id uuid;
begin
  if (select auth.uid()) is null
    or not coalesce(private.has_org_role(p_organization_id, array['owner','admin','manager','member']),false) then
    raise exception '모임 회원만 연결을 신청할 수 있습니다.' using errcode = '42501';
  end if;
  delete from private.edu_invites where organization_id=p_organization_id and kind='student' and code=btrim(p_code)::uuid and expires>now() returning student_id into v_student_id;
  if v_student_id is null then
    raise exception '연결 코드를 확인할 수 없습니다. 교육기관에 문의해 주세요.' using errcode = 'P0002';
  end if;
  insert into public.education_student_accounts(organization_id, student_id, user_id, status)
  values (p_organization_id, v_student_id, (select auth.uid()), 'pending')
  on conflict (organization_id, user_id) do update
    set student_id = excluded.student_id, status = 'pending', requested_at = now(),
        reviewed_at = null, reviewed_by = null;
  return 'pending';
end;
$$;

revoke all on function private.education_claim_guardian(uuid,text,text) from public, anon;
revoke all on function private.education_claim_student(uuid,text) from public, anon;
grant execute on function private.education_claim_guardian(uuid,text,text) to authenticated;
grant execute on function private.education_claim_student(uuid,text) to authenticated;

create or replace function public.education_claim_guardian(p_organization_id uuid, p_code text, p_relationship text default 'parent')
returns text language sql security definer set search_path = '' as $$
  select private.education_claim_guardian(p_organization_id,p_code,p_relationship);
$$;
create or replace function public.education_claim_student(p_organization_id uuid, p_code text)
returns text language sql security definer set search_path = '' as $$
  select private.education_claim_student(p_organization_id,p_code);
$$;
revoke all on function public.education_claim_guardian(uuid,text,text) from public, anon;
revoke all on function public.education_claim_student(uuid,text) from public, anon;
grant execute on function public.education_claim_guardian(uuid,text,text) to authenticated;
grant execute on function public.education_claim_student(uuid,text) to authenticated;

create or replace function private.education_teacher_for_class(p_organization_id uuid, p_class_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.education_classes c
    where c.organization_id = p_organization_id and c.id = p_class_id
      and c.instructor_user_id = (select auth.uid())
  ) and private.has_org_role(p_organization_id, array['owner','admin','manager','member']);
$$;

create or replace function private.education_can_view_student(p_organization_id uuid, p_student_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_org_role(p_organization_id,array['owner','admin','manager','member']) and (
private.has_org_role(p_organization_id, array['owner','admin'])
    or exists (select 1 from public.education_guardian_links g
      where g.organization_id=p_organization_id and g.student_id=p_student_id
        and g.guardian_user_id=(select auth.uid()) and g.status='approved')
    or exists (select 1 from public.education_student_accounts a
      where a.organization_id=p_organization_id and a.student_id=p_student_id
        and a.user_id=(select auth.uid()) and a.status='approved')
);
$$;
revoke all on function private.education_can_view_student,private.education_teacher_for_class from public,anon;
grant execute on function private.education_teacher_for_class(uuid,uuid) to authenticated;
grant execute on function private.education_can_view_student(uuid,uuid) to authenticated;

alter table public.education_students enable row level security;
revoke all on public.education_students from anon,public;
grant select on public.education_students to authenticated;
create policy edu_limit on public.education_students as restrictive for select to authenticated using (private.education_can_view_student(organization_id,id) or exists(select from public.education_enrollments e where e.organization_id=education_students.organization_id and e.student_id=education_students.id and e.status='enrolled' and private.education_teacher_for_class(e.organization_id,e.class_id)));
create policy edu_read on public.education_students for select to authenticated using (true);
create policy edu_edit on public.education_students as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_students as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_students as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_classes enable row level security;
revoke all on public.education_classes from anon,public;
grant select on public.education_classes to authenticated;
create policy edu_limit on public.education_classes as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or private.education_teacher_for_class(organization_id,id) or exists(select from public.education_enrollments e where e.organization_id=education_classes.organization_id and e.class_id=education_classes.id and e.status='enrolled' and private.education_can_view_student(e.organization_id,e.student_id)));
create policy edu_read on public.education_classes for select to authenticated using (true);
create policy edu_edit on public.education_classes as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_classes as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_classes as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_enrollments enable row level security;
revoke all on public.education_enrollments from anon,public;
grant select on public.education_enrollments to authenticated;
create policy edu_limit on public.education_enrollments as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (status='enrolled' and (private.education_can_view_student(organization_id,student_id) or private.education_teacher_for_class(organization_id,class_id))));
create policy edu_read on public.education_enrollments for select to authenticated using (true);
create policy edu_edit on public.education_enrollments as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_enrollments as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_enrollments as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_assignments enable row level security;
revoke all on public.education_assignments from anon,public;
grant select on public.education_assignments to authenticated;
create policy edu_limit on public.education_assignments as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or private.education_teacher_for_class(organization_id,class_id) or exists(select from public.education_enrollments e where e.organization_id=education_assignments.organization_id and e.class_id=education_assignments.class_id and e.status='enrolled' and private.education_can_view_student(e.organization_id,e.student_id)));
create policy edu_read on public.education_assignments for select to authenticated using (true);
create policy edu_edit on public.education_assignments as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_assignments as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_assignments as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_arrival_logs enable row level security;
revoke all on public.education_arrival_logs from anon,public;
grant select on public.education_arrival_logs to authenticated;
create policy edu_limit on public.education_arrival_logs as restrictive for select to authenticated using (private.education_can_view_student(organization_id,student_id));
create policy edu_read on public.education_arrival_logs for select to authenticated using (true);
create policy edu_edit on public.education_arrival_logs as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_arrival_logs as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_arrival_logs as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_fees enable row level security;
revoke all on public.education_fees from anon,public;
grant select on public.education_fees to authenticated;
create policy edu_limit on public.education_fees as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_read on public.education_fees for select to authenticated using (true);
create policy edu_edit on public.education_fees as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_fees as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_fees as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_learning_logs enable row level security;
revoke all on public.education_learning_logs from anon,public;
grant select on public.education_learning_logs to authenticated;
create policy edu_limit on public.education_learning_logs as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_read on public.education_learning_logs for select to authenticated using (true);
create policy edu_edit on public.education_learning_logs as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_learning_logs as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_learning_logs as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_consultations enable row level security;
revoke all on public.education_consultations from anon,public;
grant select on public.education_consultations to authenticated;
create policy edu_limit on public.education_consultations as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_read on public.education_consultations for select to authenticated using (true);
create policy edu_edit on public.education_consultations as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_consultations as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_consultations as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_attendance enable row level security;
revoke all on public.education_attendance from anon,public;
grant select on public.education_attendance to authenticated;
create policy edu_limit on public.education_attendance as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or exists(select from public.education_enrollments e where e.organization_id=education_attendance.organization_id and e.id=education_attendance.enrollment_id and e.status='enrolled'));
create policy edu_read on public.education_attendance for select to authenticated using (true);
create policy edu_edit on public.education_attendance as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_attendance as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_attendance as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_grades enable row level security;
revoke all on public.education_grades from anon,public;
grant select on public.education_grades to authenticated;
create policy edu_limit on public.education_grades as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or exists(select from public.education_enrollments e where e.organization_id=education_grades.organization_id and e.id=education_grades.enrollment_id and e.status='enrolled'));
create policy edu_read on public.education_grades for select to authenticated using (true);
create policy edu_edit on public.education_grades as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_grades as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_grades as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_makeups enable row level security;
revoke all on public.education_makeups from anon,public;
grant select on public.education_makeups to authenticated;
create policy edu_limit on public.education_makeups as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or exists(select from public.education_enrollments e where e.organization_id=education_makeups.organization_id and e.id=education_makeups.enrollment_id and e.status='enrolled'));
create policy edu_read on public.education_makeups for select to authenticated using (true);
create policy edu_edit on public.education_makeups as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_makeups as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_add on public.education_makeups as restrictive for insert to authenticated with check (private.has_org_role(organization_id,array['owner','admin']));
alter table public.education_submissions enable row level security;
revoke all on public.education_submissions from anon,public;
grant select on public.education_submissions to authenticated;
create policy edu_limit on public.education_submissions as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or exists(select from public.education_enrollments e where e.organization_id=education_submissions.organization_id and e.id=education_submissions.enrollment_id and e.status='enrolled'));
create policy edu_read on public.education_submissions for select to authenticated using (true);
create policy edu_edit on public.education_submissions as restrictive for update to authenticated using (private.has_org_role(organization_id,array['owner','admin'])) with check (private.has_org_role(organization_id,array['owner','admin']));
create policy edu_remove on public.education_submissions as restrictive for delete to authenticated using (private.has_org_role(organization_id,array['owner','admin']));
grant insert(organization_id,assignment_id,enrollment_id,content,submitted_at)
  on public.education_submissions to authenticated;
create policy education_student_submit_homework on public.education_submissions
  for insert to authenticated with check (
    exists (select 1 from public.education_student_accounts a
      join public.education_enrollments e on e.organization_id=a.organization_id and e.student_id=a.student_id
      join public.education_assignments x on x.organization_id=e.organization_id and x.class_id=e.class_id
      where a.organization_id=education_submissions.organization_id and a.user_id=(select auth.uid())
        and a.status='approved' and e.id=education_submissions.enrollment_id
        and e.status='enrolled' and x.id=education_submissions.assignment_id)
  );

create policy edu_add on public.education_submissions as restrictive
  for insert to authenticated with check (
    private.has_org_role(organization_id,array['owner','admin']) or (char_length(btrim(content)) between 1 and 5000 and exists (select 1 from public.education_student_accounts a
      join public.education_enrollments e on e.organization_id=a.organization_id and e.student_id=a.student_id
      join public.education_assignments x on x.organization_id=e.organization_id and x.class_id=e.class_id
      where a.organization_id=education_submissions.organization_id and a.user_id=(select auth.uid())
        and a.status='approved' and e.id=education_submissions.enrollment_id
        and e.status='enrolled' and x.id=education_submissions.assignment_id))
  );

-- Enrollment capacity is enforced in the database, including concurrent requests.
create or replace function private.education_enforce_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_capacity integer; v_active integer;
begin
  if new.status <> 'enrolled' then return new; end if;
  select c.capacity into v_capacity from public.education_classes c
    where c.organization_id=new.organization_id and c.id=new.class_id for update;
  if v_capacity is null or v_capacity < 0 then return new; end if;
  select count(*) into v_active from public.education_enrollments e
    where e.organization_id=new.organization_id and e.class_id=new.class_id
      and e.status='enrolled' and e.id is distinct from new.id;
  if v_active >= v_capacity then new.status := 'waitlisted'; end if;
  return new;
end;
$$;
drop trigger if exists education_enforce_capacity on public.education_enrollments;
create trigger education_enforce_capacity before insert or update of status,class_id
  on public.education_enrollments for each row execute function private.education_enforce_capacity();

create or replace function private.education_promote_waitlist()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_capacity integer; v_active integer; v_next uuid;
begin
  if old.status='enrolled' and (new.status <> 'enrolled' or new.class_id<>old.class_id) then
    select c.capacity into v_capacity from public.education_classes c
      where c.organization_id=old.organization_id and c.id=old.class_id for update;
    if v_capacity is not null and v_capacity > 0 then
      select count(*) into v_active from public.education_enrollments e
        where e.organization_id=old.organization_id and e.class_id=old.class_id and e.status='enrolled';
      if v_active < v_capacity then
        select e.id into v_next from public.education_enrollments e
          where e.organization_id=old.organization_id and e.class_id=old.class_id and e.status='waitlisted'
          and e.id<>old.id order by e.created_at,e.id limit 1;
        if v_next is not null then
          update public.education_enrollments set status='enrolled' where id=v_next;
        end if;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists education_promote_waitlist on public.education_enrollments;
create trigger education_promote_waitlist after update of status,class_id on public.education_enrollments
  for each row execute function private.education_promote_waitlist();

do $$ begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
                     and schemaname='public' and tablename='education_arrival_logs') then
    alter publication supabase_realtime add table public.education_arrival_logs;
  end if;
end $$;

create function private.edu_check_submission() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.education_enrollments e join public.education_assignments a on a.organization_id=e.organization_id and a.class_id=e.class_id
 where e.organization_id=new.organization_id and e.id=new.enrollment_id and a.id=new.assignment_id) then raise exception '과제와 수업을 확인해 주세요.'; end if;
 if not coalesce(private.has_org_role(new.organization_id,array['owner','admin']),false) then new.submitted_at=now(); new.created_at=now(); end if;
 return new;
end $$;
create trigger edu_check_submission before insert or update on public.education_submissions for each row execute function private.edu_check_submission();
commit;
