import {loadLeaflet} from "./hiking.mjs?v=20261210-fishing";

const types={sea:"바다",fresh:"민물",boat:"선상"};
const pointTypes={meeting:"집결지",parking:"주차장",spot:"낚시 포인트"};

export function queuePosition(bookings,capacity,userId){
 const index=bookings.findIndex(row=>row.user_id===userId);
 if(index<0)return null;
 return capacity&&index>=capacity?{confirmed:false,position:index-capacity+1}:{confirmed:true,position:null};
}

export async function openFishing(context,tab="trips",selected="",mode=""){
 const {org,userId,root,admin,current,table,read,save,editor,el,act,makeField,makeSelect,loadPagedRows,
  supabase,localToday,accountNickname,moduleMsg}=context;
 const tripsTable="organization_fishing_trips", pointsTable="organization_fishing_points", catchesTable="organization_fishing_catches";
 const today=localToday();
 const bucket=supabase.storage.from("momo-fishing");
 const value=field=>field.querySelector("input,select").value.trim();
 const reload=(next=tab,id=selected,action="")=>openFishing(context,next,id,action);
 const show=(next,id,action)=>reload(next,id,action).catch(error=>{if(current())moduleMsg(error.message);});
 root.replaceChildren(el("p","낚시 모임 기록을 불러오는 중…","muted"));
 const points=await read(pointsTable,"id,owner_id,title,kind,latitude,longitude,shared","created_at");
 if(!current())return;
 root.replaceChildren();
 const tabs=el("div",null,"module-tools");
 for(const [id,label] of [["trips","출조·조과"],["points","포인트 지도"]]){
  const button=act(label,id===tab?"button-primary":"button-ghost",()=>show(id,""));
  button.setAttribute("aria-pressed",String(id===tab));tabs.append(button);
 }
 root.append(tabs);
 if(tab==="points"){renderPoints();return;}
 await renderTrips();

 function pointPicker(container,onPick){
  let map;
  const status=el("p","지도를 불러오는 중…","muted");
  const panel=el("div");panel.style.cssText="height:350px;max-height:55vh;border-radius:10px;z-index:0;background:#e7edf0";
  panel.setAttribute("aria-label","낚시 포인트 지도");
  container.replaceChildren(panel,status);
  loadLeaflet().then(L=>{
   if(!current()||!panel.isConnected)return;
   map=L.map(panel,{scrollWheelZoom:false}).setView([36.4,127.7],7);
   const layer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,referrerPolicy:"strict-origin-when-cross-origin",
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
   }).addTo(map);
   layer.on("tileerror",()=>{status.textContent="배경 지도를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.";});
   let marker;
   onPick(L,map,(lat,lng)=>{
    if(marker)marker.setLatLng([lat,lng]);
    else marker=L.circleMarker([lat,lng],{radius:8,fillOpacity:.85,color:"#124f6b"}).addTo(map);
   });
   const observer=new MutationObserver(()=>{if(!panel.isConnected){observer.disconnect();map.remove();}});
   observer.observe(root,{childList:true,subtree:true});
   status.textContent="";
  }).catch(error=>{if(current()&&panel.isConnected)status.textContent=error.message||"지도를 불러오지 못했습니다.";});
 }
 function showPoint(point,host){
  pointPicker(host,(_,map,pin)=>{pin(point.latitude,point.longitude);map.setView([point.latitude,point.longitude],15);});
 }
 function renderPoints(){
  const saved=points.find(point=>point.id===selected&&point.owner_id===userId&&mode==="edit");
  const title=makeField("장소 이름","fish-point-title","text",saved?.title||"","예: 선착장 주차장");
  const kind=makeSelect("구분","fish-point-kind",Object.entries(pointTypes),saved?.kind||"spot");
  const privacy=makeSelect("공개 범위","fish-point-privacy",[["private","나만 보기"],["shared","모임에 공개"]],saved?.shared?"shared":"private");
  const lat=makeField("위도","fish-point-lat","number",saved?.latitude??"","");
  const lng=makeField("경도","fish-point-lng","number",saved?.longitude??"","");
  for(const [field,limit] of [[lat,85],[lng,180]]){
   const input=field.querySelector("input");
   input.step="any";input.min=String(-limit);input.max=String(limit);
  }
  const map=el("div");
  const pick=act("지도에서 위치 선택","button-ghost",()=>pointPicker(map,(_,widget,pin)=>{
   if(value(lat)&&value(lng)){
    pin(Number(value(lat)),Number(value(lng)));widget.setView([Number(value(lat)),Number(value(lng))],15);
   }
   widget.on("click",event=>{
    const latitude=event.latlng.lat,longitude=((event.latlng.lng+540)%360)-180;
    lat.querySelector("input").value=latitude.toFixed(6);lng.querySelector("input").value=longitude.toFixed(6);
    pin(latitude,longitude);
   });
  }));
  const form=editor(saved?"포인트 수정":"포인트 등록","저장",[title,kind,privacy,pick,map,lat,lng],button=>{
   const latitude=Number(value(lat)),longitude=Number(value(lng));
   if(!value(title)||!value(lat)||!value(lng)||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>85||Math.abs(longitude)>180){
    moduleMsg("장소 이름을 입력하고 올바른 지도 위치를 선택해 주세요.");return;
   }
   const data={title:value(title),kind:value(kind),shared:value(privacy)==="shared",latitude,longitude};
   save(button,()=>saved?table(pointsTable).update(data).eq("organization_id",org.id).eq("id",saved.id).select("id").single():
    table(pointsTable).insert({...data,organization_id:org.id,owner_id:userId}),()=>reload("points",""));
  },!!saved);
  if(saved)form.append(act("취소","button-ghost",()=>show("points","")));
  if(!points.length)root.append(el("p","등록된 포인트가 없습니다.","muted"));
  for(const point of points){
   const card=el("article",null,"notice-card"),map=el("div"),tools=el("div",null,"module-tools");
   card.append(el("h3",point.title),el("p",pointTypes[point.kind]+" · "+(point.shared?"모임 공개":"나만 보기"),"muted"));
   tools.append(act("지도 보기","button-ghost",()=>showPoint(point,map)));
   if(point.owner_id===userId){
    const remove=act("삭제","button-danger",()=>{if(confirm("이 지도 포인트를 삭제할까요?"))save(remove,()=>table(pointsTable).delete().eq("organization_id",org.id).eq("id",point.id).select("id").single(),()=>reload("points",""));});
    tools.append(act("수정","button-ghost",()=>show("points",point.id,"edit")),remove);
   }
   card.append(tools,map);root.append(card);
  }
 }
 async function renderTrips(){
  const [trips,schedules]=await Promise.all([
   read(tripsTable,"id,title,trip_date,kind,capacity,meeting_place,schedule_id,point_id","trip_date"),
   admin?read("organization_schedules","id,title,event_date","event_date"):[]
  ]);
  if(!current())return;
  const trip=trips.find(row=>row.id===selected)||trips[0];
  if(admin)tripEditor(mode==="edit-trip"?trip:null,schedules);
  if(!trip){root.append(el("p","등록된 출조 일정이 없습니다.","muted"));return;}
  const picker=makeSelect("출조 선택","fish-trip",trips.map(row=>[row.id,row.trip_date+" · "+row.title]),trip.id);
  picker.addEventListener("change",()=>show("trips",value(picker)));root.append(picker);
  const [bookings,catches]=await Promise.all([
   loadPagedRows(()=>table("organization_fishing_bookings").select("user_id,joined_order").eq("organization_id",org.id).eq("trip_id",trip.id).order("joined_order")),
   loadPagedRows(()=>table(catchesTable).select("id,author_id,species,quantity,length_cm,tackle,photo_path,created_at").eq("organization_id",org.id).eq("trip_id",trip.id).order("created_at",{ascending:false}).order("id"))
  ]);
  if(!current())return;
  const card=el("article",null,"notice-card");
  card.append(el("h3",trip.title),el("p",trip.trip_date+" · "+types[trip.kind]+(trip.meeting_place?" · "+trip.meeting_place:"")));
  if(admin)card.append(act("출조 수정","button-ghost",()=>show("trips",trip.id,"edit-trip")));
  const point=points.find(row=>row.id===trip.point_id&&row.shared);
  if(point){
   const map=el("div");
   card.append(act(point.title+" 지도 보기","button-ghost",()=>showPoint(point,map)),map);
  }
  const mine=queuePosition(bookings,trip.capacity,userId);
  const confirmed=trip.capacity?bookings.slice(0,trip.capacity):bookings, waiting=bookings.slice(confirmed.length);
  card.append(el("p","확정 "+confirmed.length+(trip.capacity?"/"+trip.capacity:"")+"명"+(trip.capacity?" · 대기 "+waiting.length+"명":""),"attendance-summary"));
  if(mine)card.append(el("p",mine.confirmed?"내 신청 · 참가 확정":"내 신청 · 대기 "+mine.position+"번"));
  if(trip.trip_date>=today){
   const join=act(mine?"참가 취소":"참가 신청","button-primary",()=>{
    save(join,()=>supabase.rpc("set_fishing_booking",{p_org:org.id,p_trip:trip.id,p_join:!mine}),()=>reload("trips",trip.id));
   });card.append(join);
  }
  const names=el("details");names.append(el("summary","참가·대기 명단"));
  for(const [label,rows] of [["확정",confirmed],["대기",waiting]])if(rows.length){
   names.append(el("p",label+" · "+rows.map(row=>accountNickname(row.user_id,"별명 미등록")).join(", ")));
  }
  card.append(names);root.append(card);
  catchEditor(trip,mode.startsWith("catch:")?catches.find(row=>row.id===mode.slice(6)&&row.author_id===userId):null);
  const find=makeField("이 출조 조과 검색","fish-catch-search","search","","어종 또는 채비");
  const list=el("div");
  find.addEventListener("input",paint);
  root.append(el("h3","조과 기록"),find,list);paint();
  function paint(){
   const needle=value(find).toLocaleLowerCase("ko");
   const shown=catches.filter(row=>[row.species,row.tackle].some(v=>v.toLocaleLowerCase("ko").includes(needle)));
   list.replaceChildren();
   if(!shown.length)list.append(el("p","표시할 조과 기록이 없습니다.","muted"));
   for(const row of shown){
    const card=el("article",null,"notice-card");
    card.append(el("h3",[row.species,row.quantity+"마리"].filter(Boolean).join(" ")),el("p",accountNickname(row.author_id,"작성자"),"muted"));
    if(row.length_cm)card.append(el("p","크기 · "+row.length_cm+"cm"));
    if(row.tackle)card.append(el("p","채비 · "+row.tackle));
    if(row.photo_path){
     const photo=el("div"),view=act("사진 보기","button-ghost",async()=>{
      const {data,error}=await bucket.createSignedUrl(row.photo_path,600);
      if(!current()||!photo.isConnected)return;
      if(error){moduleMsg("사진을 불러오지 못했습니다.");return;}
      const img=el("img");img.src=data.signedUrl;img.alt=row.species||"조과 사진";img.style.maxWidth="100%";photo.replaceChildren(img);
     });
     card.append(view,photo);
    }
    if(row.author_id===userId){
     const edit=act("수정","button-ghost",()=>show("trips",trip.id,"catch:"+row.id));
     const remove=act("삭제","button-danger",()=>{
      if(!confirm("이 조과 기록을 삭제할까요?"))return;
      save(remove,async()=>{
       const result=await table(catchesTable).delete().eq("organization_id",org.id).eq("id",row.id).select("id").single();
       if(!result.error&&row.photo_path)await bucket.remove([row.photo_path]);return result;
      },()=>reload("trips",trip.id));
     });
     card.append(edit,remove);
    }
    list.append(card);
   }
  }
 }
 function tripEditor(row,schedules){
  const schedule=makeSelect("기존 일정 연결 (선택)","fish-schedule",[["","연결 안 함"],...schedules.map(s=>[s.id,s.event_date+" · "+s.title])],row?.schedule_id||"");
  const title=makeField("출조 이름","fish-title","text",row?.title||"","");
  const date=makeField("출조 날짜","fish-date","date",row?.trip_date||today,"");
  const meeting=makeField("집결 장소","fish-meeting","text",row?.meeting_place||"","");
  const point=makeSelect("공개 포인트 연결 (선택)","fish-trip-point",[["","연결 안 함"],...points.filter(p=>p.shared).map(p=>[p.id,p.title])],row?.point_id||"");
  const kind=makeSelect("낚시 구분","fish-kind",Object.entries(types),row?.kind||"sea");
  const capacity=makeField("선상 정원","fish-capacity","number",row?.capacity??"","");
  capacity.querySelector("input").min=1;capacity.querySelector("input").max=1000;
  const sync=()=>capacity.classList.toggle("hidden",value(kind)!=="boat");
  kind.addEventListener("change",sync);sync();
  schedule.addEventListener("change",()=>{
   const linked=schedules.find(s=>s.id===value(schedule));
   if(linked){date.querySelector("input").value=linked.event_date;if(!value(title))title.querySelector("input").value=linked.title;}
  });
  const fields=[schedule,title,date,meeting,point,...(row?[]:[kind,capacity])];
  const form=editor(row?"출조 수정":"새 출조 일정","저장",fields,button=>{
   const data={title:value(title),trip_date:value(date),meeting_place:value(meeting),schedule_id:value(schedule)||null,point_id:value(point)||null};
   if(!data.title||!data.trip_date){moduleMsg("출조 이름과 날짜를 입력해 주세요.");return;}
   if(row){save(button,()=>table(tripsTable).update(data).eq("organization_id",org.id).eq("id",row.id).select("id").single(),()=>reload("trips",row.id));return;}
   const limit=value(kind)==="boat"?Number(value(capacity)):null;
   if(value(kind)==="boat"&&(!Number.isInteger(limit)||limit<1||limit>1000)){moduleMsg("선상 정원을 1~1,000명으로 입력해 주세요.");return;}
   save(button,()=>table(tripsTable).insert({...data,organization_id:org.id,kind:value(kind),capacity:limit}).select("id").single(),saved=>reload("trips",saved.id));
  },!!row);
  if(row)form.append(act("취소","button-ghost",()=>show("trips",row.id)));
 }
 function catchEditor(trip,row){
  const species=makeField("어종 (0마리일 때 선택)","fish-species","text",row?.species||"","");
  const quantity=makeField("마릿수","fish-quantity","number",row?.quantity??0,"");
  const length=makeField("크기 cm (선택)","fish-length","number",row?.length_cm??"","");
  length.querySelector("input").step="0.1";
  const tackle=makeField("사용한 채비 (선택)","fish-tackle","text",row?.tackle||"","");
  const label=el("label","사진 (선택, 5MB 이하)");
  const file=el("input");file.type="file";file.accept="image/jpeg,image/png,image/webp";label.append(file);
  const form=editor(row?"조과 수정":"내 조과 등록","저장",[species,quantity,length,tackle,...(row?[]:[label])],button=>{
   const count=Number(value(quantity));
   const data={species:value(species),quantity:count,length_cm:count&&value(length)?Number(value(length)):null,tackle:value(tackle)};
   if(value(quantity)===""||!Number.isInteger(count)||count<0||(count>0&&!data.species)){moduleMsg("마릿수와 잡은 어종을 입력해 주세요.");return;}
   if(row){save(button,()=>table(catchesTable).update(data).eq("organization_id",org.id).eq("id",row.id).select("id").single(),()=>reload("trips",trip.id));return;}
   const photo=file.files[0];
   const extensions={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
   if(photo&&(!extensions[photo.type]||photo.size>5*1024*1024)){moduleMsg("5MB 이하 JPG, PNG, WEBP 사진을 선택해 주세요.");return;}
   save(button,async()=>{
    let path=null;
    if(photo){
     path=org.id+"/"+userId+"/"+crypto.randomUUID()+"."+extensions[photo.type];
     const upload=await bucket.upload(path,photo,{upsert:false});
     if(upload.error)return upload;
    }
    const result=await table(catchesTable).insert({...data,organization_id:org.id,trip_id:trip.id,author_id:userId,photo_path:path});
    if(result.error&&path)await bucket.remove([path]);
    return result;
   },()=>reload("trips",trip.id));
  },!!row);
  if(row)form.append(act("취소","button-ghost",()=>show("trips",trip.id)));
 }
}
