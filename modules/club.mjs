export function standings(rows){
 const teams=new Map();
 function get(label){
  const key=label.trim().toLowerCase();
  if(!teams.has(key))teams.set(key,{name:label,w:0,d:0,l:0,gf:0,ga:0,points:0});
  return teams.get(key);
 }
 for(const r of rows){
  const a=get(r.title),b=get(r.extra),x=r.score_a,y=r.score_b;
  a.gf+=x;b.gf+=y;a.ga+=y;b.ga+=x;
  if(x===y){a.d++;b.d++;a.points++;b.points++;}
  else{const [win,lose]=x>y?[a,b]:[b,a];win.w++;lose.l++;win.points+=3;}
 }
 const order=(a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf;
 const result=[...teams.values()].sort((a,b)=>order(a,b)||a.name.localeCompare(b.name,"ko"));
 let rank=0;
 return result.map((t,i)=>{if(!i||order(t,result[i-1]))rank=i+1;return {...t,rank};});
}
export function stats(rows){
 const map=new Map();
 for(const r of rows){
  const t=map.get(r.person_id)||{id:r.person_id,games:0,goals:0,assists:0};
  t.games++;t.goals+=r.score_a;t.assists+=r.score_b;map.set(t.id,t);
 }
 return [...map.values()].sort((a,b)=>b.goals-a.goals||b.assists-a.assists);
}
export function cohorts(people){
 const map=new Map();
 for(const person of people){
  const k=person.graduation_cohort??null;
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(person);
 }
 return [...map].sort(([a],[b])=>(a??Infinity)-(b??Infinity));
}
export function gearTotals(rows,loans,today){
 const held=new Map(loans.filter(l=>!l.returned_on).map(l=>[l.gear_id,l]));
 const active=rows.filter(r=>held.has(r.id));
 return {held,available:rows.length-active.length,out:active.length,late:active.filter(r=>held.get(r.id).due_day<today).length};
}
export function periodOf(key,r){return key==="league"?(r.detail||r.day.slice(0,4)):key==="trips"?r.title:key==="shifts"?r.day.slice(0,7):r.day.slice(0,4);}

// Only data visible to the signed-in user is fetched. Server policies also gate each operation.
export async function renderClub(ctx){
 const {db,key,org,user,admin,root,current,load,personName,nickname,today,openExpenses,expensesEnabled}=ctx;
 let period=ctx.period,search=ctx.search||"";
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 function button(text,run,primary=false){
  const b=E("button",text,"button "+(primary?"button-primary":"button-ghost"));b.type="button";b.onclick=()=>{if(current()&&host.isConnected)run(b);};return b;
 }
 const host=E("section",null,"club-panel"),status=E("p",null,"muted");
 status.setAttribute("role","status");
 const table="organization_club_entries",loanTable="organization_gear_loans";
 const query=(t,fields="*")=>db.from(t).select(fields).eq("organization_id",org);
 root.replaceChildren(E("p","자료를 불러오는 중…","muted"));
 const [people,rows,loans,expenses]=await Promise.all([
  ["cohorts","player_stats","gear","shifts"].includes(key)&&(admin||!["gear","shifts"].includes(key))?
   load(()=>query("organization_people","id,full_name,graduation_cohort,linked_user_id,is_active").eq("is_active",true).order("full_name").order("id")):[],
  key==="cohorts"?[]:load(()=>query(table).eq("kind",key).eq("archived",false).order("day",{ascending:false}).order("created_at",{ascending:false}).order("id")),
  key!=="gear"?[]:admin?load(()=>query(loanTable).order("loan_day",{ascending:false}).order("id")):load(()=>query("club_gear_status").order("gear_id")),
  key==="trips"&&expensesEnabled?load(()=>query("organization_event_expenses","id,title,event_date,total_amount").order("event_date",{ascending:false}).order("id")):[]
 ]);
 if(!current())return;
 root.replaceChildren(host);
 const personMap=new Map(people.map(p=>[p.id,personName(p)+(p.graduation_cohort?" ("+p.graduation_cohort+"회)":"")]));
 const name=id=>personMap.get(id)||"이전 회원";
 const memberOptions=[...personMap];
 const note={cohorts:"회원관리의 졸업기수로 자동 분류합니다.",officers:"취임일을 기준으로 연도별로 표시합니다.",league:"승 3점 · 무 1점 · 패 0점. 동점은 득실차, 다득점 순이며 모두 같으면 공동 순위입니다.",player_stats:"출전한 경기마다 선수별로 한 건씩 등록하세요.",trips:"같은 여행명으로 일정을 묶습니다. "+(expensesEnabled?"기존 행사비 정산을 연결합니다. 금액은 중복 합산하지 않습니다.":"공동경비를 연결하려면 행사비 정산을 켜세요."),gear:"장비는 한 점씩 고유 이름으로 등록합니다. 대여자와 이력은 관리자만 봅니다.",shifts:admin?"근무표 등록과 휴가 신청 처리를 할 수 있습니다.":"내 근무와 휴가만 표시합니다. 휴가 신청은 하루 단위입니다.",suggestions:"작성자와 소유자·관리자만 볼 수 있습니다. 익명 건의가 아닙니다."};
 host.append(E("p",note[key],"muted"),status);
 const editor=E("div"),list=E("div"),summary=E("div",null,"club-summary");
 function alertMsg(s){status.textContent=s;status.scrollIntoView({block:"nearest"});}
 let busy=false;
 async function write(b,build){
  if(busy||!current())return;
  busy=true;b.disabled=true;b.textContent="저장 중…";
  const old=b.dataset.original;
  let saved=false;
  try{
   const res=await build().select("id").single();
   if(res.error)throw res.error;
   saved=true;
   if(!current()||!host.isConnected)return;
   await renderClub({...ctx,period,search,notice:"저장했습니다."});
  }catch(err){
   if(current()){
    const msg=saved?"저장했습니다. 목록을 다시 열어 확인하세요.":err.code==="23505"?"같은 장비가 등록되어 있거나 이미 대여 중입니다.":err.code==="PGRST116"?"다른 사람이 변경했거나 권한이 없습니다. 목록을 다시 열어 주세요.":"저장 여부를 확인하지 못했습니다. 다시 등록하기 전에 목록을 확인하세요.";
    if(host.isConnected)alertMsg(msg);else root.replaceChildren(E("p",msg));
   }
  }finally{busy=false;b.disabled=false;b.textContent=old||"저장";}
 }
 function commitButton(label,run){
  const b=button(label,run,true);b.dataset.original=label;return b;
 }
 const update=(r,data)=>db.from(table).update(data).eq("organization_id",org).eq("kind",key).eq("id",r.id).eq("revision",r.revision);
 function formFor(title){
  editor.replaceChildren();
  const form=E("form",null,"module-form club-form");form.append(E("strong",title));editor.append(form);
  const field=(label,type,value="",opts,required=true)=>{
   const wrap=E("label",label),n=E(type==="select"?"select":type==="textarea"?"textarea":"input");
   if(opts){n.append(new Option("선택",""));for(const [v,t] of opts)n.append(new Option(t,v));}
   else if(type!=="textarea")n.type=type;
   if(type==="number"){n.min="0";n.max="9999";n.step="1";}
   if(type==="textarea"){n.rows=4;n.maxLength=1500;}else if(type==="text")n.maxLength=100;
   n.value=value??"";n.required=required;wrap.append(n);form.append(wrap);return n;
  };
  const finish=handler=>{
   const submit=E("button","저장","button button-primary");submit.dataset.original="저장";submit.type="submit";
   form.append(submit,button("취소",()=>{if(!busy)editor.replaceChildren();}));
   form.onsubmit=e=>{e.preventDefault();if(!current()||!host.isConnected||busy)return;handler(submit);};
   form.scrollIntoView({block:"nearest"});
  };
  return {field,finish};
 }
 function edit(r){
  if(busy)return;
  const {field,finish}=formFor(r?"기록 수정":addText);
  const day=field(key==="officers"?"취임일":"날짜","date",r?.day||today);
  const title=field(({officers:"직책",league:"첫 번째 팀",player_stats:"경기명",trips:"여행명",gear:"장비명·관리번호",shifts:admin?"근무 이름":"휴가 제목",suggestions:"건의 제목"})[key],"text",r?.title||(key==="shifts"&&!admin?"휴가":""));
  const second={officers:"임원 이름·기수",league:"두 번째 팀",trips:"장소·시간",gear:"보관 위치",shifts:"시간대"};
  const extra=second[key]&&(key!=="shifts"||admin)?field(second[key],"text",r?.extra,null,["officers","league"].includes(key)):null;
  const selectPerson=key==="player_stats"||key==="shifts"&&admin;
  const who=selectPerson?field("회원","select",r?.person_id,memberOptions):null;
  const scoring=["league","player_stats"].includes(key);
  const first=scoring?field(key==="league"?"첫 팀 득점":"득점","number",r?.score_a??0):null;
  const last=scoring?field(key==="league"?"두 번째 팀 득점":"도움","number",r?.score_b??0):null;
  const bill=key==="trips"&&expensesEnabled?field("공동경비 연결 (선택)","select",r?.expense_id,expenses.map(e=>[e.id,e.event_date+" "+e.title]),false):null;
  const detail=field(key==="league"?"리그·시즌 이름":key==="suggestions"?"건의 내용":key==="trips"?"일정 내용":"메모 (선택)",key==="league"?"text":"textarea",r?.detail??(key==="league"?today.slice(0,4)+" 리그":""),null,["league","suggestions","trips"].includes(key));
  finish(b=>{
   const data={day:day.value,title:title.value.trim(),extra:extra?.value.trim()||"",detail:detail.value.trim()};
   if(!data.title||detail.required&&!data.detail||extra?.required&&!data.extra)return alertMsg("빈칸에 내용을 입력해 주세요.");
   if(scoring)Object.assign(data,{score_a:+first.value,score_b:+last.value});
   if(key==="league"&&data.title.toLowerCase()===data.extra.toLowerCase())return alertMsg("서로 다른 두 팀을 입력하세요.");
   if(who)data.person_id=who.value;
   if(bill)data.expense_id=bill.value||null;
   if(key==="shifts")data.state=admin?"근무":"신청";
   if(key==="suggestions")data.state="접수";
   period=periodOf(key,data);search="";
   write(b,()=>r?update(r,data):db.from(table).insert({...data,organization_id:org,kind:key}));
  });
 }
 function respond(r){
  const {field,finish}=formFor(r.title+" · 처리");
  const states=key==="shifts"?["신청","승인","반려"]:["접수","검토 중","완료"];
  const state=field("처리 상태","select",r.state,states.map(v=>[v,v]));
  const reply=field("답변","textarea",r.reply,null,false);
  finish(b=>write(b,()=>update(r,{state:state.value,reply:reply.value.trim()})));
 }
 function checkout(r){
  const {field,finish}=formFor(r.title+" 대여");
  const who=field("대여 회원","select","",memberOptions),start=field("대여일","date",today),due=field("반납 예정일","date",today);
  start.max=today;
  finish(b=>{
   if(due.value<start.value)return alertMsg("반납 예정일을 확인하세요.");
   write(b,()=>db.from(loanTable).insert({organization_id:org,gear_id:r.id,person_id:who.value,loan_day:start.value,due_day:due.value}));
  });
 }
 const addText=({officers:"임원 등록",league:"경기 결과 등록",player_stats:"출전 기록 등록",trips:"일정 등록",gear:"장비 등록",shifts:admin?"근무 등록":"휴가 신청",suggestions:"건의 작성"})[key];
 const actions=E("div",null,"module-actions");
 if(addText&&(admin||["suggestions","shifts"].includes(key)))actions.append(button("＋ "+addText,()=>edit(null),true));
 if(key==="trips"&&expensesEnabled)actions.append(button("행사비 정산 열기",()=>openExpenses()));
 host.append(actions,editor);
 const periods=[...new Set(rows.map(r=>periodOf(key,r)))];
 const scoped=!["gear","suggestions","cohorts"].includes(key);
 if(scoped&&periods.length){
  const select=E("select");select.setAttribute("aria-label",key==="trips"?"여행 선택":key==="league"?"리그 선택":"기간 선택");
  for(const k of periods)select.append(new Option(k,k));
  period=periods.includes(period)?period:periods[0];select.value=period;
  select.onchange=()=>{period=select.value;draw();};host.append(select);
 }
 const find=E("input");find.type="search";find.placeholder="기록 검색";find.setAttribute("aria-label","기록 검색");find.value=search;
 find.oninput=()=>{search=find.value;filter();};
 host.append(summary,find,list);
 function filter(){
  const q=search.toLowerCase().replace(/\s/g,"");
  for(const card of list.children)card.hidden=!card.textContent.toLowerCase().replace(/\s/g,"").includes(q);
 }
 function draw(){
  list.replaceChildren();summary.replaceChildren();
  const data=rows.filter(r=>!scoped||periodOf(key,r)===period);
  const totals=gearTotals(data,loans,today);
  const line=s=>summary.append(E("p",s));
  if(key==="cohorts"){
   const grouped=cohorts(people);line("활동 회원 "+people.length+"명");
   for(const [year,group] of grouped){
    const card=E("article",null,"custom-record-card");
    card.append(E("strong",(year==null?"기수 미등록":year+"회")+" · "+group.length+"명"),E("p",group.map(personName).join(" · ")));list.append(card);
   }
  }
  if(key==="gear")line("보유 "+rows.length+"점 · 대여 가능 "+totals.available+" · 대여 중 "+totals.out+" · 기한 경과 "+totals.late);
  if(key==="league")for(const t of standings(data))line(t.rank+"위 "+t.name+" · 승점 "+t.points+" · "+t.w+"승 "+t.d+"무 "+t.l+"패 · 득실차 "+(t.gf-t.ga));
  if(key==="player_stats")for(const t of stats(data))line(name(t.id)+" · "+t.games+"경기 · "+t.goals+"득점 · "+t.assists+"도움");
  if(key==="suggestions")line("접수 "+data.filter(r=>r.state==="접수").length+" · 검토 중 "+data.filter(r=>r.state==="검토 중").length+" · 완료 "+data.filter(r=>r.state==="완료").length);
  if(key==="shifts")line("근무 "+data.filter(r=>r.state==="근무").length+"건 · 휴가 신청 "+data.filter(r=>r.state==="신청").length+"건 · 승인 "+data.filter(r=>r.state==="승인").length+"건");
  if(key==="trips"){
   data.sort((a,b)=>a.day.localeCompare(b.day)||a.extra.localeCompare(b.extra));
   const linked=expenses.filter(e=>data.some(r=>r.expense_id===e.id));
   if(linked.length)line("조회 가능한 공동경비 "+linked.length+"건 · "+linked.reduce((s,e)=>s+Number(e.total_amount),0).toLocaleString("ko-KR")+"원");
  }
  for(const r of data){
   const card=E("article",null,"custom-record-card"),buttons=E("div",null,"module-actions");
   const request=key==="suggestions"||key==="shifts"&&r.state!=="근무";
   let title=r.title+(r.extra?" · "+r.extra:"");
   if(key==="league")title=r.title+" "+r.score_a+" : "+r.score_b+" "+r.extra;
   if(key==="player_stats")title=name(r.person_id)+" · "+title+" · "+r.score_a+"득점 "+r.score_b+"도움";
   if(key==="shifts"&&admin&&r.person_id)title=name(r.person_id)+" · "+title;
   card.append(E("small",r.day+(r.state?" · "+r.state:"")+(request&&admin?" · "+nickname(r.created_by):"")),E("strong",title));
   if(r.detail&&key!=="league")card.append(E("p",r.detail));
   if(r.reply)card.append(E("p","답변 · "+r.reply));
   const bill=expenses.find(e=>e.id===r.expense_id);
   if(bill)buttons.append(button("정산 · "+bill.title,()=>openExpenses(bill.id)));
   const loan=totals.held.get(r.id);
   if(key==="gear"){
    card.append(E("p",loan?(loan.due_day<today?"기한 경과":"대여 중")+" · 반납 예정 "+loan.due_day:"대여 가능"));
    if(admin){
     if(loan)card.append(E("small","대여 회원 · "+name(loan.person_id)));
     if(!loan)buttons.append(button("대여 등록",()=>checkout(r)));
     else buttons.append(commitButton("반납 처리",b=>{if(confirm(r.title+"을 반납 처리할까요?"))write(b,()=>db.from(loanTable).update({returned_on:today}).eq("id",loan.id).eq("organization_id",org).is("returned_on",null));}));
     const history=E("details");history.append(E("summary","대여 이력"));
     for(const l of loans.filter(x=>x.gear_id===r.id))history.append(E("p",name(l.person_id)+" · "+l.loan_day+" → "+(l.returned_on||"대여 중")));
     card.append(history);
    }
   }
   if(admin){
    buttons.append(button(request?"처리·답변":"수정",()=>request?respond(r):edit(r)));
    if(!loan){const archive=button("보관",b=>{if(confirm("보관하면 목록에서 숨겨집니다. 계속할까요?"))write(b,()=>update(r,{archived:true}));});archive.dataset.original="보관";buttons.append(archive);}
   }
   card.append(buttons);list.append(card);
  }
  if(!list.childElementCount)list.append(E("p","아직 등록된 내용이 없습니다.","muted"));
  filter();
 }
 draw();status.textContent=ctx.notice||"";
}
