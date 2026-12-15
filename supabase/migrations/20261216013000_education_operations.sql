alter table public.education_classes add column allow_requests boolean not null default false;
create table private.edu_rates(org uuid, student uuid, amount bigint not null check(amount between 0 and 999999999), primary key(org,student),foreign key(org,student) references public.education_students(organization_id,id) on delete cascade);
revoke all on private.edu_rates from public,anon,authenticated;
create table private.edu_passes(
 org uuid, student uuid, actor uuid references auth.users on delete cascade, token uuid unique default gen_random_uuid(), expires timestamptz default now()+interval '2 minutes',
 primary key(org,student,actor), foreign key(org,student) references public.education_students(organization_id,id) on delete cascade);
revoke all on private.edu_passes from public,anon,authenticated;
create function public.edu_action(o uuid,op text,subject uuid default null,target uuid default null,val text default null,day date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); admin boolean:=coalesce(private.has_org_role(o,array['owner','admin']),false);
 today date:=(now() at time zone 'Asia/Seoul')::date;
 child uuid; token_id uuid; n int; data jsonb; guardian boolean;
begin
 if me is null or not coalesce(private.has_org_role(o,array['owner','admin','manager','member']),false) then raise insufficient_privilege;end if;
 if admin and private.edu_enabled(o,'edu_fees') and op in ('rate','rates') then
  if op='rate' then insert into private.edu_rates(org,student,amount) values(o,subject,val::bigint) on conflict(org,student) do update set amount=excluded.amount;end if;
  return coalesce((select jsonb_object_agg(student,amount) from private.edu_rates where org=o),'{}'::jsonb);
 end if;
 if admin and op='bill' and private.edu_enabled(o,'edu_fees') and private.edu_enabled(o,'edu_students') then
  insert into public.education_fees(organization_id,student_id,billing_month,amount,paid_amount)
  select o,s.id,date_trunc('month',today)::date,r.amount,0 from public.education_students s join private.edu_rates r on r.org=o and r.student=s.id
  where s.organization_id=o and s.active and r.amount>0 and exists(select from public.education_enrollments e where e.organization_id=o and e.student_id=s.id and e.status='enrolled')
  on conflict(organization_id,student_id,billing_month) do nothing;
  get diagnostics n=row_count;return to_jsonb(n);
 end if;
 if admin and op='scan' and private.edu_enabled(o,'edu_arrivals') and val in ('arrival','departure') then
  delete from private.edu_passes where org=o and token=target and expires>clock_timestamp() and exists(select from public.education_student_accounts a join public.organization_memberships m on m.organization_id=a.organization_id and m.user_id=a.user_id where a.organization_id=o and a.student_id=student and a.user_id=actor and a.status='approved' and m.status='active') returning student into child;
  if child is null or not exists(select from public.education_students where id=child and organization_id=o and active) or not private.edu_enabled(o,'edu_portal') then raise insufficient_privilege;end if;
  insert into public.education_arrival_logs(organization_id,student_id,event_type) values(o,child,val);
  return to_jsonb(val);
 end if;
 if not coalesce(private.edu_enabled(o,'edu_portal'),false) then raise insufficient_privilege;end if;
 if op='mark' and private.edu_enabled(o,'edu_courses') and day<=today and val in ('present','late','absent','early_leave') and exists(select from public.education_enrollments e where e.organization_id=o and e.id=target and e.status='enrolled' and private.education_teacher_for_class(o,e.class_id) and not exists(select from public.education_breaks b where b.organization_id=o and b.class_id=e.class_id and b.status='closed' and b.lesson_date=day)) then
  insert into public.education_attendance(organization_id,enrollment_id,lesson_date,status) values(o,target,day,val)
  on conflict(organization_id,enrollment_id,lesson_date) do update set status=excluded.status;
  return to_jsonb(val);
 end if;
 if not exists(select from public.education_students where organization_id=o and id=subject and active) then raise insufficient_privilege;end if;
 if op='pass' and private.edu_enabled(o,'edu_arrivals') and exists(select from public.education_student_accounts where user_id=me and organization_id=o and student_id=subject and status='approved') then
  insert into private.edu_passes(org,student,actor) values(o,subject,me) on conflict(org,student,actor) do update set token=excluded.token,expires=excluded.expires returning token into token_id;
  return to_jsonb(token_id);
 end if;
 select exists(select from public.education_guardian_links where guardian_user_id=me and organization_id=o and student_id=subject and status='approved') into guardian;
 if guardian and private.edu_enabled(o,'edu_courses') and private.edu_enabled(o,'edu_students') then
  if op='catalog' then
   select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'status',e.status,'open',c.allow_requests) order by c.title) into data from public.education_classes c left join public.education_enrollments e on e.organization_id=o and e.class_id=c.id and e.student_id=subject
   where c.organization_id=o and (c.allow_requests or e.status in ('pending','waitlisted'));
   return coalesce(data,'[]'::jsonb);
  elsif op='request' and exists(select from public.education_classes where organization_id=o and id=target and allow_requests) then
   insert into public.education_enrollments(organization_id,student_id,class_id,status) values(o,subject,target,'pending')
   on conflict(organization_id,student_id,class_id) do update set status='pending' where education_enrollments.status='cancelled';
   if found then return '"pending"'::jsonb;end if;
  elsif op='cancel' then
   update public.education_enrollments set status='cancelled' where organization_id=o and student_id=subject and class_id=target and status in ('pending','waitlisted');
   if found then return '"cancelled"'::jsonb;end if;
  end if;
 end if;
 raise insufficient_privilege;
end $$;
revoke all on function public.edu_action from public,anon;
grant execute on function public.edu_action to authenticated;