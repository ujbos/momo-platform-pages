const make=(tag,value)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;return n;};
const button=(text,fn)=>{const b=make('button',text);b.type='button';b.className='button button-ghost';b.onclick=fn;return b;};
const limit=48*1024*1024;
const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'};
function mime(org,r){
 const ext=r.path.split('.').pop().toLowerCase();
 if(!['momo-photos','momo-receipts'].includes(r.bucket)||!r.path.startsWith(org+'/')||!/^[-a-z0-9_]+\.(jpg|jpeg|webp|png|pdf)$/i.test(r.path.slice(org.length+1))||(ext==='pdf'&&r.bucket==='momo-photos'))throw Error('지원하지 않는 파일 경로입니다.');
 return types[ext];
}
const key=r=>r.bucket+'/'+r.path;
async function hash(blob){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function pack(org,rows,download){
 const files=[],parts=[];let total=0;
 for(const row of rows){
  mime(org,row);
  const blob=await download(row);
  total+=blob.size;
  if(!blob.size||blob.size>10485760||total>limit)throw Error('파일 크기를 확인하세요.');
  files.push({bucket:row.bucket,path:row.path,size:blob.size,sha:await hash(blob)});parts.push(blob);
 }
 const header=new TextEncoder().encode(JSON.stringify({format:'momo-files-1',org,files}));
 const length=new DataView(new ArrayBuffer(4));length.setUint32(0,header.length);
 return new Blob([length.buffer,header,...parts],{type:'application/octet-stream'});
}
export async function unpack(org,blob){
 if(blob.size>limit+65540||blob.size<5)throw Error('백업 크기가 올바르지 않습니다.');
 const len=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0);
 if(len>65536)throw Error('모모 파일 백업을 선택하세요.');
 const h=JSON.parse(await blob.slice(4,4+len).text());
 if(h.format!=='momo-files-1'||h.org!==org||!Array.isArray(h.files)||!h.files.length||h.files.length>100)throw Error('이 모임에서 만든 파일 백업을 선택하세요.');
 const seen=new Set();let pos=4+len;
 for(const f of h.files){
  const type=mime(org,f);
  if(seen.has(key(f))||!Number.isSafeInteger(f.size)||f.size<1||f.size>10485760)throw Error('중복 또는 손상된 파일입니다.');
  seen.add(key(f));f.blob=blob.slice(pos,pos+f.size,type);pos+=f.size;
  if(await hash(f.blob)!==f.sha)throw Error('파일이 손상되었습니다.');
 }
 if(pos!==blob.size)throw Error('파일 크기가 일치하지 않습니다.');
 return h.files;
}
export function mountFiles({org,content,valid,db}){
 const box=make('details'),status=make('p'),parts=make('div'),file=make('input'),plan=make('div');
 box.className='beta-work';file.type='file';file.accept='.momo';file.setAttribute('aria-label','첨부파일 백업 선택');status.setAttribute('role','status');
 let busy=false;
 const guard=()=>{if(!valid())throw Error('모임을 다시 확인하세요.');};
 const index=async()=>{guard();const {data,error}=await db.rpc('momo_file_index',{p_org:org.id});guard();if(error||!data)throw Error('파일 목록과 권한을 확인하세요.');return data;};
 const run=fn=>async()=>{if(busy||!valid())return;busy=file.disabled=true;plan.replaceChildren();status.textContent='확인 중…';
 try{await fn();}catch(e){status.textContent=e instanceof SyntaxError?'모모 백업 형식을 확인하세요.':e.message||'다시 확인하세요.';}finally{busy=file.disabled=false;}};
 const scan=button('파일 확인 · 백업 준비',run(async()=>{
  parts.replaceChildren();const all=await index(),groups=[];let bytes=0,skipped=0;
  for(const f of all.filter(r=>r.present)){
   const size=Number(f.size);
   try{mime(org.id,f);}catch{skipped++;continue;}
   if(!size||size>10485760){skipped++;continue;}
   if(!groups.length||bytes+size>limit||groups.at(-1).length>=100){groups.push([]);bytes=0;}
   groups.at(-1).push(f);bytes+=size;
  }
  status.textContent='연결 '+all.length+'개 · 누락 '+all.filter(r=>!r.present).length+'개 · 형식 또는 크기 제외 '+skipped+'개';
  groups.forEach((rows,i)=>parts.append(button('백업 '+(i+1)+'/'+groups.length+' 받기 · '+rows.length+'개',run(async()=>{
   if(!confirm('사진과 재정 증빙이 암호화되지 않은 파일로 저장됩니다. 개인 기기에 보관하시겠습니까?')){status.textContent='취소했습니다.';return;}
   let n=0;
   const archive=await pack(org.id,rows,async r=>{
    guard();status.textContent='백업 중 '+(++n)+' / '+rows.length;
    const {data,error}=await db.storage.from(r.bucket).download(r.path);
    if(error||!data)throw Error('다운로드에 실패했습니다. 파일을 다시 확인하세요.');return data;
   });
   guard();const a=make('a');a.href=URL.createObjectURL(archive);a.download='momo-'+org.id.slice(0,8)+'-'+Date.now()+'-'+(i+1)+'.momo';box.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);status.textContent='다운로드를 요청했습니다. 모든 묶음을 따로 보관하세요.';
  }))));
 }));
 file.onchange=()=>{plan.replaceChildren();status.textContent='';};
 const review=button('누락 파일 비교',run(async()=>{
  const selected=file.files[0];if(!selected)throw Error('백업 파일을 선택하세요.');
  const files=await unpack(org.id,selected),map=new Map((await index()).map(r=>[key(r),r.present]));
  const missing=files.filter(f=>map.get(key(f))===false);
  status.textContent='복구 가능 '+missing.length+'개 · 기존 파일 '+files.filter(f=>map.get(key(f))).length+'개 · 연결 기록 없음 '+files.filter(f=>!map.has(key(f))).length+'개';
  if(!missing.length)return;
  for(const f of missing)plan.append(make('small',(f.bucket==='momo-photos'?'사진 · ':'증빙 · ')+f.path.split('/')[1]));
  plan.append(button('누락 파일 복구',run(async()=>{
   if(selected!==file.files[0]||!confirm(org.name+'의 누락 파일 '+missing.length+'개를 복구할까요? 기존 파일은 덮어쓰지 않습니다.')){status.textContent='다시 비교해 주세요.';return;}
   const latest=new Set((await index()).filter(r=>!r.present).map(key));let done=0;
   for(const f of missing){
    guard();if(!latest.has(key(f)))continue;
    status.textContent='복구 중 '+done+' / '+missing.length;
    try{const {error}=await db.storage.from(f.bucket).upload(f.path,f.blob,{contentType:f.blob.type,upsert:false});if(error)throw error;done++;}
    catch{throw Error(done+'개 복구 확인 후 중단했습니다. 다시 비교하세요.');}
   }
   status.textContent=done+'개 복구 완료 · 다시 비교해 확인하세요.';
  })));
 }));
 box.append(make('summary','사진첩·재정 증빙 원본 백업 및 복구'),make('p','현재 기록에 연결된 원본을 묶음별로 받습니다. 직접 보관한 .momo 파일만 사용하세요. 연결 기록도 삭제된 파일은 복구할 수 없습니다.'),scan,parts,make('hr'),file,review,status,plan);content.append(box);
}

export async function mountDesk({host,db,valid}){
 const rpc=async params=>{
  if(!valid())throw Error();
  const {data,error}=await db.rpc('momo_beta_desk',params);
  if(!valid()||error)throw Error();return data;
 };
 try{if(!await rpc({op:'access'}))return;}catch{return;}
 const box=make('details'),status=make('p'),list=make('div');box.className='beta-work';let page=0,busy=false;
 const states={received:'접수',reviewing:'검토 중',resolved:'처리 완료',closed:'종료'};
 const date=d=>new Date(d).toLocaleString('ko-KR');
 const run=fn=>async()=>{
  if(!valid()||busy)return;busy=true;status.textContent='확인 중…';
  try{await fn();}catch{list.replaceChildren();status.textContent='권한 또는 자료가 변경됐습니다. 다시 조회하세요.';}finally{busy=false;}
 };
 async function read(){
  list.replaceChildren();const d=await rpc({op:'list',skips:page*20});
  const sum=field=>d.summary.reduce((s,v)=>s+Number(v[field]),0);
  status.textContent='전체 '+sum('reports')+'건 · 최근 7일 '+sum('last_7_days')+'건 · 48시간 이상 미처리 '+sum('pending_over_48h')+'건';
  list.append(make('h3','의견 및 오류 신고 · '+(page+1)+'쪽'));
  if(!d.reports.length)list.append(make('p','이 페이지에 신고가 없습니다.'));
  for(const r of d.reports.slice(0,20)){
   const row=make('details'),select=make('select'),reply=make('textarea');
   select.setAttribute('aria-label','처리 상태');reply.setAttribute('aria-label','신고자에게 보낼 답변');reply.maxLength=1000;reply.rows=4;reply.value=r.reply||'';
   for(const [v,t] of Object.entries(states))select.add(new Option(t,v));
   select.value=r.status;
   row.append(make('summary',states[r.status]+' · '+({bug:'오류',suggestion:'개선',accessibility:'사용 불편',other:'기타'})[r.category]+' · '+date(r.created_at)),make('p',r.message),select,reply,button('상태 및 답변 저장',run(async()=>{
    if(!confirm('신고자에게 이 상태와 답변을 표시할까요?')){status.textContent='취소했습니다.';return;}
    if(!await rpc({op:'report',item:r.id,expected:r.updated_at,stage:select.value,answer:reply.value}))throw Error();
    await read();
   })));list.append(row);
  }
  list.append(make('h3','탈퇴 요청 · '+(page+1)+'쪽'),make('p','검토를 시작하면 본인이 취소할 수 없습니다. 계정과 자료는 자동으로 삭제되지 않습니다.'));
  if(!d.withdrawals.length)list.append(make('p','이 페이지에 요청이 없습니다.'));
  for(const w of d.withdrawals.slice(0,20)){
   const row=make('article');
   row.append(make('p',date(w.requested_at)+' · 소유 모임 '+w.owned+'개'),make('small',w.user_id));
   if(w.review_started_at)row.append(make('p','검토 시작 · '+date(w.review_started_at)));
   else row.append(button('검토 시작',run(async()=>{
    if(!confirm('탈퇴 검토를 시작하고 신청자 취소를 잠글까요?')){status.textContent='취소했습니다.';return;}
    if(!await rpc({op:'withdrawal',item:w.user_id,expected:w.requested_at}))throw Error();await read();
   })));
   list.append(row);
  }
  if(page)list.append(button('이전',run(async()=>{page--;await read();})));
  if(d.reports.length>20||d.withdrawals.length>20)list.append(button('다음',run(async()=>{page++;await read();})));
 }
 box.append(make('summary','베타 운영자 관리'),button('다시 조회',run(read)),status,list);host.replaceChildren(box);
 box.ontoggle=()=>{if(box.open)run(read)();else list.replaceChildren();};
}
