// Portable definitions. Providers can propose only these intents.
// Identity, organization and permissions are resolved in the signed-in app.
export const templates=[
 {id:"f001ba11",name:"축구 경기 기록",icon:"🏆",aliases:["축구기록","경기결과","축구전적"],title:"상대 팀",fields:["우리 팀 득점","상대 팀 득점","득점자·도움"],numbers:2,description:"상대 팀과 스코어, 득점·도움 기록"},
 {id:"ca001001",name:"캠핑 준비물",icon:"🧰",aliases:["캠핑","캠핑장비"],title:"준비물 이름",fields:["수량","담당자 별명","준비 상태"],numbers:1,choices:["준비 전","준비 완료","현장 수령"],description:"준비물별 수량과 담당자, 준비 상태 확인"},
 {id:"ba0d1001",name:"밴드·합주 연습",icon:"🎯",aliases:["합주","밴드연습","연습곡"],title:"곡명",fields:["조성·키","연습 구간","다음 연습 과제"],description:"곡별 연습 구간과 다음 과제 공유"},
 {id:"0ea71001",name:"반려동물 산책",icon:"📝",aliases:["반려동물","강아지산책","산책기록"],title:"반려동물 이름",fields:["산책 시간(분)","산책 코스","활동 메모"],numbers:1,description:"산책 시간과 코스, 활동 기록 공유"}
];
export function templateOf(key){
 return templates.find(t=>key?.startsWith("custom_"+t.id));
}
export function packRecord(t,values,memo){
 if(!t)return memo;
 const lines=t.fields.map((name,i)=>{
  const value=String(values[i]??"").trim();
  if(/[\r\n]/.test(value))throw Error("항목은 한 줄로 입력하세요.");
  if(i<t.numbers&&(!/^\d+$/.test(value)||Number(value)<(t.numbers===2?0:1)||Number(value)>99999))throw Error(name+"을 확인하세요.");
  if(t.choices&&i===2&&!t.choices.includes(value))throw Error("준비 상태를 선택하세요.");
  return name+" · "+value;
 });
 const result=lines.join("\n")+"\n메모 · "+memo;
 if(result.length>20000)throw Error("내용이 너무 깁니다. 메모를 줄여 주세요.");
 return result;
}
export function unpackRecord(t,text=""){
 const lines=text.split("\n");
 if(!t||!t.fields.every((f,i)=>lines[i]?.startsWith(f+" · "))||!lines[t.fields.length]?.startsWith("메모 · "))return {values:[],memo:text};
 return {values:t.fields.map((f,i)=>lines[i].slice(f.length+3)),memo:lines.slice(t.fields.length).join("\n").slice(5)};
}
export const actionCatalog=Object.freeze([
 {"id":"members.count","module":"members","label":"회원 수"},
 {"id":"attendance.period","module":"attendance","label":"모임 출석률"},
 {"id":"attendance.month","module":"attendance","label":"이번 달 출석률"},
 {"id":"attendance.year","module":"attendance","label":"올해 출석률"},
 {"id":"attendance.mineMonth","module":"attendance","label":"이번 달 내 출석"},
 {"id":"attendance.mineYear","module":"attendance","label":"올해 내 출석"},
 {"id":"dues.summary","module":"dues","label":"회비 현황"},
 {"id":"dues.mine","module":"dues","label":"내 회비"},
 {"id":"finance.balance","module":"finance","label":"현재 잔액"},
 {"id":"finance.month","module":"finance","label":"이번 달 재정"},
 {"id":"finance.year","module":"finance","label":"올해 재정"},
 {id:"schedule.today",module:"schedule",label:"오늘 일정"},
 {id:"schedule.tomorrow",module:"schedule",label:"내일 일정"},
 {id:"schedule.week",module:"schedule",label:"이번 주 일정"},
 {id:"schedule.next",module:"schedule",label:"다음 일정"},
 {id:"notifications.unread",label:"안 읽은 알림"}
].map(x=>Object.freeze({...x,version:1,mode:"read"})));
export function resolveAction(input){
 if(!input||typeof input!=="object"||Object.keys(input).some(k=>!["id","version"].includes(k)))return null;
 return actionCatalog.find(a=>a.id===input.id&&a.version===input.version)||null;
}
export function periodBounds(id,today){
 const start=today.slice(0,id==="finance.year"||id==="attendance.year"||id==="attendance.mineYear"?4:7);
 return [start+(start.length===4?"-01-01":"-01"),today];
}
export function attendanceText(rows,events,mine){
 const present=rows.filter(r=>r.is_present===true).length;
 const total=rows.length;
 const recorded=new Set(rows.map(r=>r.event_id)).size;
 if(!total)return events?"행사 "+events+"건 중 저장된 출석 기록이 없습니다.":"해당 기간에 행사가 없습니다.";
 return (mine?"내 출석 ":"모임 출석 ")+Math.round(100*present/total)+"% · 참석 "+present+(mine?"회 / 기록 "+total+"회":"건 / 기록 "+total+"건")+"\n행사 "+events+"건 중 기록이 있는 "+recorded+"건 기준";
}
export function duesPersonal(person,record,month){
 const plan=record?.payment_plan||person.payment_plan||"annual";
 if(plan==="monthly")return month+"월 월납 · "+(record?.monthly_paid?.[String(month)]?"납부 확인":"납부 표시 없음");
 if(plan==="annual")return "연납 · "+(record?.annual_paid?"완납 확인":"완납 표시 없음");
 return plan==="exempt"?"회비 제외 대상입니다.":"납부 방식을 확인해 주세요.";
}
export function parseAction(text){
 const q=text.replace(/\s/g,"");
 if(/등록|수정|취소|삭제|변경|추가|보내|읽음처리|만들|예약/.test(q))return null;
 if(/안읽은알림|미확인알림|새알림/.test(q))return {id:"notifications.unread",version:1};
 if(!/일정|스케줄/.test(q)){
  const clean=q.replace(/[?？.!~]+$/g,"").replace(/(알려줘요?|확인해줘|보여줘요?|조회해줘|조회|궁금해|어떻게돼|얼마야|얼마지|얼마예요|얼마인가요|어때|몇명이야|몇명이에요|몇회야|몇번이야|몇번|몇회|몇퍼센트야)$/,"").replace(/[은는이가을를]$/,"");
  const id=matchReport(clean.replace(/(얼마|몇명)$/,"").replace(/[은는이가]$/,""));
  return id?{id,version:1}:null;
 }
 const period=/다음주|지난|다음달|모레|어제/.test(q)?null:/내일/.test(q)?"tomorrow":/이번주/.test(q)?"week":/오늘/.test(q)?"today":/다음|가까운/.test(q)?"next":null;
 return period?{id:"schedule."+period,version:1}:null;
}
export function scheduleWindow(id,now=new Date()){
 const local=new Date(now.getTime()+32400000);
 const day=offset=>new Date(local.getTime()+offset*86400000).toISOString().slice(0,10);
 const monday=-((local.getUTCDay()+6)%7);
 if(id==="schedule.week")return [day(monday),day(monday+6)];
 if(id==="schedule.tomorrow")return [day(1),day(1)];
 if(id==="schedule.today")return [day(0),day(0)];
 if(id==="schedule.next")return [day(0),null];
 throw Error("지원하지 않는 조회입니다.");
}

function matchReport(q){
 if(/^(우리모임|모임|우리|전체|현재|활동)?(회원수|회원|회원인원|회원현황|가입인원|성도수|성도|회원몇명|회원이몇명|회원은몇명)$/.test(q))return "members.count";
 if(/^(이번달|올해|현재|우리모임)?(회비|회비현황|회비납부현황|회비납부율|연납현황|월납현황)$/.test(q))return "dues.summary";
 if(/^(이번달|올해)?(내|나의|제)(이번달|올해)?회비(납부|현황|납부현황|냈어|냈나요|냈나)?$/.test(q))return "dues.mine";
 if(/^(현재|모임|우리모임|재정)?(잔고|잔액|현재잔액|현재잔고)$/.test(q))return "finance.balance";
 if(/^(이번달|이번월|이달|올해|금년|월간|연간)?(재정|재정현황|재정결산|재정조회|결산|수입|지출|수입과지출|수입지출|순수지)$/.test(q))return /올해|금년|연간/.test(q)?"finance.year":"finance.month";
 if(/^(올해|이번달|이달|이번월|금년)?(내|제|나의|전체|모임|우리모임|나)?(올해|이번달|금년)?(출석률|출석율|출석|출석횟수|출석현황|출석기록|출석한횟수|참석횟수)$/.test(q)){
  const month=/이번달|이달|이번월/.test(q);
  if(/내|제|나/.test(q))return month?"attendance.mineMonth":"attendance.mineYear";
  return month?"attendance.month":/올해|금년/.test(q)?"attendance.year":"attendance.period";
 }
 return null;
}
