export function scheduleDatePlan(start,repeat,end){
 if(!start)throw new Error("첫 일정 날짜를 입력해 주세요.");
 if(repeat==="once")return [start];
 if(!end||end<start)throw new Error("반복 종료일을 첫 일정 날짜와 같거나 이후로 선택해 주세요.");
 const [year,month,day]=start.split("-").map(Number);
 const dates=[];
 for(let index=0;index<=52;index++){
  let next;
  if(repeat==="monthly"){
   const lastDay=new Date(Date.UTC(year,month+index,0)).getUTCDate();
   next=new Date(Date.UTC(year,month-1+index,Math.min(day,lastDay)));
  }else{
   next=new Date(Date.UTC(year,month-1,day+index*(repeat==="biweekly"?14:7)));
  }
  const value=next.toISOString().slice(0,10);
  if(value>end)return dates;
  if(index===52)throw new Error("한 번에 최대 52개 일정을 등록할 수 있습니다. 반복 종료일을 앞당겨 주세요.");
  dates.push(value);
 }
 return dates;
}


export const toolsMenu={task:"할 일 등록 준비",handoff:"인수인계 정리",history:"AI 작업 이력",proposal:"외부 AI 제안 검토"};
const words={
 league:["승점","리그전","팀 순위","리그 순위"],player_stats:["개인 기록","득점왕","도움 순위","선수 기록","골 기록"],
 trips:["여행","여행 경비","여행 계획"],gear:["장비 빌리","물품 대여","장비 대여","장비 반납","재고","장비 빌려"],
 shifts:["휴가","연차","근무표","근무 일정"],suggestions:["건의","의견 보내","개선 요청"],
 cohorts:["기수별","졸업생","동기 찾기"],officers:["역대 회장","임원 명단","임원진","전임 회장"],
 tasks:["해야 할 일","업무 목록","할 일","마감일"],members:["연락처","회원 명단","전화번호"],
 schedule:["일정표","달력","행사 일정"],attendance:["출석 체크","출석부"],dues:["납부 내역","회비 납부"],
 finance:["장부","영수증","지출 내역"],photos:["앨범","사진첩"],resource_booking:["장소 예약","시설 예약"],polls:["설문","투표"],
 activity_handover:["활동 일지","업무 일지"],event_expenses:["비용 나누기","공동 경비","행사비"]
};
export const norm=s=>String(s||"").toLowerCase().replace(/[\s·?!.,]/g,"");
export function matchMenu(q,entries){
 const term=norm(q);if(!term)return [];
 const hits=[];
 for(const {key,label,description=""} of entries){
  const name=norm(label);
  const phrases=[name,...(words[key]||[]).map(norm)].filter(Boolean);
  let score=0;
  for(const p of phrases){
   if(p===term)score=Math.max(score,1000);
   else if(p.length>1&&term.includes(p))score=Math.max(score,100+p.length);
   else if(p.includes(term))score=Math.max(score,50);
  }
  if(!score&&norm(description).includes(term))score=10;
  if(score)hits.push({key,label,score});
 }
 return hits.sort((a,b)=>b.score-a.score);
}
export function workIntent(text){
 const q=norm(text);
 if(/삭제|취소|철회|수정|자동발송/.test(q))return null;
 if(/^(업무)?인수인계(정리|요약|보고서|준비)/.test(q))return "handoff";
 if(/^(ai)?작업(이력|기록)$/.test(q))return "history";
 if(q==="외부ai제안검토")return "proposal";
 if(/(할일|업무)(을|를)?(추가|등록|만들|준비)|반복할일/.test(q))return "task";
 if(/(일정|스케줄)(을|를)?(잡아|추가|등록|만들)/.test(q))return "schedule";
 if(/공지(사항)?(을|를)?(써줘|작성|만들)/.test(q))return "notice";
 if(/이번달운영분석|월간운영분석/.test(q))return "report";
 return null;
}
export function speechText(text){
 return text.replace(/(오전|오후)\s*(1[012]|[1-9])\s*시(?:\s*(반|[0-5]?\d\s*분))?/g,(_,ap,h,m)=>{
  const hour=Number(h)%12+(ap==="오후"?12:0),minute=m==="반"?30:parseInt(m||"0",10);
  return " "+String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0")+" ";
 }).replace(/(?:스케줄|일정)\s*[을를]?\s*(?:잡아|추가|등록|만들).*$/,"일정 등록 준비")
 .replace(/(?:할\s*일|업무)\s*[을를]?\s*(?:추가|등록|만들|준비).*$/,"일정 등록 준비")
 .replace(/공지(?:사항)?\s*[을를]?\s*(?:써줘|작성|만들).*$/,"공지 초안").replace(/매주|격주|매월|2주마다/g,"").trim();
}
export function proposal(raw){
 if(typeof raw!=="string"||raw.length>3000)throw Error();
 const obj=JSON.parse(raw);
 if(!obj||obj.version!==1||!["task","schedule"].includes(obj.kind)||Object.keys(obj).some(k=>!["version","kind","title","date"].includes(k)))throw Error();
 if(typeof obj.title!=="string"||!obj.title.trim()||obj.title.length>100||/[\r\n]/.test(obj.title))throw Error();
 if(typeof obj.date!=="string"||!/^\d{4}-\d\d-\d\d$/.test(obj.date)||new Date(obj.date+"T00:00:00Z").toISOString().slice(0,10)!==obj.date)throw Error();
 return {kind:obj.kind,title:obj.title.trim(),date:obj.date};
}
export function summaryTasks(rows,day){
 const open=rows.filter(r=>!r.completed);
 const overdue=open.filter(r=>r.due_date&&r.due_date<day);
 const free=open.filter(r=>!r.assignee_user_id);
 return "진행 중 "+open.length+"건 · 기한 경과 "+overdue.length+"건 · 담당자 없음 "+free.length+"건";
}
export function monthWindow(day){
 const [y,m,d]=day.split("-").map(Number);
 const previous=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7);
 return [previous+"-01",previous+"-"+String(Math.min(d,new Date(Date.UTC(y,m-1,0)).getUTCDate())).padStart(2,"0"),day.slice(0,7)+"-01",day];
}
export function comparison(label,rows,field,day){
 const [a,b,c,d]=monthWindow(day);
 const n=(s,e)=>rows.filter(r=>r[field]>=s&&r[field]<=e).length;
 const prev=n(a,b),now=n(c,d);
 return label+" · "+c+" ~ "+d+" "+now+"건 / "+a+" ~ "+b+" "+prev+"건 ("+(now===prev?"동일":Math.abs(now-prev)+"건 "+(now>prev?"증가":"감소"))+")";
}

export function repeatControls(form,first){
 const box=document.createElement("fieldset");box.className="task-recurrence";
 const legend=document.createElement("legend");legend.textContent="반복 업무";
 const cycle=document.createElement("select");cycle.id="task-repeat";cycle.setAttribute("aria-label","할 일 반복 주기");
 for(const [v,t] of [["once","반복 없음"],["weekly","매주"],["biweekly","2주마다"],["monthly","매월"]])cycle.append(new Option(t,v));
 const label=document.createElement("label");label.textContent="반복 종료일";
 const end=document.createElement("input");end.type="date";end.id="task-end";label.append(end);
 const preview=document.createElement("small");preview.setAttribute("role","status");
 box.append(legend,cycle,label,preview);form.append(box);
 const dates=()=>cycle.value==="once"?[first.value||null]:scheduleDatePlan(first.value,cycle.value,end.value);
 function paint(){
  const once=cycle.value==="once";
  label.hidden=once;label.style.display=once?"none":"";end.disabled=once;end.required=!once;end.min=first.value;
  if(once){preview.textContent="";return;}
  try{const rows=dates();preview.textContent=rows.length+"건 · "+rows.slice(0,4).join(" / ")+(rows.length>4?" … "+rows.at(-1):"");}
  catch(e){preview.textContent=e.message;}
 }
 cycle.onchange=paint;first.addEventListener("input",paint);end.oninput=paint;paint();
 return dates;
}
