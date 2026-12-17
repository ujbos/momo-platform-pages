const kinds={
 organization_people:"회원",attendance_events:"출석 행사",attendance_records:"출석 기록",organization_attendance_settings:"출석 설정",
 organization_dues:"회비",finance_opening_balances:"기초 잔액",finance_transactions:"재정 거래",organization_notices:"공지",organization_schedules:"일정"
};
const buckets={"momo-photos":"사진첩","organization-logos":"대표사진","momo-receipts":"재정 증빙","momo-welcome-rules":"회칙","momo-fishing":"낚시 사진"};
export function bytes(n){
 if(n<1024)return n+" B";
 const units=["KiB","MiB","GiB","TiB"];
 let x=n/1024,i=0;
 while(x>=1024&&i<units.length-1){x/=1024;i++;}
 return x.toFixed(1)+" "+units[i];
}
export function usage(data){
 const rows=Object.entries(buckets).map(([key,title])=>({title,...(data[key]||{bytes:0,files:0,unknown:0})})).sort((a,b)=>b.bytes-a.bytes);
 const sum=key=>rows.reduce((v,r)=>v+r[key],0);
 return {rows,total:sum("bytes"),files:sum("files"),unknown:sum("unknown")};
}
export async function photoFile(file,enabled,optimize){
 if(!enabled||file.type==="image/webp"||file.size<=350*1024)return file;
 try{
  if(file.type==="image/png"&&file.slice&&new TextDecoder("latin1").decode(await file.slice(0,4096).arrayBuffer()).includes("acTL"))return file;
  const result=await optimize(file);
  return result?.size>0&&result.size<file.size&&result.type==="image/webp"?result:file;
 }catch{return file;}
}
export async function checksum(snapshot){
 const raw=new TextEncoder().encode(JSON.stringify(snapshot));
 const hash=await crypto.subtle.digest("SHA-256",raw);
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");
}
export async function validateBackup(input,org){
 const {sha256,...snapshot}=input;
 if(!["momo-core-export-v1","momo-core-export-v2"].includes(snapshot.format))throw Error("모모 기초 자료 백업 파일을 선택하세요.");
 if(snapshot.organization_id!==org)throw Error("다른 모임의 백업은 복원할 수 없습니다.");
 if(snapshot.format.endsWith("v2")&&sha256!==await checksum(snapshot))throw Error("파일이 변경되었거나 손상되었습니다.");
 if(!snapshot.data||Object.keys(snapshot.data).length!==Object.keys(kinds).length)throw Error("백업 항목이 누락되었습니다.");
 for(const k of Object.keys(kinds)){
  const rows=snapshot.data[k];
  if(!Array.isArray(rows)||rows.some(r=>r?.organization_id!==org))throw Error("모임 또는 자료 형식을 확인하세요.");
  const ids=new Set(rows.map(r=>k.endsWith("_settings")?r.organization_id:r.id));
  if(ids.size!==rows.length||ids.has(undefined)||ids.has(null))throw Error("누락되거나 중복된 식별자가 있습니다.");
 }
 return snapshot;
}
export function missingRows(snapshot,current,key){
 const id=key.endsWith("_settings")?"organization_id":"id";
 const seen=new Set(current.data[key].map(row=>row[id]));
 return snapshot.data[key].filter(row=>!seen.has(row[id]));
}
export async function mountStorage({org,content,valid,db}){
 const node=(tag,label,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;return n;};
 const button=(label,fn,primary=false)=>{const b=node("button",label,"button "+(primary?"button-primary":"button-ghost"));b.type="button";b.onclick=fn;return b;};
 const status=node("p","","muted"),stats=node("section"),preview=node("section");
 status.setAttribute("role","status");stats.setAttribute("aria-live","polite");
 const backup=button("기초 자료 백업 받기",download,true);
 const refresh=button("사용량 새로고침",readUsage);
 const file=node("input");file.type="file";file.accept=".json,application/json";file.setAttribute("aria-label","모모 백업 JSON");
 const review=button("누락된 자료 비교",inspect);
 let busy=false;
 function lock(on){
  busy=on;
  for(const b of [backup,file,review])b.disabled=on;
 }
 async function rpc(name,params={}){
  if(!valid())throw Error("모임을 다시 확인하세요.");
  const {data,error}=await db.rpc(name,{p_org:org.id,...params});
  if(error||!data)throw Error(error?.message==="receipt missing"?"증빙파일이 없거나 경로를 확인할 수 없어 복원하지 않았습니다.":error?.message==="preview changed"?"자료가 변경됐습니다. 다시 비교하세요.":"서버 응답과 관리자 권한을 확인하세요.");
  if(!valid())throw Error("모임이 변경됐습니다.");
  return data;
 }
 async function readUsage(){
  refresh.disabled=true;stats.textContent="사용량 확인 중…";
  try{
   const s=usage(await rpc("momo_group_storage"));
   stats.replaceChildren(node("h3","파일 "+s.files+"개 · "+bytes(s.total)));
   for(const row of s.rows){
    const line=node("div",null,"storage-line");
    line.append(node("span",row.title+" · "+row.files+"개"),node("strong",bytes(row.bytes)));
    const bar=node("progress");bar.max=Math.max(1,s.total);bar.value=row.bytes;bar.setAttribute("aria-label",row.title+" 용량 비중");
    stats.append(line,bar);
   }
   stats.append(node("small","막대는 이 모임의 전체 파일에서 차지하는 비중입니다. DB와 외부 링크는 제외됩니다."+(s.unknown?" 크기를 확인하지 못한 파일 "+s.unknown+"개가 있습니다.":""),"muted"));
  }catch{stats.textContent="사용량 조회 실패 · 연결 상태와 권한을 확인하세요.";}
  finally{refresh.disabled=false;}
 }
 async function download(){
  if(!valid()||busy||!confirm("회원 연락처와 재정 정보 등이 포함됩니다. 개인 기기의 안전한 곳에 보관하세요."))return;
  lock(true);status.textContent="백업 준비 중…";
  try{
   const snapshot=await rpc("momo_core_snapshot");
   const hash=await checksum(snapshot);
   if(!valid())return;
   const blob=new Blob([JSON.stringify({...snapshot,sha256:hash})],{type:"application/json"});
   const url=URL.createObjectURL(blob),a=node("a");
   a.href=url;a.download="momo-"+org.id.slice(0,8)+"-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
   content.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent="다운로드를 요청했습니다. 기기의 다운로드 폴더를 확인하세요.";
  }catch(e){status.textContent="백업 실패 · "+e.message;}
  finally{lock(false);}
 }
 file.onchange=()=>{preview.replaceChildren();status.textContent="";};
 async function inspect(){
  const f=file.files[0];if(!f||!valid()||busy){status.textContent="백업 파일을 선택하세요.";return;}
  lock(true);preview.replaceChildren();status.textContent="모임과 자료를 비교하고 있습니다…";
  try{
   const snap=await validateBackup(JSON.parse(await f.text()),org.id);
   const current=await rpc("momo_core_snapshot");
   const plan=await rpc("momo_restore_core",{p_data:snap.data});
   const total=Object.values(plan.counts).reduce((a,b)=>a+b,0);
   preview.append(node("h3","추가 예정 "+total+"건"),node("small","백업 시각 · "+new Date(snap.exported_at).toLocaleString("ko-KR")+(snap.format.endsWith("v1")?" · 구버전으로 파일 무결성 확인 불가":"")));
   for(const [key,label] of Object.entries(kinds)){
    const absent=missingRows(snap,current,key);
    if(absent.length!==plan.counts[key])throw Error("비교 중 자료가 변경됐습니다. 다시 비교하세요.");
    const group=node(absent.length?"details":"p");
    const line=label+" · 백업 "+snap.data[key].length+"건 / 추가 "+absent.length+"건";
    if(absent.length){
     group.append(node("summary",line));
     const show=button("다음 30건",more);let at=0;
     function more(){
      for(const r of absent.slice(at,at+30)){
       const values=[r.full_name,r.title,r.event_date,r.transaction_date,r.effective_date,r.transaction_type==="income"?"수입":r.transaction_type==="expense"?"지출":"",r.category,r.amount!=null?Number(r.amount).toLocaleString("ko-KR")+"원":"",r.dues_year,r.description].filter(Boolean);
       group.append(node("p",values.join(" · ")||r.id||label));
      }
      at+=30;if(at<absent.length)group.append(show);else show.remove();
     }
     more();
    }else group.textContent=line;
    preview.append(group);
   }
   status.textContent=total?"추가될 항목을 눌러 확인하세요. 내용이 같아도 ID가 다르면 추가될 수 있습니다.":"복원할 누락 기록이 없습니다.";
   if(!total)return;
   const apply=button("누락 "+total+"건 추가 복원",async()=>{
    if(busy||!valid()||!apply.isConnected||file.files[0]!==f)return;
    if(!confirm(org.name+"에 누락된 "+total+"건을 추가할까요? 기존 기록과 다른 ID의 중복 거래가 없는지 확인하세요. 회원 계정 연결은 다시 확인해야 합니다."))return;
    lock(true);apply.disabled=true;status.textContent="복원 중입니다. 창을 닫지 마세요.";
    try{
     const result=await rpc("momo_restore_core",{p_data:snap.data,p_confirm:plan.token});
     if(!result.applied)throw Error("처리 상태를 확인하세요.");
     status.textContent=total+"건을 복원했습니다. 모임을 다시 열어 확인하세요.";
     file.value="";
    }catch(e){status.textContent=e.message+" 복원 여부를 다시 비교하세요.";}
    finally{preview.replaceChildren();lock(false);}
   },true);
   preview.append(apply);
  }catch(e){preview.replaceChildren();status.textContent=e instanceof SyntaxError?"JSON 형식의 모모 백업을 선택하세요.":e.message;}
  finally{lock(false);}
 }
 content.append(node("strong",org.name),stats,refresh,node("h3","기초 자료 백업·복원"),node("p","회원, 출석 행사·기록·설정, 회비, 기초 잔액, 재정 거래, 공지, 일정 9종을 보관합니다. 첨부파일 원본과 다른 모듈은 제외됩니다."),backup,
 node("p","같은 모임에서 사라진 ID만 추가합니다. 기존 기록을 수정하거나 삭제하지 않습니다. 계정 연결과 작성자 정보는 복원하지 않습니다. 본인이 만든 백업만 사용하세요."),file,review,status,preview);
 await readUsage();
}
