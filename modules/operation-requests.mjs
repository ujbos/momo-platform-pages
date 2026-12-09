const kinds={purchase:"물품 구매",event:"행사비 지출",settlement:"행사비 정산 결재",closing:"재정 결산 결재",other:"기타 운영 요청"};
const states={pending:"검토 대기",approved:"승인",rejected:"반려",completed:"처리 완료",withdrawn:"철회"};

export async function openOperationRequests(context,filter="all",editing=""){
 const {org,userId,root,admin,current,table,read,save,editor,el,act,makeSelect,makeField,makeTextArea,money,accountNickname,moduleMsg}=context;
 const name="organization_operation_requests";
 const reload=(status=filter,id="")=>openOperationRequests(context,status,id);
 const open=(status,id)=>reload(status,id).catch(error=>{if(current())moduleMsg(error.message);});
 const value=field=>field.querySelector("input,select,textarea").value.trim();
 root.replaceChildren(el("p","운영 요청을 불러오는 중…","muted"));
 const rows=await read(name,"id,requester_id,kind,title,details,requested_amount,status,review_note,reviewed_by,reviewed_at,completion_note,completed_at,linked_record_label,finance_id,event_expense_id,period_start,period_end,created_at","created_at");
 if(!current())return;
 root.replaceChildren();

 const kind=makeSelect("요청 종류","operation-kind",Object.entries(kinds),"purchase");
 const title=makeField("제목","operation-title","text","","예: 정기 운동용 조끼 구매");
 const details=makeTextArea("요청 내용","operation-details","","필요한 이유와 수량 등을 입력해 주세요.");
 const amount=makeField("예상 금액 (선택)","operation-amount","number","","원");
 title.querySelector("input").maxLength=120;
 details.querySelector("textarea").maxLength=3000;
 const amountInput=amount.querySelector("input");amountInput.min="1";amountInput.max="2147483647";amountInput.step="1";
 const start=makeField("결산 시작일","operation-period-start","date","","");
 const end=makeField("결산 종료일","operation-period-end","date","","");
 const syncPeriod=()=>{
  const closing=value(kind)==="closing";
  for(const field of [start,end]){
   field.classList.toggle("hidden",!closing);
   field.querySelector("input").disabled=!closing;
  }
  amount.classList.toggle("hidden",closing);
  amountInput.disabled=closing;
 };
 syncPeriod();
 kind.addEventListener("change",syncPeriod);
 editor("새 운영 요청","요청 제출",[kind,title,start,end,details,amount],button=>{
  const data={organization_id:org.id,requester_id:userId,kind:value(kind),title:value(title),details:value(details),
   requested_amount:value(amount)?Number(value(amount)):null};
  if(data.kind==="closing"){
   data.requested_amount=null;
   data.period_start=value(start);
   data.period_end=value(end);
   if(!data.period_start||!data.period_end||data.period_end<data.period_start){
    moduleMsg("결산 시작일과 종료일을 날짜 순서대로 입력해 주세요.");return;
   }
  }
  if(!data.title||!data.details){moduleMsg("제목과 요청 내용을 입력해 주세요.");return;}
  save(button,()=>table(name).insert(data),()=>reload("pending"));
 });
 root.append(el("p",admin?"모임의 운영 요청을 검토합니다.":"내 요청과 처리 결과를 확인할 수 있습니다.","muted"));
 const picker=makeSelect("상태","operation-filter",[["all","전체"],...Object.entries(states)],filter);
 picker.addEventListener("change",()=>open(value(picker)));
 root.append(picker);
 const shown=rows.filter(row=>filter==="all"||row.status===filter);
 if(!shown.length)root.append(el("p","표시할 운영 요청이 없습니다.","muted"));
 for(const row of shown){
  const card=el("article",null,"notice-card");
  card.append(el("h3",row.title),el("p",[kinds[row.kind],states[row.status],accountNickname(row.requester_id,"작성자"),
   row.created_at.slice(0,10)].join(" · "),"muted"),el("p",row.details,"notice-content"));
  if(row.period_start)card.append(el("p","결산 기간 · "+row.period_start+" ~ "+row.period_end));
  if(row.requested_amount!==null)card.append(el("p","예상 금액 "+money(row.requested_amount)));
  if(row.reviewed_at)card.append(el("p","검토 · "+accountNickname(row.reviewed_by,"관리자")+" · "+row.reviewed_at.slice(0,10),"muted"));
  if(row.review_note)card.append(el("p","검토 의견 · "+row.review_note,"notice-content"));
  if(row.completed_at)card.append(el("p","완료 · "+row.completed_at.slice(0,10),"muted"));
  if(row.completion_note)card.append(el("p","처리 기록 · "+row.completion_note,"notice-content"));
  if(row.linked_record_label)card.append(el("p",(row.finance_id?"연결된 재정 지출 · ":"연결된 행사비 정산 · ")+row.linked_record_label));
  const actions=el("div",null,"module-tools");
  if(admin&&row.status==="pending")actions.append(act("검토하기","button-ghost",()=>open(filter,row.id)));
  if(admin&&row.status==="approved")actions.append(act("완료 처리","button-ghost",()=>open(filter,row.id)));
  if(row.requester_id===userId&&row.status==="pending"){
   const withdraw=act("요청 철회","button-ghost",()=>{
    if(confirm("검토 대기 중인 요청을 철회할까요?"))transition(withdraw,row,{status:"withdrawn"});
   });
   actions.append(withdraw);
  }
  if(actions.childElementCount)card.append(actions);
  root.append(card);
  if(admin&&row.id===editing){
   if(row.status==="pending")review(row);
   if(row.status==="approved")await complete(row);
   if(!current())return;
  }
 }

 function transition(button,row,data){
  return save(button,()=>table(name).update(data).eq("organization_id",org.id)
   .eq("id",row.id).eq("status",row.status).select("id").single(),()=>reload(data.status));
 }
 function review(row){
  const decision=makeSelect("검토 결과","operation-decision",[["approved","승인"],["rejected","반려"]],"approved");
  const note=makeTextArea("검토 의견 (반려 시 필수)","operation-review-note","","");
  note.querySelector("textarea").maxLength=1000;
  const form=editor(row.title+" 검토","결과 저장",[decision,note],button=>{
   const status=value(decision),review_note=value(note);
   if(status==="rejected"&&!review_note){moduleMsg("반려 사유를 입력해 주세요.");return;}
   transition(button,row,{status,review_note});
  },true);
  form.append(act("닫기","button-ghost",()=>open(filter)));
 }
 async function complete(row){
  const [finance,expenses]=row.kind==="closing"?[]:await Promise.allSettled([
   read("finance_transactions","id,transaction_date,transaction_type,category,amount","transaction_date"),
   read("organization_event_expenses","id,event_date,title,total_amount","event_date")
  ]);
  if(!current())return;
  const links=[["","연결 안 함"]];
  if(finance?.status==="fulfilled")for(const item of finance.value){
   if(row.kind!=="settlement"&&row.kind!=="closing"&&item.transaction_type==="expense")links.push(["finance:"+item.id,"재정 · "+item.transaction_date+" · "+item.category+" · "+money(item.amount)]);
  }
  if(row.kind!=="closing"&&expenses.status==="fulfilled")for(const item of expenses.value){
   links.push(["event:"+item.id,"정산 · "+item.event_date+" · "+item.title+" · "+money(item.total_amount)]);
  }
  const link=makeSelect("기존 지출·정산 연결 (선택)","operation-completion-link",links,"");
  const note=makeTextArea("처리 기록 (선택)","operation-completion-note","","예: 물품 구매 후 전달 완료");
  note.querySelector("textarea").maxLength=1000;
  const fields=row.kind==="closing"?[note]:[link,note];
  if(row.kind!=="closing"&&(finance.status==="rejected"||expenses.status==="rejected"))
   fields.push(el("p","일부 지출·정산 내역을 불러오지 못했습니다.","muted"));
  const form=editor(row.title+" 완료 처리","처리 완료",[...fields],button=>{
   const [kind,id]=value(link).split(":");
   transition(button,row,{status:"completed",completion_note:value(note),
    finance_id:kind==="finance"?id:null,event_expense_id:kind==="event"?id:null});
  },true);
  form.append(act("닫기","button-ghost",()=>open(filter)));
 }
}
