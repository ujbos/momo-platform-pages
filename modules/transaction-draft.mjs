import {fields} from "./finance-layout.mjs?v=1";
const expense=/지출|결제|사용했|구매했|구입했|썼어/;
const income=/수입|입금|받았/;
const categories=[
 [/생수|음료|간식|소모품/,"소모품구입비"],[/대관|구장|운동장/,"대관료"],
 [/식사|식대|점심|저녁/,"식비"],[/행사비/,"행사비"],[/유니폼/,"유니폼비"],
 [/후원/,"후원금"],[/회비/,"회비"],[/이자/,"이자"],[/환불/,"환불금"]
];
function amountOf(raw){
 const n=raw.replace(/\s/g,"");
 if(/^(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/.test(n)&&Number.isSafeInteger(Number(n.replaceAll(",",""))))return Number(n.replaceAll(",",""));
 if(/^[1-9]\d{0,3}만\d{4}$/.test(n)){const [high,low]=n.split("만");return Number(high)*10000+Number(low);}
 const m=n.match(/^(?:([1-9]\d{0,3})만)?(?:([1-9])천)?(?:([1-9])백)?(?:([1-9])십)?([1-9])?$/);
 return m?m.slice(1).reduce((v,d,i)=>v+(Number(d)||0)*[10000,1000,100,10,1][i],0)||null:null;
}
export function transactionDraft(input,today){
 const text=input.trim().replace(/[.!。]+$/,"").trim();
 if(!text||text.length>500||/조회|알려|얼마|목록|현황|합계|정산|결산|취소|지워|삭제|수정|바꿔|하지\s*마|말고|예시|내역|[?？]|헌금|십일조/.test(text))return null;
 const out=expense.test(text),inc=income.test(text);
 if(out&&inc)return null;
 const hasWon=/원(?:을|이|만|씩|도|으로|에|$|\s|지출|수입|결제|입금|등록)/.test(text);
 if(!out&&!inc&&!(hasWon&&/구입비|구매비|식비|대관료|소모품비/.test(text)))return null;
 if(!hasWon&&!/등록|기록|추가|입력|결제했|지출했|입금됐|받았|썼어/.test(text))return null;
 let date=today,body=text;
 const dates=[...text.matchAll(/오늘|어제|그제|그저께|내일|모레|(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일|\d{4}-\d{1,2}-\d{1,2}/g)];
 if(dates.length>1||/지난|이번|다음|요일|일요일|금요일|내년|작년|월말|전날|그날|며칠|\d+\s*일\s*[전후]|\d+[./]\d+/.test(text))date="";
 else if(dates.length){
  const d=dates[0][0],offset={오늘:0,어제:-1,그제:-2,그저께:-2,내일:1,모레:2}[d];
  if(offset!==undefined)date=new Date(Date.parse(today)+offset*86400000).toISOString().slice(0,10);
  else{
   const nums=d.match(/\d+/g);
   if(nums.length===2)nums.unshift(today.slice(0,4));
   const iso=nums.map(x=>x.padStart(2,"0")).join("-");
   date=Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso?iso:"";
  }
  body=body.replace(d," ");
 }
 if(!dates.length&&/\d\s*(?:일|월|년)/.test(body))date="";
 const matches=[...body.matchAll(/[-+₩]?\d[\d,.만천백십]*(?:\s+\d+[만천백십]?)*\s*원/g)];
 let amount=null;
 if(matches.length===1){
  const token=matches[0][0];
  body=body.replace(token," ");
  if(!/\d|[+\-]|마이너스|각각|씩|나눠|합쳐|부터|또는|만원/.test(body)&&!/\d\s+\d/.test(token))amount=amountOf(token.slice(0,-1));
 }
 const category=categories.find(([re])=>re.test(text))?.[1]||"";
 const description=body.replace(/(?:재정관리|재정|장부)에?/g," ").replace(/(?:지출|결제|수입|입금|구매|구입)(?:으로|로|을|이|했어요|했어|했다|해줘|비)?/g," ")
  .replace(/(?:등록|기록|추가|입력|저장|준비|작성)(?:해\s*줘요?|해\s*주세요|하기)?/g," ").replace(/(?:^|\s)(?:을|로|으로|해줘|해\s*주세요|썼어|받았어)(?=\s|$)/g," ").replace(/\s+/g," ").trim();
 return {type:inc?"income":"expense",date,amount,category,description:amount?description:"",assistant:true};
}
export function fillReview(form,draft,orgName,{makeField,makeSelect,makeMoneyField}){
 const nodes={
  date:l=>makeField(l,"f-date","date",draft.date),
  type:l=>makeSelect(l,"f-type",[["income","수입"],["expense","지출"]],draft.type),
  category:l=>makeField(l,"f-category","text",draft.category,"예: 소모품구입비"),
  amount:l=>makeMoneyField(l,"f-amount",draft.amount??""),
  description:l=>makeField(l,"f-desc","text",draft.description)
 };
 const banner=document.createElement("section");banner.className="transaction-preview";
 const title=document.createElement("span"),total=document.createElement("strong"),hint=document.createElement("small");
 title.textContent=orgName+" · 저장 전";banner.append(title,total,hint);
 form.prepend(banner,...fields.map(([k,label])=>nodes[k](label)));
 const get=id=>form.querySelector("#f-"+id);
 for(const k of ["amount","date","category"])get(k).required=true;
 get("amount").min="1";get("amount").step="1";
 function update(){
  const n=Number(get("amount").value);
  const ok=Number.isSafeInteger(n)&&n>0;
  total.textContent=(get("type").value==="expense"?"지출":"수입")+" · "+(ok?n.toLocaleString("ko-KR")+"원":"금액 확인 필요");
  hint.textContent=!ok?"거래 한 건의 금액을 숫자로 입력하세요.":!get("date").value?"날짜를 선택하세요.":!get("category").value.trim()?"항목을 입력하세요.":"날짜와 금액을 확인하고 필요한 증빙을 첨부하세요.";
 }
 form.addEventListener("input",update);form.addEventListener("change",update);update();
}
export function confirmation(org,data,file){
 return [org+" 재정 장부에 등록할까요?",data.transaction_date+" · "+(data.transaction_type==="income"?"수입":"지출")+" "+data.amount.toLocaleString("ko-KR")+"원",data.category,data.description,file?"증빙 1개 첨부":"증빙 없음"].filter(Boolean).join("\n");
}
