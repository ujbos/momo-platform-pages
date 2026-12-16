import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {moduleRegistry,educationModules} from "../modules/registry.mjs";
import {calculateFinanceBalance,duesSnapshot,sumWon,eventSnapshot,summarizeAttendancePeriod} from "../modules/reports.mjs";
import {loadPagedRows,readMessage,withListTimeout,recentWithoutPins} from "../modules/reads.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("모듈 키 중복과 진입 경로 누락 검사",()=>{
 const keys=moduleRegistry.map(m=>m.key);
 assert.equal(new Set(keys).size,keys.length);
 const app=read("app.js"),routes=app.slice(app.indexOf("async function openModule("),app.indexOf('function memberImportKey'));
 for(const key of keys)assert.ok(educationModules[key]||routes.includes('"'+key+'"'),key);
});
test("시작 스크립트와 미리 읽는 버전 일치",()=>{
 const html=read("index.html");
 const src=html.match(/<script[^>]+src="(\.\/app\.js\?v=[^"]+)"/)?.[1];
 assert.ok(src&&html.includes('href="'+src+'"'));
 for(const [,name] of read("app.js").matchAll(/(?:from |import\()"\.\/(modules\/[\w-]+\.mjs)/g))assert.ok(read(name).trim());
});
test("기준일과 미래 거래 제외",()=>{
 const items=[1,2,3].map(n=>({transaction_date:"2026-12-0"+n,transaction_type:"expense",amount:10}));
 assert.equal(calculateFinanceBalance({amount:100,effective_date:"2026-12-01"},items,"2026-12-02"),90);
});
test("잘못된 금액 거부",()=>assert.throws(()=>sumWon([{amount:null}])));
test("배분이 맞지 않으면 행사비 납부 총액 미정",()=>assert.equal(eventSnapshot([{id:1,total_amount:100}],[{expense_id:1,amount:30,paid:true}])[0].paid,null));
test("연납과 월납 분리",()=>{
 assert.deepEqual(duesSnapshot([{id:1},{id:2,payment_plan:"monthly"}],[{person_id:2,monthly_paid:{3:true}}],3),{annual:1,annualPaid:0,monthly:1,monthlyPaid:1});
});
test("출석 공동순위와 미기록자 제외",()=>{
 const result=summarizeAttendancePeriod([{id:1},{id:2},{id:3}],[{id:1}],[1,2].map(person_id=>({person_id,event_id:1,is_present:true})),10,5,p=>String(p.id));
 assert.deepEqual(result.top.map(p=>p.position),[1,1]);
});
test("즐겨찾기와 최근 항목 중복 제거",()=>assert.deepEqual(recentWithoutPins(["a","b","b"],new Set(["a"])),["b"]));
test("1000개를 넘는 목록도 마지막 페이지까지 조회",async()=>{
 const all=Array.from({length:1002},(_,i)=>i);
 assert.deepEqual(await loadPagedRows(()=>({range:(s,e)=>({data:all.slice(s,e+1)})})),all);
});
test("조회 오류를 빈 목록으로 처리하지 않음",async()=>assert.rejects(loadPagedRows(()=>({range:()=>({error:new Error("failed")})}))));
test("조회 지연 시 중단",async()=>{
 let signal;
 await assert.rejects(withListTimeout({abortSignal(s){signal=s;return new Promise(()=>{});}},5),{code:"LIST_TIMEOUT"});
 assert.ok(signal.aborted);
});
test("연결 및 권한 오류 안내",()=>{
 assert.match(readMessage({},false),/인터넷/);
 assert.match(readMessage({code:"42501"}),/권한/);
 assert.ok(!readMessage({message:"internal detail"}).includes("internal"));
});
