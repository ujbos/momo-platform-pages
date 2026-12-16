import test from "node:test";
import assert from "node:assert/strict";
import {templates,templateOf,packRecord,unpackRecord,actionCatalog,resolveAction,parseAction,scheduleWindow} from "../modules/assistant-actions.mjs";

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
