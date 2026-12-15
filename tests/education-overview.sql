begin;
do $$
declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();u uuid:=gen_random_uuid();s uuid:=gen_random_uuid();r jsonb;
begin
insert into auth.users(id) values(a),(u);
insert into organizations(id,name,slug,organization_type) values(o,'가상요약검사','qa-'||o,'school');
insert into organization_memberships(organization_id,user_id,role,status) values(o,a,'owner','active'),(o,u,'member','active');
insert into education_students(id,organization_id,full_name,grade) values(s,o,'가상학생','가상학급');
insert into education_fees(organization_id,student_id,billing_month,amount,paid_amount) values(o,s,'2026-12-01',50000,30000);
set local role authenticated;
perform set_config('request.jwt.claim.sub',a::text,true);
r:=edu_overview(o);
if r#>>'{students,groups}' is distinct from '1' or r#>>'{fees,balance}' is distinct from '20000' or r::text like '%가상%' then raise exception 'summary';end if;
perform set_config('request.jwt.claim.sub',u::text,true);
begin perform edu_overview(o);raise exception 'leak';exception when insufficient_privilege then null;end;
end $$;
rollback;