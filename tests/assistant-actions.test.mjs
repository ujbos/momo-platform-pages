import test from "node:test";
import assert from "node:assert/strict";
import {templates,templateOf,packRecord,unpackRecord,actionCatalog,resolveAction,parseAction,scheduleWindow,periodBounds,attendanceText,duesPersonal} from "../modules/assistant-actions.mjs";

for(const t of templates)test(t.name+" 입력과 수정",()=>{
 const key="custom_"+t.id+"0".repeat(24);
 assert.equal(templateOf(key),t);
 const values=t.fields.map((_,i)=>i<t.numbers?"2":t.choices&&i===2?t.choices[1]:"입력 · 내용");
 const memo="첫 줄\n둘째 줄";
 assert.deepEqual(unpackRecord(t,packRecord(t,values,memo)),{values,memo});
 assert.equal(unpackRecord(t,"기존 자유 입력").memo,"기존 자유 입력");
});
test("축구 무득점과 입력값 검증",()=>{
 assert.match(packRecord(templates[0],["0","0",""],""),/득점 · 0/);
 assert.throws(()=>packRecord(templates[0],["-1","2",""],""));
 assert.throws(()=>packRecord(templates[1],["0","담당","준비 전"],""));
 assert.throws(()=>packRecord(templates[3],["1.5","",""],""));
});
test("등록된 읽기 명령만 허용",()=>{
 for(const action of actionCatalog){
  assert.equal(action.mode,"read");
  assert.equal(resolveAction(parseAction(action.label+" 알려줘")),action);
 }
 for(const command of [{id:"schedule.today",version:1,org:"other"},{id:"notifications.unread",version:1,user:"other"},{id:"schedule.delete",version:1},{id:"schedule.today",version:2},null]){
  assert.equal(resolveAction(command),null);
 }
 for(const q of ["내일 일정 삭제","다음 주 일정","오늘 일정 등록","알림 읽음 처리"])assert.equal(parseAction(q),null);
});
test("한국 날짜의 자정, 연도 및 주 경계",()=>{
 const now=new Date("2026-12-31T15:05:00Z");
 assert.deepEqual(scheduleWindow("schedule.today",now),["2027-01-01","2027-01-01"]);
 assert.deepEqual(scheduleWindow("schedule.tomorrow",now),["2027-01-02","2027-01-02"]);
 assert.deepEqual(scheduleWindow("schedule.week",now),["2026-12-28","2027-01-03"]);
 assert.deepEqual(scheduleWindow("schedule.next",now),["2027-01-01",null]);
});

test("개인과 전체 출석, 기간 구별",()=>{
 for(const [q,id] of [["내 출석 횟수","attendance.mineYear"],["이번달 내 출석률","attendance.mineMonth"],["전체 출석률","attendance.period"],["회원이 몇명이야?","members.count"],["이번달 수입","finance.month"],["올해 지출","finance.year"],["내 회비 납부 현황","dues.mine"],["현재 잔고","finance.balance"]])assert.equal(parseAction(q)?.id,id,q);
 for(const q of ["김도형 출석횟수","작년 회비","홍길동 회비","회비 내역 삭제","지난달 재정"])assert.equal(parseAction(q),null);
 assert.deepEqual(periodBounds("finance.month","2026-12-16"),["2026-12-01","2026-12-16"]);
 assert.deepEqual(periodBounds("attendance.mineYear","2026-12-16"),["2026-01-01","2026-12-16"]);
});
test("미기록 행사는 출석 분모에서 제외",()=>{
 assert.match(attendanceText([{event_id:1,is_present:true},{event_id:2,is_present:false}],3,true),/50%/);
 assert.doesNotMatch(attendanceText([],5,false),/0%/);
 assert.match(attendanceText([{event_id:1,is_present:false}],1,true),/0%/);
});
test("월납을 미납으로 단정하지 않음",()=>{
 assert.equal(duesPersonal({payment_plan:"monthly"},null,3),"3월 월납 · 납부 표시 없음");
 assert.match(duesPersonal({}, {payment_plan:"monthly",monthly_paid:{"3":true}},3),/납부 확인/);
 assert.match(duesPersonal({}, {payment_plan:"annual",annual_paid:true},3),/완납 확인/);
 assert.match(duesPersonal({payment_plan:"exempt"},null,3),/제외/);
});
