export function createCommunityModules({ activityPicker, $, el, act, makeForm, makeField, makeTextArea, makeSelect, loadPagedRows, canManageOrg, getContext, supabase, moduleMsg, localToday, safeExternalUrl, accountNickname, callMemberManager, setBusy, money, memberTerms, openSocialShare, rosterName }) {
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
    if(current())await reload(result.data);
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
  const volunteerForm=editor("봉사 시간 제출","제출",[date,activity,hours,minutes],button=>{
   const activityDate=fieldValue(date);
   const title=fieldValue(activity);
   const duration=Number(fieldValue(hours))*60+Number(fieldValue(minutes));
   if(!title||!activityDate||activityDate>localToday()||!Number.isInteger(duration)||duration<1||duration>1440){
    moduleMsg("활동 내용, 날짜와 봉사 시간(1분~24시간)을 확인해 주세요.");return;
   }
   if(items.some(x=>x.user_id===userId&&x.activity_date===activityDate&&x.activity===title&&x.decision!=="rejected")&&!confirm("같은 날 같은 이름의 봉사 기록이 있습니다. 별도 활동으로 추가할까요?"))return;
   save(button,async()=>{
    const record={id,organization_id:org.id,user_id:userId,activity_date:activityDate,activity:title,minutes:duration};
    const result=await table("organization_volunteer_logs").insert(record);
    if(result.error?.code!=="23505")return result;
    const existing=await table("organization_volunteer_logs").select("id").match(record).maybeSingle();
    return existing.data?existing:{error:existing.error||new Error("이전에 제출한 기록을 확인해 주세요.")};
   },()=>renderVolunteerHours(activityDate.slice(0,4)));
  });
  activityPicker?.(volunteerForm,{date:"volunteer-date",title:"volunteer-name"},["duty_roster"]);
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
  loading(root,memberTerms("신규회원 안내를"));
  const result=await table("organization_welcome_guides").select("rules,dues,schedule,revision,rules_file_path,rules_file_name").eq("organization_id",org.id).maybeSingle();
  if(result.error)throw result.error;
  if(!current())return;
  const guide=result.data;
  const sections=[["rules","회칙과 이용 방법"],["dues","회비 안내"],["schedule","정기 일정"]];
  const visible=sections.filter(([key])=>guide?.[key]?.trim()||(key==="rules"&&guide?.rules_file_path));
  const bucket=supabase.storage.from("momo-welcome-rules");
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
   const fileField=makeField("회칙 파일 (선택)","welcome-rules-file","file","","");
   const fileInput=fileField.querySelector("input");
   fileInput.accept=".pdf,.hwp,.hwpx";
   fileField.append(el("small","PDF·HWP·HWPX, 최대 10MB","muted"));
   const remove=el("input");
   remove.type="checkbox";
   if(guide?.rules_file_path){
    const removal=el("label","첨부 해제 ("+guide.rules_file_name+")","schedule-survey-toggle");
    removal.prepend(remove);
    fileInput.addEventListener("change",()=>{if(fileInput.files.length)remove.checked=false;});
    remove.addEventListener("change",()=>{if(remove.checked)fileInput.value="";});
    fields.splice(1,0,fileField,removal);
   }else fields.splice(1,0,fileField);
   editor(guide?"안내 수정":memberTerms("신규회원 안내 작성"),"안내 저장",fields,button=>{
    const textFields=fields.filter(field=>field.querySelector("textarea"));
    const values=Object.fromEntries(sections.map(([key],index)=>[key,fieldValue(textFields[index])]));
    const file=fileInput.files?.[0];
    const extension=file?.name.toLowerCase().match(/\.(pdf|hwp|hwpx)$/)?.[1];
    if(file&&(!extension||!file.size||file.size>10*1024*1024||file.name.length>180)){
     moduleMsg("파일 이름 180자 이내, 10MB 이하의 PDF·HWP·HWPX 파일을 선택해 주세요.");return;
    }
    const previous=guide?.rules_file_path||null;
    if(!Object.values(values).some(Boolean)&&!file&&(!previous||remove.checked)){
     moduleMsg("안내를 한 항목 이상 입력하거나 회칙 파일을 첨부해 주세요.");return;
    }
    if(guide){
     if(!file&&!remove.checked&&sections.every(([key])=>guide[key]===values[key])){
      moduleMsg("변경된 내용이 없습니다.");return;
     }
     if(!confirm("안내를 변경하면 모든 항목의 확인을 다시 받습니다. 저장할까요?"))return;
    }
    save(button,async()=>{
     let path=remove.checked?null:previous;
     let name=path?guide.rules_file_name:null;
     let uploaded=null;
     if(file){
      path=org.id+"/"+crypto.randomUUID()+"."+extension;
      const result=await bucket.upload(path,file,{contentType:extension==="pdf"?"application/pdf":"application/octet-stream"});
      if(result.error)return result;
      uploaded=path;
      name=file.name;
     }
     const attachment={rules_file_path:path,rules_file_name:name};
     const query=guide?table("organization_welcome_guides").update({...values,...attachment,revision:guide.revision+1})
      .eq("organization_id",org.id).eq("revision",guide.revision):table("organization_welcome_guides")
      .insert({...values,...attachment,organization_id:org.id});
     const result=await query.select("organization_id").single();
     const unused=result.error?uploaded:previous!==path?previous:null;
     if(unused)Promise.resolve(bucket.remove([unused])).catch(()=>{});
     return result;
    },renderWelcomeGuide);
   });
  }
  if(!guide){root.append(el("p",memberTerms("등록된 신규회원 안내가 없습니다."),"muted"));return;}
  const checkSets=new Map();
  for(const check of checks){
   if(!checkSets.has(check.user_id))checkSets.set(check.user_id,new Set());
   checkSets.get(check.user_id).add(check.section);
  }
  const mine=checkSets.get(userId)||new Set();
  root.append(el("p","내 확인 · "+visible.filter(([key])=>mine.has(key)).length+" / "+visible.length+"개","attendance-summary"));
  for(const [key,label] of visible){
   const card=article(label,guide[key]);
   if(key==="rules"&&guide.rules_file_path){
    const isPdf=guide.rules_file_path.endsWith(".pdf");
    const fileLink=el("a",(isPdf?"회칙 열기 · ":"회칙 다운로드 · ")+guide.rules_file_name,"button button-ghost");
    fileLink.target="_blank";
    fileLink.rel="noopener noreferrer";
    const fileStatus=el("p","회칙 파일을 불러오는 중…","muted");
    card.append(fileStatus);
    bucket.createSignedUrl(guide.rules_file_path,1800,isPdf?{}:{download:guide.rules_file_name}).then(result=>{
     if(result.error||!result.data?.signedUrl)throw result.error||new Error("파일 주소 없음");
     if(!current()||!root.contains(card))return;
     fileLink.href=result.data.signedUrl;
     fileStatus.replaceWith(fileLink);
    }).catch(()=>{
     if(current()&&root.contains(card))fileStatus.textContent="회칙 파일을 열 수 없습니다. 안내를 다시 열어 주세요.";
    });
   }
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
   detail.append(el("summary",memberTerms("회원 확인 현황 · 완료 ")+complete.length+" / "+members.length+"명"));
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
   const visibility=makeSelect("공개 범위","care-visibility",[["admin","관리자만"],["members",memberTerms("모임 회원")]],edit?.shared?"members":"admin");
   title.querySelector("input").maxLength=120;
   announcement.querySelector("textarea").maxLength=2000;
   const form=editor(edit?"경조사 수정":"새 경조사 등록","저장",[category,date,title,announcement,visibility],button=>{
    const values={category:fieldValue(category),event_date:fieldValue(date),title:fieldValue(title),
     announcement:fieldValue(announcement),shared:fieldValue(visibility)==="members"};
    if(!values.event_date||!values.title){moduleMsg("날짜와 제목을 입력해 주세요.");return;}
    if(values.shared&&!edit?.shared&&!confirm(memberTerms("제목과 안내를 모임 회원에게 공개할까요?")))return;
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
    (admin?" · "+(event.shared?memberTerms("회원 공개"):"관리자만"):""));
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

 function bookingTime(minutes){
  return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
 }
 function bookingMinute(value){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return NaN;
  const [hours,minutes]=value.split(":").map(Number);
  return hours*60+minutes;
 }
 function bookingNow(){
  const now=new Date();
  const date=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const time=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(now);
  return {date,minute:bookingMinute(time)};
 }
 function bookingGaps(start,end,bookings){
  const result=[];
  let cursor=start;
  for(const row of [...bookings].sort((a,b)=>a.start_min-b.start_min)){
   if(row.end_min<=cursor)continue;
   if(row.start_min>=end)break;
   if(cursor<row.start_min)result.push([cursor,row.start_min]);
   cursor=Math.max(cursor,row.end_min);
  }
  if(cursor<end)result.push([cursor,end]);
  return result;
 }

 async function renderResourceBooking(resourceId=null,date=bookingNow().date,editingId=null){
  const {org,userId,root,admin,current,table,save,editor}=context("resource_booking");
  loading(root,"예약 현황을");
  const resources=await loadPagedRows(()=>table("organization_reservable_resources")
   .select("id,name,kind,description,opens_min,closes_min,active").eq("organization_id",org.id).order("name").order("id"));
  if(!current())return;
  const visible=admin?resources:resources.filter(resource=>resource.active);
  const selected=visible.find(resource=>resource.id===resourceId)||visible[0];
  root.replaceChildren();
  const edit=admin?resources.find(resource=>resource.id===editingId):null;
  if(admin){
   const name=makeField("대상 이름","booking-resource-name","text",edit?.name||"","예: 코트 1번");
   const kind=makeSelect("구분","booking-resource-kind",[["place","장소"],["equipment","장비"]],edit?.kind||"place");
   const opening=makeField("이용 시작 시각","booking-resource-open","time",bookingTime(edit?.opens_min??360));
   const closing=makeField("이용 종료 시각","booking-resource-close","time",bookingTime(edit?.closes_min??1320));
   const info=makeTextArea("이용 안내 (선택)","booking-resource-description",edit?.description||"","");
   const active=makeSelect("예약 상태","booking-resource-active",[["yes","예약 받기"],["no","예약 중지"]],edit?.active===false?"no":"yes");
   name.querySelector("input").maxLength=100;
   info.querySelector("textarea").maxLength=500;
   const form=editor(edit?"예약 대상 수정":"예약 대상 등록","대상 저장",[name,kind,opening,closing,info,active],button=>{
    const opens=bookingMinute(fieldValue(opening));
    const closes=bookingMinute(fieldValue(closing));
    const label=fieldValue(name);
    if(!label||!Number.isFinite(opens)||!Number.isFinite(closes)||opens>=closes){
     moduleMsg("대상 이름을 입력하고 이용 종료 시각을 시작 시각보다 늦게 선택해 주세요.");return;
    }
    const values={name:label,kind:fieldValue(kind),description:fieldValue(info),opens_min:opens,closes_min:closes,active:fieldValue(active)==="yes"};
    save(button,()=>edit?table("organization_reservable_resources").update(values).eq("organization_id",org.id).eq("id",edit.id).select("id").single():
     table("organization_reservable_resources").insert({...values,organization_id:org.id}).select("id").single(),
    data=>renderResourceBooking(data.id,date));
   },!!edit);
   if(edit)form.append(act("수정 취소","button-ghost",()=>handle(renderResourceBooking(selected?.id,date))));
  }
  if(!selected){root.append(el("p","예약할 수 있는 장소나 장비가 없습니다.","muted"));return;}
  const filters=el("div",null,"module-tools");
  const resource=makeSelect("장소·장비","booking-resource-picker",
   visible.map(item=>[item.id,(item.kind==="place"?"장소 · ":"장비 · ")+item.name+(item.active?"":" (예약 중지)")]),selected.id);
  const day=makeField("조회 날짜","booking-date-picker","date",date);
  const change=()=>{
   const value=fieldValue(day);
   if(value)handle(renderResourceBooking(fieldValue(resource),value));
  };
  resource.querySelector("select").addEventListener("change",change);
  day.querySelector("input").addEventListener("change",change);
  filters.append(resource,day);
  if(admin)filters.append(act("선택한 대상 수정","button-ghost",()=>handle(renderResourceBooking(selected.id,date,selected.id))));
  root.append(filters);
  const content=el("div");
  const viewIsCurrent=()=>current()&&root.contains(content);
  content.append(el("p","이용 시간 "+bookingTime(selected.opens_min)+"–"+bookingTime(selected.closes_min)+" · 한국 시간","attendance-summary"));
  if(selected.description)content.append(el("p",selected.description,"muted"));
  root.append(content);
  const records=await loadPagedRows(()=>table("organization_resource_bookings")
   .select("id,start_min,end_min,purpose,booked_by,blocked").eq("organization_id",org.id).eq("resource_id",selected.id)
   .eq("booking_date",date).eq("cancelled",false).order("start_min").order("id"));
  if(!viewIsCurrent())return;
  const now=bookingNow();
  const first=Math.max(selected.opens_min,date===now.date?now.minute:0);
  const gaps=selected.active&&date>=now.date?bookingGaps(first,selected.closes_min,records):[];
  content.append(el("h3","빈 시간"));
  if(!gaps.length)content.append(el("p",date<now.date?"지난 날짜입니다.":selected.active?"예약 가능한 시간이 없습니다.":"예약이 중지된 대상입니다.","muted"));
  const slotActions=el("div",null,"module-tools");
  content.append(slotActions);
  if(gaps.length){
   const firstGap=gaps[0];
   const from=makeField("시작 시간","booking-start","time",bookingTime(firstGap[0]));
   const to=makeField("종료 시간","booking-end","time",bookingTime(Math.min(firstGap[0]+60,firstGap[1])));
   const purpose=makeField("용도 (선택)","booking-purpose","text","","예: 정기 운동");
   purpose.querySelector("input").maxLength=120;
   const kind=admin?makeSelect("예약 방식","booking-kind",[["open","일반 예약"],["blocked","점검 등 사용 차단"]],"open"):null;
   const form=makeForm("booking-form","예약하기");
   form.prepend(from,to,purpose,...(kind?[kind]:[]));
   for(const [start,end] of gaps){
    slotActions.append(act(bookingTime(start)+"–"+bookingTime(end),"button-ghost",()=>{
     from.querySelector("input").value=bookingTime(start);
     to.querySelector("input").value=bookingTime(Math.min(start+60,end));
     from.querySelector("input").focus();
    }));
   }
   const requestId=crypto.randomUUID();
   form.addEventListener("submit",event=>{
    event.preventDefault();
    if(!viewIsCurrent())return;
    const start=bookingMinute(fieldValue(from));
    const end=bookingMinute(fieldValue(to));
    const blocked=!!kind&&fieldValue(kind)==="blocked";
    const currentTime=bookingNow();
    if(!gaps.some(([min,max])=>start>=min&&end<=max&&start<end)||date<currentTime.date||(date===currentTime.date&&start<currentTime.minute)){
     moduleMsg("빈 시간 안에서 예약 시간을 선택해 주세요.");return;
    }
    if(blocked&&!confirm("이 시간대를 점검 등으로 막을까요?"))return;
    const record={id:requestId,organization_id:org.id,resource_id:selected.id,booking_date:date,start_min:start,end_min:end,
     purpose:fieldValue(purpose),booked_by:userId,blocked};
    save(form.querySelector('[type="submit"]'),async()=>{
     const result=await table("organization_resource_bookings").insert(record);
     if(result.error?.code==="23P01"){
      if(viewIsCurrent())await renderResourceBooking(selected.id,date);
      return {error:new Error("다른 예약과 시간이 겹칩니다. 갱신된 빈 시간을 확인해 주세요.")};
     }
     if(result.error?.code==="23505"){
      const existing=await table("organization_resource_bookings").select("id").match({...record,cancelled:false}).maybeSingle();
      return existing.data?existing:{error:existing.error||new Error("이전에 저장한 예약을 확인해 주세요.")};
     }
     return result;
    },()=>renderResourceBooking(selected.id,date));
   });
   content.append(form);
  }
  content.append(el("h3","예약된 시간"));
  if(!records.length)content.append(el("p","등록된 예약이 없습니다.","muted"));
  for(const row of records){
   const title=bookingTime(row.start_min)+"–"+bookingTime(row.end_min);
   const description=row.blocked?"사용 차단":row.booked_by===userId?"내 예약":"예약 · "+accountNickname(row.booked_by);
   const card=article(title,description+(row.purpose?" · "+row.purpose:""));
   if(admin||(!row.blocked&&row.booked_by===userId&&(date>now.date||(date===now.date&&row.start_min>now.minute)))){
    const cancel=act(row.blocked?"차단 해제":"예약 취소","button-ghost",()=>{
     if(!viewIsCurrent()||!confirm(row.blocked?"이 시간의 차단을 해제할까요?":"예약을 취소할까요?"))return;
     save(cancel,()=>table("organization_resource_bookings").update({cancelled:true}).eq("organization_id",org.id)
      .eq("id",row.id).eq("cancelled",false).select("id").single(),()=>renderResourceBooking(selected.id,date));
    });
    card.append(cancel);
   }
   content.append(card);
  }
 }

 function saveRecord(moduleContext,button,name,edit,data,refresh){
  const {org,table,save}=moduleContext;
  return save(button,()=>edit
   ? table(name).update(data).eq("organization_id",org.id).eq("id",edit.id).select("id").single()
   : table(name).insert({...data,organization_id:org.id}),refresh);
 }

 function subgroupLabel(group){
  return group.title+(group.archived?" (보관)":"");
 }

 async function renderSubgroups(groupId="",editorMode="",postId=""){
  const moduleContext=context("subgroups");
  const {org,root,admin,current,table,read,save,editor}=moduleContext;
  root.replaceChildren(el("p","소그룹을 불러오는 중…","muted"));
  const groups=await read("organization_subgroups","id,title,description,leader_user_id,archived","title");
  if(!current())return;
  const group=groups.find(item=>item.id===groupId)||groups.find(item=>!item.archived)||groups[0];
  const [members,posts,directory]=await Promise.all([
   group?loadPagedRows(()=>table("organization_subgroup_members").select("user_id")
    .eq("organization_id",org.id).eq("subgroup_id",group.id).order("user_id")):[],
   group?loadPagedRows(()=>table("organization_activity_entries").select("id,entry_date,kind,title,details")
    .eq("organization_id",org.id).eq("subgroup_id",group.id).in("kind",["notice","schedule"])
    .order("entry_date",{ascending:false}).order("id")):[],
   admin?callMemberManager("list").catch(()=>null):null
  ]);
  if(!current())return;
  root.replaceChildren();
  const memberOptions=(directory?.members||[]).filter(member=>member.status==="active")
   .map(member=>[member.user_id,accountNickname(member.user_id)])
   .sort((a,b)=>a[1].localeCompare(b[1],"ko"));
  const show=(id=group?.id||"",mode="",post="")=>handle(renderSubgroups(id,mode,post));
  const toolbar=el("div",null,"module-tools");
  if(group){
   const picker=makeSelect("소그룹 선택","subgroup-picker",groups.map(item=>[item.id,subgroupLabel(item)]),group.id);
   picker.addEventListener("change",()=>show(fieldValue(picker)));
   toolbar.append(picker);
  }
  if(admin)toolbar.append(act("소그룹 만들기","button-primary",()=>show(group?.id,"create")));
  root.append(toolbar);
  if(admin&&(editorMode==="create"||editorMode==="edit")){
   const edit=editorMode==="edit"?group:null;
   const title=makeField("소그룹 이름","subgroup-name","text",edit?.title||"","예: 1구역, 러닝 초급반");
   const description=makeTextArea("소개","subgroup-description",edit?.description||"","");
   title.querySelector("input").maxLength=100;
   description.querySelector("textarea").maxLength=500;
   const leaderOptions=[["","미지정"],...memberOptions];
   if(edit?.leader_user_id&&!leaderOptions.some(([id])=>id===edit.leader_user_id))
    leaderOptions.push([edit.leader_user_id,accountNickname(edit.leader_user_id,"기존 담당자")]);
   const leader=makeSelect("담당자","subgroup-leader",leaderOptions,edit?.leader_user_id||"");
   const formFields=[title,leader,description];
   if(!directory)formFields.push(el("p","담당자 선택 목록을 불러오지 못했습니다.","muted"));
   const fieldsForm=editor(edit?"소그룹 수정":"새 소그룹","저장",formFields,button=>{
    const data={title:fieldValue(title),description:fieldValue(description),
     leader_user_id:fieldValue(leader)||null};
    if(!data.title){moduleMsg("소그룹 이름을 입력해 주세요.");return;}
    save(button,()=>edit
     ? table("organization_subgroups").update(data).eq("organization_id",org.id).eq("id",edit.id).select("id").single()
     : table("organization_subgroups").insert({...data,organization_id:org.id}).select("id").single(),
     saved=>renderSubgroups(saved.id));
   },true);
   fieldsForm.append(act("취소","button-ghost",()=>show()));
  }
  if(!group){
   root.append(el("p","등록된 소그룹이 없습니다.","muted"));
   return;
  }
  const overview=el("article",null,"notice-card");
  overview.append(el("h3",subgroupLabel(group)),el("p","담당 · "+accountNickname(group.leader_user_id,group.leader_user_id?"별명 미등록":"미지정")));
  if(group.description)overview.append(el("p",group.description));
  if(admin){
   const actions=el("div",null,"module-tools");
   const archive=act(group.archived?"보관 해제":"보관하기","button-ghost",()=>{
    saveRecord(moduleContext,archive,"organization_subgroups",group,{archived:!group.archived},()=>renderSubgroups(group.id));
   });
   actions.append(act("소그룹 수정","button-ghost",()=>show(group.id,"edit")),archive);
   overview.append(actions);
  }
  root.append(overview);
  const roster=el("article",null,"notice-card");
  roster.append(el("h3",memberTerms("구성원")+" "+members.length+"명"));
  for(const member of members){
   const row=el("div",null,"module-tools");
   row.append(el("span",accountNickname(member.user_id)));
   if(admin&&!group.archived){
    const remove=act("배정 해제","button-ghost",()=>save(remove,()=>table("organization_subgroup_members")
     .delete().eq("organization_id",org.id).eq("subgroup_id",group.id).eq("user_id",member.user_id),
     ()=>renderSubgroups(group.id)));
    remove.setAttribute("aria-label",accountNickname(member.user_id)+" 배정 해제");
    row.append(remove);
   }
   roster.append(row);
  }
  if(admin&&!group.archived){
   const assigned=new Set(members.map(member=>member.user_id));
   const available=memberOptions.filter(([id])=>!assigned.has(id));
   if(available.length){
    const picker=makeSelect("배정할 구성원","subgroup-member",[["","선택"],...available],"");
    const add=act("배정","button-ghost",()=>{
     const userId=fieldValue(picker);
     if(!userId){moduleMsg("배정할 구성원을 선택해 주세요.");return;}
     save(add,()=>table("organization_subgroup_members").insert({organization_id:org.id,subgroup_id:group.id,user_id:userId}),
      ()=>renderSubgroups(group.id));
    });
    roster.append(picker,add);
   }else if(!directory)roster.append(el("p","배정할 구성원 목록을 불러오지 못했습니다.","muted"));
  }
  root.append(roster);
  if(admin&&!group.archived){
   const edit=posts.find(item=>item.id===postId);
   const kind=makeSelect("구분","subgroup-post-kind",[["notice","공지"],["schedule","일정"]],"notice");
   const date=makeField("날짜","subgroup-post-date","date",edit?.entry_date||localToday(),"");
   const title=makeField("제목","subgroup-post-title","text",edit?.title||"","");
   const details=makeTextArea("내용","subgroup-post-details",edit?.details||"","");
   title.querySelector("input").maxLength=120;
   details.querySelector("textarea").maxLength=4000;
   const fieldsForm=editor(edit?"공지·일정 수정":"공지·일정 등록","저장",edit?[date,title,details]:[kind,date,title,details],button=>{
    const data={entry_date:fieldValue(date),title:fieldValue(title),details:fieldValue(details)};
    if(!data.entry_date||!data.title||!data.details){moduleMsg("날짜, 제목과 내용을 입력해 주세요.");return;}
    if(!edit)Object.assign(data,{kind:fieldValue(kind),subgroup_id:group.id});
    saveRecord(moduleContext,button,"organization_activity_entries",edit,data,()=>renderSubgroups(group.id));
   },!!edit);
   if(edit)fieldsForm.append(act("취소","button-ghost",()=>show()));
  }
  root.append(el("h3","소그룹 공지·일정"));
  if(!posts.length)root.append(el("p","등록된 공지나 일정이 없습니다.","muted"));
  for(const post of posts){
   const card=el("article",null,"notice-card");
   card.append(el("h3",post.title),el("p",post.entry_date+" · "+(post.kind==="notice"?"공지":"일정")),
    el("p",post.details,"notice-content"));
   if(admin&&!group.archived)card.append(act("수정","button-ghost",()=>show(group.id,"",post.id)));
   root.append(card);
  }
 }

 async function renderActivityHandover(editId="",scope="*",pendingOnly=false){
  const moduleContext=context("activity_handover");
  const {org,root,admin,current,table,read,editor}=moduleContext;
  root.replaceChildren(el("p","활동 일지를 불러오는 중…","muted"));
  const [groups,items]=await Promise.all([
   read("organization_subgroups","id,title,archived","title"),
   loadPagedRows(()=>table("organization_activity_entries")
    .select("id,entry_date,subgroup_id,title,details,next_steps,participant_count,completed")
    .eq("organization_id",org.id).eq("kind","activity").order("entry_date",{ascending:false}).order("id"))
  ]);
  if(!current())return;
  root.replaceChildren();
  const show=(id="",selected=scope,pending=pendingOnly)=>handle(renderActivityHandover(id,selected,pending));
  const groupNames=new Map(groups.map(group=>[group.id,subgroupLabel(group)]));
  const edit=admin?items.find(item=>item.id===editId):null;
  if(admin){
   const choices=[["","모임 전체"],...groups.filter(group=>!group.archived||group.id===edit?.subgroup_id)
    .map(group=>[group.id,subgroupLabel(group)])];
   const group=makeSelect("기록 대상","activity-group",choices,edit?.subgroup_id||(scope==="*"?"":scope));
   if(group.querySelector("select").selectedIndex<0)group.querySelector("select").value="";
   const date=makeField("활동 날짜","activity-date","date",edit?.entry_date||localToday(),"");
   const title=makeField("제목","activity-title","text",edit?.title||"","예: 송년회 운영 기록");
   const count=makeField("참석 인원 (선택)","activity-count","number",edit?.participant_count??"","");
   count.querySelector("input").max="100000";
   const details=makeTextArea("진행 내용·개선점","activity-details",edit?.details||"","준비물, 진행 순서, 잘된 점 등을 기록하세요.");
   const handover=makeTextArea("인수인계 사항 (선택)","activity-next",edit?.next_steps||"","다음 담당자가 확인하거나 처리할 일을 기록하세요.");
   title.querySelector("input").maxLength=120;
   details.querySelector("textarea").maxLength=4000;
   handover.querySelector("textarea").maxLength=2000;
   const fieldsForm=editor(edit?"활동 일지 수정":"활동 일지 등록","저장",[group,date,title,count,details,handover],button=>{
    const countValue=fieldValue(count);
    const data={subgroup_id:fieldValue(group)||null,entry_date:fieldValue(date),
     title:fieldValue(title),details:fieldValue(details),next_steps:fieldValue(handover),
     participant_count:countValue===""?null:Number(countValue)};
    if(!data.entry_date||!data.title||!data.details){moduleMsg("날짜, 제목과 진행 내용을 입력해 주세요.");return;}
    if(!edit)data.kind="activity";
    if(edit&&data.next_steps!==edit.next_steps)data.completed=false;
    saveRecord(moduleContext,button,"organization_activity_entries",edit,data,
     ()=>renderActivityHandover("",data.subgroup_id||"",false));
   },!!edit);
   if(edit)fieldsForm.append(act("취소","button-ghost",()=>show()));
  }
  const toolbar=el("div",null,"module-tools");
  const filter=makeSelect("기록 대상 보기","activity-scope",[["*","전체 기록"],["","모임 전체"],
   ...groups.map(group=>[group.id,subgroupLabel(group)])],scope);
  filter.querySelector("select").value=scope;
  filter.addEventListener("change",()=>show("",fieldValue(filter)));
  const pendingLabel=el("label","미완료 인수인계만");
  const pendingInput=el("input");
  pendingInput.type="checkbox";
  pendingInput.checked=pendingOnly;
  pendingInput.addEventListener("change",()=>show("",scope,pendingInput.checked));
  pendingLabel.prepend(pendingInput);
  toolbar.append(filter,pendingLabel);
  root.append(toolbar);
  const visible=items.filter(item=>(scope==="*"||(item.subgroup_id||"")===scope)
   &&(!pendingOnly||(item.next_steps&&!item.completed)));
  if(!visible.length)root.append(el("p","표시할 활동 일지가 없습니다.","muted"));
  for(const item of visible){
   const card=el("article",null,"notice-card");
   const count=item.participant_count===null?"":" · 참석 "+item.participant_count+"명";
   card.append(el("h3",item.title),el("p",item.entry_date+" · "+(groupNames.get(item.subgroup_id)||"모임 전체")+count),
    el("p",item.details,"notice-content"));
   if(item.next_steps){
    card.append(el("strong",item.completed?"인수인계 완료":"인수인계 대기"),el("p",item.next_steps,"notice-content"));
   }
   if(admin){
    const actions=el("div",null,"module-tools");
    actions.append(act("일지 수정","button-ghost",()=>show(item.id)));
    if(item.next_steps){
     const toggle=act(item.completed?"완료 해제":"인수인계 완료","button-ghost",()=>{
      saveRecord(moduleContext,toggle,"organization_activity_entries",item,{completed:!item.completed},
       ()=>renderActivityHandover("",scope,pendingOnly));
     });
     actions.append(toggle);
    }
    card.append(actions);
   }
   root.append(card);
  }
 }


 async function renderScripture(){
  const moduleContext=context("scripture");
  loading(moduleContext.root,"경전 모듈을");
  const {openScripture}=await import("./scripture.mjs?v=20261209-scripture");
  if(!moduleContext.current())return;
  await openScripture({...moduleContext,el,act,makeSelect,makeField,makeTextArea,
   moduleMsg,localToday,loadPagedRows,accountNickname,openSocialShare});
 }

 async function renderClassPasses(){
  const moduleContext=context("class_passes");
  loading(moduleContext.root,"수업 이용권을");
  const {openClassPasses}=await import("./class-passes.mjs?v=20261209-class-passes");
  if(!moduleContext.current())return;
  await openClassPasses({...moduleContext,el,act,makeSelect,makeField,loadPagedRows,localToday,rosterName,moduleMsg});
 }

 async function renderOperationRequests(){
  const moduleContext=context("operation_requests");
  loading(moduleContext.root,"운영 요청을");
  const {openOperationRequests}=await import("./operation-requests.mjs?v=20261209-closing-finance");
  if(!moduleContext.current())return;
  await openOperationRequests({...moduleContext,el,act,makeSelect,makeField,makeTextArea,money,accountNickname,moduleMsg,callMemberManager,supabase});
 }

 async function renderCooking(){
  const moduleContext=context("cooking");
  const {openCooking}=await import("./cooking.mjs?v=20261210-cooking");
  if(!moduleContext.current())return;
  await openCooking({...moduleContext,el,act,makeField,makeTextArea,accountNickname,moduleMsg});
 }

 async function renderHiking(){
  const moduleContext=context("hiking");
  const {openHiking}=await import("./hiking.mjs?v=20261210-hiking");
  if(!moduleContext.current())return;
  await openHiking({...moduleContext,el,act,makeSelect,makeField,makeTextArea,loadPagedRows,localToday,rosterName,moduleMsg});
 }

 async function renderFishing(){
  const moduleContext=context("fishing");
  const {openFishing}=await import("./fishing.mjs?v=20261211-onboarding");
  if(!moduleContext.current())return;
  await openFishing({...moduleContext,el,act,makeField,makeSelect,loadPagedRows,supabase,localToday,accountNickname,moduleMsg});
 }

 async function renderEquipmentShops(editId=""){
  const {org,root,admin,current,table,read,save,editor}=context("equipment_shops");
  const name="organization_equipment_shops";
  loading(root,"구매처를");
  const items=await read(name,"id,title,url","created_at");
  if(!current())return;
  root.replaceChildren();
  function shopUrl(value){
   const safe=safeExternalUrl(value);
   if(!safe)return null;
   const parsed=new URL(safe);
   return parsed.hostname&&!parsed.username&&!parsed.password&&parsed.href.length<=2000?parsed:null;
  }
  const reload=id=>handle(renderEquipmentShops(id));
  const edit=admin?items.find(row=>row.id===editId):null;
  if(admin){
   const title=makeField("사이트 이름","equipment-shop-name","text",edit?.title||"","예: 축구용품 전문점");
   const link=makeField("구매 사이트 링크","equipment-shop-url","url",edit?.url||"","https://");
   title.querySelector("input").maxLength=100;
   link.querySelector("input").maxLength=2000;
   const form=editor(edit?"구매처 수정":"구매처 등록","저장",[title,link],button=>{
    const label=fieldValue(title),url=shopUrl(fieldValue(link));
    if(!label||!url){moduleMsg("사이트 이름과 http 또는 https로 시작하는 주소를 입력해 주세요.");return;}
    const payload={title:label,url:url.href};
    save(button,()=>edit?table(name).update(payload).eq("organization_id",org.id).eq("id",edit.id).select("id").single():
     table(name).insert({...payload,organization_id:org.id}),()=>renderEquipmentShops());
   },!!edit);
   if(edit)form.append(act("취소","button-ghost",()=>reload()));
  }
  for(const item of items){
   const url=shopUrl(item.url);
   const card=el("article",null,"notice-card");
   if(url){
    const link=el("a",item.title,"button button-ghost");
    link.href=url.href;link.target="_blank";link.rel="noopener noreferrer";
    link.setAttribute("aria-label",item.title+" (새 탭)");
    card.append(link,el("p",url.hostname,"muted"));
   }else card.append(el("h3",item.title),el("p","사이트 주소를 확인해 주세요.","muted"));
   if(admin){
    const actions=el("div",null,"module-tools");
    const remove=act("삭제","button-danger",()=>{
     if(confirm("이 구매처를 목록에서 삭제할까요?"))save(remove,()=>table(name).delete()
      .eq("organization_id",org.id).eq("id",item.id).select("id").single(),()=>renderEquipmentShops());
    });
    actions.append(act("수정","button-ghost",()=>reload(item.id)),remove);
    card.append(actions);
   }
   root.append(card);
  }
  if(!items.length)root.append(el("p","등록된 구매처가 없습니다.","muted"));
 }

 return {equipment_shops:renderEquipmentShops,fishing:renderFishing,hiking:renderHiking,cooking:renderCooking,operation_requests:renderOperationRequests,class_passes:renderClassPasses,scripture:renderScripture,subgroups:renderSubgroups,activity_handover:renderActivityHandover,duty_roster:renderDutyRoster,volunteer_hours:renderVolunteerHours,study:renderStudy,welcome_guide:renderWelcomeGuide,member_care:renderMemberCare,resource_booking:renderResourceBooking};
}
