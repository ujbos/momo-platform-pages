import test from "node:test";
import assert from "node:assert/strict";
import {standings,stats,cohorts,gearTotals,periodOf} from "../modules/club.mjs";
import {clubModules,moduleInfo} from "../modules/registry.mjs";
test("8개 모듈 설정 등록",()=>{
 assert.equal(Object.keys(clubModules).length,8);
 for(const key in clubModules)assert.ok(moduleInfo[key]);
});
test("승점과 동일 팀 표기 병합",()=>{
 const t=standings([{title:"A",extra:"B",score_a:1,score_b:0},{title:"a",extra:"C",score_a:1,score_b:1}]);
 assert.equal(t.length,3);assert.equal(t[0].points,4);assert.equal(t[0].gf,2);assert.equal(t[2].name,"B");
});
test("무승부 공동 순위",()=>{
 assert.deepEqual(standings([{title:"A",extra:"B",score_a:0,score_b:0}]).map(t=>t.rank),[1,1]);
});
test("득실차와 다득점 적용",()=>{
 const r=standings([{title:"A",extra:"B",score_a:1,score_b:0},{title:"C",extra:"D",score_a:3,score_b:2}]);
 assert.equal(r[0].name,"C");
});
test("기수 숫자 정렬 및 누락",()=>assert.deepEqual(cohorts([{graduation_cohort:10},{},{graduation_cohort:2}]).map(x=>x[0]),[2,10,null]));
test("회원 ID별 출전 합산",()=>{
 const m={person_id:"x",score_a:1,score_b:2};
 assert.deepEqual(stats([m,m,{...m,person_id:"y"}])[0],{id:"x",games:2,goals:2,assists:4});
});
test("반납 완료 제외 및 연체",()=>{
 const t=gearTotals([{id:1},{id:2}],[{gear_id:1,due_day:"2026-12-10"},{gear_id:2,returned_on:"2026-12-15"}],"2026-12-17");
 assert.deepEqual([t.available,t.late,t.out],[1,1,1]);
});
test("여행명과 근무 월별 분류",()=>{
 const r={title:"제주 여행",day:"2026-12-20"};
 assert.equal(periodOf("trips",r),r.title);assert.equal(periodOf("shifts",r),"2026-12");
});