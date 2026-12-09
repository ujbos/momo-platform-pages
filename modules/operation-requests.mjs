const kinds={purchase:"물품 구매",event:"행사비 지출",settlement:"행사비 정산 결재",closing:"재정 결산 결재",other:"기타 운영 요청"};
const states={pending:"검토 대기",approved:"승인",rejected:"반려",completed:"처리 완료",withdrawn:"철회"};

export async function openOperationRequests(context,filter="all",editing=""){
 const {org,userId,root,admin,current,table,read,save,editor,el,act,makeSelect,makeField,makeTextArea,money,accountNickname,moduleMsg,callMemberManager,supabase}=context;
 const name="organization_operation_requests";
 const reload=(status=filter,id="")=>openOperationRequests(context,status,id);
 const open=(status,id)=>reload(status,id).catch(error=>{if(current())moduleMsg(error.message);});
 const value=field=>field.querySelector("input,select,textarea").value.trim();
 root.replaceChildren(el("p","운영 요청을 불러오는 중…","muted"));
 const rows=await read(name,"id,requester_id,kind,title,details,requested_amount,status,review_note,reviewed_by,reviewed_at,completion_note,completed_at,linked_record_label,finance_id,event_expense_id,period_start,period_end,approver_ids,approval_steps,created_at","created_at");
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
 const preview=el("div");
 const clearPreview=()=>preview.replaceChildren();
 for(const field of [start,end])field.addEventListener("input",clearPreview);
 const previewButton=act("기간 결산서 조회","button-ghost",()=>{
  const from=value(start),to=value(end);
  if(!from||!to||from>to){moduleMsg("결산 시작일과 종료일을 날짜 순서대로 입력해 주세요.");return;}
  const panel=el("div");preview.replaceChildren(panel);
  loadPreview(panel,()=>loadLiveReport(from,to),"현재 재정 내역 · 요청 제출 시 결산서를 저장합니다.");
 });
 const syncPeriod=()=>{
  const closing=value(kind)==="closing";
  for(const field of [start,end]){
   field.classList.toggle("hidden",!closing);
   field.querySelector("input").disabled=!closing;
  }
  previewButton.classList.toggle("hidden",!closing);
  if(!closing)clearPreview();
  amount.classList.toggle("hidden",closing);
  amountInput.disabled=closing;
 };
 syncPeriod();
 kind.addEventListener("change",syncPeriod);
 editor("새 운영 요청","요청 제출",[kind,title,start,end,previewButton,preview,details,amount],button=>{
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
 root.append(el("p",admin?"모임의 운영 요청을 검토합니다.":"내 요청과 지정된 결재를 확인할 수 있습니다.","muted"));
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
  const closing=row.kind==="closing";
  const steps=row.approval_steps||{};
  const approvers=row.approver_ids||[];
  const canReview=closing?approvers.includes(userId)&&!steps[userId]:admin;
  if(closing)card.append(el("p",approvers.length
   ?"결재 · "+approvers.map(id=>accountNickname(id,"결재자")+" ("+(states[steps[id]?.decision]||"대기")+")").join(" · ")
   :"결재자 지정 대기"));
  if(row.status==="pending"&&canReview)actions.append(act(closing?"결재하기":"검토하기","button-ghost",()=>open(filter,row.id)));
  if(closing&&admin&&row.status==="pending")actions.append(act("결재자 지정","button-ghost",()=>open(filter,"assign:"+row.id)));
  if(closing){
   const reportPanel=el("details",null,"custom-record-card");
   const reportBody=el("div");
   reportPanel.append(el("summary","기간 결산서 보기"),reportBody);
   reportPanel.addEventListener("toggle",()=>{
    if(reportPanel.open&&!reportBody.childElementCount)loadPreview(reportBody,()=>loadRequestReport(row));
   });
   card.append(reportPanel);
  }
  if(closing&&["approved","completed"].includes(row.status))
   actions.append(act("결재문서 보기","button-ghost",()=>showDocument(row)));
  if(admin&&row.status==="approved")actions.append(act("완료 처리","button-ghost",()=>open(filter,row.id)));
  if(row.requester_id===userId&&row.status==="pending"){
   const withdraw=act("요청 철회","button-ghost",()=>{
    if(confirm("검토 대기 중인 요청을 철회할까요?"))transition(withdraw,row,{status:"withdrawn"});
   });
   actions.append(withdraw);
  }
  if(actions.childElementCount)card.append(actions);
  root.append(card);
  if(row.id===editing&&row.status==="pending"&&canReview)review(row);
  if(row.id===editing&&row.status==="approved"&&admin)await complete(row);
  if(closing&&admin&&row.status==="pending"&&editing==="assign:"+row.id)await assign(row);
  if(!current())return;
 }

 function transition(button,row,data){
  return save(button,()=>table(name).update(data).eq("organization_id",org.id)
   .eq("id",row.id).eq("status",row.status).select("status").single(),saved=>reload(saved.status));
 }
 async function assign(row){
  const data=await callMemberManager("list");
  if(!current())return;
  const steps=row.approval_steps||{};
  const options=(data.members||[]).filter(person=>person.status==="active"||steps[person.user_id])
   .map(person=>[person.user_id,accountNickname(person.user_id,"별명 미등록")]);
  for(const id of Object.keys(steps)){
   if(!options.some(([user])=>user===id))options.push([id,accountNickname(id,"기존 결재자")]);
  }
  options.sort((a,b)=>a[1].localeCompare(b[1],"ko"));
  const fields=el("fieldset");
  fields.append(el("legend","결재자 선택 (최대 10명)"));
  const checks=options.map(([id,label])=>{
   const field=el("label",null,"notice-pin-option"),input=el("input");
   input.type="checkbox";
   input.checked=row.approver_ids.includes(id);
   input.disabled=!!steps[id];
   field.append(input,el("span",label+(steps[id]?" · 결재 완료":"")));
   fields.append(field);
   return [id,input];
  });
  const form=editor(row.title+" · 결재자 지정","결재자 저장",[fields],button=>{
   const ids=checks.filter(([,input])=>input.checked).map(([id])=>id);
   if(ids.length<1||ids.length>10){moduleMsg("결재자를 1~10명 선택해 주세요.");return;}
   save(button,()=>table(name).update({approver_ids:ids}).eq("organization_id",org.id).eq("id",row.id)
    .eq("status","pending").select("id").single(),()=>reload());
  },true);
  form.append(act("닫기","button-ghost",()=>open(filter)));
 }

 async function loadLiveReport(from,to){
  const {data,error}=await supabase.rpc("operation_finance_report",{p_org:org.id,p_start:from,p_end:to});
  if(error)throw error;
  return data;
 }
 async function loadRequestReport(row){
  const {data,error}=await table(name).select("closing_report").eq("organization_id",org.id).eq("id",row.id).single();
  if(error)throw error;
  return data.closing_report?{report:data.closing_report,caption:"결재에 저장된 결산서"}:
   {report:await loadLiveReport(row.period_start,row.period_end),caption:"현재 재정 내역 · 과거 결재 당시의 결산서는 저장되어 있지 않습니다."};
 }
 async function loadPreview(host,loader,caption){
  host.replaceChildren(el("p","결산서를 불러오는 중…","muted"));
  try{
   const data=await loader();
   if(current()&&host.isConnected){
    host.replaceChildren();
    renderFinanceReport(host,data.report||data,data.caption||caption);
   }
  }catch(error){
   if(current()&&host.isConnected)host.replaceChildren(el("p","결산서 조회 실패 · "+error.message,"message"),
    act("다시 조회","button-ghost",()=>loadPreview(host,loader,caption)));
  }
 }
 function renderFinanceReport(host,report,caption){
  const doc=host.ownerDocument;
  function add(parent,tag,value){
   const node=doc.createElement(tag);node.textContent=value??"";parent.append(node);return node;
  }
  add(host,"h2","기간별 모임 재정 결산서");
  add(host,"p",caption);
  const summary=add(host,"ul","");
  for(const [key,label] of [["opening","기초 잔액"],["income","총수입"],["expense","총지출"],["net","수입−지출"],["ending","기말 잔액"]])
   add(summary,"li",label+" · "+money(report[key]));
  if(report.ending_baseline_date)add(host,"p","기말 잔액의 기준 잔액일 · "+report.ending_baseline_date);
  if(!report.transactions.length){add(host,"p","선택 기간에 등록된 거래가 없습니다.");return;}
  const wrap=add(host,"div","");wrap.className="module-table-wrap";
  const table=add(wrap,"table","");table.className="module-table";
  const heading=add(add(table,"thead",""),"tr","");
  for(const label of ["날짜","구분","항목","금액","내용"])add(heading,"th",label);
  const body=add(table,"tbody","");
  for(const item of report.transactions){
   const tr=add(body,"tr","");
   for(const value of [item.transaction_date,item.transaction_type==="income"?"수입":"지출",item.category,money(item.amount),item.description])
    add(tr,"td",value);
  }
 }
 async function showDocument(row){
  const popup=window.open("","_blank");
  if(!popup){moduleMsg("결재문서를 열 수 있도록 이 사이트의 팝업을 허용해 주세요.");return;}
  popup.opener=null;
  const doc=popup.document;
  doc.documentElement.lang="ko";
  doc.title="재정 결산 결재문서";
  const style=doc.createElement("style");
  style.textContent="body{font:16px/1.6 sans-serif;margin:32px auto;padding:0 20px;max-width:800px;color:#171717} p,td{white-space:pre-wrap;overflow-wrap:anywhere} table{border-collapse:collapse;width:100%} td,th{border:1px solid #777;padding:8px;text-align:left} button{font:inherit;padding:8px 14px}@media print{button{display:none}body{margin:0}tr{break-inside:avoid}}";
  doc.head.append(style);
  function append(parent,tag,value){
   const node=doc.createElement(tag);node.textContent=value;parent.append(node);return node;
  }
  function date(value){
   return value?new Date(value).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"}):"";
  }
  const print=append(doc.body,"button","인쇄 / PDF 저장");
  print.addEventListener("click",()=>popup.print());
  append(doc.body,"h1","재정 결산 결재문서");
  append(doc.body,"p","문서 번호 "+row.id);
  append(doc.body,"p","모임 "+org.name+"\n제목 "+row.title+"\n결산 기간 "+row.period_start+" ~ "+row.period_end
   +"\n요청자 "+accountNickname(row.requester_id,"작성자")+"\n최종 승인 "+date(row.reviewed_at)
   +(row.completed_at?"\n처리 완료 "+date(row.completed_at):""));
  append(doc.body,"h2","결산 내용");
  append(doc.body,"p",row.details);
  append(doc.body,"h2","결재 내역");
  const table=append(doc.body,"table","");
  const heading=append(table,"tr","");
  for(const label of ["결재자","결과","결재 일시","의견"])append(heading,"th",label);
  const ids=row.approver_ids.length?row.approver_ids:[row.reviewed_by];
  for(const id of ids){
   const step=row.approval_steps[id]||{decision:"approved",at:row.reviewed_at,note:row.review_note};
   const tr=append(table,"tr","");
   for(const value of [accountNickname(id,"결재자"),states[step.decision],date(step.at),step.note||"–"])
    append(tr,"td",value);
  }
  if(row.completion_note){append(doc.body,"h2","처리 기록");append(doc.body,"p",row.completion_note);}
  const finance=append(doc.body,"section","");
  const status=append(finance,"p","기간 결산서를 불러오는 중…");
  print.disabled=true;
  try{
   const {report,caption}=await loadRequestReport(row);
   if(popup.closed)return;
   // The approval window may remain open after leaving the module.
   if(!current()){status.textContent="모임 화면에서 결재문서를 다시 열어 주세요.";return;}
   status.remove();
   renderFinanceReport(finance,report,caption);
   print.disabled=false;
  }catch(error){
   if(!popup.closed)status.textContent="결산서 조회 실패 · "+error.message;
  }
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
