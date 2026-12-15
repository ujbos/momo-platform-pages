create function private.edu_resize_class() returns trigger
language plpgsql security definer set search_path='' as $$
declare occupied integer;
begin
 select count(*) into occupied from public.education_enrollments
 where organization_id=new.organization_id and class_id=new.id and status='enrolled';
 if new.capacity < occupied then
  raise exception '현재 등록 인원은 %명입니다. 정원을 %명 이상으로 입력하세요.',occupied,occupied using errcode='23514';
 end if;
 if old.capacity is not null and (new.capacity is null or new.capacity>old.capacity) then
  with next_up as (
   select id from public.education_enrollments
   where organization_id=new.organization_id and class_id=new.id and status='waitlisted'
   order by created_at,id limit (new.capacity-occupied) for update
  )
  update public.education_enrollments e set status='enrolled' from next_up w
  where e.id=w.id and e.organization_id=new.organization_id and e.class_id=new.id and e.status='waitlisted';
 end if;
 return new;
end $$;
revoke all on function private.edu_resize_class() from public,anon,authenticated;
create trigger edu_resize_class after update of capacity on public.education_classes
for each row when (old.capacity is distinct from new.capacity) execute function private.edu_resize_class();