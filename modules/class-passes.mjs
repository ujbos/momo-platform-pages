export async function openClassPasses(context,selectedId=""){
 const {
 org,root,admin,current,table,read,save,editor,el,act,makeSelect,makeField,loadPagedRows,localToday,rosterName,moduleMsg
 }=context;
 const passTable="organization_class_passes";
 const usageTable="organization_class_pass_uses";
 const today=localToday();
 root.replaceChildren(el("p","수업 이용권을 불러오는 중…","muted"));
 const [passes,uses,people]=await Promise.all([
  read(passTable,"id,person_id,title,starts_on,ends_on,session_limit,inactive","created_at"),
  read(usageTable,"id,pass_id,event_id,person_id,attended_on,event_title,voided_at","attended_on"),
  admin?loadPagedRows(()=>table("organization_people").select("id,full_name,linked_user_id,is_active")
   .eq("organization_id",org.id).order("full_name").order("id")):[]
 ]);
 if(!current())return;
 root.replaceChildren();
 const byPerson=new Map(people.map(person=>[person.id,person]));
 const byPass=new Map();
 const usedEvents=new Map();
 for(const entry of uses){
  if(!byPass.has(entry.pass_id))byPass.set(entry.pass_id,[]);
  byPass.get(entry.pass_id).push(entry);
  if(!entry.voided_at){
   if(!usedEvents.has(entry.person_id))usedEvents.set(entry.person_id,new Set());
   usedEvents.get(entry.person_id).add(entry.event_id);
  }
 }
 const selected=admin?passes.find(item=>item.id===selectedId):null;
 const reload=(id="")=>openClassPasses(context,id);
 const fieldValue=field=>field.querySelector("input,select").value.trim();
 const open=id=>reload(id).catch(error=>{if(current())moduleMsg(error.message);});

 if(admin){
  const options=people.filter(person=>person.is_active).map(person=>[person.id,rosterName(person)]);
  if(options.length){
   const person=makeSelect("이용권 받을 사람","class-pass-person",[["","선택"],...options],"");
   const title=makeField("이용권 이름","class-pass-title","text","","예: 배드민턴 수업 10회권");
   title.querySelector("input").maxLength=100;
   const starts=makeField("시작일","class-pass-start","date",today,"");
   const ends=makeField("만료일 (선택)","class-pass-end","date","","");
   const limit=makeField("이용 횟수 (선택)","class-pass-limit","number","","");
   const count=limit.querySelector("input");count.min="1";count.max="1000";count.step="1";
   const hint=el("p","횟수권은 이용 횟수, 기간권은 만료일, 복합권은 두 항목을 모두 입력하세요.","muted");
   editor("수업 이용권 발급","발급",[person,title,starts,ends,limit,hint],button=>{
    const data={organization_id:org.id,person_id:fieldValue(person),title:fieldValue(title),starts_on:fieldValue(starts),
     ends_on:fieldValue(ends)||null,session_limit:fieldValue(limit)?Number(fieldValue(limit)):null};
    if(!data.person_id||!data.title||!data.starts_on||(!data.ends_on&&data.session_limit===null)){
     moduleMsg("받을 사람, 이용권 이름, 시작일과 이용 횟수 또는 만료일을 입력해 주세요.");return;
    }
    if(data.ends_on&&data.ends_on<data.starts_on){moduleMsg("만료일은 시작일보다 빠를 수 없습니다.");return;}
    save(button,()=>table(passTable).insert(data),()=>reload());
   });
  }else root.append(el("p","회원관리에서 활동 중인 명단을 등록하면 이용권을 발급할 수 있습니다.","muted"));
 }
 if(selected)await showAttendance(selected);
 if(!current())return;
 root.append(el("h3",admin?"발급한 이용권":"내 수업 이용권"));
 if(!passes.length)root.append(el("p","발급된 이용권이 없습니다.","muted"));
 for(const pass of passes){
  const used=(byPass.get(pass.id)||[]).filter(entry=>!entry.voided_at).length;
  const limit=pass.session_limit;
  const remaining=limit===null?null:Math.max(0,limit-used);
  const status=pass.inactive?"사용 중지":pass.starts_on>today?"시작 전":pass.ends_on&&pass.ends_on<today?"만료":
   remaining===0?"소진":"이용 가능";
  const card=el("article",null,"notice-card");
  const holder=byPerson.get(pass.person_id);
  card.append(el("h3",pass.title));
  if(admin)card.append(el("p","이용자 · "+(holder?rosterName(holder):"명단에서 삭제된 이용자"),"muted"));
  card.append(el("p",status+" · "+pass.starts_on+" ~ "+(pass.ends_on||"만료일 없음")),
   el("p",remaining===null?"참여 "+used+"회 · 횟수 제한 없음":"사용 "+used+"회 / "+limit+"회 · 잔여 "+remaining+"회","attendance-summary"));
  if(admin){
   const actions=el("div",null,"module-tools");
   if(pass.person_id&&!pass.inactive&&remaining!==0)actions.append(act("출석 반영","button-ghost",()=>open(pass.id)));
   if(pass.person_id){
    const toggle=act(pass.inactive?"사용 재개":"사용 중지","button-ghost",()=>{
     save(toggle,()=>table(passTable).update({inactive:!pass.inactive})
      .eq("organization_id",org.id).eq("id",pass.id).select("id").single(),()=>reload());
    });
    actions.append(toggle);
   }
   card.append(actions);
  }
  const history=byPass.get(pass.id)||[];
  if(history.length){
   const details=el("details",null,"custom-record-card");
   details.append(el("summary","이용 이력 "+history.length+"건"));
   for(const entry of history){
    const row=el("div",null,"module-tools");
    row.append(el("span",entry.attended_on+" · "+entry.event_title+(entry.voided_at?" (반영 취소)":"")));
    if(admin&&!entry.voided_at){
     const undo=act("반영 취소","button-ghost",()=>{
      if(!confirm("이 이용 기록의 반영을 취소할까요?"))return;
      save(undo,()=>table(usageTable).update({voided_at:new Date().toISOString()})
       .eq("organization_id",org.id).eq("id",entry.id).is("voided_at",null).select("id").single(),()=>reload());
     });
     row.append(undo);
    }
    details.append(row);
   }
   card.append(details);
  }
  root.append(card);
 }

 async function showAttendance(pass){
  const [attendance,events]=await Promise.all([
   loadPagedRows(()=>table("attendance_records").select("event_id").eq("organization_id",org.id)
    .eq("person_id",pass.person_id).eq("is_present",true).order("event_id")),
   loadPagedRows(()=>{
    let query=table("attendance_events").select("id,event_date,title").eq("organization_id",org.id)
     .gte("event_date",pass.starts_on);
    if(pass.ends_on)query=query.lte("event_date",pass.ends_on);
    return query.order("event_date",{ascending:false}).order("id");
   })
  ]);
  if(!current())return;
  const attended=new Set(attendance.map(row=>row.event_id));
  const alreadyUsed=usedEvents.get(pass.person_id)||new Set();
  const choices=events.filter(event=>attended.has(event.id)&&!alreadyUsed.has(event.id))
   .map(event=>[event.id,event.event_date+" · "+event.title]);
  if(!choices.length){
   root.append(el("p","유효기간 안에 있으면서 아직 이용권에 반영하지 않은 참석 기록이 없습니다.","muted"),
    act("닫기","button-ghost",()=>open()));
   return;
  }
  const event=makeSelect("참석한 수업","class-pass-event",[["","선택"],...choices],"");
  const form=editor(pass.title+" · 출석 반영","이 출석 반영",[event],button=>{
   const eventId=fieldValue(event);
   if(!eventId){moduleMsg("반영할 출석 기록을 선택해 주세요.");return;}
   save(button,()=>table(usageTable).insert({organization_id:org.id,pass_id:pass.id,event_id:eventId}),
    ()=>reload());
  },true);
  form.append(act("취소","button-ghost",()=>open()));
 }
}
