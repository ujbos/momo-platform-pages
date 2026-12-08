begin;

alter table public.organization_schedules
  add column attendance_survey_enabled boolean not null default false,
  add column attendance_survey_deadline date,
  add constraint schedules_survey_deadline_check
    check (attendance_survey_deadline is null or attendance_survey_deadline <= event_date),
  add constraint schedules_organization_id_key unique (organization_id, id);

create table public.schedule_attendance_responses (
  organization_id uuid not null,
  schedule_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  response text not null check (response in ('yes', 'no', 'maybe')),
  updated_at timestamptz not null default now(),
  primary key (organization_id, schedule_id, user_id),
  foreign key (organization_id, schedule_id)
    references public.organization_schedules (organization_id, id) on delete cascade
);

create index schedule_attendance_responses_user_idx
  on public.schedule_attendance_responses(user_id);

alter table public.schedule_attendance_responses enable row level security;
revoke all on public.schedule_attendance_responses from anon, authenticated;
grant select, insert, update on public.schedule_attendance_responses to authenticated;

create policy schedule_attendance_read on public.schedule_attendance_responses
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_memberships m
      where m.organization_id = schedule_attendance_responses.organization_id
        and m.user_id = (select auth.uid()) and m.status = 'active'
        and (schedule_attendance_responses.user_id = (select auth.uid())
          or m.role in ('owner', 'admin', 'manager'))
    )
  );

create policy schedule_attendance_answer on public.schedule_attendance_responses
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.organization_schedules s
      where s.id = schedule_attendance_responses.schedule_id
        and s.organization_id = schedule_attendance_responses.organization_id
        and s.attendance_survey_enabled
        and coalesce(s.attendance_survey_deadline, s.event_date) >=
          (statement_timestamp() at time zone 'Asia/Seoul')::date
    )
  );

create policy schedule_attendance_edit_answer on public.schedule_attendance_responses
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.organization_schedules s
      where s.id = schedule_attendance_responses.schedule_id
        and s.organization_id = schedule_attendance_responses.organization_id
        and s.attendance_survey_enabled
        and coalesce(s.attendance_survey_deadline, s.event_date) >=
          (statement_timestamp() at time zone 'Asia/Seoul')::date
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.organization_schedules s
      where s.id = schedule_attendance_responses.schedule_id
        and s.organization_id = schedule_attendance_responses.organization_id
        and s.attendance_survey_enabled
        and coalesce(s.attendance_survey_deadline, s.event_date) >=
          (statement_timestamp() at time zone 'Asia/Seoul')::date
    )
  );

commit;
