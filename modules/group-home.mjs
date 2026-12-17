import {withListTimeout} from "./reads.mjs?v=1";
import {duesPersonal} from "./assistant-actions.mjs?v=3";

const picks={
 sports:["tournament","meals","event_expenses","running","riding","golf","league","player_stats","gear"],
 social:["photos","polls","group_orders","event_expenses","trips"],
 alumni:["member_care","cohorts","officers","subgroups","welcome_guide","photos"],
 religious:["scripture","duty_roster","subgroups","volunteer_hours"],
 school:["class_passes","resources","study","tasks"],
 volunteer:["duty_roster","volunteer_hours","activity_handover"],
 company:["tasks","shifts","suggestions","meetings","activity_handover","resource_booking"],
 other:["schedule","attendance","polls","tasks","suggestions"]
};
export function suggested(type){return picks[type]||picks.other;}
export function dailyReader(db,org,viewer,admin,day){
 const year=Number(day.slice(0,4)),month=Number(day.slice(5,7));
 const query=(table,cols,options)=>db.from(table).select(cols,options).eq("organization_id",org);
 async function get(q){
  const res=await withListTimeout(q);
  if(res.error)throw res.error;
  return res;
 }
 let personPromise;
 const person=()=>personPromise??=get(query("organization_people","id,payment_plan").eq("linked_user_id",viewer).eq("is_active",true).limit(2))
  .then(({data})=>data.length===1?data[0]:null);
 return async key=>{
  if(key==="schedule"){
   const {data,count}=await get(query("organization_schedules","title,event_time",{count:"exact"}).eq("event_date",day).order("event_time",{nullsFirst:false}).order("id").limit(1));
   const s=data[0];
   return s?[s.event_time?.slice(0,5),s.title,count>1?"외 "+(count-1)+"건":""].filter(Boolean).join(" "):"오늘 일정 없음";
  }
  if(key==="notices"){
   const {data}=await get(query("organization_notices","title,is_pinned").order("is_pinned",{ascending:false}).order("created_at",{ascending:false}).order("id").limit(1));
   return data[0]?(data[0].is_pinned?"고정 · ":"")+data[0].title:"등록된 공지 없음";
  }
  if(key==="dues"&&admin){
   const {data}=await get(db.rpc("momo_totals",{org}));
   const d=data?.dues;
   return d?"연납 "+d.paid+"/"+d.annual+"명 · "+month+"월 월납 "+d.checked+"/"+d.monthly+"명":"집계 비공개";
  }
  const me=admin?null:await person();
  if(!admin&&!me)return "회원 계정 연결 확인";
  if(key==="dues"){
   const {data}=await get(query("organization_dues","annual_paid,monthly_paid,payment_plan").eq("dues_year",year).eq("person_id",me.id).maybeSingle());
   return duesPersonal(me,data,month);
  }
  const events=await get(query("attendance_events","id",{count:"exact"}).eq("event_date",day).order("id").limit(51));
  if(!events.data.length)return "오늘 출석 행사 없음";
  if(events.count>50)return "행사 "+events.count+"건 · 상세 보기";
  const count=async present=>{
   let q=query("attendance_records","event_id",{count:"exact",head:true}).in("event_id",events.data.map(e=>e.id));
   if(me)q=q.eq("person_id",me.id);
   if(present)q=q.eq("is_present",true);
   const r=await get(q);
   if(r.count==null)throw Error();
   return r.count;
  };
  const [total,yes]=await Promise.all([count(false),count(true)]);
  if(yes>total)throw Error();
  if(!total)return "아직 출석 기록 없음";
  if(me)return "참석 "+yes+"회 · 불참 "+(total-yes)+"회";
  return events.data.length===1?"참석 "+yes+" / "+total+"명":"행사 "+events.data.length+"건 · 참석 "+yes+" / 기록 "+total+"건";
 };
}

export function mountHome({root,cards,admin,read,day,preferences,save,valid,large,setLarge,back,assistant,settings}){
 const node=(tag,text,cls)=>{
  const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;
 };
 const button=(title,fn)=>{const b=node("button",title);b.type="button";b.onclick=()=>{if(valid())fn();};return b;};
 const title=node("div",null,"today-title");
 const heading=node("h2","오늘 · "+Number(day.slice(5,7))+"월 "+Number(day.slice(8))+"일");
 const size=button("큰 글씨",()=>{large=!large;setLarge(large);size.setAttribute("aria-pressed",String(large));});
 size.setAttribute("aria-pressed",String(!!large));
 const guide=node("details",null,"welcome-note");
 guide.open=!preferences.guideSeen;
 guide.append(node("summary",admin?"관리자 첫 사용 안내":"모임 이용 안내"),
  node("p",admin?"아래 요약을 누르면 관리 화면이 열립니다. 관리항목 설정에서 기능과 공개 범위를 정하고, 우리 모임 시작하기에서 회원을 초대하세요.":"요약을 누르면 자세한 내용을 볼 수 있습니다. 자주 쓰는 기능은 즐겨찾기 편집에서 고르세요. 내 출석과 회비가 보이지 않으면 관리자에게 계정 연결을 요청하세요."),
  button("확인했어요",()=>{save({guideSeen:true});guide.open=false;}));
 guide.ontoggle=()=>{if(valid()&&!guide.open&&!preferences.guideSeen)save({guideSeen:true});};
 const grid=node("div",null,"today-cards");
 const items=[["schedule","오늘 일정"],["notices","공지사항"],["attendance",admin?"오늘 출석":"내 출석 · 오늘"],["dues",admin?"회비 현황":"내 회비"]].filter(([key])=>cards.has(key));
 let version=0;
 const reload=()=>{
  const token=++version;
  grid.replaceChildren();
  const lookup=read();
  for(const [key,label] of items){
   const card=button("",()=>cards.get(key).click()),value=node("strong","확인 중…");
   card.append(node("span",label),value);grid.append(card);
   Promise.resolve().then(()=>lookup(key)).then(text=>{
    if(valid()&&token===version){value.textContent=text;value.title=text;}
   }).catch(()=>{if(valid()&&token===version)value.textContent="조회 지연 · 상세 보기";});
  }
 };
 title.append(heading,size);
 if(items.length)title.append(button("새로고침",reload));
 const nav=node("nav",null,"group-nav");nav.setAttribute("aria-label","모임 빠른 이동");
 const scroll=id=>{const target=document.getElementById(id);if(target){target.scrollIntoView({block:"start"});target.focus({preventScroll:true});}};
 nav.append(button("내 모임",back),button("오늘",()=>scroll(root.id)),button("기능 찾기",()=>scroll("hub-query")),button("AI 도우미",assistant));
 root.replaceChildren(title,grid,guide,nav);
 if(admin)guide.insertBefore(button("관리항목 설정",settings),guide.lastElementChild);
 if(items.length)reload();
 return reload;
}
