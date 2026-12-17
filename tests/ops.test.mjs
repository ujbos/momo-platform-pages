import {test} from "node:test";
import assert from "node:assert/strict";
import {matchMenu,workIntent,speechText,proposal,summaryTasks,comparison,monthWindow,scheduleDatePlan,toolsMenu} from "../modules/ops.mjs";
import {draftFields} from "../modules/assistant-actions.mjs";
import {moduleRegistry} from "../modules/registry.mjs";
test("모든 기본 모듈 이름 및 생활 표현 검색",()=>{
 const list=moduleRegistry.map(m=>({key:m.key,label:m.name}));
 for(const m of list)assert.ok(matchMenu(m.label,list).some(r=>r.key===m.key));
 assert.equal(matchMenu("장비 빌리려면 어디로 가요?",list)[0].key,"gear");
 assert.equal(matchMenu("연차 신청",list)[0].key,"shifts");
});
test("도우미 메뉴와 변경 거절",()=>{
 for(const [k,v] of Object.entries(toolsMenu))assert.equal(workIntent(v),k);
 assert.equal(workIntent("할 일 등록 취소"),null);
});
test("음성 시간 및 날짜 변환",()=>{
 const f=draftFields(speechText("내일 오후 3시 반 축구 일정 잡아줘"),"2026-12-31");
 assert.deepEqual([f.date,f.time,f.title],["2027-01-01","15:30","축구"]);
 assert.match(speechText("오전 12시"),/00:00/);
});
test("외부 제안은 지정 필드와 올바른 날짜만",()=>{
 const x={version:1,kind:"task",date:"2027-01-03",title:"준비"};
 assert.equal(proposal(JSON.stringify(x)).title,"준비");
 for(const y of [{kind:"delete"},{date:"2027-02-29"},{org:"other"},{version:2},{autoSave:true},{user:"other"},{title:" "}])assert.throws(()=>proposal(JSON.stringify({...x,...y})));
});
test("월말 반복일과 윤년",()=>assert.deepEqual(scheduleDatePlan("2028-01-31","monthly","2028-03-31"),["2028-01-31","2028-02-29","2028-03-31"]));
test("격주 및 52건 초과 차단",()=>{
 assert.equal(scheduleDatePlan("2026-12-01","biweekly","2026-12-31").length,3);
 assert.throws(()=>scheduleDatePlan("2026-12-01","weekly","2028-03-31"));
});
test("연도 경계와 월별 일정 비교",()=>{
 assert.equal(monthWindow("2027-01-01")[0],"2026-12-01");
 assert.match(comparison("일정",[{day:"2026-12-23"},{day:"2027-01-04"}],"day","2027-01-07"),/1건 증가/);
});
test("완료를 제외하고 오늘 마감은 연체에서 제외",()=>{
 const rows=[{completed:true},{due_date:"2026-12-17"},{due_date:"2026-12-16",assignee_user_id:"x"}];
 assert.match(summaryTasks(rows,"2026-12-17"),/진행 중 2건 · 기한 경과 1건 · 담당자 없음 1건/);
});