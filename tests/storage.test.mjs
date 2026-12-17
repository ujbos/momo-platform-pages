import test from "node:test";
import assert from "node:assert/strict";
import {usage,photoFile,checksum,validateBackup,missingRows} from "../modules/storage.mjs";
const org="sample";
const data=Object.fromEntries(["organization_people","attendance_events","organization_attendance_settings","attendance_records","organization_dues","finance_opening_balances","finance_transactions","organization_notices","organization_schedules"].map(k=>[k,[]]));
const snapshot={format:"momo-core-export-v2",organization_id:org,exported_at:"2026-12-17",data};
test("파일 합계와 미확인 용량",()=>{
 const r=usage({"momo-photos":{files:5,bytes:1500,unknown:1},"momo-receipts":{files:3,bytes:700,unknown:0}});
 assert.deepEqual([r.total,r.files,r.unknown],[2200,8,1]);assert.equal(r.rows.length,5);
});
test("백업 체크섬과 모임 일치",async()=>{
 const pack={...snapshot,sha256:await checksum(snapshot)};
 assert.deepEqual(await validateBackup(pack,org),snapshot);
 await assert.rejects(validateBackup(pack,"other"),/다른 모임/);
 await assert.rejects(validateBackup({...pack,exported_at:"other"},org),/손상/);
});
test("기존 백업 호환과 다른 모임 행·중복 ID 거부",async()=>{
 const v1={...snapshot,format:"momo-core-export-v1"};
 await validateBackup(v1,org);
 const row={id:"a",organization_id:org};
 for(const rows of [[row,row],[{...row,organization_id:"wrong"}]])await assert.rejects(validateBackup({...v1,data:{...data,organization_people:rows}},org));
});
test("기존 ID의 변경은 복원 대상에서 제외",()=>{
 const old={data:{rows:[{id:"a",title:"old"},{id:"b"}]}};
 assert.deepEqual(missingRows(old,{data:{rows:[{id:"a",title:"new"}]}},"rows"),[{id:"b"}]);
});
test("사진 압축 실패·비활성·크기 증가 시 원본 유지",async()=>{
 const f={size:900000,type:"image/jpeg"};
 for(const fn of [async()=>{throw Error()},async()=>({size:1000000,type:"image/webp"})])assert.equal(await photoFile(f,true,fn),f);
 assert.equal(await photoFile(f,false,()=>null),f);
 assert.equal((await photoFile(f,true,()=>({size:10000,type:"image/webp"}))).size,10000);
});