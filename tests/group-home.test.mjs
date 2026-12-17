import {test} from "node:test";
import assert from "node:assert/strict";
import {dailyReader,suggested} from "../modules/group-home.mjs";
import {moduleInfo} from "../modules/registry.mjs";

function fake(rows){
 const calls=[];
 return {calls,rpc(name,args){calls.push([name,args]);return Promise.resolve({data:rows[name]});},
 from(table){
  const filters={};calls.push([table,filters]);
  const chain={select(){return chain},eq(k,v){filters[k]=v;return chain},order(){return chain},in(){return chain},limit(){return chain},maybeSingle(){return chain},
    then(ok,fail){return Promise.resolve(typeof rows[table]==="function"?rows[table](filters):rows[table]).then(ok,fail)}};
  return chain;
 }};
}
test("모임 유형 8개 추천 항목이 모두 실제 모듈에 연결",()=>{
 for(const type of ["sports","alumni","volunteer","company","religious","school","social","other"]){
  const keys=suggested(type);assert.ok(keys.length);
  assert.equal(keys.length,new Set(keys).size);
  for(const k of keys)assert.ok(moduleInfo[k],k);
 }
});
test("오늘 일정, 고정 공지와 모임 범위",async()=>{
 const db=fake({organization_schedules:{data:[{title:"친선전",event_time:"09:30:00"}],count:2},organization_notices:{data:[{title:"회칙",is_pinned:true}]}});
 const read=dailyReader(db,"a","viewer",false,"2026-12-17");
 assert.equal(await read("schedule"),"09:30 친선전 외 1건");
 assert.equal(await read("notices"),"고정 · 회칙");
 assert.equal(db.calls[0][1].event_date,"2026-12-17");
 assert.ok(db.calls.every(([,q])=>q.organization_id==="a"));
});
test("일반회원은 본인만 조회하고 계정 조회는 한 번만 사용",async()=>{
 const db=fake({organization_people:{data:[{id:7,payment_plan:"monthly"}]},organization_dues:{data:{monthly_paid:{12:true}}},attendance_events:{data:[{id:1}],count:1},attendance_records:{count:1}});
 const read=dailyReader(db,"a","viewer",false,"2026-12-17");
 const [d,a]=await Promise.all([read("dues"),read("attendance")]);
 assert.match(d,/납부 확인/);assert.match(a,/참석 1회/);
 assert.equal(db.calls.filter(([k])=>k==="organization_people").length,1);
 assert.equal(db.calls[0][1].linked_user_id,"viewer");
 for(const [key,q] of db.calls)if(["organization_dues","attendance_records"].includes(key))assert.equal(q.person_id,7);
});
test("연결 누락 및 중복 상태에서 다른 회원 정보 조회 차단",async()=>{
 for(const data of [[],[{id:1},{id:2}]]){
  const db=fake({organization_people:{data}});
  assert.match(await dailyReader(db,"a","v",false,"2026-12-17")("dues"),/연결/);
  assert.equal(db.calls.length,1);
 }
});
test("관리자 회비는 집계만 사용",async()=>{
 const db=fake({momo_totals:{dues:{annual:3,paid:2,monthly:4,checked:1}}});
 assert.match(await dailyReader(db,"a","v",true,"2026-12-17")("dues"),/2\/3명 · 12월 월납 1\/4명/);
 assert.deepEqual(db.calls,[["momo_totals",{org:"a"}]]);
});
test("조회 실패를 일정 없음으로 표시하지 않음",async()=>{
 const read=dailyReader(fake({organization_schedules:{error:new Error("failed")}}),"a","v",true,"2026-12-17");
 await assert.rejects(read("schedule"));
});
