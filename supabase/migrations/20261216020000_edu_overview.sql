create function public.edu_overview(o uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not coalesce(private.has_org_role(o,array['owner','admin']),false) then raise insufficient_privilege; end if;
 return jsonb_build_object(
  'letters',(select jsonb_build_object('count',count(*)) from public.education_letters where organization_id=o),
  'breaks',(select jsonb_build_object('count',count(*)) from public.education_breaks where organization_id=o),
  'students',(select jsonb_build_object('count',count(*),'groups',count(distinct nullif(grade,''))) from public.education_students where organization_id=o),
  'classes',(select jsonb_build_object('count',count(*)) from public.education_classes where organization_id=o),
  'enrollments',(select jsonb_build_object('count',count(*),'pending',count(*) filter(where status='pending'),'enrolled',count(*) filter(where status='enrolled'),'waiting',count(*) filter(where status='waitlisted')) from public.education_enrollments where organization_id=o),
  'attendance',(select jsonb_build_object('count',count(*)) from public.education_attendance where organization_id=o),
  'fees',(select jsonb_build_object('count',count(*),'balance',coalesce(sum(amount-paid_amount),0)) from public.education_fees where organization_id=o),
  'assignments',(select jsonb_build_object('count',count(*)) from public.education_assignments where organization_id=o),
  'arrival_logs',(select jsonb_build_object('count',count(*)) from public.education_arrival_logs where organization_id=o),
  'learning_logs',(select jsonb_build_object('count',count(*)) from public.education_learning_logs where organization_id=o),
  'grades',(select jsonb_build_object('count',count(*)) from public.education_grades where organization_id=o),
  'consultations',(select jsonb_build_object('count',count(*),'pending',count(*) filter(where status='pending')) from public.education_consultations where organization_id=o),
  'makeups',(select jsonb_build_object('count',count(*)) from public.education_makeups where organization_id=o),
  'submissions',(select jsonb_build_object('count',count(*)) from public.education_submissions where organization_id=o));
end $$;
revoke all on function public.edu_overview from public,anon;
grant execute on function public.edu_overview to authenticated;