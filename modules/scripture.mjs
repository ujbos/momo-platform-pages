import {bibleBooks,bibleSamples} from "./scripture-bible-data.mjs?v=1";

const books=new Map(bibleBooks.map(([code,name,chapters])=>[code,{name,chapters}]));
const dhpRanges=["1-20","21-32","33-43","44-59","60-75","76-89","90-99","100-115","116-128","129-145","146-156","157-166","167-178","179-196","197-208","209-220","221-234","235-255","256-272","273-289","290-305","306-319","320-333","334-359","360-382","383-423"];
const bilaraVersion="7a22a3a7a610be631b2e4fed1caf08867138c74d";
const heartSource="https://zh.wikisource.org/wiki/"+encodeURIComponent("般若波羅蜜多心經 (玄奘)");
const heartKorean=[
 "관자재보살이 깊은 반야바라밀다를 실천할 때, 다섯 가지 쌓임이 모두 공함을 비추어 보고 모든 괴로움을 건넜다.",
 "사리자여, 색은 공과 다르지 않고 공은 색과 다르지 않다. 색이 곧 공이고 공이 곧 색이다. 느낌과 지각과 의지 작용과 의식도 이와 같다.",
 "사리자여, 모든 법의 공한 모습은 생겨나지도 사라지지도 않고, 더럽지도 깨끗하지도 않으며, 늘지도 줄지도 않는다.",
 "그러므로 공 가운데에는 색도, 느낌·지각·의지 작용·의식도 없다. 눈·귀·코·혀·몸·뜻도, 빛깔·소리·냄새·맛·감촉·뜻의 대상도 없다. 눈의 의식 세계에서 뜻의 의식 세계에 이르기까지 모두 없다.",
 "무명도 없고 무명이 다함도 없으며, 늙음과 죽음도 없고 늙음과 죽음이 다함도 없다. 괴로움과 그 원인과 그 소멸과 그 길도 없고, 지혜도 얻음도 없다.",
 "얻을 것이 없으므로 보살은 반야바라밀다에 의지하여 마음에 걸림이 없다. 걸림이 없으므로 두려움이 없고, 뒤집힌 생각과 헛된 꿈을 멀리 떠나 마침내 열반에 이른다.",
 "과거와 현재와 미래의 모든 부처도 반야바라밀다에 의지하여 위없는 바르고 완전한 깨달음을 얻는다.",
 "그러므로 반야바라밀다는 큰 신비의 주문, 큰 밝음의 주문, 위없는 주문, 견줄 수 없는 주문이다. 모든 괴로움을 없애며 참되어 헛되지 않다. 이제 그 주문을 말한다.",
 "아제 아제 바라아제 바라승아제 모지 사바하."
];
const heartChinese=[
 "觀自在菩薩，行深般若波羅蜜多時，照見五蘊皆空，度一切苦厄。",
 "舍利子！色不異空，空不異色，色即是空，空即是色；受想行識，亦復如是。",
 "舍利子！是諸法空相，不生不滅，不垢不淨，不增不減。",
 "是故空中無色，無受想行識；無眼耳鼻舌身意，無色聲香味觸法；無眼界，乃至無意識界。",
 "無無明，亦無無明盡；乃至無老死，亦無老死盡。無苦集滅道，無智亦無得。",
 "以無所得故，菩提薩埵依般若波羅蜜多故，心無罣礙。無罣礙故，無有恐怖，遠離顛倒夢想，究竟涅槃。",
 "三世諸佛，依般若波羅蜜多故，得阿耨多羅三藐三菩提。",
 "故知般若波羅蜜多，是大神咒，是大明咒，是無上咒，是無等等咒，能除一切苦，真實不虛。故說般若波羅蜜多咒，即說咒曰：",
 "揭諦 揭諦 波羅揭諦 波羅僧揭諦 菩提薩婆訶"
];
const postLabels={study:"경전 공부",prayer:"기도 제목",vow:"발원문"};
const readingTotal=bibleBooks.reduce((total,[,,count])=>total+count,0)+1+dhpRanges.length;

export function scripturePassage(key){
 if(typeof key!=="string")return null;
 const [tradition,code,number,...extra]=key.split(":");
 const chapter=Number(number);
 if(extra.length||!Number.isInteger(chapter)||chapter<1||String(chapter)!==number)return null;
 if(tradition==="bible"&&books.has(code)&&chapter<=books.get(code).chapters){
  const suffix=String(chapter).padStart(code==="PSA"?3:2,"0");
  return {key,tradition,code,chapter,title:books.get(code).name+" "+chapter+"장",url:"https://ebible.org/kor/"+code+suffix+".htm",lang:"ko-KR"};
 }
 if(tradition==="buddhist"&&code==="HEART"&&chapter===1)
  return {key,tradition,code,chapter,title:"반야심경",url:heartSource,lang:"ko-KR"};
 if(tradition==="buddhist"&&code==="DHP"&&chapter<=dhpRanges.length){
  const range=dhpRanges[chapter-1];
  return {key,tradition,code,chapter,title:"법구경 "+chapter+"장 ("+range+"게)",url:"https://suttacentral.net/dhp"+range+"/en/sujato",range,lang:"en"};
 }
 return null;
}

export function findScriptureReference(query){
 const compact=query.trim().replace(/\s/g,"");
 if(/^반야심경(?:1장)?$/.test(compact))return {key:"buddhist:HEART:1"};
 const dhp=compact.match(/^법구경(\d+)장?$/);
 if(dhp&&scripturePassage("buddhist:DHP:"+Number(dhp[1])))return {key:"buddhist:DHP:"+Number(dhp[1])};
 for(const [code,name] of bibleBooks.slice().sort((a,b)=>b[1].length-a[1].length)){
  const label=name.replace(/\s/g,"");
  if(!compact.startsWith(label))continue;
  const reference=compact.slice(label.length).match(/^(\d+)?장?(?::(\d+)절?)?$/);
  if(!reference)continue;
  const passage=scripturePassage("bible:"+code+":"+(reference[1]===undefined?1:Number(reference[1])));
  if(passage)return {key:passage.key,verse:Number(reference[2])||0};
 }
 return null;
}

export async function openScripture({org,userId,root,admin,current,table,save,el,act,makeSelect,makeField,makeTextArea,
 moduleMsg,localToday,loadPagedRows,accountNickname,openSocialShare}){
 const progressName="organization_scripture_progress";
 const postsName="organization_scripture_posts";
 const progressQuery=()=>loadPagedRows(()=>table(progressName).select("passage,bookmarked,completed,note,updated_at")
  .eq("organization_id",org.id).eq("user_id",userId).order("updated_at",{ascending:false}).order("passage"));
 let records=[];
 let readingError=false;
 try{records=await progressQuery();}catch{readingError=true;}
 if(!current())return;
 const last=records.find(row=>scripturePassage(row.passage));
 let selection=last?.passage||"bible:GEN:1";
 let active="reader";
 let viewSequence=0;
 let fontSize=19;
 let pendingVerse=0;
 let speechRun=0;
 let activeSpeech=false;
 let postKind="study";
 let editing=null;
 const speech=globalThis.speechSynthesis;
 const moduleDialog=root.closest("dialog");
 moduleDialog?.addEventListener("close",stopSpeech,{once:true});

 function stopSpeech(){speechRun++;if(activeSpeech)speech?.cancel();activeSpeech=false;}
 function trimmed(field){return field.querySelector("input,select,textarea").value.trim();}
 function external(label,url,button=true){
  const link=el("a",label,button?"button button-ghost":null);
  link.href=url;link.target="_blank";link.rel="noopener noreferrer";
  return link;
 }
 function flag(label,on){
  const wrapper=el("label",label,"notice-pin-option");
  const input=el("input");input.type="checkbox";input.checked=!!on;wrapper.prepend(input);
  return {wrapper,input};
 }
 function dateIndex(length){return Math.floor(Date.parse(localToday()+"T00:00:00Z")/86400000)%length;}
 function selectPassage(key,verse=0){
  if(!scripturePassage(key))return;
  selection=key;pendingVerse=verse;active="reader";
  show();
 }
 function show(){
  if(!current())return;
  stopSpeech();
  const token=++viewSequence;
  root.replaceChildren();
  const tabs=el("div",null,"module-tools");
  for(const [key,label] of [["reader","경전 읽기"],["records","내 기록"],["community","공부·기도·발원"],["sources","읽기·듣기 출처"]]){
   const tab=act(label,key===active?"button-primary":"button-ghost",()=>{active=key;show();});
   tab.setAttribute("aria-pressed",String(key===active));tabs.append(tab);
  }
  root.append(tabs);
  if(readingError){
   const retry=act("읽기 기록 다시 불러오기","button-ghost",()=>reloadRecords().then(show));
   root.append(el("p","개인 기록을 불러오지 못했습니다.","message"),retry);
  }
  if(active==="reader")showReader(token);
  if(active==="records")showRecords();
  if(active==="community")showPosts(token);
  if(active==="sources")showSources();
 }
 async function reloadRecords(){
  try{records=await progressQuery();readingError=false;}
  catch{readingError=true;}
 }
 function showReader(token){
  const passage=scripturePassage(selection);
  const todayBibles=Object.keys(bibleSamples);
  const todayBible="bible:"+todayBibles[dateIndex(todayBibles.length)];
  const todayDhp="buddhist:DHP:"+(dateIndex(dhpRanges.length)+1);
  const today=el("div",null,"module-tools");
  today.append(act("오늘의 말씀 · "+scripturePassage(todayBible).title,"button-ghost",()=>selectPassage(todayBible)),
   act("오늘의 법문 · "+scripturePassage(todayDhp).title,"button-ghost",()=>selectPassage(todayDhp)));
  root.append(today);

  const lookup=el("form",null,"module-tools");
  const reference=makeField("구절·장 찾기","scripture-reference","search","","예: 요한복음 3:16, 법구경 7장");
  const go=el("button","찾기","button button-ghost");go.type="submit";
  const searchMessage=el("p",null,"muted");searchMessage.setAttribute("role","status");
  lookup.append(reference,go);
  lookup.addEventListener("submit",event=>{
   event.preventDefault();
   const result=findScriptureReference(trimmed(reference));
   if(result)selectPassage(result.key,result.verse||0);
   else searchMessage.textContent="책 이름과 장·절을 입력해 주세요. 문장으로 검색하려면 읽기·듣기 출처를 이용하세요.";
  });
  root.append(lookup,searchMessage);

  const picker=el("div",null,"module-tools");
  const tradition=makeSelect("경전 종류","scripture-tradition",[["bible","성경"],["buddhist","불경"]],passage.tradition);
  tradition.addEventListener("change",()=>selectPassage(trimmed(tradition)==="bible"?"bible:GEN:1":"buddhist:HEART:1"));
  const options=passage.tradition==="bible"?bibleBooks.map(([id,name])=>[id,name]):[["HEART","반야심경"],["DHP","법구경 (영어)"]];
  const book=makeSelect("책","scripture-book",options,passage.code);
  book.addEventListener("change",()=>selectPassage(passage.tradition+":"+trimmed(book)+":1"));
  const limit=books.get(passage.code)?.chapters||(passage.code==="DHP"?dhpRanges.length:1);
  const chapter=makeSelect("장","scripture-chapter",Array.from({length:limit},(_,i)=>[String(i+1),(i+1)+"장"]),String(passage.chapter));
  chapter.addEventListener("change",()=>selectPassage(passage.tradition+":"+passage.code+":"+trimmed(chapter)));
  picker.append(tradition,book);
  if(limit>1)picker.append(chapter);
  root.append(picker);
  if(limit>1){
   const navigation=el("div",null,"module-tools");
   for(const [offset,label] of [[-1,"이전 장"],[1,"다음 장"]]){
    const target=scripturePassage(passage.tradition+":"+passage.code+":"+(passage.chapter+offset));
    const button=act(label,"button-ghost",()=>selectPassage(target.key));button.disabled=!target;
    navigation.append(button);
   }
   root.append(navigation);
  }
  const panel=el("article",null,"notice-card");
  const links=el("div",null,"module-tools");
  const verse=pendingVerse;pendingVerse=0;
  const source=passage.url+(verse&&passage.tradition==="bible"?"#V"+verse:"");
  links.append(external("원문 사이트에서 열기",source));
  links.append(act("SNS 공유","button-ghost",()=>openSocialShare(passage.title+" 공유",passage.title,source)));
  panel.append(el("h3",passage.title),links);
  const sample=bibleSamples[passage.code+":"+passage.chapter];
  if(sample){
   panel.append(el("p","한국어 성경 1910년판 · eBible.org · 퍼블릭 도메인","muted"));
   showText(panel,sample.map(([number,line])=>[String(number),line]),passage.lang,verse);
  }else if(passage.tradition==="bible"){
   panel.append(el("p","한국어 성경 1910년판 · eBible.org · 퍼블릭 도메인","muted"));
   const frame=el("iframe");
   frame.src=source;frame.title=passage.title+" · 한국어 성경 1910년판";
   frame.setAttribute("sandbox","");frame.referrerPolicy="no-referrer";
   frame.style.cssText="width:100%;height:62vh;min-height:320px;border:1px solid #dedee5;border-radius:10px;background:#fff";
   panel.append(frame);
  }else if(passage.code==="HEART"){
   panel.append(el("p","현장 한역 고전 원문 · 퍼블릭 도메인 · 한국어 참고 풀이","muted"));
   showText(panel,heartKorean.map((line,index)=>[String(index+1),line]),"ko-KR");
   const details=el("details");
   details.append(el("summary","한문 원문 보기"));
   for(const line of heartChinese)details.append(el("p",line));
   panel.append(details,external("동국대 한글대장경 번역 읽기","https://kabc.dongguk.edu/m/content/view?dataId=ABC_IT_K0020_T_001"));
  }else{
   panel.append(el("p","Bhikkhu Sujato 영어 번역 · SuttaCentral · CC0","muted"));
   const content=el("div");content.append(el("p","법구경을 불러오는 중…","muted"));panel.append(content);
   loadDhammapada(passage.range).then(rows=>{
    if(!current()||token!==viewSequence)return;
    content.replaceChildren();showText(content,rows,"en");
   }).catch(()=>{
    if(current()&&token===viewSequence)content.replaceChildren(el("p","본문을 불러오지 못했습니다. 원문 사이트에서 열어 주세요.","message"));
   });
  }
  root.append(panel);
  if(!readingError)showRecordEditor(passage);
 }

 function showText(panel,rows,lang,verse=0){
  const controls=el("div",null,"module-tools");
  const text=el("div");text.style.fontSize=fontSize+"px";text.style.lineHeight="1.8";text.lang=lang;
  const smaller=act("글씨 작게","button-ghost",()=>changeSize(-2));
  const larger=act("글씨 크게","button-ghost",()=>changeSize(2));
  function changeSize(step){fontSize=Math.max(15,Math.min(33,fontSize+step));text.style.fontSize=fontSize+"px";}
  controls.append(smaller,larger);
  if(speech&&typeof SpeechSynthesisUtterance==="function"){
   const listen=act("음성 읽기","button-ghost",()=>{
    stopSpeech();
    activeSpeech=true;
    const run=speechRun;
    const queue=rows.map(([,line])=>line);
    function next(){
     if(!current()||!activeSpeech||run!==speechRun)return;
     const line=queue.shift();
     if(!line){activeSpeech=false;return;}
     const utterance=new SpeechSynthesisUtterance(line);
     utterance.lang=lang;utterance.onend=next;utterance.onerror=()=>{if(run===speechRun)activeSpeech=false;};
     speech.speak(utterance);
    }
    next();
   });
   controls.append(listen,act("읽기 중지","button-ghost",stopSpeech));
  }
  const filter=makeField("이 본문에서 찾기","scripture-word","search","","검색어");
  const paragraphs=rows.map(([number,line])=>{
   const p=el("p",number+"  "+line);
   if(Number(number)===verse&&verse)p.classList.add("notification-target-highlight");
   text.append(p);return p;
  });
  filter.addEventListener("input",()=>{
   const query=trimmed(filter).toLowerCase();
   paragraphs.forEach(p=>{p.hidden=!!query&&!p.textContent.toLowerCase().includes(query);});
  });
  panel.append(controls,filter,text);
 }

 function showRecordEditor(passage){
  const old=records.find(row=>row.passage===passage.key);
  const form=el("form",null,"notice-card");
  const note=makeTextArea("묵상·수행 메모 (나만 보기)","scripture-note",old?.note||"","");
  note.querySelector("textarea").maxLength=3000;
  const bookmark=flag("즐겨찾기",old?.bookmarked);
  const completed=flag(passage.tradition==="bible"?"이 장 읽음":"이 경전·장 읽음",old?.completed);
  const actions=el("div",null,"module-tools");
  const button=el("button","읽기 위치와 기록 저장","button button-primary");button.type="submit";
  actions.append(button);
  if(old){
   const remove=act("기록 삭제","button-ghost",()=>{
    if(confirm("이 본문의 읽기 기록과 메모를 삭제할까요?"))
     save(remove,()=>table(progressName).delete().eq("organization_id",org.id).eq("user_id",userId).eq("passage",passage.key),
      ()=>reloadRecords().then(show));
   });
   actions.append(remove);
  }
  form.append(el("h3","내 읽기 기록"),bookmark.wrapper,completed.wrapper,note,actions);
  form.addEventListener("submit",event=>{
   event.preventDefault();
   const record={bookmarked:bookmark.input.checked,completed:completed.input.checked,note:trimmed(note),updated_at:new Date().toISOString()};
   save(button,async()=>{
    const insert=await table(progressName).insert({...record,organization_id:org.id,user_id:userId,passage:passage.key});
    if(insert.error?.code!=="23505")return insert;
    return table(progressName).update(record).eq("organization_id",org.id).eq("user_id",userId)
     .eq("passage",passage.key).select("passage").single();
   },()=>reloadRecords().then(show));
  });
  root.append(form);
 }
 function showRecords(){
  const saved=records.filter(row=>scripturePassage(row.passage));
  const bibleComplete=saved.filter(row=>row.completed&&row.passage.startsWith("bible:")).length;
  const buddhistComplete=saved.filter(row=>row.completed&&row.passage.startsWith("buddhist:")).length;
  const bibleTotal=readingTotal-1-dhpRanges.length;
  root.append(el("p","성경 통독 "+bibleComplete+"/"+bibleTotal+"장 ("+Math.round(bibleComplete/bibleTotal*100)+"%) · 불경 "+buddhistComplete+"/"+(1+dhpRanges.length)+"편·장","attendance-summary"));
  if(!saved.length){root.append(el("p","저장된 읽기 위치나 메모가 없습니다.","muted"));return;}
  const filter=makeSelect("기록 보기","scripture-record-filter",[["all","최근 기록"],["bookmarks","즐겨찾기"],["notes","묵상·수행 메모"]],"all");
  const list=el("div");
  const render=()=>{
   const value=trimmed(filter);list.replaceChildren();
   for(const row of saved){
    if(value==="bookmarks"&&!row.bookmarked||value==="notes"&&!row.note)continue;
    const passage=scripturePassage(row.passage);
    const card=el("article",null,"notice-card");
    card.append(act(passage.title,"button-ghost",()=>selectPassage(row.passage)));
    if(row.bookmarked||row.completed)card.append(el("p",[row.bookmarked?"즐겨찾기":"",row.completed?"읽음":""].filter(Boolean).join(" · "),"muted"));
    if(row.note)card.append(el("p",row.note,"notice-content"));
    list.append(card);
   }
   if(!list.childElementCount)list.append(el("p","해당하는 기록이 없습니다.","muted"));
  };
  filter.addEventListener("change",render);render();root.append(filter,list);
 }
 async function showPosts(token){
  const filters=el("div",null,"module-tools");
  const results=el("div");
  for(const [key,label] of Object.entries(postLabels)){
   const button=act(label,key===postKind?"button-primary":"button-ghost",()=>{postKind=key;editing=null;show();});
   button.setAttribute("aria-pressed",String(key===postKind));filters.append(button);
  }
  root.append(filters,results);results.append(el("p","모임 글을 불러오는 중…","muted"));
  const kind=postKind;
  let entries;
  try{
   entries=await loadPagedRows(()=>table(postsName).select("id,user_id,title,body,meeting_date,passage,created_at")
    .eq("organization_id",org.id).eq("kind",kind).order("created_at",{ascending:false}).order("id"));
  }catch{
   if(current()&&token===viewSequence)results.replaceChildren(el("p","모임 글을 불러오지 못했습니다.","message"));return;
  }
  if(!current()||token!==viewSequence)return;
  results.replaceChildren();
  const edit=entries.find(post=>post.id===editing);
  const canEdit=post=>kind==="study"?admin:post.user_id===userId;
  if(kind!=="study"||admin){
   const details=el("details",null,"custom-record-card");details.open=!!edit;
   const form=el("form");
   const title=makeField("제목","scripture-post-title","text",edit?.title||"","");
   const body=makeTextArea(kind==="study"?"읽을 범위·토론 질문":"공유할 내용","scripture-post-body",edit?.body||"","");
   title.querySelector("input").maxLength=100;body.querySelector("textarea").maxLength=2000;
   const date=kind==="study"?makeField("공부 날짜 (선택)","scripture-post-date","date",edit?.meeting_date||"",""):null;
   const currentPassage=scripturePassage(selection);
   const attachmentOptions=[["","연결 안 함"],[selection,currentPassage.title]];
   const previousPassage=scripturePassage(edit?.passage);
   if(previousPassage&&edit.passage!==selection)attachmentOptions.push([edit.passage,previousPassage.title]);
   const attached=kind==="study"?makeSelect("함께 읽을 본문","scripture-post-passage",attachmentOptions,edit?.passage||""):null;
   const consent=kind==="study"?null:flag("이 글을 이 모임 구성원에게 공유합니다.",false);
   const button=el("button",edit?"수정 저장":"모임에 게시","button button-primary");button.type="submit";
   form.append(title,body);
   if(date)form.append(date,attached);
   if(consent)form.append(consent.wrapper);
   form.append(button);
   if(edit)form.append(act("취소","button-ghost",()=>{editing=null;show();}));
   details.append(el("summary",edit?"글 수정":postLabels[kind]+" 등록"),form);
   results.append(details);
   form.addEventListener("submit",event=>{
    event.preventDefault();
    if(edit&&!canEdit(edit))return;
    if(consent&&!consent.input.checked){moduleMsg("모임 구성원에게 공유하는 데 동의해 주세요.");return;}
    const data={title:trimmed(title),body:trimmed(body)};
    if(!data.title||!data.body){moduleMsg("제목과 내용을 입력해 주세요.");return;}
    if(date)Object.assign(data,{meeting_date:trimmed(date)||null,
     passage:trimmed(attached)||null});
    save(button,()=>edit
     ? table(postsName).update(data).eq("organization_id",org.id).eq("id",edit.id).select("id").single()
     : table(postsName).insert({...data,kind,organization_id:org.id,user_id:userId}),
     ()=>{editing=null;if(token===viewSequence)show();});
   });
  }
  if(!entries.length)results.append(el("p","등록된 글이 없습니다.","muted"));
  for(const post of entries){
   const card=el("article",null,"notice-card");
   card.append(el("h3",post.title),el("p",accountNickname(post.user_id,"작성자")+" · "+(post.meeting_date||post.created_at.slice(0,10)),"muted"),el("p",post.body,"notice-content"));
   const actions=el("div",null,"module-tools");
   const passage=scripturePassage(post.passage);
   if(passage)actions.append(act(passage.title+" 열기","button-ghost",()=>selectPassage(passage.key)));
   if(canEdit(post))actions.append(act("수정","button-ghost",()=>{editing=post.id;show();}));
   if(admin||canEdit(post)){
    const remove=act("삭제","button-ghost",()=>{
     if(confirm("이 모임 글을 삭제할까요?"))
      save(remove,()=>table(postsName).delete().eq("organization_id",org.id).eq("id",post.id).select("id").single(),
       ()=>{editing=null;if(token===viewSequence)show();});
    });actions.append(remove);
   }
   if(actions.childElementCount)card.append(actions);
   results.append(card);
  }
 }
 function showSources(){
  for(const [label,items] of [
   ["성경 읽기·검색",[
    ["한국어 성경 1910년판 · eBible.org","https://ebible.org/kor/"],
    ["1910년판 이용 조건","https://ebible.org/kor/copyright.htm"],
    ["대한성서공회 · 성경 검색·듣기","https://bible.bskorea.or.kr/"],
    ["한국천주교주교회의 · 가톨릭 성경","https://bible.cbck.or.kr/"]]],
   ["불경 읽기·검색",[
    ["동국대 불교학술원 · 한글대장경","https://kabc.dongguk.edu/"],
    ["SuttaCentral · 초기 불교 경전","https://suttacentral.net/"],
    ["SuttaCentral 이용 조건","https://suttacentral.net/licensing?lang=en"]]],
   ["찬송·독송 듣기",[
    ["찬송 자료 · WorshipCommons","https://worshipcommons.org/hymns/"],
    ["독송·불교 음악 · BTN","https://www.btn.co.kr/btn/tv/main.html"]]]
  ]){
   const card=el("article",null,"notice-card");
   const links=el("div",null,"module-tools");
   for(const [name,url] of items)links.append(external(name,url));
   card.append(el("h3",label),links);root.append(card);
  }
 }
 show();
}

async function loadDhammapada(range){
 const base="https://raw.githubusercontent.com/suttacentral/bilara-data/"+bilaraVersion;
 const response=await fetch(base+"/translation/en/sujato/sutta/kn/dhp/dhp"+range+"_translation-en-sujato.json");
 if(!response.ok)throw Error("법구경 불러오기 실패");
 const data=await response.json();
 const verses=new Map();
 for(const [key,line] of Object.entries(data)){
  const id=key.match(/^dhp(\d+):[1-9]/);
  if(!id||typeof line!=="string")continue;
  const number=id[1];
  verses.set(number,(verses.get(number)||"")+line.trim()+" ");
 }
 if(!verses.size)throw Error("법구경 본문 없음");
 return [...verses].map(([number,line])=>[number,line.trim()]);
}
