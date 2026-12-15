const {PGlite}=require('@electric-sql/pglite'), assert=require('node:assert/strict')
const db=new PGlite(), id=n=>"'00000000-0000-4000-8000-"+String(n).padStart(12,'0')+"'"
const q=async sql=>(await db.query(sql)).rows, run=sql=>db.exec(sql)
const user=n=>run("set role authenticated; set app.viewer="+id(n))
async function main(){
await run(`create role authenticated; create role anon; create schema private; create schema auth;
grant usage on schema private,auth to authenticated;
create function auth.uid() returns uuid language sql as $$select current_setting('app.viewer')::uuid$$;
create function private.has_org_role(uuid,text[]) returns boolean language sql as $$select $1=${id(1)} and (case auth.uid() when ${id(2)} then 'admin' else 'member' end)=any($2)$$;
create table auth.users(id uuid primary key);insert into auth.users values ${[2,3,4,5,6].map(n=>'('+id(n)+')')};
create table organizations(id uuid primary key);insert into organizations values(${id(1)});`)
for(const t of 'students classes enrollments assignments attendance grades fees learning_logs consultations makeups submissions arrival_logs'.split(' ')){
await run(`create table education_${t}(id uuid primary key default gen_random_uuid(),organization_id uuid,student_id uuid,class_id uuid,enrollment_id uuid,assignment_id uuid,status text,capacity int,content text,submitted_at timestamptz,full_name text,created_at timestamptz default now(),unique(organization_id,id));`)
}
await run(require('fs').readFileSync('supabase/migrations/20261215100000_education_guardianship_and_privacy.sql','utf8'))
const [o,a,b,c,d,e,x]=[1,10,11,12,13,14,15].map(id)
await run(`insert into education_students(id,organization_id,full_name) values(${a},${o},'가상하늘'),(${b},${o},'가상바다');
insert into education_classes(id,organization_id,instructor_user_id,capacity) values(${c},${o},${id(5)},1),(${d},${o},null,5);
insert into education_enrollments(id,organization_id,student_id,class_id,status) values(${e},${o},${a},${c},'enrolled'),(gen_random_uuid(),${o},${b},${c},'enrolled'),(gen_random_uuid(),${o},${a},${d},'enrolled');
insert into education_assignments(id,organization_id,class_id) values(${x},${o},${c}),(gen_random_uuid(),${o},${d});`)
const count=async(t,n)=>assert.equal((await q('select * from education_'+t)).length,n,t)
for(const [k,n,t] of [['guardian',3,'guardian_links'],['student',4,'student_accounts']]){
await user(2)
const token=(await q(`select edu_issue(${o},${a},'${k}') token`))[0].token
await user(n)
const claim=`select education_claim_${k}(${o},'${token}')`
await q(claim);await assert.rejects(q(claim));await count('students',0)
await user(2);await q("update education_"+t+" set status='approved'")
await user(n);await count('students',1);await count('classes',2)
}
const submit=`insert into education_submissions(organization_id,enrollment_id,assignment_id,content) values(${o},${e},${x},'가상 답안')`
await q(submit);await user(3);await assert.rejects(q(submit))
await user(5);for(const t of ['classes','students','assignments','enrollments','submissions'])await count(t,1)
await user(6);await count('students',0);await count('submissions',0)
await run('reset role')
assert.equal((await q('select status from education_enrollments where student_id='+b))[0].status,'waitlisted')
await q("update education_enrollments set status='cancelled' where id="+e)
assert.equal((await q('select status from education_enrollments where student_id='+b))[0].status,'enrolled')
await q("update education_guardian_links set status='revoked'");await user(3);await count('students',0)
console.log('PASS education fixture')
}
main().catch(e=>{console.error(e.message,e.position,e.where);process.exitCode=1})
