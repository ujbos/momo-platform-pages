export function calculateFinanceBalance(opening,transactions,today){
 const startingAmount=Number(opening?.amount??0);
 return transactions.reduce((balance,transaction)=>{
  if(transaction.transaction_date>today || (opening && transaction.transaction_date<=opening.effective_date))return balance;
  const amount=Number(transaction.amount);
  return transaction.transaction_type==="income"?balance+amount:balance-amount;
 },startingAmount);
}

export function duesSnapshot(people,records,month){
 const plans=new Map(records.map(r=>[r.person_id,r]));
 let annual=0,annualPaid=0,monthly=0,monthlyPaid=0;
 for(const person of people){
  const record=plans.get(person.id);
  const plan=record?.payment_plan||person.payment_plan||"annual";
  if(plan==="annual"){annual++;if(record?.annual_paid)annualPaid++;}
  if(plan==="monthly"){monthly++;if(record?.monthly_paid?.[String(Number(month))])monthlyPaid++;}
 }
 return {annual,annualPaid,monthly,monthlyPaid};
}

export function sumWon(rows,field="amount"){
 return rows.reduce((sum,row)=>{
  const n=Number(row[field]);
  if(row[field]==null||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(sum+n))throw Error("금액 확인 필요");
  return sum+n;
 },0);
}

export function eventSnapshot(events,shares){
 const groups=new Map(events.map(e=>[e.id,[]]));
 for(const share of shares)groups.get(share.expense_id)?.push(share);
 return events.map(e=>{
  const rows=groups.get(e.id),cost=sumWon([e],"total_amount");
  const complete=rows.length>0&&sumWon(rows)===cost;
  return {...e,cost,paid:complete?sumWon(rows.filter(r=>r.paid)):null};
 });
}

export function summarizeAttendancePeriod(people,events,records,topCount=10,bottomCount=5,rosterName=p=>p.full_name){
 const memberTotals=new Map();
 const eventTotals=new Map();
 for(const record of records){
  const member=memberTotals.get(record.person_id)||{count:0,present:0};
  const event=eventTotals.get(record.event_id)||{count:0,present:0};
  member.count++;
  event.count++;
  if(record.is_present){member.present++;event.present++;}
  memberTotals.set(record.person_id,member);
  eventTotals.set(record.event_id,event);
 }
 const members=people.flatMap(person=>{
  const total=memberTotals.get(person.id);
  return total?[{name:rosterName(person),...total}]:[];
 });
 function rank(direction,limit){
  const sorted=[...members].sort((a,b)=>direction*(a.present*b.count-b.present*a.count)||a.name.localeCompare(b.name,"ko"));
  let position=0;
  return sorted.slice(0,limit).map((entry,index)=>{
   const last=sorted[index-1];
   if(!last||entry.present*last.count!==last.present*entry.count)position=index+1;
   return {...entry,position,rate:Math.round(entry.present/entry.count*100)};
  });
 }
 return {
  top:rank(-1,topCount),bottom:rank(1,bottomCount),
  events:events.map(event=>({...event,...(eventTotals.get(event.id)||{count:0,present:0})}))
 };
}