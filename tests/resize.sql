begin;
do $$
declare o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
begin
insert into organizations(id,name,slug,organization_type,is_public) values(o,'가상정원검사','qa-'||o,'school',false);
insert into education_classes(id,organization_id,title,capacity) values(c,o,'가상',1);
for i in 1..5 loop
 with s as (insert into education_students(organization_id,full_name) values(o,'가상'||i) returning id)
 insert into education_enrollments(organization_id,class_id,student_id,status,created_at) select o,c,id,'enrolled',now()+make_interval(secs=>i) from s;
end loop;
update education_classes set capacity=3 where id=c;
if (select array_agg(s.full_name order by s.full_name) from education_enrollments e join education_students s on e.student_id=s.id where e.class_id=c and e.status='enrolled') is distinct from array['가상1','가상2','가상3'] then raise exception 'ordering';end if;
begin
update education_classes set capacity=2 where id=c;
raise exception 'shrink failed';
exception when check_violation then null;end;
update education_classes set capacity=null where id=c;
if (select count(*) from education_enrollments where class_id=c and status='enrolled')<>5 then raise exception 'unlimited';end if;
end $$;
rollback;