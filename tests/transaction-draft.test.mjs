import test from "node:test";
import assert from "node:assert/strict";
import {transactionDraft,confirmation} from "../modules/transaction-draft.mjs";
const draft=q=>transactionDraft(q,"2026-01-01");
test("생수와 구입비 금액을 분리",()=>assert.deepEqual(draft("오늘 생수 구입비 14,000원 지출 등록해줘"),{date:"2026-01-01",amount:14000,description:"생수",category:"소모품구입비",type:"expense",assistant:true}));
test("어제 날짜와 한국어 단위",()=>{
 const v=draft("어제 대관료 1만 4천 원 결제했어요");
 assert.equal(v.date,"2025-12-31");assert.equal(v.amount,14000);
 assert.equal(draft("후원금 1만 4000원 입금").amount,14000);
});
test("수입과 빈 초안",()=>{
 assert.equal(draft("후원금 5만원 입금").type,"income");
 assert.equal(draft("수입 등록").amount,null);
 assert.equal(draft("지출 등록").type,"expense");
});
test("조회와 취소는 등록하지 않음",()=>{
 for(const q of ["지출","이번 달 지출","입금 내역","오늘 1만원 지출 취소","수입 5000원 지출 200원","입금 200원 맞아?","헌금 5만원 입금","오늘 일정 등록"])assert.equal(draft(q),null,q);
});
test("모호한 금액이나 날짜를 임의로 채우지 않음",()=>{
 for(const q of ["지출 1만원 2만원","생수 14,00원 지출","-5000원 지출","1.4만원 지출","1 400원 지출","0원 입금","식비 2만원씩 지출"])assert.equal(draft(q).amount,null,q);
 assert.equal(draft("2월 30일 지출 3000원").date,"");
 assert.equal(draft("지난주 지출 3000원").date,"");
});
test("수정 후 확인 문구",()=>assert.match(confirmation("모모",{transaction_type:"income",amount:12300,transaction_date:"2026-01-01",category:"회비"},true),/수입 12,300원[\s\S]*증빙 1개/));
