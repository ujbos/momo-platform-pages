alter table public.education_consultations add column requested_by uuid references auth.users(id) on delete set null;
create function public.edu_family_details(org uuid, child uuid, requested timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare records boolean; courses boolean; result jsonb;
begin
 if not exists(select from public.education_guardian_links g where g.organization_id=org and g.student_id=child and g.guardian_user_id=auth.uid() and g.status='approved'
 and private.edu_enabled(org,'edu_portal') and private.edu_enabled(org,'edu_students')) then raise insufficient_privilege; end if;
 records:=private.edu_enabled(org,'edu_records');
 courses:=private.edu_enabled(org,'edu_courses');
 if requested is not null then
  if records is not true or requested<=now() or requested>now()+interval '90 days' or date_trunc('minute',requested)<>requested then raise exception '예약 일시를 확인하세요.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(org::text,0));
  if exists(select from public.education_consultations where organization_id=org and status in ('pending','confirmed') and (appointment_at=requested or (student_id=child and status='pending' and appointment_at>now()))) then raise exception '기존 신청 또는 예약 시간을 확인하세요.';end if;
  insert into public.education_consultations(organization_id,student_id,appointment_at,content,status,requested_by) values(org,child,requested,'보호자 상담 신청','pending',auth.uid());
 end if;
 select jsonb_build_object(
 'records',records,
 'appointments',case when records then (select jsonb_agg(jsonb_build_object('at',appointment_at,'state',status) order by appointment_at desc) from public.education_consultations where organization_id=org and student_id=child and requested_by=auth.uid()) end,
 'fees',case when private.edu_enabled(org,'edu_fees') then (select jsonb_agg(jsonb_build_object('month',billing_month,'remaining',amount-paid_amount) order by billing_month desc) from public.education_fees where organization_id=org and student_id=child and amount>paid_amount and billing_month<=(now() at time zone 'Asia/Seoul')::date) end,
 'attendance',case when courses then (select jsonb_object_agg(status,n) from (select a.status,count(*) n from public.education_attendance a join public.education_enrollments e on e.id=a.enrollment_id and e.organization_id=a.organization_id where e.organization_id=org and e.student_id=child and a.lesson_date between (now() at time zone 'Asia/Seoul')::date-29 and (now() at time zone 'Asia/Seoul')::date group by a.status) t) end,
 'grades',case when records and courses then (select jsonb_agg(t) from (select g.title,g.score,g.max_score from public.education_grades g join public.education_enrollments e on e.organization_id=g.organization_id and e.id=g.enrollment_id where e.organization_id=org and e.student_id=child order by g.created_at desc limit 5)t) end
 ) into result;
 return result;
end $$;
revoke all on function public.edu_family_details from public,anon;
grant execute on function public.edu_family_details to authenticated;