begin;
do $$
declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();g uuid:=gen_random_uuid();u uuid:=gen_random_uuid();s uuid:=gen_random_uuid();c uuid:=gen_random_uuid();l uuid;
begin
insert into auth.users(id) values(a),(g),(u);
insert into organizations(id,name,slug,organization_type) values(o,'가상알림검사','qa-'||o,'school');
insert into organization_memberships(organization_id,user_id,role,status) values(o,a,'owner','active'),(o,g,'member','active'),(o,u,'member','active');
insert into education_students(id,organization_id,full_name) values(s,o,'가상학생');
insert into education_classes(id,organization_id,title) values(c,o,'가상수업');
insert into education_enrollments(organization_id,class_id,student_id,status) values(o,c,s,'enrolled');
insert into education_guardian_links(organization_id,student_id,guardian_user_id,status) values(o,s,g,'approved');
set local role authenticated;
perform set_config('request.jwt.claim.sub',a::text,true);
insert into education_letters(organization_id,student_id,title,content) values(o,s,'가상','공지') returning id into l;
insert into education_breaks(organization_id,class_id,lesson_date,status) values(o,c,current_date,'closed');
perform set_config('request.jwt.claim.sub',u::text,true);
if exists(select from education_letters where id=l) or exists(select from education_breaks where class_id=c) then raise exception 'leak';end if;
begin insert into education_receipts(letter_id) values(l);raise exception 'unauthorized';exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claim.sub',g::text,true);
if not exists(select from education_breaks where class_id=c) then raise exception 'missing';end if;
insert into education_receipts(letter_id) values(l);
perform set_config('request.jwt.claim.sub',a::text,true);
if not exists(select from education_receipts where letter_id=l) then raise exception 'receipt';end if;
end $$;
rollback;