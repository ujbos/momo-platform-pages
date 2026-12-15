do $$
declare old_rule text;
begin
 select pg_get_expr(conbin,conrelid) into strict old_rule from pg_constraint where conrelid='public.organization_modules'::regclass and conname='organization_modules_module_key_check';
 execute format('alter table public.organization_modules drop constraint organization_modules_module_key_check, add constraint organization_modules_module_key_check check ((%s) or module_key in (''edu_students'',''edu_courses'',''edu_homework'',''edu_arrivals'',''edu_fees'',''edu_records'',''edu_portal''))',old_rule);
end $$;
create function private.edu_enabled(o uuid,k text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select m.enabled from public.organization_modules m where m.organization_id=o and m.module_key=k),
 exists(select from public.organizations where id=o and organization_type='school'))
 and private.has_org_role(o,array['owner','admin','manager','member']);
$$;
revoke all on function private.edu_enabled from public,anon;
grant execute on function private.edu_enabled to authenticated;
alter policy education_admin_only on public.education_students with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_students'));
create policy market_read on public.education_students as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_students')));
alter policy education_admin_only on public.education_classes with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_courses'));
create policy market_read on public.education_classes as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_courses')));
alter policy education_admin_only on public.education_enrollments with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_courses'));
create policy market_read on public.education_enrollments as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_courses')));
alter policy education_admin_only on public.education_attendance with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_courses'));
create policy market_read on public.education_attendance as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_courses')));
alter policy education_admin_only on public.education_makeups with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_courses'));
create policy market_read on public.education_makeups as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_courses')));
alter policy education_admin_only on public.education_assignments with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_homework'));
create policy market_read on public.education_assignments as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_homework')));
alter policy education_admin_only on public.education_submissions with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_homework'));
create policy market_read on public.education_submissions as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_homework')));
create policy market_submit on public.education_submissions as restrictive for insert to authenticated with check (private.edu_enabled(organization_id,'edu_homework') and (private.has_org_role(organization_id,array['owner','admin']) or private.edu_enabled(organization_id,'edu_portal')));
alter policy education_admin_only on public.education_arrival_logs with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_arrivals'));
create policy market_read on public.education_arrival_logs as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_arrivals')));
alter policy education_admin_only on public.education_fees with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_fees'));
create policy market_read on public.education_fees as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_fees')));
alter policy education_admin_only on public.education_learning_logs with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_records'));
create policy market_read on public.education_learning_logs as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_records')));
alter policy education_admin_only on public.education_grades with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_records'));
create policy market_read on public.education_grades as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_records')));
alter policy education_admin_only on public.education_consultations with check (private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_records'));
create policy market_read on public.education_consultations as restrictive for select to authenticated using (private.has_org_role(organization_id,array['owner','admin']) or (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_records')));

