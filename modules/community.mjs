export function createCommunityModules({ $, el, act, makeForm, makeField, makeTextArea, makeSelect, loadPagedRows, canManageOrg, getContext, supabase, moduleMsg, localToday, safeExternalUrl, accountNickname, callMemberManager, setBusy, money }) {
 function context(key) {
  const {org,userId}=getContext();
  const root=$("module-content");
  const admin=canManageOrg(org);
  const current=()=>{
   const next=getContext();
   return next.org?.id===org.id&&next.userId===userId&&next.activeModule===key&&$("module-dialog").open;
  };
  const table=name=>supabase.from(name);
  const read=(name,columns,date)=>loadPagedRows(()=>table(name).select(columns)
   .eq("organization_id",org.id).order(date,{ascending:false}).order("id"));
  async function save(button,run,reload){
   if(!current()||button.disabled)return;
   setBusy(button,true,"저장 중…");
   moduleMsg("");
   try{
    const result=await run();
    if(result.error)throw result.error;
    if(current())await reload();
   }catch(error){if(current())moduleMsg(error.message);}
   finally{setBusy(button,false);}
  }
  function editor(title,submit,fields,callback,expanded=false){
   const form=makeForm(key+"-form",submit);
   form.prepend(...fields);
   form.addEventListener("submit",event=>{
    event.preventDefault();
    if(current())callback(form.querySelector('[type="submit"]'));
   });
   const panel=el("details",null,"custom-record-card");
   panel.open=expanded;
   panel.append(el("summary",title),form);
   root.append(panel);
   return form;
  }
  return {org,userId,root,admin,current,table,read,save,editor};
 }
 const fieldValue=field=>field.querySelector("input,textarea,select").value.trim();
 const handle=action=>action.catch(error=>moduleMsg(error.message));
 const loading=(root,label)=>root.replaceChildren(el("p",label+" 불러오는 중…","muted"));
 function article(title,detail){
  const card=el("article",null,"notice-card");
  card.append(el("h3",title),el("p",detail));
  return card;
 }
 async function renderDutyRoster(editId=null,mineOnly=false){
  const {org,userId,root,admin,current,table,read,save,editor}=context("duty_roster");
  loading(root,"당번표를");
  const [items,memberResult]=await Promise.all([
   read("organization_duties","id,duty_date,title,assignee_user_id,details","duty_date"),
   admin?callMemberManager("list").catch(()=>null):null
  ]);
  if(!current())return;
  root.replaceChildren();
  const edit=admin?items.find(item=>item.id===editId):null;
  if(admin){
   const date=makeField("담당 날짜","duty-date","date",edit?.duty_date||localToday());
   const title=makeField("역할","duty-title","text",edit?.title||"","예: 안내, 주차, 배식");
   const notes=makeTextArea("안내 (선택)","duty-details",edit?.details||"","");
   title.querySelector("input").maxLength=120;
   notes.querySelector("textarea").maxLength=500;
   const options=[["","미지정"],...(memberResult?.members||[]).filter(member=>member.status==="active")
    .map(member=>[member.user_id,accountNickname(member.user_id)])];
   if(edit?.assignee_user_id&&!options.some(([id])=>id===edit.assignee_user_id)){
    options.push([edit.assignee_user_id,accountNickname(edit.assignee_user_id,"기존 담당자")]);
   }
   const assignee=makeSelect("담당자","duty-assignee",options,edit?.assignee_user_id||"");
   const fields=[date,title,assignee,notes];
   if(!memberResult)fields.push(el("p","담당자 목록을 불러오지 못했습니다.","muted"));
   const form=editor(edit?"당번 수정":"새 당번 등록","저장",fields,button=>{
    const data={duty_date:fieldValue(date),title:fieldValue(title),assignee_user_id:fieldValue(assignee)||null,details:fieldValue(notes)};
    if(!data.duty_date||!data.title){moduleMsg("담당 날짜와 역할을 입력해 주세요.");return;}
    save(button,()=>edit?table("organization_duties").update(data).eq("organization_id",org.id).eq("id",edit.id).select("id").single():
     table("organization_duties").insert({...data,organization_id:org.id,created_by:userId}),()=>renderDutyRoster(null,mineOnly));
   },!!edit);
   if(edit)form.append(act("취소","button-ghost",()=>handle(renderDutyRoster(null,mineOnly))));
  }
  const controls=el("div",null,"module-tools");
  for(const [value,label] of [[false,"전체 당번"],[true,"내 당번"]]){
   const button=act(label,value===mineOnly?"button-primary":"button-ghost",()=>handle(renderDutyRoster(null,value)));
   button.setAttribute("aria-pressed",String(value===mineOnly));
   controls.append(button);
  }
  root.append(controls);
  const shown=mineOnly?items.filter(item=>item.assignee_user_id===userId):items;
  for(const item of shown){
   const name=item.assignee_user_id?accountNickname(item.assignee_user_id):"미지정";
   const card=article(item.title,item.duty_date+" · 담당 "+name);
   if(item.details)card.append(el("p",item.details));
   if(admin)card.append(act("당번 수정","button-ghost",()=>handle(renderDutyRoster(item.id,mineOnly))));
   root.append(card);
  }
  if(!shown.length)root.append(el("p","표시할 당번이 없습니다.","muted"));
 }
 function volunteerMinutesText(minutes) {
  const hours=Math.floor(minutes/60);
  const rest=minutes%60;
  return hours?hours+"시간"+(rest?" "+rest+"분":""):rest+"분";
 }
 async function renderVolunteerHours(year=localToday().slice(0,4)){
  const {org,userId,root,admin,current,table,read,save,editor}=context("volunteer_hours");
  loading(root,"봉사 기록을");
  const items=await read("organization_volunteer_logs","id,user_id,activity_date,activity,minutes,decision","activity_date");
  if(!current())return;
  root.replaceChildren();
  const selected=items.filter(item=>item.activity_date.startsWith(year+"-"));
  const years=[...new Set([localToday().slice(0,4),year,...items.map(item=>item.activity_date.slice(0,4))])].sort().reverse();
  const yearControl=makeSelect("조회 연도","volunteer-year",years.map(value=>[value,value+"년"]),year);
  yearControl.querySelector("select").addEventListener("change",()=>handle(renderVolunteerHours(fieldValue(yearControl))));
  root.append(yearControl);
  const approved=selected.filter(item=>item.decision==="approved");
  const mine=approved.filter(item=>item.user_id===userId).reduce((sum,item)=>sum+item.minutes,0);
  root.append(el("p",year+"년 내 승인 시간 · "+volunteerMinutesText(mine),"attendance-summary"));
  if(admin)root.append(el("p","전체 승인 시간 · "+volunteerMinutesText(approved.reduce((sum,item)=>sum+item.minutes,0))+
   " · 검토 대기 "+selected.filter(item=>item.decision==="pending").length+"건","attendance-summary"));
  const date=makeField("활동 날짜","volunteer-date","date",localToday());
  const activity=makeField("활동 내용","volunteer-name","text","","예: 하천 정화");
  const hours=makeField("시간","volunteer-hours","number","0","");
  const minutes=makeField("분","volunteer-minutes","number","0","");
  date.querySelector("input").max=localToday();
  activity.querySelector("input").maxLength=120;
  hours.querySelector("input").max="24";
  minutes.querySelector("input").max="59";
  const id=crypto.randomUUID();
  editor("봉사 시간 제출","제출",[date,activity,hours,minutes],button=>{
   const activityDate=fieldValue(date);
   const title=fieldValue(activity);
   const duration=Number(fieldValue(hours))*60+Number(fieldValue(minutes));
   if(!title||!activityDate||activityDate>localToday()||!Number.isInteger(duration)||duration<1||duration>1440){
    moduleMsg("활동 내용, 날짜와 봉사 시간(1분~24시간)을 확인해 주세요.");return;
   }
   save(button,async()=>{
    const record={id,organization_id:org.id,user_id:userId,activity_date:activityDate,activity:title,minutes:duration};
    const result=await table("organization_volunteer_logs").insert(record);
    if(result.error?.code!=="23505")return result;
    const existing=await table("organization_volunteer_logs").select("id").match(record).maybeSingle();
    return existing.data?existing:{error:existing.error||new Error("이전에 제출한 기록을 확인해 주세요.")};
   },()=>renderVolunteerHours(activityDate.slice(0,4)));
  });
  const labels={pending:"검토 대기",approved:"승인",rejected:"반려"};
  for(const item of selected){
   const card=article(item.activity,item.activity_date+" · "+volunteerMinutesText(item.minutes)+" · "+labels[item.decision]+
    (admin?" · "+accountNickname(item.user_id):""));
   const actions=el("div",null,"module-tools");
   if(admin){
    for(const [decision,label] of item.decision==="pending"?[["approved","승인"],["rejected","반려"]]:[["pending","검토 대기로 변경"]]){
     const button=act(label,"button-ghost",()=>save(button,()=>table("organization_volunteer_logs").update({decision})
      .eq("organization_id",org.id).eq("id",item.id).eq("decision",item.decision).select("id").single(),()=>renderVolunteerHours(year)));
     actions.append(button);
    }
   }
   if(item.user_id===userId&&item.decision==="pending"){
    const cancel=act("제출 취소","button-ghost",()=>{
     if(!confirm("이 시간 기록의 제출을 취소할까요?"))return;
     save(cancel,()=>table("organization_volunteer_logs").delete().eq("organization_id",org.id).eq("id",item.id)
      .eq("user_id",userId).eq("decision","pending").select("id").single(),()=>renderVolunteerHours(year));
    });
    actions.append(cancel);
   }
   card.append(actions);
   root.append(card);
  }
  if(!selected.length)root.append(el("p","해당 연도에 등록된 봉사활동이 없습니다.","muted"));
 }
 async function renderStudy(editId=null){
  const {org,userId,root,admin,current,table,read,save,editor}=context("study");
  loading(root,"스터디를");
  const [sessions,progress]=await Promise.all([
   read("organization_study_sessions","id,session_date,title,material,material_url,discussion","session_date"),
   loadPagedRows(()=>table("organization_study_progress").select("session_id,progress").eq("organization_id",org.id)
    .eq("user_id",userId).order("session_id"))
  ]);
  if(!current())return;
  root.replaceChildren();
  const bySession=new Map(progress.map(item=>[item.session_id,item.progress]));
  const edit=admin?sessions.find(item=>item.id===editId):null;
  if(admin){
   const date=makeField("모이는 날짜","study-date","date",edit?.session_date||localToday());
   const title=makeField("회차 제목","study-title","text",edit?.title||"","예: 3주차 토론");
   const material=makeTextArea("자료와 읽을 범위","study-material",edit?.material||"","예: 책 45~70쪽");
   const link=makeField("자료 링크 (선택)","study-url","url",edit?.material_url||"","https://");
   const discussion=makeTextArea("토론 질문 (선택)","study-discussion",edit?.discussion||"","");
   title.querySelector("input").maxLength=120;
   material.querySelector("textarea").maxLength=1000;
   link.querySelector("input").maxLength=1000;
   discussion.querySelector("textarea").maxLength=2000;
   const form=editor(edit?"회차 수정":"새 회차 등록","저장",[date,title,material,link,discussion],button=>{
    const raw=fieldValue(link);
    const safe=raw?safeExternalUrl(raw):null;
    const data={session_date:fieldValue(date),title:fieldValue(title),material:fieldValue(material),material_url:safe,discussion:fieldValue(discussion)};
    if(!data.session_date||!data.title||!data.material||(raw&&!safe)){
     moduleMsg("회차 날짜, 제목, 읽을 자료를 입력하고 링크 주소를 확인해 주세요.");return;
    }
    save(button,()=>edit?table("organization_study_sessions").update(data).eq("organization_id",org.id).eq("id",edit.id).select("id").single():
     table("organization_study_sessions").insert({...data,organization_id:org.id,created_by:userId}),()=>renderStudy());
   },!!edit);
   if(edit)form.append(act("취소","button-ghost",()=>handle(renderStudy())));
  }
  root.append(el("p","내 진도 · 완료 "+sessions.filter(item=>bySession.get(item.id)==="done").length+" / "+sessions.length+"회","attendance-summary"));
  for(const session of sessions){
   const card=article(session.title,session.session_date);
   card.append(el("strong","읽을 자료"),el("p",session.material));
   const url=session.material_url?safeExternalUrl(session.material_url):null;
   if(url){
    const link=el("a","자료 열기","button button-ghost");
    link.href=url;
    link.target="_blank";
    link.rel="noopener noreferrer";
    card.append(link);
   }
   if(session.discussion)card.append(el("strong","토론 질문"),el("p",session.discussion));
   const actions=el("div",null,"module-tools");
   const choice=makeSelect("내 진도","study-progress-"+session.id,[["","시작 전"],["started","읽는 중"],["done","완료"]],bySession.get(session.id)||"");
   const button=act("진도 저장","button-primary",()=>{
    const status=fieldValue(choice);
    save(button,()=>status?table("organization_study_progress").upsert({
     organization_id:org.id,session_id:session.id,user_id:userId,progress:status
    },{onConflict:"organization_id,session_id,user_id"}):table("organization_study_progress").delete()
     .eq("organization_id",org.id).eq("session_id",session.id).eq("user_id",userId),()=>renderStudy());
   });
   actions.append(choice,button);
   if(admin)actions.append(act("회차 수정","button-ghost",()=>handle(renderStudy(session.id))));
   card.append(actions);
   root.append(card);
  }
  if(!sessions.length)root.append(el("p","등록된 회차가 없습니다.","muted"));
 }
 async function renderWelcomeGuide(){
  const {org,userId,root,admin,current,table,save,editor}=context("welcome_guide");
  loading(root,"신규회원 안내를");
  const result=await table("organization_welcome_guides").select("rules,dues,schedule,revision").eq("organization_id",org.id).maybeSingle();
  if(result.error)throw result.error;
  if(!current())return;
  const guide=result.data;
  const sections=[["rules","회칙과 이용 방법"],["dues","회비 안내"],["schedule","정기 일정"]];
  const visible=sections.filter(([key])=>guide?.[key]?.trim());
  const [checks,membership]=guide?await Promise.all([
   loadPagedRows(()=>{
    const query=table("organization_welcome_checks").select("user_id,section").eq("organization_id",org.id).eq("revision",guide.revision);
    return (admin?query:query.eq("user_id",userId)).order("user_id").order("section");
   }),
   admin?callMemberManager("list").catch(()=>null):null
  ]):[[],null];
  if(!current())return;
  root.replaceChildren();
  if(admin){
   const fields=sections.map(([key,label])=>{
    const field=makeTextArea(label,"welcome-"+key,guide?.[key]||"","");
    field.querySelector("textarea").maxLength=2500;
    return field;
   });
   editor(guide?"안내 수정":"신규회원 안내 작성","안내 저장",fields,button=>{
    const values=Object.fromEntries(sections.map(([key],index)=>[key,fieldValue(fields[index])]));
    if(!Object.values(values).some(Boolean)){moduleMsg("안내를 한 항목 이상 입력해 주세요.");return;}
    if(guide){
     if(sections.every(([key])=>guide[key]===values[key])){moduleMsg("변경된 내용이 없습니다.");return;}
     if(!confirm("안내를 변경하면 모든 항목의 확인을 다시 받습니다. 저장할까요?"))return;
    }
    save(button,()=>guide?table("organization_welcome_guides").update({...values,revision:guide.revision+1})
     .eq("organization_id",org.id).eq("revision",guide.revision).select("organization_id").single():
     table("organization_welcome_guides").insert({...values,organization_id:org.id}),renderWelcomeGuide);
   });
  }
  if(!guide){root.append(el("p","등록된 신규회원 안내가 없습니다.","muted"));return;}
  const checkSets=new Map();
  for(const check of checks){
   if(!checkSets.has(check.user_id))checkSets.set(check.user_id,new Set());
   checkSets.get(check.user_id).add(check.section);
  }
  const mine=checkSets.get(userId)||new Set();
  root.append(el("p","내 확인 · "+visible.filter(([key])=>mine.has(key)).length+" / "+visible.length+"개","attendance-summary"));
  for(const [key,label] of visible){
   const card=article(label,guide[key]);
   if(mine.has(key))card.append(el("p","확인 완료","muted"));
   else{
    const button=act("확인했어요","button-primary",()=>save(button,async()=>{
     const result=await table("organization_welcome_checks").insert({organization_id:org.id,user_id:userId,revision:guide.revision,section:key});
     return result.error?.code==="23505"?{error:null}:result;
    },renderWelcomeGuide));
    card.append(button);
   }
   root.append(card);
  }
  if(admin&&membership){
   const members=(membership.members||[]).filter(member=>member.status==="active");
   const complete=members.filter(member=>visible.every(([key])=>checkSets.get(member.user_id)?.has(key)));
   const detail=el("details",null,"custom-record-card");
   detail.append(el("summary","회원 확인 현황 · 완료 "+complete.length+" / "+members.length+"명"));
   const list=el("ul");
   for(const member of members){
    const count=visible.filter(([key])=>checkSets.get(member.user_id)?.has(key)).length;
    list.append(el("li",accountNickname(member.user_id)+" · "+count+" / "+visible.length+"개 확인"));
   }
   detail.append(list);
   root.append(detail);
  }
 }
 async function renderMemberCare(editId=null,handlingId=null){
  const {org,root,admin,current,table,read,save,editor}=context("member_care");
  loading(root,"경조사 내역을");
  const [events,handling,memberResult]=await Promise.all([
   read("organization_care_events","id,category,event_date,title,announcement,shared","event_date"),
   admin?loadPagedRows(()=>table("organization_care_handling").select("event_id,assignee_user_id,amount,status,memo")
    .eq("organization_id",org.id).order("event_id")):[],
   admin&&handlingId?callMemberManager("list").catch(()=>null):null
  ]);
  if(!current())return;
  root.replaceChildren();
  const records=new Map(handling.map(item=>[item.event_id,item]));
  const categories=[["celebration","경사"],["condolence","조사"],["other","기타"]];
  const statuses=[["pending","대기"],["working","진행 중"],["done","완료"]];
  const edit=admin?events.find(event=>event.id===editId):null;
  const handlingEvent=admin?events.find(event=>event.id===handlingId):null;
  if(admin){
   const category=makeSelect("구분","care-category",categories,edit?.category||"celebration");
   const date=makeField("날짜","care-date","date",edit?.event_date||localToday());
   const title=makeField("제목","care-title","text",edit?.title||"","");
   const announcement=makeTextArea("안내 (선택)","care-announcement",edit?.announcement||"","");
   const visibility=makeSelect("공개 범위","care-visibility",[["admin","관리자만"],["members","모임 회원"]],edit?.shared?"members":"admin");
   title.querySelector("input").maxLength=120;
   announcement.querySelector("textarea").maxLength=2000;
   const form=editor(edit?"경조사 수정":"새 경조사 등록","저장",[category,date,title,announcement,visibility],button=>{
    const values={category:fieldValue(category),event_date:fieldValue(date),title:fieldValue(title),
     announcement:fieldValue(announcement),shared:fieldValue(visibility)==="members"};
    if(!values.event_date||!values.title){moduleMsg("날짜와 제목을 입력해 주세요.");return;}
    if(values.shared&&!edit?.shared&&!confirm("제목과 안내를 모임 회원에게 공개할까요?"))return;
    save(button,()=>edit?table("organization_care_events").update(values).eq("organization_id",org.id).eq("id",edit.id).select("id").single():
     table("organization_care_events").insert({...values,organization_id:org.id}),renderMemberCare);
   },!!edit);
   if(edit)form.append(act("취소","button-ghost",()=>handle(renderMemberCare())));
  }
  if(handlingEvent){
   const data=records.get(handlingEvent.id);
   const options=[["","미지정"],...(memberResult?.members||[]).filter(member=>member.status==="active")
    .map(member=>[member.user_id,accountNickname(member.user_id)])];
   if(data?.assignee_user_id&&!options.some(([id])=>id===data.assignee_user_id))
    options.push([data.assignee_user_id,accountNickname(data.assignee_user_id)]);
   const assignee=makeSelect("담당자","care-assignee",options,data?.assignee_user_id||"");
   const amount=makeField("지원금 (원, 선택)","care-amount","number",data?.amount??"","");
   amount.querySelector("input").max="1000000000";
   const status=makeSelect("처리 상태","care-status",statuses,data?.status||"pending");
   const memo=makeTextArea("관리자 메모 (선택)","care-memo",data?.memo||"","");
   memo.querySelector("textarea").maxLength=1000;
   const fields=[assignee,amount,status,memo];
   if(!memberResult)fields.push(el("p","담당자 목록을 불러오지 못했습니다.","muted"));
   const form=editor(handlingEvent.title+" · 관리자용 처리 내역","처리 내역 저장",fields,button=>{
    const raw=fieldValue(amount);
    const value=raw===""?null:Number(raw);
    if(value!==null&&(!Number.isInteger(value)||value<0||value>1000000000)){
     moduleMsg("지원금을 원 단위 정수로 입력해 주세요.");return;
    }
    save(button,()=>table("organization_care_handling").upsert({
     organization_id:org.id,event_id:handlingEvent.id,assignee_user_id:fieldValue(assignee)||null,
     amount:value,status:fieldValue(status),memo:fieldValue(memo)
    },{onConflict:"organization_id,event_id"}),renderMemberCare);
   },true);
   form.append(act("취소","button-ghost",()=>handle(renderMemberCare())));
  }
  for(const event of events){
   const card=article(event.title,event.event_date+" · "+categories.find(([key])=>key===event.category)?.[1]+
    (admin?" · "+(event.shared?"회원 공개":"관리자만"):""));
   if(event.announcement)card.append(el("p",event.announcement));
   if(admin){
    const data=records.get(event.id);
    if(data){
     card.append(el("p","처리 "+statuses.find(([key])=>key===data.status)?.[1]+
      (data.assignee_user_id?" · 담당 "+accountNickname(data.assignee_user_id):"")+
      (data.amount===null?"":" · 지원금 "+money(data.amount)),"muted"));
     if(data.memo)card.append(el("p",data.memo));
    }
    const actions=el("div",null,"module-tools");
    actions.append(act("안내 수정","button-ghost",()=>handle(renderMemberCare(event.id))),
     act("관리자용 처리 내역","button-ghost",()=>handle(renderMemberCare(null,event.id))));
    card.append(actions);
   }
   root.append(card);
  }
  if(!events.length)root.append(el("p","등록된 경조사가 없습니다.","muted"));
 }

 return {duty_roster:renderDutyRoster,volunteer_hours:renderVolunteerHours,study:renderStudy,welcome_guide:renderWelcomeGuide,member_care:renderMemberCare};
}
