const levels={easy:"초급",moderate:"중급",hard:"상급"};
let leafletPromise;

export function loadLeaflet(){
 if(!leafletPromise){
  leafletPromise=new Promise((resolve,reject)=>{
   const css=document.createElement("link"),script=document.createElement("script");
   css.rel="stylesheet";css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
   css.integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";css.crossOrigin="anonymous";
   script.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
   script.integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";script.crossOrigin="anonymous";
   Promise.all([css,script].map(node=>new Promise((done,fail)=>{
    node.onload=done;node.onerror=fail;document.head.append(node);
   }))).then(()=>resolve(globalThis.L)).catch(()=>{
    css.remove();script.remove();leafletPromise=null;reject(Error("지도 구성 요소를 불러오지 못했습니다."));
   });
  });
 }
 return leafletPromise;
}

export function readGpx(xml){
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("외부 선언이 들어 있는 GPX는 불러올 수 없습니다.");
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 if(doc.documentElement.localName!=="gpx"||doc.getElementsByTagName("parsererror").length)
  throw Error("올바른 GPX 파일을 선택해 주세요.");
 const groups=[
  ...Array.from(doc.getElementsByTagNameNS("*","trkseg"),node=>node.getElementsByTagNameNS("*","trkpt")),
  ...Array.from(doc.getElementsByTagNameNS("*","rte"),node=>node.getElementsByTagNameNS("*","rtept"))
 ];
 const segments=groups.map(group=>Array.from(group,point=>{
  const lat=Number(point.getAttribute("lat")),lon=Number(point.getAttribute("lon"));
  if(!point.hasAttribute("lat")||!point.hasAttribute("lon")||!Number.isFinite(lat)||!Number.isFinite(lon)||
     Math.abs(lat)>85||Math.abs(lon)>180)throw Error("GPX에 잘못된 좌표가 있습니다.");
  return [Number(lat.toFixed(6)),Number(lon.toFixed(6))];
 })).filter(segment=>segment.length>1);
 if(!segments.length)throw Error("경로 좌표가 두 개 이상 있는 GPX 파일을 선택해 주세요.");
 if(segments.length>100)throw Error("경로 구간이 100개 이하인 GPX를 선택해 주세요.");
 const size=segments.reduce((count,segment)=>count+segment.length,0);
 const stride=Math.max(1,Math.ceil(size/4000));
 return {track:segments.map(segment=>segment.filter((_,i)=>i%stride===0||i===segment.length-1)),distance:trackDistance(segments)};
}

export function trackDistance(segments){
 const radians=Math.PI/180;
 let km=0;
 for(const segment of segments)for(let i=1;i<segment.length;i++){
  const [a,b]=segment[i-1],[c,d]=segment[i];
  const h=Math.sin((c-a)*radians/2)**2+Math.cos(a*radians)*Math.cos(c*radians)*Math.sin((d-b)*radians/2)**2;
  km+=12742*Math.asin(Math.min(1,Math.sqrt(h)));
 }
 return Math.round(km*100)/100;
}

export async function openHiking(context,mode="",id=""){
 const {org,userId,root,admin,current,table,read,save,editor,el,act,makeSelect,makeField,makeTextArea,loadPagedRows,localToday,rosterName,moduleMsg}=context;
 const name="organization_hikes";
 const reload=(next="",item="")=>openHiking(context,next,item);
 const show=(next,item)=>reload(next,item).catch(error=>{if(current())moduleMsg(error.message);});
 const value=field=>field.querySelector("input,textarea,select").value.trim();
 root.replaceChildren(el("p","산행 코스를 불러오는 중…","muted"));
 const [rows,schedules,people]=await Promise.all([
  read(name,"id,title,hike_date,difficulty,trailhead,finish,distance_km,minutes,notes,schedule_id,attendance_event_id,completed_ids,attendance_count,updated_at","hike_date"),
  read("organization_schedules","id,title,event_date","event_date"),
  loadPagedRows(()=>table("organization_people").select("id,full_name,linked_user_id").eq("organization_id",org.id)
   .match(admin?{}:{linked_user_id:userId}).order("full_name").order("id"))
 ]);
 if(!current())return;
 root.replaceChildren();
 const byPerson=new Map(people.map(person=>[person.id,person]));
 const bySchedule=new Map(schedules.map(item=>[item.id,item]));
 const myIds=new Set(people.filter(person=>person.linked_user_id===userId).map(person=>person.id));
 const selected=rows.find(row=>row.id===id);
 if(admin&&mode!=="history")await routeEditor(mode==="edit"?selected:null);
 if(admin&&mode==="complete"&&selected)await completionEditor(selected);
 if(!current())return;
 const myOnly=mode==="history";
 const toolbar=el("div",null,"module-tools");
 for(const [key,label] of [["","전체 산행"],["history","내 완주 이력"]]){
  const button=act(label,(key==="history")===myOnly?"button-primary":"button-ghost",()=>show(key));
  button.setAttribute("aria-pressed",String((key==="history")===myOnly));toolbar.append(button);
 }
 root.append(toolbar);
 const displayed=myOnly?rows.filter(row=>row.completed_ids.some(person=>myIds.has(person))):rows;
 if(!displayed.length)root.append(el("p",myOnly?"아직 내 완주 기록이 없습니다.":"등록된 산행 코스가 없습니다.","muted"));
 for(const row of displayed){
  const card=el("article",null,"notice-card");
  const linked=bySchedule.get(row.schedule_id);
  card.append(el("h3",row.title),el("p",[row.hike_date,levels[row.difficulty],
   row.distance_km?row.distance_km+"km":"",row.minutes?row.minutes+"분":""].filter(Boolean).join(" · ")),
   el("p","들머리 · "+row.trailhead+(row.finish?" / 날머리 · "+row.finish:"")));
  if(linked)card.append(el("p","연결 일정 · "+linked.event_date+" "+linked.title,"muted"));
  if(row.notes)card.append(el("p",row.notes,"notice-content"));
  if(row.attendance_count!==null)card.append(el("p","참석 "+row.attendance_count+"명 · 완주 "+row.completed_ids.length+"명","attendance-summary"));
  const mapPanel=el("details",null,"custom-record-card");
  const mapBody=el("div");
  mapPanel.append(el("summary","산행 경로 지도"),mapBody);
  mapPanel.addEventListener("toggle",()=>{
   if(mapPanel.open&&!mapBody.childElementCount)loadMap(row,mapBody);
  });
  card.append(mapPanel);
  if(admin){
   const controls=el("div",null,"module-tools");
   controls.append(act("코스 수정","button-ghost",()=>show("edit",row.id)),act("완주 기록","button-ghost",()=>show("complete",row.id)));
   card.append(controls);
  }
  root.append(card);
 }

 async function routeEditor(row){
  let originalTrack=[];
  if(row){
   originalTrack=await getTrack(row.id);
   if(!current())return;
  }
  const title=makeField("산행 이름","hike-title","text",row?.title||"","예: 북한산 둘레길");
  const date=makeField("산행 날짜","hike-date","date",row?.hike_date||localToday(),"");
  const linked=makeSelect("기존 일정 연결 (선택)","hike-schedule",[["","연결 안 함"],...schedules.map(item=>[item.id,item.event_date+" · "+item.title])],row?.schedule_id||"");
  linked.addEventListener("change",()=>{
   const item=bySchedule.get(value(linked));
   if(item&&!row?.attendance_event_id)date.querySelector("input").value=item.event_date;
   if(item&&!value(title))title.querySelector("input").value=item.title;
  });
  const difficulty=makeSelect("난이도","hike-level",Object.entries(levels),row?.difficulty||"moderate");
  const start=makeField("들머리·집결지","hike-start","text",row?.trailhead||"","");
  const finish=makeField("날머리 (선택)","hike-finish","text",row?.finish||"","");
  const km=makeField("거리 km (선택)","hike-distance","number",row?.distance_km??"","");
  km.querySelector("input").step="0.01";km.querySelector("input").min="0.01";km.querySelector("input").max=1000;
  const minutes=makeField("예상 소요 시간 분 (선택)","hike-minutes","number",row?.minutes??"","");
  minutes.querySelector("input").min=1;minutes.querySelector("input").max=14400;
  const notes=makeTextArea("코스 안내·준비물 (선택)","hike-notes",row?.notes||"","");
  for(const [field,max] of [[title,120],[start,200],[finish,200],[notes,3000]])field.querySelector("input,textarea").maxLength=max;
  const upload=el("label","GPX 경로 파일 (선택, 4MB 이하)");
  const file=el("input");file.type="file";file.accept=".gpx,application/gpx+xml";upload.append(file);
  const trackStatus=el("p",originalTrack.length?"기존 GPX 경로가 저장되어 있습니다.":"직접 기록했거나 공유가 허용된 GPX를 올려 주세요.","muted");
  trackStatus.setAttribute("role","status");
  const routePreview=el("div");
  let track=originalTrack;
  let reading=false,fileError=false,uploadSequence=0;
  file.addEventListener("change",async()=>{
   const selected=file.files[0];
   if(!selected)return;
   const token=++uploadSequence;reading=true;fileError=false;trackStatus.textContent="GPX를 읽는 중…";
   routePreview.replaceChildren();
   try{
    if(selected.size>4*1024*1024)throw Error("4MB 이하의 GPX를 선택해 주세요.");
    const xml=await selected.text();if(token!==uploadSequence)return;
    const parsed=readGpx(xml);
    track=parsed.track;
    if(parsed.distance>0&&!value(km))km.querySelector("input").value=String(parsed.distance);
    trackStatus.textContent="GPX 경로 · 약 "+parsed.distance+"km";
    routePreview.append(act("업로드 경로 미리 보기","button-ghost",()=>drawMap(routePreview,track)));
   }catch(error){if(token===uploadSequence){fileError=true;trackStatus.textContent=error.message;}}
   finally{if(token===uploadSequence)reading=false;}
  });
  const clear=act("GPX 경로 빼기","button-ghost",()=>{
   uploadSequence++;reading=false;track=[];file.value="";fileError=false;trackStatus.textContent="경로를 비웠습니다.";routePreview.replaceChildren();
  });
  const form=editor(row?"산행 코스 수정":"새 산행 코스","저장",[linked,title,date,difficulty,start,finish,km,minutes,notes,upload,trackStatus,clear,routePreview],button=>{
   if(reading||fileError){moduleMsg("GPX 읽기를 마치거나 잘못된 파일을 빼 주세요.");return;}
   const data={schedule_id:value(linked)||null,title:value(title),hike_date:value(date),difficulty:value(difficulty),
    trailhead:value(start),finish:value(finish),distance_km:value(km)?Number(value(km)):null,
    minutes:value(minutes)?Number(value(minutes)):null,notes:value(notes),track};
   if(!data.title||!data.hike_date||!data.trailhead){moduleMsg("산행 이름, 날짜와 들머리를 입력해 주세요.");return;}
   save(button,()=>row?update(row,data):table(name).insert({...data,organization_id:org.id}),()=>reload());
  },!!row);
  if(row)form.append(act("수정 취소","button-ghost",()=>show()));
 }
 function update(row,data){
  return table(name).update(data).eq("organization_id",org.id).eq("id",row.id)
   .eq("updated_at",row.updated_at).select("id").single();
 }
 async function completionEditor(row){
  const events=await loadPagedRows(()=>table("attendance_events").select("id,title").eq("organization_id",org.id)
   .eq("event_date",row.hike_date).order("title").order("id"));
  if(!current())return;
  const picker=makeSelect("같은 날짜의 출석 기록","hike-attendance",[["","선택"],...events.map(item=>[item.id,item.title])],row.attendance_event_id||"");
  const attendees=el("div"),checks=new Map();
  let sequence=0,ready=false;
  async function fill(){
   const token=++sequence;ready=false;checks.clear();attendees.replaceChildren();
   const eventId=value(picker);if(!eventId)return;
   attendees.append(el("p","참석자를 불러오는 중…","muted"));
   try{
    const records=await loadPagedRows(()=>table("attendance_records").select("person_id").eq("organization_id",org.id)
     .eq("event_id",eventId).eq("is_present",true).order("person_id"));
    if(!current()||token!==sequence)return;
    attendees.replaceChildren(el("p",records.length+"명 참석 · 완주자를 선택해 주세요."));
    for(const {person_id} of records){
     const label=el("label",null,"notice-pin-option"),input=el("input");input.type="checkbox";
     input.checked=eventId===row.attendance_event_id&&row.completed_ids.includes(person_id);
     label.append(input,el("span",byPerson.has(person_id)?rosterName(byPerson.get(person_id)):"명단에서 삭제된 참석자"));
     attendees.append(label);checks.set(person_id,input);
    }
    ready=true;
   }catch(error){if(current()&&token===sequence)attendees.replaceChildren(el("p",error.message,"message"));}
  }
  picker.addEventListener("change",fill);
  const form=editor(row.title+" · 완주 기록","완주 기록 저장",[picker,attendees],button=>{
   if(!ready){moduleMsg("참석자를 불러온 출석 기록을 선택해 주세요.");return;}
   const completed_ids=[...checks].filter(([,input])=>input.checked).map(([person])=>person);
   save(button,()=>update(row,{attendance_event_id:value(picker),completed_ids}),()=>reload());
  },true);
  form.append(act("닫기","button-ghost",()=>show()));
  if(!events.length)attendees.append(el("p","출석관리에서 이 산행 날짜의 참석 기록을 먼저 저장해 주세요.","muted"));
  else await fill();
 }
 async function getTrack(id){
  const {data,error}=await table(name).select("track").eq("organization_id",org.id).eq("id",id).single();
  if(error)throw error;
  return data.track;
 }
 async function loadMap(row,host){
  host.replaceChildren(el("p","경로를 불러오는 중…","muted"));
  try{
   const track=await getTrack(row.id);
   if(current()&&host.isConnected)await drawMap(host,track);
  }catch(error){
   if(current()&&host.isConnected)host.replaceChildren(el("p",error.message,"message"),act("다시 조회","button-ghost",()=>loadMap(row,host)));
  }
 }
 async function drawMap(host,track){
  if(!track.length){host.replaceChildren(el("p","등록된 GPX 경로가 없습니다.","muted"));return;}
  const panel=el("div"),status=el("p","지도를 불러오는 중…","muted");
  panel.style.cssText="height:345px;max-height:55vh;border-radius:10px;background:#e8eeea;z-index:0";
  panel.setAttribute("aria-label","산행 GPX 경로 지도");
  host.replaceChildren(panel,status);
  try{
   const L=await loadLeaflet();
   if(!current()||!panel.isConnected)return;
   const map=L.map(panel,{scrollWheelZoom:false});
   const outline=L.polyline(track,{color:"#fff",weight:8,interactive:false}).addTo(map);
   L.polyline(track,{color:"#245b3d",weight:4}).addTo(map);
   L.circleMarker(track[0][0],{color:"#fff",fillColor:"#227c45",fillOpacity:1,radius:7}).addTo(map).bindTooltip("출발");
   L.circleMarker(track.at(-1).at(-1),{color:"#fff",fillColor:"#b64636",fillOpacity:1,radius:7}).addTo(map).bindTooltip("도착");
   map.fitBounds(outline.getBounds(),{padding:[20,20],maxZoom:17});
   const layer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,referrerPolicy:"strict-origin-when-cross-origin",
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
   });
   layer.on("tileerror",()=>{status.textContent="배경 지도를 가져오지 못했습니다. GPX 경로는 지도 영역에 계속 표시됩니다.";});
   layer.addTo(map);
   status.textContent="초록 점은 출발, 빨강 점은 도착입니다. 지도 경로는 업로드한 GPX를 기준으로 표시합니다.";
   const details=host.closest("details");
   if(details)details.addEventListener("toggle",()=>{if(details.open&&panel.isConnected)map.invalidateSize();});
   const observer=new MutationObserver(()=>{if(!panel.isConnected){observer.disconnect();map.remove();}});
   observer.observe(root,{childList:true,subtree:true});
  }catch(error){
   if(current()&&panel.isConnected)host.replaceChildren(el("p",error.message,"message"),act("지도 다시 열기","button-ghost",()=>drawMap(host,track)));
  }
 }
}
