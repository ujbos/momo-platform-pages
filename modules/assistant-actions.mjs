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
export function parseAction(text){
 const q=text.replace(/\s/g,"");
 if(/등록|수정|취소|삭제|변경|추가|보내|읽음처리|만들|예약/.test(q))return null;
 if(/안읽은알림|미확인알림|새알림/.test(q))return {id:"notifications.unread",version:1};
 if(!/일정|스케줄/.test(q))return null;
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
