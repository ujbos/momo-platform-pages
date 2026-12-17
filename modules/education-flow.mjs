const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;return n;};
function button(label,fn,primary=false){
 const b=el("button",label,"button "+(primary?"button-primary":"button-ghost"));b.type="button";
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}finally{b.disabled=false;}};return b;
}
const dayAdd=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const time=d=>new Date(d).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"});
const types={guardian_signed:"법정대리인 서면 동의",self_signed:"본인 서면 동의 (만 14세 이상)",demo:"가상 테스트 자료"};
export function proofFields(form){
 const box=el("fieldset",null,"edu-flow"),mode=el("select"),ref=el("input"),check=el("input");
 box.append(el("legend","등록 전 동의 확인"),el("p","만 14세 미만은 법정대리인 신원·관계와 서명 동의서를 기관에서 확인하세요. 목적·항목·보관기간·거부권을 안내하고 원본은 기관에서 관리하세요. 실제 학생으로 테스트하지 마세요."));
 mode.add(new Option("확인 방법 선택",""));for(const [v,l] of Object.entries(types))mode.add(new Option(l,v));
 mode.setAttribute("aria-label","동의 확인 방법");ref.placeholder="서류 관리번호 또는 테스트 번호";ref.setAttribute("aria-label","동의 관리번호");ref.maxLength=40;
 check.type="checkbox";const label=el("label");label.append(check," 선택한 방법과 관리번호를 확인했습니다.");
 box.append(mode,ref,el("small","영문·숫자·밑줄·하이픈 4~40자. 이름, 전화번호, 주민번호 입력 금지"),label);form.append(box);
 return {box,values:()=>mode.value&&check.checked&&/^[a-z0-9_-]{4,40}$/i.test(ref.value.trim())?{mode:mode.value,ref:ref.value.trim()}:null};
}
export function proofRow(line){
 const mode=({법정대리인:"guardian_signed",본인:"self_signed",가상:"demo"})[String(line[2]||"").trim()],ref=String(line[3]||"").trim();
 if(!Object.hasOwn(types,mode)||!/^[a-z0-9_-]{4,40}$/i.test(ref))throw Error("동의 구분과 관리번호를 확인하세요. 구분은 법정대리인, 본인, 가상 중 하나입니다.");
 return {mode,ref};
}
const errors={"invalid slot":"정규 수업 요일을 피해 보강일, 시간과 정원을 확인하세요.","invalid day":"정규 수업일인지, 휴강이나 기존 출결이 있는지 확인하세요.","invalid expiry":"원 수업일과 유효기간, 휴강 여부를 확인하세요.",full:"정원이 찼습니다. 다른 시간을 선택하세요.",overlap:"수업이나 다른 보강과 시간이 겹칩니다. 다른 날짜나 시간을 선택하세요.",reserved:"예약된 시간이거나 권한이 없습니다.","attendance conflict":"기존 출결과 다릅니다. 출결을 먼저 확인하세요.","duplicate makeup":"기존 보강 기록을 확인하세요.","not ended":"보강 종료 후에 완료할 수 있습니다.",started:"수업 시작 후에는 담당자에게 문의하세요."};
export async function flow(db,o,op,p={}){
 const {data,error}=await db.rpc("momo_edu_flow",{o,op,p});
 if(error)throw Error(error.code==="23505"?"이미 등록된 신청·시간 또는 관리번호입니다.":errors[error.message]||"권한 또는 처리 상태를 확인하고 새로고침하세요.");
 return data;
}
export function balance(list,today){
 return list.filter(r=>r.state==="approved"&&r.expires>=today).length;
}
const labels={pending:"승인 대기",approved:"예약 가능",booked:"예약 확정",completed:"보강 완료",cancelled:"취소",rejected:"반려"};
const slotText=s=>s.day+" "+s.starts.slice(0,5)+"~"+s.ends.slice(0,5);
export async function mountFlow({host,valid,db,org,privacy=false,nickname=id=>id}){
 const root=el("section",null,"edu-flow"),msg=el("p","불러오는 중…"),box=el("div");
 msg.setAttribute("role","status");root.append(el("h3",privacy?"동의·열람 이력":"결석·보강"),msg,box);host.replaceChildren(root);
 const live=()=>valid()&&root.isConnected;
 let busy=false;
 function field(parent,label,type,value){
  const l=el("label",label),n=el("input");n.type=type;n.value=value??"";l.append(n);parent.append(l);return n;
 }
 function action(parent,label,op,params,warning,primary=false){
  const status=el("p");status.setAttribute("role","status");
  const b=button(label,async()=>{
   if(busy||!live())return;
   try{
    const p=params();
    if(!confirm(warning||label+" 처리할까요?"))return;
    if(!live())return;
    busy=true;status.textContent="처리 중…";
    await flow(db,org.id,op,p);
    if(live()){await load("처리했습니다.");if(live())root.scrollIntoView({block:"nearest"});}
   }catch(e){if(live())status.textContent=e.message;}finally{busy=false;}
  },primary);
  parent.append(b,status);
 }
 async function load(success=""){
  if(!live())return;
  try{
   const data=await flow(db,org.id,privacy?"privacy":"list");
   if(!live())return;
   box.replaceChildren();msg.textContent=success;
   if(privacy){
    box.append(el("p","기관이 확인한 동의서의 관리번호만 보관합니다. 철회하면 학생과 보호자 연결, 수강과 진행 중인 보강 신청이 해제됩니다. 기존 기록은 삭제되지 않습니다."));
    for(const p of data.proofs){
     const card=el("article");card.append(el("strong",p.full_name||"삭제된 학생"),el("p",types[p.mode]+" · "+p.ref),el("small",time(p.verified_at)+" · 확인자 "+nickname(p.verified_by)));
     if(p.withdrawn_at)card.append(el("p","철회 · "+time(p.withdrawn_at)));
     else action(card,"동의 철회 처리","withdraw",()=>({id:p.student}),p.full_name+" 학생의 동의 철회 요청을 확인했나요? 연결과 수강을 해제하고 진행 중인 예약을 취소합니다.");
     box.append(card);
    }
    const logs=el("details");logs.append(el("summary","최근 화면 열람 및 변경 이력 100건"));
    const names={students:"학생",guardian_links:"보호자 연결",student_accounts:"학생 계정",classes:"수업",enrollments:"수강",makeups:"보강",attendance:"출결",family:"참여자 화면",fees:"수강료",consultations:"상담",letters:"보호자 공지",learning_logs:"학습기록",assignments:"숙제",submissions:"제출",grades:"성적",arrival_logs:"등하원",breaks:"휴강",approvals:"승인",summary:"교육 현황",privacy:"동의 이력",list:"결석·보강 조회",request:"결석 신청",approve:"승인",book:"예약",reject:"반려",withdraw:"철회",complete:"완료",slot:"시간 등록",release:"예약 해제",unlink:"연결 해제",cancel:"취소",register:"학생 등록",remove_slot:"시간 삭제"};
    for(const r of data.events){
     const [a,b]=r.event.replace(/^education_/,"").split(".");
     logs.append(el("p",[time(r.at_time),nickname(r.actor||"시스템"),a==="open"?(names[b]||b)+" 열람":a==="flow"?(names[b]||b):(names[a]||a)+" "+({INSERT:"등록",UPDATE:"변경",DELETE:"삭제"}[b]||b),r.item?.slice(0,8)].filter(Boolean).join(" · ")));
    }
    box.append(logs);return;
   }
   const {students,slots,requests,today}=data;
   if(!students.length){box.append(el("p","담당하거나 보호자로 연결된 수강 중인 학생이 없습니다."));return;}
   box.append(el("p","한국 시간 기준 · 승인된 결석 1건당 보강 1회입니다. 결석일 다음 날부터 정규 수업과 다른 요일에 보강할 수 있습니다. 원래 결석 기록은 남습니다."));
   const courses=new Map(students.filter(s=>s.staff).map(s=>[s.class_id,s]));
   if(courses.size){
    const area=el("details");area.append(el("summary","보강 시간·정원 관리"));
    const select=el("select");select.setAttribute("aria-label","보강 수업");for(const [k,s] of courses)select.add(new Option(s.title,k));area.append(select);
    const date=field(area,"보강일","date",dayAdd(today,1));date.min=today;
    const start=field(area,"시작","time","16:00"),end=field(area,"종료","time","17:00"),cap=field(area,"정원","number",1);cap.min=1;cap.max=500;
    action(area,"시간 등록","slot",()=>({id:select.value,date:date.value,start:start.value,end:end.value,capacity:Number(cap.value)}),"보강 시간을 공개할까요?",true);
    for(const s of slots.filter(s=>courses.has(s.course)&&s.day>=today)){
     area.append(el("p",courses.get(s.course).title+" · "+slotText(s)+" · 잔여 "+s.remaining+"/"+s.capacity));
     if(s.remaining===s.capacity)action(area,"빈 시간 삭제","remove_slot",()=>({id:s.id}),slotText(s)+" 시간을 삭제할까요?");
    }
    box.append(area);
   }
   const ordered=[...students].sort((a,b)=>Number(requests.some(r=>r.enrollment===b.id&&r.state==="pending"))-Number(requests.some(r=>r.enrollment===a.id&&r.state==="pending")));
   for(const s of ordered){
    const list=requests.filter(r=>r.enrollment===s.id),card=el("article");
    card.append(el("strong",s.full_name+" · "+s.title),el("p","잔여 "+balance(list,today)+"회 · 예약 "+list.filter(r=>r.state==="booked").length+"회 · 승인 대기 "+list.filter(r=>r.state==="pending").length+"건"));
    if(s.family&&s.weekday){
     const next=dayAdd(today,(s.weekday-new Date(today).getUTCDay()+7)%7);
     const date=field(card,"결석일 ("+"월화수목금토일"[s.weekday-1]+"요일)","date",next);date.min=today;
     action(card,"결석 신청","request",()=>({id:s.id,date:date.value}),null,true);
    }else if(s.family)card.append(el("p","기관에 정규 수업 요일 등록을 요청하세요."));
    for(const r of list){
     const sub=el("section"),expired=r.state==="approved"&&r.expires<today,slot=slots.find(z=>z.id===r.slot);
     const id=()=>({id:r.id});
     sub.append(el("strong",r.day+" · "+(expired?"기간 만료":labels[r.state])));
     if(r.expires)sub.append(el("small","유효기간 "+r.expires+"까지"));
     if(slot)sub.append(el("p","보강 "+slotText(slot)));
     if(r.state==="pending"){
      if(s.family)action(sub,"신청 취소","cancel",id);
      if(s.staff){
       const expiry=field(sub,"보강 사용 기한","date",dayAdd(r.day>today?r.day:today,30));expiry.min=dayAdd(r.day,1)>today?dayAdd(r.day,1):today;
       action(sub,"결석 승인","approve",()=>({id:r.id,date:expiry.value}),r.day+" 결석으로 기록하고 보강 1회를 부여할까요?",true);
       action(sub,"반려","reject",id);
      }
     }
     if(s.family&&r.state==="approved"&&!expired){
      const choices=slots.filter(z=>z.course===s.class_id&&z.day>r.day&&z.day<=r.expires&&z.remaining>0&&z.day+"T"+z.starts>data.now);
      if(!choices.length)sub.append(el("p","예약 가능한 시간이 없습니다. 교육기관에 문의하세요."));
      else{
       const sel=el("select");sel.setAttribute("aria-label","보강 시간 선택");
       for(const z of choices)sel.add(new Option(slotText(z)+" · "+z.remaining+"자리",z.id));sub.append(sel);
       action(sub,"보강 예약","book",()=>({id:r.id,slot:sel.value}),null,true);
      }
     }
     if(r.state==="booked"&&slot){
      if(s.staff||slot.day+"T"+slot.starts>data.now)action(sub,"예약 해제","release",id,"예약을 해제할까요? 사용 기한은 유지됩니다.");
      if(s.staff&&slot.day+"T"+slot.ends<=data.now)action(sub,"보강 완료","complete",id,"실제 참석을 확인했나요? 보강일에 출석으로 기록합니다.",true);
     }
     card.append(sub);
    }
    box.append(card);
   }
  }catch(e){if(live()){box.replaceChildren();msg.textContent=e.message;}}
 }
 root.insertBefore(button("새로고침",async()=>{if(!busy){busy=true;await load();busy=false;}}),box);
 await load();
}
