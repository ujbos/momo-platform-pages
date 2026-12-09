export function createCommunityModules({ $, el, act, makeForm, makeField, makeTextArea, makeSelect, loadPagedRows, canManageOrg, getContext, supabase, moduleMsg, localToday, safeExternalUrl, accountNickname, callMemberManager, setBusy }) {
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
 return {duty_roster:renderDutyRoster,volunteer_hours:renderVolunteerHours,study:renderStudy};
}
