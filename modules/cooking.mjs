const formatQuantity=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:6});

export function scaleIngredients(ingredients,base,target){
 return ingredients.map(item=>[item.name,item.amount===null?"":formatQuantity.format(item.amount*target/base),item.unit]
  .filter(Boolean).join(" "));
}

export async function openCooking(context,editId=""){
 const {org,userId,root,admin,current,table,read,save,editor,el,act,makeField,makeTextArea,accountNickname,moduleMsg}=context;
 const name="organization_recipes";
 const reload=(id="")=>openCooking(context,id);
 const show=id=>reload(id).catch(error=>{if(current())moduleMsg(error.message);});
 const value=field=>field.querySelector("input,textarea").value.trim();
 const canEdit=row=>admin||row.author_id===userId;
 root.replaceChildren(el("p","레시피를 불러오는 중…","muted"));
 const rows=await read(name,"id,author_id,title,servings,ingredients,steps,notes","created_at");
 if(!current())return;
 root.replaceChildren();
 const existing=rows.find(row=>row.id===editId&&canEdit(row));
 const title=makeField("요리 이름","recipe-title","text",existing?.title||"","예: 토마토 파스타");
 const servings=makeField("기준 인원","recipe-servings","number",existing?.servings||4,"");
 const steps=makeTextArea("만드는 순서","recipe-steps",existing?.steps||"","한 줄에 한 단계씩 입력해 보세요.");
 const notes=makeTextArea("요리 팁·알레르기 메모 (선택)","recipe-notes",existing?.notes||"","");
 title.querySelector("input").maxLength=120;
 const servingInput=servings.querySelector("input");servingInput.min=1;servingInput.max=1000;
 steps.querySelector("textarea").maxLength=6000;
 notes.querySelector("textarea").maxLength=2000;
 const ingredients=el("fieldset");
 ingredients.append(el("legend","재료"));
 const ingredientList=el("div");
 let ingredientIndex=0;
 const fields=new Map();
 const add=act("재료 추가","button-ghost",()=>addIngredient());
 ingredients.append(ingredientList,add);
 for(const item of existing?.ingredients||[{name:"",amount:null,unit:""}])addIngredient(item);

 function addIngredient(item={name:"",amount:null,unit:""}){
  const id=++ingredientIndex;
  const row=el("div",null,"module-tools");
  const label=makeField("재료명","recipe-ingredient-"+id,"text",item.name,"예: 양파");
  const amount=makeField("수량 (선택)","recipe-amount-"+id,"number",item.amount??"","예: 0.5");
  const unit=makeField("단위 (선택)","recipe-unit-"+id,"text",item.unit,"예: 개, g, 약간");
  label.querySelector("input").maxLength=100;unit.querySelector("input").maxLength=30;
  const amountInput=amount.querySelector("input");amountInput.min="0.001";amountInput.max="1000000";amountInput.step="0.001";
  const remove=act("재료 빼기","button-ghost",()=>{
   fields.delete(id);row.remove();add.disabled=false;
   if(!fields.size)addIngredient();
  });
  row.append(label,amount,unit,remove);ingredientList.append(row);
  fields.set(id,{label,amount,unit});
  add.disabled=fields.size>=40;
 }

 const form=editor(existing?"레시피 수정":"새 레시피 등록","저장",[title,servings,ingredients,steps,notes],button=>{
  const data={title:value(title),servings:Number(value(servings)),steps:value(steps),notes:value(notes),ingredients:[]};
  for(const field of fields.values()){
   const name=value(field.label),raw=value(field.amount),unit=value(field.unit);
   if(!name&&!raw&&!unit)continue;
   if(!name){moduleMsg("입력한 재료마다 재료명을 적어 주세요.");return;}
   data.ingredients.push({name,amount:raw?Number(raw):null,unit});
  }
  if(!data.title||!data.steps||!data.ingredients.length||!Number.isInteger(data.servings)||data.servings<1||data.servings>1000){
   moduleMsg("요리 이름, 기준 인원, 재료와 만드는 순서를 입력해 주세요.");return;
  }
  save(button,()=>existing?table(name).update(data).eq("organization_id",org.id).eq("id",existing.id).select("id").single():
   table(name).insert({...data,organization_id:org.id,author_id:userId}),()=>reload());
 },!!existing);
 if(existing)form.append(act("수정 취소","button-ghost",()=>show()));

 const find=makeField("레시피 검색","recipe-find","search","","요리 이름 또는 재료명");
 const list=el("div");
 find.addEventListener("input",paint);
 root.append(find,list);
 paint();

 function paint(){
  const query=value(find).toLocaleLowerCase("ko");
  const filtered=rows.filter(row=>[row.title,...row.ingredients.map(item=>item.name)]
   .some(label=>label.toLocaleLowerCase("ko").includes(query)));
  list.replaceChildren();
  if(!filtered.length)list.append(el("p",query?"검색 결과가 없습니다.":"아직 등록된 레시피가 없습니다.","muted"));
  for(const row of filtered)list.append(recipeCard(row));
 }
 function recipeCard(row){
  const card=el("details",null,"custom-record-card");
  card.append(el("summary",row.title),el("p",row.servings+"인분 기준 · "+accountNickname(row.author_id,"작성자"),"muted"));
  const target=makeField("요리할 인원","recipe-target-"+row.id,"number",row.servings,"");
  const input=target.querySelector("input");input.min=1;input.max=1000;
  const list=el("ul"),status=el("p",null,"muted"),fallback=el("div");
  status.setAttribute("role","status");
  let lines=[];
  function scale(){
   fallback.replaceChildren();status.textContent="";
   const count=input.valueAsNumber;
   lines=Number.isInteger(count)&&count>=1&&count<=1000?scaleIngredients(row.ingredients,row.servings,count):[];
   list.replaceChildren(...lines.map(line=>el("li",line)));
   copy.disabled=!lines.length;
   if(!lines.length)status.textContent="1~1,000명 사이의 인원을 입력해 주세요.";
  }
  const copy=act("장보기 목록 복사","button-ghost",async()=>{
   const text=[row.title+" · "+input.value+"인분",...lines.map(line=>"• "+line)].join("\n");
   try{await navigator.clipboard.writeText(text);status.textContent="장보기 목록을 복사했습니다.";}
   catch{
    const output=el("textarea");output.value=text;output.readOnly=true;output.setAttribute("aria-label","복사할 장보기 목록");
    fallback.replaceChildren(output);output.select();status.textContent="선택된 장보기 목록을 복사해 주세요.";
   }
  });
  input.addEventListener("input",scale);scale();
  card.append(target,el("h3","재료"),list,copy,status,fallback,el("h3","만드는 순서"),el("p",row.steps,"notice-content"));
  if(row.notes)card.append(el("h3","요리 팁·알레르기 메모"),el("p",row.notes,"notice-content"));
  if(canEdit(row)){
   const actions=el("div",null,"module-tools");
   const remove=act("삭제","button-danger",()=>{
    if(confirm("이 레시피를 삭제할까요?"))save(remove,()=>table(name).delete()
     .eq("organization_id",org.id).eq("id",row.id).select("id").single(),()=>reload());
   });
   actions.append(act("수정","button-ghost",()=>show(row.id)),remove);card.append(actions);
  }
  return card;
 }
}
