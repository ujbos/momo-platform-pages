import {flow as eduFlow,proofFields,proofRow,mountFlow} from "./modules/education-flow.mjs?v=1";
import {transactionDraft,fillReview,confirmation as confirmTransactionText} from "./modules/transaction-draft.mjs?v=1";
import {bytes as storageBytes,photoFile,mountStorage} from "./modules/storage.mjs?v=1";
import {repeatControls,toolsMenu,matchMenu,workIntent,speechText,proposal,summaryTasks,comparison,monthWindow,scheduleDatePlan} from "./modules/ops.mjs?v=1";
import {mountHome,dailyReader,suggested} from "./modules/group-home.mjs?v=2";
import {calculateFinanceBalance,duesSnapshot,sumWon,eventSnapshot,summarizeAttendancePeriod} from "./modules/reports.mjs?v=1";
import {withListTimeout,loadPagedRows,readMessage,recentWithoutPins} from "./modules/reads.mjs?v=1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://oxnzwlkcurqrralspvss.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_0L-zuwy_rD_OuLOc-p1V6g_PmWZ551b";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const views = ["auth-view", "dashboard-view", "workspace-view"];
let authMode = "login";
let selectedOrg = null;
let memberships = [];
let pendingOrganizations = [];

function memberTerms(text,org=selectedOrg){
 if(org?.organization_type!=="religious"||typeof text!=="string")return text;
 const forms={"신규회원":"신규 성도","일반회원":"일반 성도","정회원":"성도","명예회원":"명예 성도",
  "회원들이":"성도들이","회원에게":"성도에게","회원으로":"성도로","회원이라":"성도라","회원이":"성도가",
  "회원은":"성도는","회원을":"성도를","회원과":"성도와","회원":"성도"};
 return text.replace(/신규회원|일반회원|정회원|명예회원|회원들이|회원에게|회원으로|회원이라|회원이|회원은|회원을|회원과|회원/g,term=>forms[term]);
}
function localizedModuleLabel(value,defaultValue,org=selectedOrg){
 return !value||value===defaultValue?memberTerms(defaultValue,org):value;
}
function defaultModuleSetting(value,defaultValue,org=selectedOrg){
 return !value||value===memberTerms(defaultValue,org)?defaultValue:value;
}

const sharedUrl=new URL(location.href);
if(sharedUrl.searchParams.has("share")){
 const target={
  organizationId:sharedUrl.searchParams.get("org"),
  module:sharedUrl.searchParams.get("share"),
  recordId:sharedUrl.searchParams.get("item")
 };
 if(["notices","schedule"].includes(target.module)&&isShareId(target.organizationId)&&isShareId(target.recordId)){
  sessionStorage.setItem("momo-shared-record",JSON.stringify(target));
 }
 for(const key of ["org","share","item"])sharedUrl.searchParams.delete(key);
 history.replaceState(history.state,"",sharedUrl);
}

const pushQuery=new URLSearchParams(location.search),pushOrganizationId=pushQuery.get("org"),pushNotificationId=pushQuery.get("notification");
if(pushOrganizationId){sessionStorage.setItem("momo-push-org",pushOrganizationId);if(pushNotificationId)sessionStorage.setItem("momo-push-notification",pushNotificationId);history.replaceState({},document.title,location.pathname+location.hash);}
const inviteQueryToken = new URLSearchParams(location.search).get("invite");
if (inviteQueryToken && /^[a-f0-9]{64}$/i.test(inviteQueryToken)) {
  sessionStorage.setItem("momo-invite-token", inviteQueryToken.toLowerCase());
  history.replaceState({}, document.title, location.pathname + location.hash);
}

import {answerHelp,shortcuts as helpShortcuts} from "./modules/help.mjs?v=20261211-onboarding";

import { moduleRegistry, moduleInfo, moduleCategories, educationModules, clubModules } from "./modules/registry.mjs?v=20261217-club";
import { modulePermissionCatalog, modulePermissionActions } from "./modules/permissions.mjs";
const organizationTemplates = {
 sports:{base:["members","schedule","attendance","notices"],extra:["dues","finance","photos","resources","meals","tournament"]},
 social:{base:["members","schedule","notices"],extra:["dues","finance","photos","resources","meals","attendance"]},
 alumni:{base:["members","dues","finance","attendance","schedule","notices"],extra:["photos","resources","meals"]},
 religious:{base:["members","schedule","notices","offerings"],extra:["attendance","dues","finance","photos","resources","meals"]},
 school:{base:[...Object.keys(educationModules),"schedule","notices","resources","study"],extra:["tasks","subgroups","resource_booking","welcome_guide","polls","class_passes"]},
 volunteer:{base:["members","schedule","attendance","notices"],extra:["finance","photos","resources","dues","meals"]},
 company:{base:["members","schedule","notices"],extra:["attendance","finance","resources","photos","dues"]},
 other:{base:["members","notices"],extra:["schedule","attendance","dues","finance","photos","resources","meals","tournament","offerings"]}
};
function selectedOrganizationType(){return document.querySelector('input[name="organization-type"]:checked')?.value||"sports";}
const typeSelections=new Map();
function renderOrganizationModuleChoices(type){
 const host=$("org-module-options");if(!host)return;host.replaceChildren();
 if(!typeSelections.has(type))typeSelections.set(type,new Map());
 const organizationModuleChoices=typeSelections.get(type);
 const t=organizationTemplates[type]||organizationTemplates.other;
 const base=new Set(t.base),available=Object.keys(moduleInfo);
 base.add("members");
 if(base.has("schedule"))base.add("polls");
 const suggestedKeys=suggested(type).filter(key=>available.includes(key));
 if(["volunteer","company","alumni","religious"].includes(type))base.add(suggestedKeys[0]);
 const recommended=new Set([...suggestedKeys,...(t.extra||[])].filter(k=>!base.has(k)&&available.includes(k)));
 const search=el("input");search.type="search";search.className="org-module-search";
 search.placeholder="🔎 관리항목 검색 (예: 회비, 출석, 사진)";search.setAttribute("aria-label","관리항목 검색");
 const summary=el("p","기본 항목은 미리 선택되어 있습니다. 필요한 항목을 검색해 추가하세요.","org-module-selection-summary");
 const groups=el("div",null,"org-module-results");
 const sections=[
  {title:"기본형 관리항목",keys:available.filter(k=>base.has(k))},
  {title:"이 모임에 추천하는 기능",keys:[...recommended]},
  {title:"그 밖의 기능",keys:available.filter(k=>!base.has(k)&&!recommended.has(k))}
 ];
 sections.forEach(group=>{
  const section=el("section",null,"org-module-group");
  section.append(el("h4",group.title));
  const grid=el("div",null,"org-module-choice-grid");
  group.keys.forEach(key=>{
   const info=moduleInfo[key],label=el("label",null,"org-module-choice");
   const input=el("input");input.type="checkbox";input.value=key;
   input.checked=key==="members"||(organizationModuleChoices.get(key)??base.has(key));input.disabled=key==="members";
   input.addEventListener("change",()=>{organizationModuleChoices.set(key,input.checked);updateSummary();});
   const copy=el("span",null,"org-module-choice-copy");
   copy.append(el("strong",memberTerms(info[1],{organization_type:type})),el("small",memberTerms(info[2],{organization_type:type})));
   label.append(input,el("span",info[0],"org-module-choice-icon"),copy,el("em",key==="members"?"필수":base.has(key)?"기본":recommended.has(key)?"추천":"추가"));
   label.dataset.search=((educationModules[key]?"교육 ":"")+key+" "+info[1]+" "+info[2]+" "+memberTerms(info[1]+" "+info[2],{organization_type:type})).toLocaleLowerCase();
   grid.append(label);
  });
  section.append(grid);groups.append(section);
 });
 const controls=el("div",null,"module-actions");
 controls.style.cssText="display:flex;flex-wrap:wrap;gap:6px";
 let selectedOnly=false;
 const toggle=act("선택만 보기","button-ghost",()=>{selectedOnly=!selectedOnly;groups.scrollTop=0;updateSummary();});
 const clear=act("검색 지우기","button-ghost",()=>{search.value="";groups.scrollTop=0;updateSummary();search.focus();});
 const reset=act("기본 구성 복원","button-ghost",()=>{
  if(!confirm("지금 선택한 기능을 이 모임 종류의 기본 구성으로 되돌릴까요?"))return;
  organizationModuleChoices.clear();
  renderOrganizationModuleChoices(type);
  host.querySelector("input").focus();
 });
 const bundle=act("추천 기능 함께 선택","button-ghost",()=>{
  for(const key of suggestedKeys)organizationModuleChoices.set(key,true);
  renderOrganizationModuleChoices(type);
  host.querySelector("input").focus();
  toast("추천 기능을 추가했습니다. 원하지 않는 항목은 체크를 해제하세요.");
 });
 bundle.title=suggestedKeys.map(k=>moduleInfo[k][1]).join(" · ");
 for(const b of [bundle,toggle,clear,reset]){b.style.cssText="min-height:44px;font-size:14px;padding:8px;width:auto";controls.append(b);}
 summary.setAttribute("role","status");
 const cards=Array.from(groups.querySelectorAll(".org-module-choice"));
 function updateSummary(){
  const term=search.value.toLocaleLowerCase().replace(/\s/g,"");
  let visible=0,count=0;
  for(const card of cards){
   const checked=card.querySelector("input").checked;
   if(checked)count++;
   const match=(!selectedOnly||checked)&&card.dataset.search.replace(/\s/g,"").includes(term);
   card.classList.toggle("search-hidden",!match);
   if(match)visible++;
  }
  for(const section of groups.querySelectorAll(".org-module-group")){
   section.classList.toggle("search-hidden",!section.querySelector(".org-module-choice:not(.search-hidden)"));
  }
  toggle.textContent=selectedOnly?"전체 보기":"선택만 보기";
  toggle.setAttribute("aria-pressed",String(selectedOnly));
  clear.style.display=search.value?"inline-flex":"none";
  summary.textContent="선택 "+count+"개 · "+(term||selectedOnly?(visible?"표시 "+visible+"개":"일치하는 기능이 없습니다."):"모임을 만든 뒤에도 변경할 수 있습니다.");
 }
 search.addEventListener("input",()=>{groups.scrollTop=0;updateSummary();});
 search.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing)e.preventDefault();});
 host.append(search,controls,el("small","추천 묶음 · "+bundle.title,"muted"),summary,groups);
 updateSummary();
}

function showView(id) {
  if(id!=="workspace-view")clearHome();
  resetAssistantContext();
  for(const view of views){
    const section=$(view);
    section.hidden=view!==id;
    section.classList.toggle("hidden",section.hidden);
  }
  $("public-org-directory").hidden=!["auth-view","dashboard-view"].includes(id);
  $("startup-view").hidden=true;
}
const listRequests=new WeakMap();
function startListLoad(host,label,{keep=false,valid=()=>true}={}){
 const token={};listRequests.set(host,token);
 host.setAttribute("aria-busy","true");
 if(!keep){
  const skeleton=el("div",null,"list-skeleton");
  skeleton.setAttribute("aria-hidden","true");
  for(let i=0;i<2;i++){
   const row=el("div",null,"list-skeleton-row");
   row.append(el("span"),el("span"));skeleton.append(row);
  }
  const loading=el("p",label,"list-loading-label");
  loading.setAttribute("role","status");
  host.replaceChildren(loading,skeleton);
 }
 const current=()=>listRequests.get(host)===token&&valid();
 return {current,finish(){if(listRequests.get(host)===token){listRequests.delete(host);host.removeAttribute("aria-busy");}}};
}
function listLoadError(host,error,retry){
 const state=el("div",null,"list-empty-state");
 const status=el("p",null,"message");
 status.textContent=error?.code==="LIST_TIMEOUT"?"응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.":"목록을 불러오지 못했습니다.";
 status.setAttribute("role","status");
 state.append(status,act("다시 시도","button-ghost",retry));
 host.replaceChildren(state);
}


function message(id, text, ok=false) { const el = $(id); el.textContent = text; el.style.color = ok ? "#31845c" : "#b34a3c"; }
function toast(text) { const el = $("toast"); el.textContent = text; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); }
function setBusy(button, busy, label) {
  button.disabled = busy;
  if (busy) { button.dataset.oldText = button.textContent; button.textContent = label || "처리 중…"; }
  else if (button.dataset.oldText) button.textContent = button.dataset.oldText;
}
// 모임 주소는 사용자가 입력하지 않도록 시스템이 임의의 고유 영문 별칭을 생성합니다.
function createOrganizationSlug() {
  return "momo-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10);
}
function setOrgLogo(element, org) {
  element.replaceChildren();
  element.textContent = org.name.slice(0,1);
}
function showOrganizationImage(wrapperId,imageId,url,alt){
  const wrapper=$(wrapperId),previous=$(imageId),image=el("img");
  wrapper.hidden=true;
  image.id=imageId;
  image.alt=alt;
  previous.replaceWith(image);
  if(!url)return;
  image.addEventListener("load",()=>{
    if($(imageId)===image&&image.naturalWidth>0)wrapper.hidden=false;
  },{once:true});
  image.addEventListener("error",()=>{
    if($(imageId)!==image)return;
    wrapper.hidden=true;
    image.removeAttribute("src");
  },{once:true});
  image.src=url;
}
function setOrganizationPhoto(org){
  showOrganizationImage("org-photo-banner","org-photo-banner-image",org?.logo_url,
   org?.name?org.name+" 단체 대표 사진":"단체 대표 사진");
}
let settingsPreviewUrl=null;
function setSettingsPhotoPreview(url,file){
  if(settingsPreviewUrl)URL.revokeObjectURL(settingsPreviewUrl);
  settingsPreviewUrl=file?URL.createObjectURL(file):null;
  showOrganizationImage("settings-logo-preview-wrap","settings-logo-preview",settingsPreviewUrl||url,"단체 대표 사진 미리보기");
}
function getOrganizationPhotoPath(publicUrl) {
  try {
    const url = new URL(publicUrl);
    const marker = "/storage/v1/object/public/organization-logos/";
    const index = url.pathname.indexOf(marker);
    if (index < 0) return null;
    return decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch { return null; }
}
$("settings-photo-delete").addEventListener("click", async () => {
  if (!selectedOrg || !canManageOrg(selectedOrg) || !selectedOrg.logo_url) return;
  const button = $("settings-photo-delete");
  setBusy(button, true, "삭제 중…");
  message("settings-message", "");
  try {
    const oldUrl = selectedOrg.logo_url;
    const { data, error } = await supabase.from("organizations")
      .update({ logo_url: null, updated_at: new Date().toISOString() })
      .eq("id", selectedOrg.id)
      .select("id,name,slug,logo_url,description,region,is_public,brand_primary_color,brand_accent_color")
      .single();
    if (error) throw error;
    selectedOrg = { ...selectedOrg, ...data };
    memberships = memberships.map(org => org.id === selectedOrg.id ? { ...org, ...data } : org);
    setOrganizationPhoto(selectedOrg);
    setSettingsPhotoPreview(null);
    button.classList.add("hidden");
    $("settings-logo").value = "";
    renderOrganizations();
    const path = getOrganizationPhotoPath(oldUrl);
    if (path) {
      const removed = await supabase.storage.from("organization-logos").remove([path]);
      if (removed.error) console.warn("대표 사진 파일 정리 실패:", removed.error.message);
    }
    toast("단체 대표 사진이 삭제되었습니다.");
  } catch (err) {
    message("settings-message", err.message || "사진 삭제 중 오류가 발생했습니다.");
  } finally {
    setBusy(button, false);
  }
});
$("settings-logo").addEventListener("change", () => {
  const file = $("settings-logo").files[0];
  const savedUrl=selectedOrg?.logo_url;
  if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type)){
    if(file){
      message("settings-message","PNG, JPG, WEBP 사진만 선택할 수 있습니다.");
      $("settings-logo").value="";
    }
    setSettingsPhotoPreview(savedUrl);
    $("settings-photo-delete").classList.toggle("hidden",!savedUrl);
    return;
  }
  message("settings-message","");
  setSettingsPhotoPreview(null,file);
  $("settings-photo-delete").classList.add("hidden");
});
async function optimizeOrganizationImage(file) {
  if (!("createImageBitmap" in window) || !("toBlob" in HTMLCanvasElement.prototype)) return file;
  const bitmap = await createImageBitmap(file);
  const maxSide = 2000;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
}
function canManageOrg(org) { return ["owner", "admin"].includes(org.role); }
function canConfigureModules(org) { return !!org && ["owner","admin"].includes(org.role); }

let currentUserId = null;
let pendingJoinAlertTimer = null;
let pendingJoinAlertCount = null;
let currentNickname="";
let nicknameOrganization=null;
let organizationNicknames=new Map();
const missingNickname="별명 미등록";

function cleanNickname(value){
 const name=typeof value==="string"?value.trim():"";
 const length=[...name].length;
 return length>=2&&length<=24&&!/[@\u0000-\u001f\u007f]/.test(name)?name:"";
}
function accountNickname(userId,fallback=missingNickname){
 if(!userId)return fallback;
 if(userId===currentUserId&&currentNickname)return currentNickname;
 return (nicknameOrganization===selectedOrg?.id?organizationNicknames.get(userId):null)||fallback;
}
function rosterName(person){
 return person.linked_user_id?accountNickname(person.linked_user_id,person.full_name):person.full_name;
}
let nicknameRequest=null,nicknameTime=0,nicknameViewer=null;
function refreshNicknameDirectory(org,reuse=false){
 const viewer=currentUserId,id=org.id;
 if(nicknameRequest?.viewer===viewer&&nicknameRequest?.id===id)return nicknameRequest.promise;
 if(reuse&&nicknameViewer===viewer&&nicknameOrganization===id&&Date.now()-nicknameTime<30000)return Promise.resolve();
 const job={viewer,id};
 nicknameRequest=job;
 job.promise=loadPagedRows(()=>supabase.rpc("organization_member_nicknames",{p_org:id}).order("user_id")).then(rows=>{
  if(job!==nicknameRequest||selectedOrg?.id!==id||currentUserId!==viewer)return;
  organizationNicknames=new Map(rows.map(row=>[row.user_id,row.nickname]));
  nicknameOrganization=id;nicknameViewer=viewer;nicknameTime=Date.now();
 }).catch(error=>console.warn("별명을 불러오지 못했습니다.",error.message))
 .finally(()=>{if(nicknameRequest===job)nicknameRequest=null;});
 return job.promise;
}

async function callMemberManager(action, payload = {}) {
  const { data, error } = await supabase.functions.invoke("momo-manage-members", {
    body: { action, organization_id: selectedOrg?.id, ...payload }
  });
  if (error) throw new Error(error.message || "구성원 관리 요청에 실패했습니다.");
  if (data?.error) throw new Error(data.error);
  return data || {};
}
async function loadInvitePreview() {
  const token = sessionStorage.getItem("momo-invite-token");
  const panel = $("invite-preview");
  if (!token || !panel) return;
  panel.classList.remove("hidden");
  panel.textContent = "초대받은 모임 정보를 확인하고 있습니다…";
  try {
    const { data, error } = await supabase.functions.invoke("momo-join-by-link", { body:{ action:"preview", token } });
    if (error || data?.error) throw new Error(data?.error || error.message);
    panel.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = data.organization.name + " 모임 초대";
    const detail = document.createElement("p");
    detail.textContent = "로그인하면 가입 신청이 자동으로 접수됩니다. 처음이라면 회원가입 후 로그인하세요. 관리자 승인 후 모임에 참여할 수 있습니다.";
    panel.append(title,detail);
  } catch (err) {
    panel.textContent = err.message || "초대 링크를 확인할 수 없습니다.";
    sessionStorage.removeItem("momo-invite-token");
  }
}
async function processPendingPublicJoin() {
  const organizationId = sessionStorage.getItem("momo-public-join-org");
  if (!organizationId) return;
  const { data, error } = await supabase.functions.invoke("momo-join-by-link", { body: { action: "request_public", organization_id: organizationId } });
  if (error || data?.error) {
    const detail = data?.error || error.message || "가입 신청에 실패했습니다.";
    if (/이미 가입|이용이 정지|공개 모임이 아닙니다/.test(detail)) sessionStorage.removeItem("momo-public-join-org");
    if ($("auth-message")) message("auth-message", detail);
    toast("가입 신청 안내 · "+detail);
    return;
  }
  sessionStorage.removeItem("momo-public-join-org");
  toast(data.organization_name + " 모임 가입 신청이 접수되었습니다. 관리자 승인을 기다려 주세요.");
}
async function searchPublicOrganizations() {
  const host = $("public-org-results"), button = $("public-org-search-button");
  if(button.disabled)return;
  const query=$("public-org-query").value.trim(),region=$("public-org-region").value.trim(),type=$("public-org-type").value;
  const load=startListLoad(host,"공개 모임을 찾고 있습니다.");
  setBusy(button,true,"검색 중…");
  $("public-org-result-count").textContent="";
  try {
    const {data,error}=await withListTimeout(supabase.functions.invoke("momo-join-by-link",{body:{
      action:"search_public",query,region,organization_type:type
    }}));
    if(!load.current())return;
    if (error || data?.error) throw new Error(data?.error || error.message || "모임 검색에 실패했습니다.");
    host.replaceChildren();
    const items = data.organizations || [];
    if ($("public-org-sort").value === "popular") items.sort((a,b) => (b.member_count || 0) - (a.member_count || 0) || new Date(b.created_at)-new Date(a.created_at));
    $("public-org-result-count").textContent = "검색 결과 " + items.length + "개";
    if(!items.length){
      host.append(el("p",query||region||type?"조건에 맞는 공개 모임이 없습니다. 검색어 또는 조건을 바꿔 보세요.":"등록된 공개 모임이 아직 없습니다.","list-empty-state"));
      return;
    }
    items.forEach(org => {
      const card = el("article", null, "public-org-card"), mark = el("span", org.name.slice(0,1), "org-logo");
      const info = el("div", null, "public-org-info");
      const types = {sports:"스포츠·운동",social:"친목·동호회",alumni:"동창회·동문회",religious:"종교 모임",school:"학교·학부모",volunteer:"봉사단체",company:"회사·조직",other:"기타 모임"};
      info.append(el("strong", org.name), el("small", [types[org.organization_type] || "기타 모임", org.region].filter(Boolean).join(" · ")));
      if (org.description) info.append(el("p", org.description, "public-org-description"));
      const detail = el("button", "상세 보기", "button button-ghost"); detail.type = "button";
      detail.addEventListener("click", () => {
        const dialog = $("public-org-detail-dialog");
        $("public-org-detail-title").textContent = org.name;
        const body = $("public-org-detail-body"); body.replaceChildren();
        body.append(el("p", "모임 종류 · " + (types[org.organization_type] || "기타 모임"), "public-org-detail-meta"));
        if (org.region) body.append(el("p", "활동 지역 · " + org.region, "public-org-detail-meta"));
        body.append(el("p", "회원 수 · " + (org.member_count || 0) + "명", "public-org-detail-meta"));
        body.append(el("h4", "모임 소개"));
        body.append(el("p", org.description || "등록된 소개가 없습니다.", "public-org-detail-description"));
        $("public-org-detail-join").onclick = () => { dialog.close(); join.click(); };
        dialog.showModal();
      });
      const join = el("button", "가입 신청", "button button-primary"); join.type = "button";
      join.addEventListener("click", async () => {
        const { data: auth } = await supabase.auth.getSession();
        if (!auth.session) {
          sessionStorage.setItem("momo-public-join-org", org.id);
          setAuthMode("login");
          message("auth-message", "가입 신청을 하려면 먼저 로그인해 주세요. 로그인하면 신청이 이어집니다.");
          $("auth-view").scrollIntoView({ behavior:"smooth", block:"start" });
          $("email").focus({ preventScroll:true });
          return;
        }
        setBusy(join, true, "신청 중…");
        try {
          const { data: result, error: joinError } = await supabase.functions.invoke("momo-join-by-link", { body:{ action:"request_public", organization_id:org.id }});
          if (joinError || result?.error) throw new Error(result?.error || joinError.message);
          join.textContent = "승인 대기 중"; join.disabled = true;
          toast(result.organization_name + " 가입 신청이 접수되었습니다.");
          await loadWorkspace();
        } catch(err) { message("public-org-message", err.message || "가입 신청을 처리하지 못했습니다."); setBusy(join, false); }
      });
      card.append(mark, info, detail, join); host.append(card);
    });
  }catch(error){if(load.current())listLoadError(host,error,searchPublicOrganizations);}
  finally{load.finish();setBusy(button,false);}
}
$("public-org-search-form").addEventListener("submit", event => { event.preventDefault(); searchPublicOrganizations(); });
// 페이지를 새로 열 때는 공개 모임을 자동 검색하지 않습니다. 사용자가 검색 버튼을 눌렀을 때만 결과를 표시합니다.
$("public-org-result-count").textContent = "";
async function processPendingInvite() {
  const token = sessionStorage.getItem("momo-invite-token");
  if (!token) return;
  const { data, error } = await supabase.functions.invoke("momo-join-by-link", { body:{ action:"join", token } });
  if (error || data?.error) {
    const text = data?.error || error.message || "가입 신청에 실패했습니다.";
    if ($("auth-message")) message("auth-message", text);
    toast("가입 신청 안내 · "+text);
    if (/만료|사용 횟수|올바르지 않습니다/.test(text)) sessionStorage.removeItem("momo-invite-token");
    return;
  }
  sessionStorage.removeItem("momo-invite-token");
  $("invite-preview")?.classList.add("hidden");
  toast(data.organization_name + " 가입 신청이 접수되었습니다. 관리자의 승인을 기다려 주세요.");
}
async function loadInviteLinks() {
  const host = $("membership-link-list");
  if (!host || !selectedOrg || !canManageOrg(selectedOrg)) return;
  const org=selectedOrg,viewer=currentUserId;
  const load=startListLoad(host,"초대 링크를 확인하고 있습니다.",{valid:()=>selectedOrg?.id===org.id&&viewer===currentUserId});
  try {
    const result=await withListTimeout(callMemberManager("list_links"));
    if(!load.current())return;
    host.replaceChildren();
    if (!(result.links || []).length) {
      host.append(el("p","발급한 초대 링크가 없습니다.","muted"));
      return;
    }
    result.links.forEach(link => {
      const row = el("div",null,"membership-link-row");
      const state = link.revoked_at ? "취소됨" : new Date(link.expires_at).getTime() <= Date.now() ? "만료됨" : link.use_count >= link.max_uses ? "사용 완료" : "사용 가능";
      row.append(el("strong",state),el("small",new Date(link.expires_at).toLocaleString("ko-KR")+"까지 · "+link.use_count+"/"+link.max_uses+"명 사용"));
      if (!link.revoked_at && state === "사용 가능") row.append(act("링크 취소","button-danger",async()=>{
        if(!confirm("이 초대 링크를 더 이상 사용할 수 없게 취소할까요?"))return;
        try{await callMemberManager("revoke_link",{link_id:link.id});toast("초대 링크를 취소했습니다.");await loadInviteLinks();}
        catch(err){message("membership-link-result-message",err.message);}
      }));
      host.append(row);
    });
  } catch(err) {
    if(load.current())listLoadError(host,err,loadInviteLinks);
  }finally{load.finish();}
}
function beginMemberChange(row,button,label){
 if(row.dataset.saving||button.disabled)return null;
 row.dataset.saving="yes";
 const enabled=Array.from(row.querySelectorAll("button,select,input")).filter(node=>!node.disabled);
 setBusy(button,true,label);
 for(const node of enabled)node.disabled=true;
 return ()=>{
  setBusy(button,false);
  for(const node of enabled)node.disabled=false;
  delete row.dataset.saving;
 };
}
function membershipFinder(list,members){
 const bar=el("div"),field=el("input"),filter=el("select"),count=el("span"),entries=[];
 bar.style.cssText="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0";
 field.type="search";field.placeholder="별명 검색";field.setAttribute("aria-label","회원 별명 검색");
 filter.setAttribute("aria-label","가입 상태 선택");
 for(const [key,title] of [["","전체"],["pending","승인 대기"],["active","이용 중"],["invited","초대 대기"],["suspended","이용 정지"],["revoked","취소·거절"]]){
  const n=key?members.filter(m=>m.status===key).length:members.length;
  filter.append(new Option(title+" "+n+"명",key));
 }
 for(const control of [field,filter])control.style.cssText="flex:1 1 130px;min-width:0;max-width:100%;min-height:44px;font-size:16px";
 count.setAttribute("role","status");count.style.flexBasis="100%";
 const normalize=s=>s.toLowerCase().replace(/\s/g,"");
 function apply(){
  const term=normalize(field.value);
  let n=0;
  for(const [row,status,name] of entries){
   if((!filter.value||status===filter.value)&&name.includes(term)){row.style.removeProperty("display");n++;}
   else row.style.setProperty("display","none","important");
  }
  count.textContent=n?"표시 "+n+"명 / 전체 "+members.length+"명":"조건에 맞는 회원이 없습니다.";
 }
 const reset=act("전체 보기","button-ghost",()=>{filter.value=field.value="";delete list.dataset.pending;apply();});
 filter.onchange=()=>{delete list.dataset.pending;apply();};field.oninput=apply;
 bar.append(filter,field,reset,count);list.append(bar);
 return {add(row,status,name){entries.push([row,status,normalize(name)]);},apply};
}
function showPendingMembers(){
 if(!selectedOrg||!canManageOrg(selectedOrg))return;
 $("members-permissions-btn").click();
 const list=$("membership-list");
 list.dataset.pending="yes";
 list.scrollIntoView({block:"start"});
}
async function loadMembershipManagement() {
  if (!selectedOrg || !canManageOrg(selectedOrg)) return;
  const list = $("membership-list");
  const org=selectedOrg,viewer=currentUserId;
  const load=startListLoad(list,memberTerms("회원 정보를 확인하고 있습니다.",org),{valid:()=>selectedOrg?.id===org.id&&viewer===currentUserId});
  message("membership-message","");
  try {
    const [result,membershipResult,profileResult,permissionResult]=await withListTimeout(Promise.all([
      callMemberManager("list"),
      supabase.from("organization_memberships").select("id,user_id,role,status").eq("organization_id",org.id).eq("status","active"),
      supabase.from("organization_member_permission_profiles").select("membership_id").eq("organization_id",org.id),
      supabase.from("organization_member_module_permissions").select("membership_id,module_key,can_create,can_update,can_delete").eq("organization_id",org.id),
      refreshNicknameDirectory(org)
    ]));
    if(!load.current())return;
    const permissionDetailsAvailable=[membershipResult,profileResult,permissionResult].every(response=>!response.error);
    const members=result.members||[];
    const membershipByUser=new Map((membershipResult.data||[]).map(item=>[item.user_id,item]));
    const configuredMembershipIds=new Set((profileResult.data||[]).map(item=>item.membership_id));
    const permissionRows=permissionResult.data;
    list.replaceChildren();
    const permissionMap = new Map();
    (permissionRows || []).forEach(item => {
      if (!permissionMap.has(item.membership_id)) permissionMap.set(item.membership_id, []);
      permissionMap.get(item.membership_id).push(item);
    });
    $("membership-message").textContent=permissionDetailsAvailable?"":"세부 권한 설정을 불러오지 못했습니다. 회원 목록과 초대는 사용할 수 있습니다.";
    if (!members.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent=memberTerms("아직 가입된 회원이 없습니다. 위의 초대 링크를 만들어 회원을 초대할 수 있습니다.",org);
      list.append(empty);
      return;
    }
    const finder=membershipFinder(list,members);
    [...members].sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending")).forEach(member => {
      const row = document.createElement("div");
      row.className = "membership-row";
      const details = document.createElement("div");
      details.className = "membership-person";
      const name = document.createElement("strong");
      name.textContent = accountNickname(member.user_id);
      const meta = document.createElement("small");
      meta.textContent = ({active:"정상 이용",suspended:"이용 정지",invited:"이메일 초대 대기",pending:"가입 승인 대기",revoked:"초대 취소"})[member.status];
      details.append(name, meta);
      const controls = document.createElement("div");
      controls.className = "membership-controls";
      const isOwner = member.role === "owner";
      const isSelf = member.user_id === currentUserId;
      const canEditTarget = !isSelf && !isOwner && (selectedOrg.role === "owner" || member.role !== "admin");
      const allowedRoles = selectedOrg.role === "owner" ? ["admin","manager","member"] : ["manager","member"];
      const roleSelect = document.createElement("select");
      roleSelect.className = "membership-role";
      (isOwner ? ["owner"] : allowedRoles).forEach(role => {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = memberTerms(({owner:"소유자",admin:"관리자",manager:"운영진",member:"일반회원"})[role]);
        roleSelect.append(option);
      });
      roleSelect.value = member.role;
      roleSelect.disabled = !canEditTarget;
      const save = document.createElement("button");
      save.type = "button";
      save.className = "button button-primary membership-save";
      save.textContent = "권한 저장";
      save.disabled = !canEditTarget;
      save.addEventListener("click", async () => {
        if (roleSelect.value === member.role) return toast("변경된 권한이 없습니다.");
        const finish=beginMemberChange(row,save,"저장 중…");if(!finish)return;
        try {
          await callMemberManager("update_role", { user_id: member.user_id, role: roleSelect.value });
          toast(memberTerms("회원 권한이 변경되었습니다."));
          await loadMembershipManagement();
        } catch (err) {
          message("membership-message", err.message);
          finish();
        }
      });
      const statusButton = document.createElement("button");
      statusButton.type = "button";
      statusButton.className = "button button-ghost membership-status";
      statusButton.textContent = member.status === "active" ? "이용 정지" : member.status === "suspended" ? "이용 재개" : member.status === "invited" ? "초대 취소" : member.status === "pending" ? "가입 승인" : "초대 취소됨";
      statusButton.disabled = !canEditTarget || member.status === "revoked";
      statusButton.addEventListener("click", async () => {
        const nextStatus = member.status === "active" ? "suspended" : member.status === "invited" ? "revoked" : "active";
        const prompt = member.status === "pending" ? "가입 신청을 승인할까요?" : nextStatus === "suspended" ? "이 회원의 모임 이용을 정지할까요?" : nextStatus === "revoked" ? "이 초대를 취소할까요?" : "이 회원의 모임 이용을 다시 허용할까요?";
        if (!confirm(name.textContent+" · "+prompt)) return;
        const finish=beginMemberChange(row,statusButton,"처리 중…");if(!finish)return;
        try {
          await callMemberManager("set_status", { user_id: member.user_id, status: nextStatus });
          toast(member.status === "pending" ? "가입 신청을 승인했습니다." : nextStatus === "suspended" ? "회원 이용이 정지되었습니다." : nextStatus === "active" ? "회원 이용이 허용되었습니다." : "초대가 취소되었습니다.");
          await loadMembershipManagement();
          await refreshPendingJoinAlert(false);
        } catch (err) {
          message("membership-message", err.message);
          finish();
        }
      });
      controls.append(roleSelect, save, statusButton);
      if (member.status === "pending" && canEditTarget) {
        const rejectButton = document.createElement("button");
        rejectButton.type = "button";
        rejectButton.className = "button button-danger membership-status";
        rejectButton.textContent = "신청 거절";
        rejectButton.addEventListener("click", async () => {
          if (!confirm(name.textContent+" · 가입 신청을 거절할까요?")) return;
          const finish=beginMemberChange(row,rejectButton,"처리 중…");if(!finish)return;
          try {
            await callMemberManager("set_status",{user_id:member.user_id,status:"revoked"});
            toast("가입 신청을 거절했습니다.");
            await loadMembershipManagement();
            await refreshPendingJoinAlert(false);
          } catch(err) { message("membership-message",err.message); finish(); }
        });
        controls.append(rejectButton);
      }

      let permissionEditor = null;
      const activeMembership = membershipByUser.get(member.user_id);
      if (permissionDetailsAvailable && member.role === "manager" && canEditTarget && activeMembership) {
        permissionEditor = document.createElement("details");
        permissionEditor.className = "manager-module-permissions";
        const permissionSummary = document.createElement("summary");
        permissionSummary.textContent = "모듈별 권한 설정";
        const configured = configuredMembershipIds.has(activeMembership.id);
        const permissionHelp = document.createElement("p");
        permissionHelp.className = "fine-print";
        permissionHelp.textContent = configured
          ? "선택한 관리항목만 등록·수정·삭제할 수 있습니다."
          : "아직 별도 설정이 없습니다. 기존 운영진 권한(전체 관리항목)을 유지 중입니다.";
        const permissionChoices = document.createElement("div");
        permissionChoices.className = "manager-module-permission-grid";
        const currentGrants = permissionMap.get(activeMembership.id) || [];
        const grantByModule = new Map(currentGrants.map(item => [item.module_key, item]));
        const actionInputs = new Map();
        modulePermissionCatalog.forEach(module => {
          const moduleCard = document.createElement("section");
          moduleCard.className = "manager-permission-module";
          const moduleTitle = document.createElement("strong");
          moduleTitle.textContent = module.name;
          const actionRow = document.createElement("div");
          actionRow.className = "manager-permission-actions";
          const grant = grantByModule.get(module.key);
          const inputs = {};
          modulePermissionActions.forEach(action => {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = configured
              ? grant?.["can_" + action.key] === true
              : true;
            checkbox.value = action.key;
            const text = document.createElement("span");
            text.textContent = action.label;
            label.append(checkbox, text);
            actionRow.append(label);
            inputs[action.key] = checkbox;
          });
          moduleCard.append(moduleTitle, actionRow);
          permissionChoices.append(moduleCard);
          actionInputs.set(module.key, inputs);
        });
        const savePermissions = document.createElement("button");
        savePermissions.type = "button";
        savePermissions.className = "button button-primary manager-permission-save";
        savePermissions.textContent = configured ? "권한 변경 저장" : "이 권한으로 설정";
        savePermissions.addEventListener("click", async () => {
          if (!canManageOrg(selectedOrg) || member.role !== "manager") return;
          const finish=beginMemberChange(row,savePermissions,"저장 중…");if(!finish)return;
          try {
            const grants = [...actionInputs.entries()]
              .map(([moduleKey, inputs]) => ({
                module_key: moduleKey,
                can_create: inputs.create.checked,
                can_update: inputs.update.checked,
                can_delete: inputs.delete.checked
              }))
              .filter(item => item.can_create || item.can_update || item.can_delete);
            const saved = await supabase.rpc("save_manager_module_permissions", {
              _organization_id: selectedOrg.id,
              _membership_id: activeMembership.id,
              _user_id: member.user_id,
              _grants: grants
            });
            if (saved.error) throw saved.error;
            toast("운영진의 모듈별 권한이 저장되었습니다.");
            await loadMembershipManagement();
          } catch (err) {
            message("membership-message", "모듈별 권한 저장 실패: " + (err.message || "다시 시도해 주세요."));
          } finally {
            finish();
          }
        });
        const auditButton = document.createElement("button");
        auditButton.type = "button";
        auditButton.className = "button button-ghost manager-permission-audit-button";
        auditButton.textContent = "권한 변경 이력 보기";
        const auditList = document.createElement("div");
        auditList.className = "manager-permission-audit-list";
        auditButton.addEventListener("click", async () => {
          setBusy(auditButton, true, "이력 조회 중…");
          try {
            const audit = await supabase.from("organization_permission_audit")
              .select("operation,resource_table,module_key,before_data,after_data,actor_user_id,created_at")
              .eq("organization_id", selectedOrg.id).eq("target_user_id", member.user_id)
              .order("created_at", { ascending: false }).limit(20);
            if (audit.error) throw audit.error;
            auditList.replaceChildren();
            (audit.data || []).forEach(item => {
              const row = document.createElement("article");
              row.className = "manager-permission-audit-item";
              const title = document.createElement("strong");
              title.textContent = (item.module_key || "권한 프로필") + " · " +
                ({ INSERT: "권한 추가", UPDATE: "권한 변경", DELETE: "권한 삭제" }[item.operation] || item.operation);
              const detail = document.createElement("p");
              const data = item.after_data || item.before_data || {};
              detail.textContent = item.module_key
                ? "등록 " + (data.can_create ? "허용" : "차단") + " · 수정 " + (data.can_update ? "허용" : "차단") + " · 삭제 " + (data.can_delete ? "허용" : "차단")
                : "운영진 권한 프로필이 " + (item.operation === "DELETE" ? "해제" : "설정") + "되었습니다.";
              const actor = document.createElement("small");
              actor.textContent = "변경자: " + accountNickname(item.actor_user_id,"관리자");
              const time = document.createElement("small");
              time.textContent = new Date(item.created_at).toLocaleString("ko-KR");
              row.append(title, detail, actor, time);
              auditList.append(row);
            });
            if (!audit.data?.length) auditList.append(el("p", "권한 변경 이력이 없습니다.", "muted"));
          } catch (err) {
            auditList.replaceChildren(el("p", "이력을 불러오지 못했습니다: " + err.message, "message"));
          } finally {
            setBusy(auditButton, false);
          }
        });
        permissionEditor.append(permissionSummary, permissionHelp, permissionChoices, savePermissions, auditButton, auditList);
      }
      row.append(details, controls);
      if (permissionEditor) row.append(permissionEditor);
      list.append(row);
      finder.add(row,member.status,name.textContent);
    });
    finder.apply();
    if(list.dataset.pending==="yes"){
     const filter=list.querySelector("select");filter.value="pending";finder.apply();
     list.scrollIntoView({block:"start"});
    }
  } catch (err) {
    if(load.current())listLoadError(list,err,loadMembershipManagement);
  }finally{load.finish();}
}
let inviteDialogVersion=0;
$("members-permissions-btn").addEventListener("click", async () => {
  if (!selectedOrg || !canManageOrg(selectedOrg)) return;
  delete $("membership-list").dataset.pending;
  inviteDialogVersion++;
  if($("membership-link-create").disabled)setBusy($("membership-link-create"),false);
  $("membership-link-url").value="";
  $("membership-link-result").classList.add("hidden");
  $("membership-link-sms").removeAttribute("href");
  message("membership-link-error","");
  message("membership-link-result-message","");
  $("membership-invite-form").reset();
  $("membership-invite-role").replaceChildren();
  const roles = selectedOrg.role === "owner"
    ? [["member",memberTerms("일반회원")],["manager","운영진"],["admin","관리자"]]
    : [["member",memberTerms("일반회원")],["manager","운영진"]];
  roles.forEach(([value,label]) => {
    const option = document.createElement("option");
    option.value = value; option.textContent = label;
    $("membership-invite-role").append(option);
  });
  message("membership-invite-message", "");
  openModuleDialog($("membership-dialog"));
  await Promise.all([loadMembershipManagement(),loadInviteLinks()]);
});
$("membership-link-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!selectedOrg || !canManageOrg(selectedOrg)) return;
  const button=$("membership-link-create"),org=selectedOrg,version=inviteDialogVersion;
  if(button.disabled)return;
  const current=()=>selectedOrg?.id===org.id&&version===inviteDialogVersion&&$("membership-dialog").open;
  message("membership-link-error","");
  setBusy(button,true,"생성 중…");
  try {
    const result = await callMemberManager("create_link", {
      expiry_days:Number($("membership-link-expiry").value),
      max_uses:Number($("membership-link-uses").value)
    });
    if(!current())return;
    $("membership-link-url").value = result.link;
    $("membership-link-result").classList.remove("hidden");
    $("membership-link-sms").href = "sms:?body=" + encodeURIComponent(selectedOrg.name + " 모임에 초대합니다. 아래 링크에서 가입 신청해 주세요. " + result.link);
    message("membership-link-result-message","유효기간 "+new Date(result.expires_at).toLocaleDateString("ko-KR")+" · 최대 "+result.max_uses+"명 사용",true);
    await loadInviteLinks();
  } catch(err) {
    if(current())message("membership-link-error",err.message||"초대 링크를 만들지 못했습니다.");
  } finally { if(version===inviteDialogVersion)setBusy(button,false); }
});
async function copyInvitation(includeMessage){
 const field=$("membership-link-url"),org=selectedOrg,url=field.value;
 if(!org||!canManageOrg(org)||!url)return;
 const value=includeMessage?org.name+" 모임에 초대합니다.\n아래 링크에서 로그인하면 가입 신청이 접수됩니다. 관리자 승인 후 참여할 수 있습니다.\n"+url:url;
 let copied=false;
 try{await navigator.clipboard.writeText(value);copied=true;}
 catch{
  if(selectedOrg?.id!==org.id||field.value!==url||!$("membership-dialog").open)return;
  const temp=el("textarea");temp.value=value;temp.readOnly=true;
  temp.style.cssText="position:fixed;top:0;left:0;opacity:0";
  field.parentElement.append(temp);
  try{temp.select();copied=document.execCommand("copy")===true;}catch{}finally{temp.remove();}
 }
 if(selectedOrg?.id!==org.id||field.value!==url||!$("membership-dialog").open)return;
 if(!copied){field.focus();field.select();}
 message("membership-link-error",copied?(includeMessage?"초대 문구와 링크를 복사했습니다.":"초대 링크를 복사했습니다."):"복사하지 못했습니다. 선택된 링크를 길게 눌러 복사해 주세요.",copied);
}
$("membership-link-copy").addEventListener("click",()=>copyInvitation(false));
$("membership-message-copy")?.addEventListener("click",()=>copyInvitation(true));
$("membership-link-share").addEventListener("click",()=>{
  const url=$("membership-link-url").value;
  if(!selectedOrg||!canManageOrg(selectedOrg)||!url)return;
  openSocialShare("모임 초대 공유",selectedOrg.name+" 모임에 초대합니다. 링크를 열어 가입 신청해 주세요.",url);
});
$("membership-invite-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!selectedOrg || !canManageOrg(selectedOrg)) return;
  const button = $("membership-invite-submit");
  if(button.disabled)return;
  setBusy(button, true, "초대 중…");
  message("membership-invite-message", "");
  try {
    const result = await callMemberManager("invite", {
      email: $("membership-invite-email").value.trim(),
      role: $("membership-invite-role").value
    });
    message("membership-invite-message",
      result.status === "invited"
        ? "초대가 등록되었습니다. 신규 계정에는 가입 안내 메일이 발송됩니다."
        : "기존 계정을 모임 구성원으로 추가했습니다.", true);
    $("membership-invite-email").value = "";
    await loadMembershipManagement();
  } catch (err) {
    message("membership-invite-message", err.message);
  } finally {
    setBusy(button, false);
  }
});
$("membership-close").addEventListener("click", () => closeModuleDialog($("membership-dialog")));

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === mode));
  $("auth-submit").textContent = mode === "login" ? "로그인" : "회원가입";
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  const signup=mode==="signup";
  $("signup-nickname-field").classList.toggle("hidden",!signup);
  $("signup-nickname").required=signup;
  $("signup-nickname").disabled=!signup;
  message("auth-message", "");
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => setAuthMode(t.dataset.tab)));

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const button=$("auth-submit");
  if(button.disabled)return;
  const mode=authMode;
  setBusy(button,true,mode==="signup"?"가입 중…":"로그인 중…");
  message("auth-message","");
  const email = $("email").value.trim();
  const password = $("password").value;
  const nickname=cleanNickname($("signup-nickname").value);
  try {
    if(mode==="signup"&&!nickname){
     message("auth-message","별명은 이메일 주소를 제외한 2~24자로 입력해 주세요.");
     return;
    }
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options:{data:{nickname}} });
    if (result.error) {
      const hints={invalid_credentials:"이메일 또는 비밀번호를 확인해 주세요.",email_not_confirmed:"가입한 이메일에서 인증을 완료해 주세요.",user_already_exists:"이미 가입한 이메일입니다. 로그인으로 전환해 주세요.",weak_password:"비밀번호를 8자 이상으로 다시 입력해 주세요.",over_email_send_rate_limit:"인증 이메일 요청이 많습니다. 잠시 후 다시 시도해 주세요."};
      message("auth-message",hints[result.error.code]||"처리하지 못했습니다. 입력한 내용을 확인한 뒤 다시 시도해 주세요.");
      return;
    }
    if (mode === "signup" && !result.data.session) {
      setAuthMode("login");
      $("password").value="";
      message("auth-message","가입 요청을 받았습니다. 이메일에서 인증한 뒤 로그인해 주세요.",true);
      return;
    }
    await loadWorkspace();
  } catch (err) {
    console.error("인증 처리 오류:", err);
    message("auth-message", "로그인 처리 중 연결 오류가 발생했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
  } finally {
    setBusy(button,false);
    button.textContent=authMode==="signup"?"회원가입":"로그인";
  }
});

function showNicknameDialog(required=false){
 const dialog=$("nickname-dialog");
 dialog.dataset.required=String(required);
 $("profile-nickname").value=currentNickname;
 $("nickname-cancel").textContent=required?"로그아웃":"닫기";
 message("nickname-message","");
 if(!dialog.open)dialog.showModal();
}
$("user-label").addEventListener("click",()=>showNicknameDialog());
$("nickname-dialog").addEventListener("cancel",event=>{
 if(event.currentTarget.dataset.required==="true"||$("nickname-save").disabled)event.preventDefault();
});
$("nickname-cancel").addEventListener("click",()=>{
 if($("nickname-save").disabled)return;
 if($("nickname-dialog").dataset.required==="true")$("logout-btn").click();
 else $("nickname-dialog").close();
});
$("nickname-form").addEventListener("submit",async event=>{
 event.preventDefault();
 const button=$("nickname-save");
 if(button.disabled||!currentUserId)return;
 const nickname=cleanNickname($("profile-nickname").value);
 if(!nickname){message("nickname-message","별명은 이메일 주소를 제외한 2~24자로 입력해 주세요.");return;}
 const required=$("nickname-dialog").dataset.required==="true";
 setBusy(button,true,"저장 중…");
 try{
  const result=await supabase.auth.updateUser({data:{nickname}});
  if(result.error)throw result.error;
  currentNickname=nickname;
  $("user-label").textContent=nickname;
  $("nickname-dialog").close();
  if(required)await loadWorkspace();
  else if(selectedOrg)await refreshNicknameDirectory(selectedOrg);
 }catch(error){message("nickname-message",error.message||"별명을 저장하지 못했습니다.");}
 finally{setBusy(button,false);}
});

function clearWorkspaceIdentity(){
 clearHome();
 selectedOrg=null;
 currentUserId=null;
 memberships=[];pendingOrganizations=[];
 for(const id of ["org-grid","module-grid","pinned","recent-tools","pin-options","home-first","news-org","dashboard-notification-list"])$(id).replaceChildren();
 $("personal-home").hidden=true;
 $("news-status").value="all";
 $("notification-inbox-list").removeAttribute("data-org-id");
 $("notification-inbox-list").replaceChildren();
 currentNickname="";
 nicknameOrganization=null;nicknameRequest=null;nicknameViewer=null;nicknameTime=0;
 if(pendingJoinAlertTimer)clearInterval(pendingJoinAlertTimer);
 organizationNicknames.clear();
 $("user-label").textContent="";
 $("user-label").classList.add("hidden");
 $("logout-btn").classList.add("hidden");
 moduleDialogStack.length=0;
 closingModuleDialog=null;
 for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();
 setOrganizationPhoto(null);
}
$("logout-btn").addEventListener("click",async()=>{
 const result=await supabase.auth.signOut();
 if(result.error){message("nickname-message",result.error.message);return;}
 clearWorkspaceIdentity();
 showView("auth-view");
});

async function loadWorkspace() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return showView("auth-view");
  if(currentUserId&&currentUserId!==user.id)clearWorkspaceIdentity();
  currentUserId = user.id;
  currentNickname=cleanNickname(user.user_metadata?.nickname);
  $("logout-btn").classList.remove("hidden");
  $("user-label").textContent=currentNickname;
  $("user-label").classList.toggle("hidden",!currentNickname);
  if(!currentNickname){
   showView("auth-view");
   showNicknameDialog(true);
   return;
  }
  $("personal-home").hidden=true;
  const grid=$("org-grid");
  const load=startListLoad(grid,"나의 모임을 확인하고 있습니다.",{valid:()=>currentUserId===user.id});
  $("empty-state").classList.add("hidden");
  $("dashboard-create-slot").append($("new-org-btn"));
  $("pending-org-list").replaceChildren();
  $("dashboard-notifications").classList.add("hidden");
  $("dashboard-notification-list").replaceChildren();
  showView("dashboard-view");
  let rows;
  try{
   const {data,error}=await withListTimeout((async()=>{
    await processPendingInvite();
    if(!load.current())return {};
    await processPendingPublicJoin();
    if(!load.current())return {};
    await supabase.functions.invoke("momo-manage-members",{body:{action:"accept_invites"}});
    if(!load.current())return {};
    return supabase.from("organization_memberships")
     .select("organization_id, role, status, organizations(id,name,slug,logo_url,organization_type,is_public,description,region,brand_primary_color,brand_accent_color)")
     .eq("user_id",user.id).in("status",["active","pending"]);
   })());
   if(!load.current())return;
   if(error)throw error;
   rows=(data||[]).filter(x=>x.organizations);
  }catch(error){
   if(load.current())listLoadError(grid,error,()=>loadWorkspace().catch(console.warn));
   return;
  }finally{load.finish();}
  memberships = rows.filter(x => x.status === "active").map(x => ({ ...x.organizations, role: x.role, membershipStatus: x.status }));
  pendingOrganizations = rows.filter(x => x.status === "pending").map(x => ({ ...x.organizations, role: x.role, membershipStatus: x.status }));
  renderOrganizations();
  $("dashboard-notifications").classList.remove("hidden");
  loadDashboardNotifications();
  const sharedRecord=sessionStorage.getItem("momo-shared-record");
  if(sharedRecord){
    sessionStorage.removeItem("momo-shared-record");
    await openSharedRecord(JSON.parse(sharedRecord));
    return;
  }
  const deepId=sessionStorage.getItem("momo-push-org");
  if (deepId) {
    const organization = memberships.find(org => org.id === deepId);
    const notificationId = sessionStorage.getItem("momo-push-notification");
    sessionStorage.removeItem("momo-push-org");
    sessionStorage.removeItem("momo-push-notification");
    if(organization){await openPushNotification(organization,notificationId);return;}
  }
  if(takeCreateIntent())$("new-org-btn").click();
}

function isShareId(value){
 return typeof value==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
}

function highlightModuleTarget(id){
 const target=$("module-content").querySelector('[data-notification-target="'+CSS.escape(id)+'"]');
 if(!target)return false;
 target.scrollIntoView({behavior:"smooth",block:"center"});
 target.classList.add("notification-target-highlight");
 return true;
}

async function openSharedRecord({organizationId,module,recordId}){
 if(!["notices","schedule"].includes(module)||!isShareId(recordId))return;
 const organization=memberships.find(org=>org.id===organizationId);
 if(!organization){
  toast("이 링크는 해당 모임에 가입한 구성원이 열 수 있습니다.");
  return;
 }
 try{
  await openOrganization(organization);
  if(selectedOrg?.id!==organizationId)return;
  if(!$("module-grid").querySelector('[data-module-key="'+module+'"]')){
   toast("현재 모임에서 이 관리항목을 사용할 수 없습니다.");
   return;
  }
  await openModule(module);
  if(selectedOrg?.id===organizationId&&activeModule===module&&!highlightModuleTarget(recordId)){
   toast("공유된 항목을 찾을 수 없습니다.");
  }
 }catch(error){
  console.warn("공유 링크 열기 실패",error);
  toast("공유 링크를 열지 못했습니다.");
 }
}

function shareOrganizationRecord(organization,module,id){
 const isNotice=module==="notices";
 const url=new URL(location.pathname,location.origin);
 url.search=new URLSearchParams({org:organization.id,share:module,item:id});
 openSocialShare(isNotice?"공지 공유":"일정 공유",
  isNotice?"모모에 새 공지가 있습니다.":"모모에서 모임 일정을 확인해 주세요.",url.href,true);
}

function openSocialShare(title,text,url,membersOnly=false){
 const {dialog,content}=attendanceDialog(title,"social-share-dialog");
 const note=el("p",membersOnly?"링크를 받은 사람은 로그인 후 모임 가입 권한으로 상세 내용을 확인합니다.":"초대 링크를 받을 사람이나 채팅방을 선택해 주세요.","muted");
 const draft=makeTextArea("공유 문구","social-share-draft",text,"");
 const draftInput=draft.querySelector("textarea");
 draftInput.maxLength=500;
 draftInput.rows=3;
 const linkField=makeField("공유 링크","social-share-link","url",url,"");
 linkField.querySelector("input").readOnly=true;
 const actions=el("div",null,"module-tools");
 const status=el("p",null,"message");
 status.setAttribute("role","status");
 const payload=()=>[draftInput.value.trim(),url].filter(Boolean).join("\n");
 const band=el("a","네이버 밴드","button button-ghost");
 band.target="_blank";
 band.rel="noopener noreferrer";
 function updateBandLink(){
  const destination=new URL("https://band.us/plugin/share");
  destination.searchParams.set("body",payload());
  destination.searchParams.set("route",location.hostname);
  band.href=destination.href;
 }
 updateBandLink();
 draftInput.addEventListener("input",updateBandLink);
 if(typeof navigator.share==="function"){
  actions.append(act("카카오톡·문자 등","button-primary",async()=>{
   try{
    await navigator.share({title,text:draftInput.value.trim(),url});
   }catch(error){
    if(error.name!=="AbortError")status.textContent="공유 앱을 열지 못했습니다. 문구와 링크 복사를 이용해 주세요.";
   }
  }));
 }
 actions.append(band,act("문구와 링크 복사","button-ghost",async()=>{
  try{
   await navigator.clipboard.writeText(payload());
   status.textContent="복사했습니다. 카카오톡, 밴드 또는 문자에 붙여넣으세요.";
  }catch{
   linkField.querySelector("input").select();
   status.textContent="링크가 선택되었습니다. 길게 눌러 복사하거나 키보드에서 복사해 주세요.";
  }
 }));
 content.append(note,draft,linkField,actions,status);
 document.body.append(dialog);
 if(!openModuleDialog(dialog))dialog.remove();
}

function arrangeHome(){
 const viewer=currentUserId,first=$("home-first"),order=$("home-order"),grid=$("org-grid"),news=$("dashboard-notifications");
 $("personal-home").hidden=!memberships.length;
 const prefs=personalStore(viewer,"home");
 first.replaceChildren(new Option("기본 순서",""),...memberships.map(o=>new Option(o.name,o.id)));
 first.value=memberships.some(o=>o.id===prefs.first)?prefs.first:"";
 order.value=prefs.order==="news"?"news":"groups";
 const original=[...grid.children];
 function apply(){
  if(currentUserId!==viewer)return;
  grid.replaceChildren(...original.filter(n=>n.dataset.org===first.value),...original.filter(n=>n.dataset.org!==first.value));
  if(order.value==="news")grid.before(news);else $("empty-state").after(news);
 }
 first.onchange=order.onchange=()=>{
  if(currentUserId!==viewer)return;
  savePersonal(viewer,"home",{first:first.value,order:order.value});apply();
 };
 apply();
 const group=$("news-org"),status=$("news-status");
 group.replaceChildren(new Option("모든 모임",""),...memberships.map(o=>new Option(o.name,o.id)));
 status.value=prefs.unread?"unread":"all";
 group.onchange=$("news-refresh").onclick=()=>loadDashboardNotifications();
 status.onchange=()=>{
  savePersonal(viewer,"home",{unread:status.value==="unread"});
  loadDashboardNotifications();
 };
}
let newsVersion=0;
async function loadDashboardNotifications(){
 const section=$("dashboard-notifications"),host=$("dashboard-notification-list"),viewer=currentUserId;
 if(!host||!viewer||section.classList.contains("hidden"))return;
 const version=++newsVersion,ids=memberships.map(o=>o.id),filter=$("news-org").value,unread=$("news-status").value==="unread",badge=$("dashboard-notification-count");
 const valid=()=>currentUserId===viewer&&version===newsVersion&&!section.classList.contains("hidden");
 badge.classList.add("hidden");
 host.replaceChildren(el("p","알림을 확인하고 있습니다.","muted"));
 if(!ids.length){host.replaceChildren(el("p","참여 중인 모임이 없습니다."));return;}
 const base=(cols,options)=>supabase.from("organization_notifications").select(cols,options).eq("recipient_user_id",viewer);
 let offset=0;
 async function page(button){
  if(!valid())return;
  if(button)button.disabled=true;
  try{
   let query=base("id,organization_id,title,created_at,read_at").in("organization_id",filter?[filter]:ids);
   if(unread)query=query.is("read_at",null);
   const [result,total]=await Promise.all([withListTimeout(query.order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+10)),offset?null:withListTimeout(base("id",{count:"exact",head:true}).in("organization_id",ids).is("read_at",null))]);
   if(!valid())return;
   if(result.error)throw result.error;
   if(total&&!total.error){badge.textContent=String(total.count);badge.classList.toggle("hidden",!total.count);}
   if(!offset)host.replaceChildren();
   button?.remove();
   for(const row of result.data.slice(0,10)){
    const org=memberships.find(x=>x.id===row.organization_id);
    if(!org||host.querySelector('[data-news="'+row.id+'"]'))continue;
    const b=el("button",null,"dashboard-notification-item"+(row.read_at?"":" is-unread")),copy=el("span",null,"dashboard-notification-copy");
    b.dataset.news=row.id;
    copy.append(el("strong",row.title),el("small",org.name+" · "+new Date(row.created_at).toLocaleString("ko-KR")));
    b.append(copy,el("span",row.read_at?"보기":"새 알림","dashboard-notification-state"));
    b.onclick=async()=>{
     if(!valid()||b.disabled)return;
     b.disabled=true;
     try{await openPushNotification(org,row.id);}catch{toast("알림을 열지 못했습니다.");}finally{b.disabled=false;}
    };
    host.append(b);
   }
   offset+=10;
   if(result.data.length>10){
    const more=act("알림 더 보기","button-ghost",()=>page(more));host.append(more);
   }
   if(!host.children.length)host.append(el("p",unread?"안 읽은 알림이 없습니다.":"알림이 없습니다.","muted"));
  }catch(error){
   if(!valid())return;
   if(button){button.disabled=false;button.textContent="다시 불러오기";}
   else listLoadError(host,error,loadDashboardNotifications);
  }
 }
 await page();
}
function renderOrganizations() {
  const grid = $("org-grid"); grid.replaceChildren();
  const pendingHost = $("pending-org-list");
  if (pendingHost) {
    pendingHost.replaceChildren();
    pendingOrganizations.forEach(org => {
      const card = el("div",null,"pending-org-card");
      card.append(el("strong",org.name+" · 가입 승인 대기"),el("small","모임 관리자의 승인을 기다리고 있습니다."));
      pendingHost.append(card);
    });
  }
  const isEmpty=!memberships.length&&!pendingOrganizations.length;
  $("empty-state").classList.toggle("hidden",!isEmpty);
  $(isEmpty?"empty-create-slot":"dashboard-create-slot").append($("new-org-btn"));
  memberships.forEach(org => {
    const card = document.createElement("button"); card.className = "org-card";card.dataset.org=org.id;
    const top = document.createElement("div"); top.className = "org-card-top";
    const logo = document.createElement("span"); logo.className = "org-logo"; setOrgLogo(logo, org);
    const role = document.createElement("span"); role.className = "role-pill";
    role.textContent = memberTerms(({owner:"소유자",admin:"관리자",manager:"운영진",member:"회원"})[org.role] || "회원",org);
    top.append(logo, role);
    const title = document.createElement("h3"); title.textContent = org.name;
    card.append(top,title); card.addEventListener("click", () => openOrganization(org)); grid.append(card);
  });
  arrangeHome();
}

function orderedModuleKeys(keys,storedOrder){
 const remaining=new Set(keys);
 const result=[];
 for(const key of Array.isArray(storedOrder)?storedOrder:[]){
  if(remaining.delete(key))result.push(key);
 }
 return result.concat([...remaining]);
}

function upcomingLessons(course,now=new Date()){
 const day=Number(course.weekday);
 if(!Number.isInteger(day)||day<1||day>7||!course.start_time)return [];
 const local=new Date(now.getTime()+9*3600000);
 const slot=new Date(local.toISOString().slice(0,10)+"T"+course.start_time.slice(0,5)+":00Z");
 if(!Number.isFinite(+slot))return [];
 slot.setUTCDate(slot.getUTCDate()+(day-local.getUTCDay()+7)%7);
 if(slot<local)slot.setUTCDate(slot.getUTCDate()+7);
 return Array.from({length:4},(_,i)=>new Date(+slot+i*604800000).toISOString().slice(0,10));
}
function lessonPreview(course,breaks=[],makeups=[]){
 const dates=upcomingLessons(course);
 if(!dates.length)return;
 const panel=el("details");
 panel.append(el("summary","다음 수업 4회 · 한국 시간"));
 for(const date of dates){
  const closed=breaks.some(b=>b.class_id===course.id&&b.lesson_date===date&&b.status==="closed");
  const replacement=makeups.find(m=>m.original_date===date&&m.status==="confirmed");
  panel.append(el("p",date+(closed||replacement?" · 휴강":" "+course.start_time.slice(0,5))+(replacement?" → 보강 "+replacement.makeup_date:"")));
 }
 for(const m of makeups)if(m.status==="confirmed"&&!dates.includes(m.original_date)&&m.makeup_date>=new Date(Date.now()+32400000).toISOString().slice(0,10))panel.append(el("p",m.makeup_date+" · 보강 ("+m.original_date+" 수업)"));
 panel.append(el("small","등록된 휴강과 보강만 반영합니다."));
 return panel;
}
const koreaDay=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
async function eduAction(org,op,args={}){
 const {data,error}=await supabase.rpc("edu_action",{o:org.id,op,...args});
 if(error)throw Error("처리할 수 없습니다. 권한과 등록 상태를 확인하세요.");
 return data;
}
function eduButton(title,run){
 const b=act(title,"button-ghost",async()=>{
  b.disabled=true;
  try{await run();}catch{toast("처리 실패 · 권한, 입력값과 연결 상태를 확인하세요.");}
  finally{b.disabled=false;}
 });
 return b;
}
function attendanceBar(counts){
 const total=Object.values(counts).reduce((a,b)=>a+Number(b),0);
 const rate=total?Math.round(100*(total-(counts.absent||0))/total):0;
 const box=el("div",total?"출석률 "+rate+"% · 지각·조퇴 포함":"출결 기록 없음");
 if(total){const bar=el("progress");bar.max=100;bar.value=rate;bar.style.width="100%";bar.setAttribute("aria-label","출석률");box.append(bar);}
 return box;
}
function educationDuplicate(key,rows,payload,editing){
 const rules={
  students:[["full_name","grade"],"같은 이름과 학급의 학생"],
  enrollments:[["student_id","class_id"],"같은 학생의 수강 등록"],
  attendance:[["enrollment_id","lesson_date"],"같은 수업과 날짜의 학생 출결"],
  fees:[["student_id","billing_month"],"같은 학생의 해당 월 수강료"]
 };
 const rule=rules[key];
 if(!rule)return "";
 const normalize=v=>String(v??"").trim().replace(/\s+/g," ");
 return rows.some(row=>row.id!==editing&&rule[0].every(k=>normalize(row[k])===normalize(payload[k])))?rule[1]:"";
}
function educationGroup(page){
 return ({
  students:"학생관리",letters:"학생관리",approvals:"학생관리",
  privacy:"학생관리",absence:"수업관리",
  classes:"수업관리",enrollments:"수업관리",breaks:"수업관리",makeups:"수업관리",
  attendance:"출결관리",arrival_logs:"출결관리",fees:"수납관리",
  assignments:"학습관리",submissions:"학습관리",learning_logs:"학습관리",grades:"학습관리",consultations:"학습관리"
 })[page]||"교육 현황";
}
function educationCardKey(key,enabled){
 return key==="edu_records"&&enabled.includes("edu_homework")?"edu_homework":key;
}
function educationLabels(enabled){
 const courses=enabled.includes("edu_courses"),arrivals=enabled.includes("edu_arrivals");
 const study=enabled.includes("edu_records")&&enabled.includes("edu_homework");
 return {
  edu_courses:["수업관리","시간표 · 수강 등록 · 휴강 · 보강"+(arrivals?"":" · 수업 출결")],
  edu_arrivals:[courses?"출결관리":"등하원 관리",courses?"수업 출결 · 등하원 기록":"학생별 등원과 하원 기록"],
  edu_fees:["수납관리","학생별 수강료와 납부 내역"],
  ...(study?{edu_homework:["학습관리","숙제 등록·제출 · 학습일지 · 성적 · 상담"]}:{}),
  members:["모임 회원","계정과 모임 회원 명단 · 학생 정보는 학생관리에서 등록"],
  attendance:["행사 출석","모임 행사 참석과 통계 · 수업 출결과 별도"],
  dues:["모임 회비","연납·월납 회비 · 학생 수강료와 별도"],
  schedule:["일정관리","모임 행사와 수업 시간표 확인"],
  tasks:["운영 할 일","모임 준비와 담당자 지정"],
  study:["독서·토론","읽을 자료와 토론 질문, 개인 진도"]
 };
}
function educationKeys(org){
 return org?.eduKeys??(org?.organization_type==="school"?Object.keys(educationModules):[]);
}
function openEducationCard(key){
 if(!educationKeys(selectedOrg).includes(key))return;
 if(key==="edu_portal")return $("education-family-btn").click();
 if(!canManageOrg(selectedOrg))return;
 const button=$("education-admin-btn");
 button.dataset.section=key;
 button.click();
 delete button.dataset.section;
}
function personalStore(user,scope){
 try{return JSON.parse(localStorage.getItem("momo-personal:"+user+":"+scope))||{};}catch{return {};}
}
function savePersonal(user,scope,values){
 if(!user||user!==currentUserId)return;
 try{localStorage.setItem("momo-personal:"+user+":"+scope,JSON.stringify({...personalStore(user,scope),...values}));}
 catch{toast("이 브라우저에서는 설정을 저장할 수 없습니다.");}
}
function personalTools(org,cards){
 const user=currentUserId,prefs=personalStore(user,org.id);
 const valid=()=>currentUserId===user&&selectedOrg?.id===org.id;
 const keys=values=>Array.isArray(values)?[...new Set(values.map(key=>educationCardKey(key,educationKeys(org))).filter(key=>cards.has(key)))]:[];
 const checks=new Map(),favorites=new Set(keys(prefs.pinned));
 let recent=keys(prefs.recent).slice(0,5);
 const label=key=>cards.get(key).querySelector("h3").textContent;
 const options=$("pin-options"),edit=$("pin-edit");
 options.replaceChildren();options.hidden=true;
 edit.setAttribute("aria-expanded","false");edit.textContent="즐겨찾기 편집";
 edit.onclick=()=>{
  options.hidden=!options.hidden;edit.setAttribute("aria-expanded",String(!options.hidden));
  edit.textContent=options.hidden?"즐겨찾기 편집":"편집 완료";
 };
 function paint(){
  if(!valid())return;
  const shortcut=key=>act(label(key),"button-ghost",()=>{
   const card=cards.get(key);
   if(valid()&&card.isConnected)card.click();
  });
  $("pinned").replaceChildren(...[...favorites].map(shortcut));
  if(!favorites.size)$("pinned").append(el("small","편집을 눌러 자주 쓰는 항목을 선택하세요.","muted"));
  const unpinned=recentWithoutPins(recent,favorites);
  $("recent-wrap").hidden=!unpinned.length&&!recent.length;
  $("recent-tools").replaceChildren(...unpinned.map(key=>{
   const row=el("span",null,"recent-pair");
   const pin=act("☆ 고정","button-ghost",()=>{
    if(!valid())return;
    favorites.add(key);checks.get(key).checked=true;
    savePersonal(user,org.id,{pinned:[...favorites]});paint();
    toast(label(key)+" 즐겨찾기에 추가했습니다.");
    $("pinned").lastElementChild?.focus();
   });
   pin.setAttribute("aria-label",label(key)+" 즐겨찾기에 고정");
   row.append(shortcut(key),pin);return row;
  }));
  if(!unpinned.length&&recent.length)$("recent-tools").append(el("small","최근 사용 항목은 모두 즐겨찾기에 있습니다.","muted"));
 }
 for(const [key,card] of cards){
  const item=el("label"),box=el("input");box.type="checkbox";box.checked=favorites.has(key);checks.set(key,box);
  item.append(box,document.createTextNode(label(key)));options.append(item);
  box.onchange=()=>{
   if(!valid())return;
   if(box.checked)favorites.add(key);else favorites.delete(key);
   savePersonal(user,org.id,{pinned:[...favorites]});paint();
  };
  const remember=()=>{
   if(!valid()||!card.isConnected)return;
   recent=[key,...recent.filter(k=>k!==key)].slice(0,5);
   savePersonal(user,org.id,{recent});paint();
  };
  card.addEventListener("click",remember,true);
  card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")remember();},true);
 }
 $("recent-clear").onclick=()=>{recent=[];savePersonal(user,org.id,{recent});paint();};
 paint();
}
function setupModuleFinder(org,cards){
 personalTools(org,cards);
 const panel=$("hub-panel"),options=$("hub-options");
 if(panel&&options){
  const expand=open=>{
   panel.hidden=!open;options.setAttribute("aria-expanded",String(open));
   options.textContent=open?"설정 닫기":"보기 설정";
  };
  expand(false);
  options.onclick=()=>expand(panel.hidden);
 }
 const grid=$("module-grid"),search=$("hub-query"),category=$("hub-category"),mode=$("hub-mode"),reset=$("hub-reset"),add=$("hub-add");
 $("hub-extra")?.remove();
 const extra=el("div");extra.id="hub-extra";
 $("hub-result").parentElement.after(extra);
 const groups=new Set(),normalize=s=>s.toLocaleLowerCase().replace(/\s+/g,"");
 const entries=[...cards].map(([key,node])=>{
  const group=moduleCategories[key]||(key.startsWith("custom:")?"직접 만든 항목":"기타");
  groups.add(group);
  return {node,group,search:normalize([group,node.textContent,node.dataset.aliases||"",...(moduleInfo[key]||[])].join(" "))};
 });
 search.value="";
 category.replaceChildren(new Option("전체 분류",""),...[...groups].sort().map(g=>new Option(g,g)));
 function update(){
  const term=normalize(search.value);
  const hits=term?matchMenu(search.value,menuListing()):[];
  const matches=new Set(hits.map(h=>h.key));
  extra.replaceChildren();
  if(term&&!category.value&&canConfigureModules(org)){
   const off=hits.filter(h=>!cards.has(h.key)&&!educationModules[h.key]);
   if(off.length){
    extra.append(el("small","설정에서 확인할 기능","muted"));
    for(const item of off)extra.append(act(item.label,"button-ghost",()=>{
     if(selectedOrg?.id!==org.id||!canConfigureModules(selectedOrg))return;
     $("module-market-search").dataset.jump=moduleInfo[item.key][1];
     $("module-settings-btn").click();
    }));
   }
  }
  let count=0;
  for(const item of entries){
   item.node.hidden=!!((category.value&&category.value!==item.group)||(!item.search.includes(term)&&!matches.has(item.node.dataset.moduleKey)));
   if(!item.node.hidden)count++;
  }
  reset.hidden=!term&&!category.value;
  for(const item of grid.querySelectorAll("details"))item.hidden=!reset.hidden;
  $("hub-result").textContent=count?count+"개 표시 / 전체 "+entries.length+"개":entries.length?"일치하는 항목이 없습니다.":"사용 중인 항목이 없습니다.";
 }
 search.oninput=category.onchange=update;
 reset.onclick=()=>{category.value=search.value="";update();search.focus();};
 function layout(list){
  grid.classList.toggle("hub-list",list);
  mode.textContent=list?"카드 보기":"목록 보기";
  mode.setAttribute("aria-pressed",String(list));
 }
 const viewer=currentUserId,scope="module-layout";
 const prefs=personalStore(viewer,scope);
 // Use the previous test-group preference on this browser until a shared view is chosen.
 const reference="87c9f3bd-9269-4481-a740-5a540adb77b8";
 let list=typeof prefs.list==="boolean"?prefs.list:personalStore(viewer,reference).list===true;
 const description=$("hub-description").querySelector("input");
 description.checked=prefs.descriptions===true;
 layout(list);
 const rememberLayout=()=>{
  if(viewer===currentUserId)savePersonal(viewer,scope,{list,descriptions:description.checked});
 };
 description.onchange=rememberLayout;
 mode.onclick=()=>{
  list=!list;layout(list);rememberLayout();
 };
 add.hidden=!canManageOrg(org);
 add.onclick=()=>{if(selectedOrg?.id===org.id&&canManageOrg(selectedOrg))$("module-settings-btn").click();};
 update();
}
let currentHome=null;
function clearHome(){
 currentHome=null;
 $("group-home")?.remove();
 document.documentElement.classList.remove("large-momo");
}
function setupHome(org,cards){
 clearHome();
 const viewer=currentUserId,admin=canManageOrg(org);
 const root=el("section");root.id="group-home";root.tabIndex=-1;root.setAttribute("aria-label","모임 요약");
 $("workspace-getting-started").before(root);
 const valid=()=>root.isConnected&&selectedOrg?.id===org.id&&viewer===currentUserId;
 const prefs=personalStore(viewer,org.id),large=!!personalStore(viewer,"display").large;
 document.documentElement.classList.toggle("large-momo",large);
 const date=koreaDay();
 const reload=mountHome({root,cards,admin,day:date,preferences:prefs,valid,large,
  save:values=>savePersonal(viewer,org.id,values),
  setLarge:on=>{document.documentElement.classList.toggle("large-momo",on);savePersonal(viewer,"display",{large:on});},
  read:()=>dailyReader(supabase,org.id,viewer,admin,date),
  back:()=>$("back-btn").click(),assistant:()=>$("momo-ai-toggle").click(),settings:()=>$("module-settings-btn").click()
 });
 currentHome={org,cards,date,reload,valid};
}
function refreshGroupHome(){
 const h=currentHome;
 if(!h?.valid()||$("workspace-view").hidden||document.hidden)return;
 if(h.date!==koreaDay())setupHome(h.org,h.cards);
 else h.reload();
}
$("module-dialog").addEventListener("close",()=>{if(["attendance","dues","schedule","notices"].includes(activeModule))refreshGroupHome();});
document.addEventListener("visibilitychange",()=>{if(currentHome?.date!==koreaDay())refreshGroupHome();});

async function renderOrganizationModules(org){
 const [{data:rows,error},{data:customRows,error:customError}]=await Promise.all([
  supabase.from("organization_modules").select("module_key,enabled,settings").eq("organization_id",org.id).order("module_key"),
  supabase.from("organization_custom_modules").select("id,module_key,title,description,icon,sort_order").eq("organization_id",org.id).eq("is_active",true).order("sort_order").order("created_at")
 ]);
 if(error)throw error;
 if(selectedOrg?.id!==org.id)return;
 const map=new Map((rows||[]).map(x=>[x.module_key,x])),grid=$("module-grid");
 org.eduKeys=Object.keys(educationModules).filter(k=>map.get(k)?.enabled??(org.organization_type==="school"));
 const labels=org.eduKeys.some(k=>k!=="edu_portal")?educationLabels(org.eduKeys):{};
 if(!org.eduKeys.includes("edu_courses")||!canManageOrg(org))delete labels.schedule;
 const cards=new Map();
 Object.entries(moduleInfo).forEach(([key,info])=>{
  const row=map.get(key);
  if(educationModules[key]){
   if(!org.eduKeys.includes(key)||(key!=="edu_portal"&&!canManageOrg(org))||educationCardKey(key,org.eduKeys)!==key)return;
  }else if(!row?.enabled)return;
  const cfg=row?.settings||{};
  const card=el("article",null,"module-card module-card-active");
  card.append(el("div",cfg.icon||info[0],"module-icon"),el("h3",localizedModuleLabel(cfg.title,info[1],org)),el("p",localizedModuleLabel(cfg.description,info[2],org)));
  const display=labels[key];
  if(display){
   if(!cfg.title||cfg.title===info[1])card.querySelector("h3").textContent=display[0];
   if(!cfg.description||cfg.description===info[2])card.querySelector("p").textContent=display[1];
   card.dataset.aliases=display.join(" ");
   if(key==="edu_homework")card.dataset.aliases+=" 학습기록 숙제관리";
  }
  card.dataset.moduleKey=key;
  card.tabIndex=0;card.setAttribute("role","button");card.addEventListener("click",()=>openModule(key));
  card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openModule(key);}});cards.set(key,card);
 });
 if(!customError)(customRows||[]).forEach(mod=>{
  const card=el("article",null,"module-card module-card-active custom-module-card");
  card.dataset.moduleKey="custom:"+mod.id;
  const template=templateOf(mod.module_key);if(template)card.dataset.aliases=[template.name,...template.aliases].join(" ");
  card.append(el("div",mod.icon||"📌","module-icon"),el("h3",mod.title),el("p",mod.description||"사용자 정의 관리항목"));
  card.tabIndex=0;card.setAttribute("role","button");card.addEventListener("click",()=>openCustomModule(mod));
  card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openCustomModule(mod);}});cards.set("custom:"+mod.id,card);
 });
 grid.replaceChildren(...orderedModuleKeys(cards.keys(),map.get("members")?.settings?.moduleDisplayOrder).map(key=>cards.get(key)));
 setupModuleFinder(org,cards);
 setupHome(org,cards);
 if(customError){
  const note=el("p","맞춤 항목 · "+readMessage(customError,navigator.onLine),"message");
  const retry=act("항목 다시 불러오기","button-ghost",async()=>{
   if(!retry.isConnected||selectedOrg?.id!==org.id)return;
   retry.disabled=true;
   try{await renderOrganizationModules(org);}catch(error){note.textContent=readMessage(error,navigator.onLine);}
   finally{retry.disabled=false;}
  });
  grid.append(note,retry);
 }
}
async function loadOrganizationNotificationPreferences() {
  if (!selectedOrg || !currentUserId) return;
  const {data,error}=await supabase.from("organization_notification_preferences")
    .select("notice_enabled,schedule_enabled,dues_enabled,join_request_enabled")
    .eq("organization_id",selectedOrg.id).eq("user_id",currentUserId).maybeSingle();
  if(error) throw error;
  const prefs=data||{};
  for(const key of ["notice","schedule","dues"]) {
    const input=$("notification-pref-"+key);
    if(input) input.checked=prefs[key+"_enabled"] !== false;
  }
  const pushInput=$("notification-pref-push");
  if(pushInput){
    let enabled=false;
    if("serviceWorker" in navigator){
      try{
        const registration=await navigator.serviceWorker.ready;
        const subscription=await registration.pushManager?.getSubscription();
        if(subscription){
          const {data:stored,error:storedError}=await supabase.from("organization_push_subscriptions").select("id")
            .eq("organization_id",selectedOrg.id).eq("user_id",currentUserId).eq("endpoint",subscription.endpoint).maybeSingle();
          if(storedError)throw storedError;
          enabled=!!stored;
        }
      }catch(error){console.warn("이 기기의 푸시 설정 조회 실패:",error);}
    }
    pushInput.checked=enabled;
  }
  const joinInput=$("notification-pref-join_request");
  if(joinInput) {
    joinInput.checked=prefs.join_request_enabled !== false;
    joinInput.closest("label").classList.toggle("hidden",!canManageOrg(selectedOrg));
  }
}
async function saveOrganizationNotificationPreferences() {
  if(!selectedOrg||!currentUserId)return;
  const pushEnabled=$("notification-pref-push").checked;
  if(pushEnabled)await enableOrganizationPush();else await disableOrganizationPushForCurrentOrg();
  const values={organization_id:selectedOrg.id,user_id:currentUserId,notice_enabled:$("notification-pref-notice").checked,
    schedule_enabled:$("notification-pref-schedule").checked,dues_enabled:$("notification-pref-dues").checked,
    join_request_enabled:canManageOrg(selectedOrg)?$("notification-pref-join_request").checked:true,updated_at:new Date().toISOString()};
  const {error}=await supabase.from("organization_notification_preferences").upsert(values,{onConflict:"organization_id,user_id"});
  if(error)throw error;
  toast(pushEnabled?"알림 설정과 이 기기 푸시 수신을 저장했습니다.":"알림 수신 설정을 저장했습니다.");
}
function urlBase64ToUint8Array(value){const padding="=".repeat((4-value.length%4)%4),base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));}
async function enableOrganizationPush(){
  if(!window.isSecureContext||!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw new Error("현재 브라우저는 웹 푸시를 지원하지 않습니다. 앱 내부 알림함은 계속 사용할 수 있습니다.");
  if(await Notification.requestPermission()!=="granted")throw new Error("브라우저 알림 권한을 허용해야 푸시 알림을 받을 수 있습니다.");
  const {data:config,error}=await supabase.functions.invoke("momo-join-by-link",{body:{action:"push_config"}});
  if(error||!config?.public_key)throw new Error("휴대폰 알림을 아직 사용할 수 없습니다. 모모 알림함을 이용해 주세요.");
  const reg=await navigator.serviceWorker.register("./sw.js",{scope:"./"});await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(config.public_key)});
  const keys=sub.toJSON().keys||{};if(!keys.p256dh||!keys.auth)throw new Error("브라우저 구독 키를 확인하지 못했습니다.");
  const {error:saveError}=await supabase.from("organization_push_subscriptions").upsert({organization_id:selectedOrg.id,user_id:currentUserId,endpoint:sub.endpoint,p256dh:keys.p256dh,auth:keys.auth,expiration_time:sub.expirationTime?new Date(sub.expirationTime).toISOString():null,updated_at:new Date().toISOString()},{onConflict:"organization_id,user_id,endpoint"});
  if(saveError)throw saveError;
}
async function disableOrganizationPushForCurrentOrg(){
  if(!selectedOrg||!currentUserId)return;const reg=await navigator.serviceWorker?.getRegistration("./"),sub=await reg?.pushManager?.getSubscription();if(!sub)return;
  const {error}=await supabase.from("organization_push_subscriptions").delete().eq("organization_id",selectedOrg.id).eq("user_id",currentUserId).eq("endpoint",sub.endpoint);if(error)throw error;
}
const notificationModules = new Map([
  ["notice", "notices"],
  ["schedule", "schedule"],
  ["dues", "dues"]
]);

function canOpenOrganizationNotification(item, organization) {
  return notificationModules.has(item.notification_type)
    || (item.notification_type==="edu_absence" && educationKeys(organization).includes(canManageOrg(organization)?"edu_courses":"edu_portal"))
    || (item.notification_type === "join_request" && canManageOrg(organization));
}

async function openPushNotification(organization, notificationId) {
  await openOrganization(organization);
  try {
    if (notificationId) {
      const { data, error } = await supabase.from("organization_notifications")
        .select("id,notification_type,target_id,read_at")
        .eq("id", notificationId)
        .eq("organization_id", organization.id)
        .eq("recipient_user_id", currentUserId)
        .maybeSingle();
      if (error) throw error;
      if (selectedOrg?.id !== organization.id) return;
      if (data && canOpenOrganizationNotification(data, organization)) {
        await openOrganizationNotification(data);
        return;
      }
    }
  } catch (error) {
    console.warn("푸시 알림 조회 실패:", error);
  }
  if (selectedOrg?.id === organization.id) $("notification-inbox-btn").click();
}

async function openOrganizationNotification(item) {
  const organization = selectedOrg;
  if (!organization || !canOpenOrganizationNotification(item, organization)) return;
  try {
    $("notification-inbox-dialog").close();
    if(item.notification_type==="edu_absence"){
      const entry=$(canManageOrg(organization)?"education-admin-btn":"education-family-btn");
      entry.dataset.absence="1";entry.click();
    }else
    if (item.notification_type === "join_request") {
      showPendingMembers();
    } else {
      await openModule(notificationModules.get(item.notification_type));
      if (selectedOrg?.id !== organization.id) return;
      if (item.target_id) highlightModuleTarget(item.target_id);
    }
    if (!item.read_at) {
      const { error } = await supabase.from("organization_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", item.id)
        .eq("organization_id", organization.id)
        .eq("recipient_user_id", currentUserId);
      if (error) {
        toast("알림을 읽음으로 표시하지 못했습니다.");
        console.warn(error);
      }
    }
    if (selectedOrg?.id === organization.id) await loadOrganizationNotifications();
  } catch (error) {
    toast("해당 내용을 열지 못했습니다.");
    console.warn(error);
  }
}

let inboxVersion=0;
async function loadOrganizationNotifications() {
  const button = $("notification-inbox-btn");
  const badge = $("notification-inbox-count");
  const host = $("notification-inbox-list");
  if (!selectedOrg || !currentUserId || !button || !host) return;
  const org=selectedOrg,viewer=currentUserId;
  const ticket=++inboxVersion;
  if(!$("notification-inbox-dialog").open){
   if(host.dataset.orgId!==org.id){badge.classList.add("hidden");host.replaceChildren();host.dataset.orgId=org.id;}
   try{
    const {count,error}=await withListTimeout(supabase.from("organization_notifications").select("id",{count:"exact",head:true})
     .eq("organization_id",org.id).eq("recipient_user_id",viewer).is("read_at",null));
    if(error)throw error;
    if(ticket!==inboxVersion||selectedOrg?.id!==org.id||viewer!==currentUserId)return;
    badge.textContent=count>99?"99+":String(count||0);
    badge.classList.toggle("hidden",!count);
   }catch{if(ticket===inboxVersion)badge.classList.add("hidden");}
   return;
  }
  const keep=host.dataset.orgId===org.id&&host.childElementCount>0;
  if(!keep)badge.classList.add("hidden");
  host.dataset.orgId=org.id;
  const load=startListLoad(host,"알림을 확인하고 있습니다.",{keep,valid:()=>ticket===inboxVersion&&selectedOrg?.id===org.id&&currentUserId===viewer});
  try {
    const onlyUnread=$("inbox-unread-only")?.checked===true;
    const scoped=(cols,options)=>supabase.from("organization_notifications").select(cols,options)
      .eq("organization_id",org.id).eq("recipient_user_id",viewer);
    let query=scoped("id,notification_type,title,body,target_id,created_at,read_at");
    if(onlyUnread)query=query.is("read_at",null);
    const [result,total]=await withListTimeout(Promise.all([
      query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(50),
      scoped("id",{count:"exact",head:true}).is("read_at",null)
    ]));
    if(!load.current())return;
    if(result.error)throw result.error;
    const rows=result.data||[];
    const unread=total.error?null:total.count;
    badge.textContent=unread>99?"99+":String(unread??0);
    badge.classList.toggle("hidden",!unread);
    host.replaceChildren();
    host.append(el("p",(unread==null?"안 읽은 개수 확인 실패":"안 읽은 알림 "+unread+"건")+" · 최근 최대 50건 표시","muted"));
    if(!rows.length)host.append(el("p",onlyUnread?"안 읽은 알림이 없습니다.":"아직 도착한 알림이 없습니다.","muted"));
    rows.forEach(item => {
      const card = el("article",null,"notification-item" + (item.read_at ? " is-read" : " is-unread"));
      card.dataset.notificationId=item.id;
      const copy = el("div",null,"notification-copy");
      copy.append(el("strong",item.title),el("p",item.body || ""),el("small",new Date(item.created_at).toLocaleString("ko-KR")));
      const actions = el("div",null,"notification-actions");
      if (!item.read_at) actions.append(act("읽음 처리","button-ghost",async event=>{
        const read=event.currentTarget;
        if(read.disabled||viewer!==currentUserId||selectedOrg?.id!==org.id)return;
        setBusy(read,true,"처리 중…");
        try {
          const { error: updateError } = await supabase.from("organization_notifications")
            .update({read_at:new Date().toISOString()}).eq("id",item.id).eq("organization_id",org.id).eq("recipient_user_id",viewer).is("read_at",null);
          if(updateError)throw updateError;
          if(viewer===currentUserId&&selectedOrg?.id===org.id)await loadOrganizationNotifications();
        } catch(err) { toast("알림 상태를 변경하지 못했습니다. 다시 시도해 주세요."); console.warn(err); }
        finally{setBusy(read,false);}
      }));
      if (canOpenOrganizationNotification(item, selectedOrg)) {
        const label = item.notification_type === "join_request" ? "가입 신청 확인" : "내용 보기";
        actions.append(act(label, "button-primary", () => openOrganizationNotification(item)));
      }
      card.append(copy,actions);host.append(card);
    });
  } catch (error) {
    if(load.current()){
      badge.classList.add("hidden");
      listLoadError(host,error,loadOrganizationNotifications);
    }
  }finally{load.finish();}
}
$("notification-inbox-btn").addEventListener("click",async()=>{
  if (!selectedOrg) return;
  if($("inbox-unread-only"))$("inbox-unread-only").checked=false;
  $("notification-inbox-dialog").showModal();
  loadOrganizationNotifications();
  loadOrganizationNotificationPreferences().catch(error=>{toast("알림 설정을 불러오지 못했습니다.");console.warn(error);});
});
$("notification-pref-save").addEventListener("click",async()=>{
  const button=$("notification-pref-save");if(button.disabled)return;setBusy(button,true,"저장 중…");
  try { await saveOrganizationNotificationPreferences(); }
  catch(error) { toast(error.message || "알림 설정 저장에 실패했습니다."); console.warn(error); }
  finally { setBusy(button,false); }
});
$("notification-inbox-close").addEventListener("click",()=>$("notification-inbox-dialog").close());
$("inbox-unread-only")?.addEventListener("change",loadOrganizationNotifications);
$("notification-mark-all-read").addEventListener("click",async()=>{
  const button=$("notification-mark-all-read");
  if(button.disabled||!selectedOrg||!currentUserId)return;
  if(!confirm("이 모임에서 아직 읽지 않은 알림을 모두 읽음으로 표시할까요? 화면에 보이지 않는 알림도 포함됩니다."))return;
  setBusy(button,true,"처리 중…");
  try{
    const {error}=await supabase.from("organization_notifications")
      .update({read_at:new Date().toISOString()})
      .eq("organization_id",selectedOrg.id)
      .eq("recipient_user_id",currentUserId)
      .is("read_at",null);
    if(error)throw error;
    await loadOrganizationNotifications();
    await loadDashboardNotifications();
    toast("읽지 않은 알림을 모두 읽음 처리했습니다.");
  }catch(error){toast("알림을 일괄 처리하지 못했습니다.");console.warn(error);}
  finally{setBusy(button,false);}
});

let joinVersion=0;
async function refreshPendingJoinAlert(showNewRequest = true) {
  const org=selectedOrg,viewer=currentUserId,version=++joinVersion;
  const current=()=>version===joinVersion&&selectedOrg?.id===org?.id&&currentUserId===viewer;
  const button = $("pending-join-alert");
  if (!button || !selectedOrg || !canManageOrg(selectedOrg)) return;
  try {
    const { count, error } = await supabase.from("organization_memberships")
      .select("id", { count:"exact", head:true })
      .eq("organization_id", selectedOrg.id).eq("status", "pending");
    if (error) throw error;
    if(!current())return;
    const total = count || 0;
    if (showNewRequest && pendingJoinAlertCount !== null && total > pendingJoinAlertCount) {
      toast("새 가입 신청 " + (total - pendingJoinAlertCount) + "건이 도착했습니다.");
    }
    pendingJoinAlertCount = total;
    button.textContent = total ? "🔔 가입 신청 " + total + "건" : "가입 신청 없음";
    button.classList.toggle("has-pending", total > 0);
    button.classList.toggle("hidden", total === 0);
    button.setAttribute("aria-label", "가입 승인 대기 " + total + "건");
  } catch (error) {
    if(!current())return;
    button.classList.add("hidden");
    console.warn("가입 신청 알림을 불러오지 못했습니다.", error);
  }
}

$("pending-join-alert").addEventListener("click", () => {
  showPendingMembers();
});

async function openOrganization(org,{showSetup=false}={}){
 resetAssistantContext();
 const setup=$("workspace-getting-started");
 setup.hidden=!canManageOrg(org);
 setup.open=showSetup&&!setup.hidden;
 $("notification-inbox-btn").classList.remove("hidden");
 selectedOrg=org;$("workspace-name").textContent=org.name;setOrgLogo($("workspace-logo"),org);setOrganizationPhoto(org);
 $("workspace-role").textContent=memberTerms(({owner:"소유자",admin:"관리자",manager:"운영진",member:"회원"})[org.role]||"회원",org);
 for(const node of document.querySelectorAll("[data-member-terms]")){
  node.dataset.memberTerms ||= node.textContent;
  node.textContent=memberTerms(node.dataset.memberTerms,org);
 }
 $("workspace-logo").style.background=org.brand_primary_color||"#17243a";$("workspace-logo").style.color=org.brand_accent_color||"#e4bd63";
 $("org-settings-btn").classList.toggle("hidden",!canManageOrg(org));
 $("members-permissions-btn").classList.toggle("hidden",!canManageOrg(org));
 $("org-backup-btn")?.classList.toggle("hidden",!canManageOrg(org));
 $("module-settings-btn").classList.toggle("hidden",!canConfigureModules(org));
 pendingJoinAlertCount = null;
 $("pending-join-alert").classList.add("hidden");
 $("notification-inbox-count").classList.add("hidden");
 if (pendingJoinAlertTimer) clearInterval(pendingJoinAlertTimer);
 await Promise.all([loadManagerPermissionState(org),refreshNicknameDirectory(org),renderOrganizationModules(org)]);
 if(selectedOrg?.id!==org.id)return;
 showView("workspace-view");
 const settings=$("workspace-view").querySelector(".workspace-settings");
 if(settings)settings.open=false;
 window.scrollTo({top:0,behavior:"instant"});
 if(setup.open)setup.scrollIntoView({block:"center"});
 refreshPendingJoinAlert(false);
 if(pendingJoinAlertTimer)clearInterval(pendingJoinAlertTimer);
 pendingJoinAlertTimer = setInterval(() => {
   if (!document.hidden && selectedOrg?.id === org.id && !$("workspace-view").classList.contains("hidden")) {
     if(currentHome?.date!==koreaDay())refreshGroupHome();
     refreshPendingJoinAlert(true);
     loadOrganizationNotifications();
   }
 }, 60000);
 loadOrganizationNotifications();
}

for(const [shortcut,target] of [
 ["setup-invite","members-permissions-btn"],["setup-features","module-settings-btn"],["setup-info","org-settings-btn"]
]){
 $(shortcut).addEventListener("click",()=>{if(canConfigureModules(selectedOrg))$(target).click();});
}

$("org-settings-btn").addEventListener("click", () => {
  if (!selectedOrg || !canManageOrg(selectedOrg)) return;
  $("settings-form").reset();
  $("settings-name").value = selectedOrg.name;
  $("settings-description").value = selectedOrg.description || "";
  $("settings-region").value = selectedOrg.region || "";
  $("settings-is-public").checked = !!selectedOrg.is_public;
  setSettingsPhotoPreview(selectedOrg.logo_url);
  $("settings-photo-delete").classList.toggle("hidden", !selectedOrg.logo_url);
  message("settings-message", "");
  openModuleDialog($("settings-dialog"));
});
$("settings-close").addEventListener("click", () => closeModuleDialog($("settings-dialog")));
$("settings-dialog").addEventListener("close",()=>{if(!$("settings-dialog").open)setSettingsPhotoPreview(null);});
$("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!selectedOrg || !canManageOrg(selectedOrg)) return message("settings-message", "단체 관리자만 변경할 수 있습니다.");
  const button = $("settings-save");
  setBusy(button, true);
  message("settings-message", "");
  try {
    const previousLogoUrl = selectedOrg.logo_url;
    let logoUrl = previousLogoUrl;
    const file = $("settings-logo").files[0];
    if (file) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error("PNG, JPG, WEBP 형식의 10MB 이하 사진만 등록할 수 있습니다.");
      }
      const optimizedFile = await optimizeOrganizationImage(file);
      if (optimizedFile.size > 10 * 1024 * 1024) {
        throw new Error("이미지 최적화 후에도 10MB를 초과합니다. 용량이 작은 사진을 선택해 주세요.");
      }
      const ext = optimizedFile.type === "image/jpeg" ? "jpg" : optimizedFile.type.split("/")[1];
      const path = selectedOrg.id + "/" + Date.now() + "." + ext;
      const uploaded = await supabase.storage.from("organization-logos").upload(path, optimizedFile, { upsert: true, contentType: optimizedFile.type });
      if (uploaded.error) throw uploaded.error;
      logoUrl = supabase.storage.from("organization-logos").getPublicUrl(path).data.publicUrl;
    }
    const { data, error } = await supabase.from("organizations")
      .update({ name: $("settings-name").value.trim(), description: $("settings-description").value.trim(), region: $("settings-region").value.trim(), logo_url: logoUrl, is_public: $("settings-is-public").checked, updated_at: new Date().toISOString() })
      .eq("id", selectedOrg.id)
      .select("id,name,slug,logo_url,description,region,is_public,brand_primary_color,brand_accent_color")
      .single();
    if (error) throw error;
    selectedOrg = { ...selectedOrg, ...data };
    // 새 사진으로 교체한 경우 DB 반영이 성공한 뒤 이전 파일을 정리합니다.
    if (file && previousLogoUrl && previousLogoUrl !== logoUrl) {
      const oldPath = getOrganizationPhotoPath(previousLogoUrl);
      if (oldPath) {
        const removed = await supabase.storage.from("organization-logos").remove([oldPath]);
        if (removed.error) console.warn("이전 대표 사진 정리 실패:", removed.error.message);
      }
    }
    memberships = memberships.map(org => org.id === selectedOrg.id ? { ...org, ...data } : org);
    $("workspace-name").textContent = selectedOrg.name;
    setOrgLogo($("workspace-logo"), selectedOrg);
    setOrganizationPhoto(selectedOrg);
    renderOrganizations();
    closeModuleDialog($("settings-dialog"));
    toast("단체 정보가 저장되었습니다.");
  } catch (err) {
    message("settings-message", err.message || "저장 중 오류가 발생했습니다.");
  } finally {
    setBusy(button, false);
  }
});


let activeCustomModule=null;
function compareModuleVersions(left,right){
 const a=String(left||"0.0.0").split(".").map(Number),b=String(right||"0.0.0").split(".").map(Number);
 for(let i=0;i<3;i++){if((a[i]||0)>(b[i]||0))return 1;if((a[i]||0)<(b[i]||0))return -1;}
 return 0;
}
function setupModuleOrder(host,customModules,storedOrder){
 const list=$("module-order-list");
 const controls=()=>[...host.querySelectorAll(".module-setting-row")];
 let order=Array.isArray(storedOrder)?[...storedOrder]:[];
 function paint(focusKey=null,direction=0){
  const labels=new Map();
  for(const row of controls()){
   if(!row.querySelector('[data-enabled="1"]').checked)continue;
   const key=row.dataset.moduleKey;
   labels.set(key,row.querySelector('[data-title="1"]').value.trim()||moduleInfo[key][1]);
  }
  for(const mod of customModules)labels.set("custom:"+mod.id,mod.title);
  order=orderedModuleKeys(labels.keys(),order);
  list.replaceChildren();
  let focus=null;
  for(const [index,key] of order.entries()){
   const row=el("li",null,"module-order-row");
   row.dataset.orderKey=key;
   const label=labels.get(key);
   const actions=el("div",null,"module-order-actions");
   for(const [offset,caption] of [[-1,"↑ 위로"],[1,"↓ 아래로"]]){
    const target=index+offset;
    const button=act(caption,"button-ghost",()=>{
     [order[index],order[target]]=[order[target],order[index]];
     paint(key,offset);
    });
    button.disabled=target<0||target>=order.length;
    button.setAttribute("aria-label",label+" "+(offset<0?"위로":"아래로"));
    if(key===focusKey&&!button.disabled&&(offset===direction||!focus))focus=button;
    actions.append(button);
   }
   row.append(el("strong",label),actions);
   list.append(row);
  }
  if(focus)focus.focus();
  if(focusKey)$("module-order-status").textContent=labels.get(focusKey)+" · "+(order.indexOf(focusKey)+1)+"번째";
 }
 for(const row of controls()){
  row.querySelector('[data-enabled="1"]').addEventListener("change",()=>paint());
  row.querySelector('[data-title="1"]').addEventListener("input",()=>paint());
 }
 paint();
}

async function visibilityRpc(name,org){
 const {data,error}=await supabase.rpc(name,{org});
 if(error||!data)throw new Error("공개 범위를 확인하지 못했습니다. 다시 시도해 주세요.");
 return data;
}
function summaryForMembers(t,key,period="month"){
 if(key==="dues"){
  const d=t.dues;
  if(!d)return "전체 회비 납부율은 비공개입니다.";
  return t.day+" 기준 · 연납 완납 "+d.paid+"/"+d.annual+"명"+(d.annual?" ("+Math.round(d.paid*100/d.annual)+"%)":"")+" · 이번 달 월납 확인 "+d.checked+"/"+d.monthly+"명";
 }
 const f=t.finance;
 if(!f)return "재정 집계는 비공개입니다.";
 const line=t.day+" 기준 잔액 "+money(f.balance);
 return period==="balance"?line:line+"\n"+(period==="year"?"올해":"이번 달")+" 수입 "+money(f[period+"_income"])+" · 지출 "+money(f[period+"_expense"]);
}
async function visibilitySettings(org){
 const panel=el("details",null,"custom-record-card");
 panel.id="momo-visibility";
 panel.append(el("summary","회원에게 공개할 정보"));
 $("module-order-panel").before(panel);
 const valid=()=>panel.isConnected&&selectedOrg?.id===org.id&&canManageOrg(selectedOrg);
 if(!panel.open)await new Promise(resolve=>panel.addEventListener("toggle",resolve,{once:true}));
 if(!valid())return;
 const {data,error}=await supabase.from("momo_visibility").select("*").eq("organization_id",org.id).maybeSingle();
 if(!valid())return;
 if(error){panel.append(el("p","공개 설정을 불러오지 못했습니다."));return;}
 panel.append(el("p","체크한 항목은 이 모임의 모든 활동 회원이 볼 수 있습니다. 본인 정보와 업무 권한에 따른 조회는 유지됩니다. 회원 메모는 소유자와 관리자만 봅니다.","muted"));
 const inputs={};
 for(const [key,title] of Object.entries({share_phone:"회원 전화번호",share_rates:"전체 회비 납부율",share_dues:"회원별 회비 납부 현황",share_totals:"재정 잔액과 월·연간 합계",share_finance:"거래별 금액과 상세 내용",share_receipts:"증빙파일 원본"})){
  const label=el("label"),box=el("input");box.type="checkbox";box.checked=data?.[key]??["share_rates","share_totals"].includes(key);
  label.style.cssText="display:flex;align-items:center;gap:10px;min-height:46px";
  box.style.cssText="width:22px;height:22px;flex:none";label.append(box,el("span",title));panel.append(label);inputs[key]=box;
 }
 const sync=()=>{
  if(!inputs.share_finance.checked)inputs.share_receipts.checked=false;
  inputs.share_receipts.disabled=!inputs.share_finance.checked;
  for(const [detail,total] of [["share_finance","share_totals"],["share_dues","share_rates"]]){
   if(inputs[detail].checked)inputs[total].checked=true;
   inputs[total].disabled=inputs[detail].checked;
  }
 };
 inputs.share_finance.onchange=inputs.share_dues.onchange=sync;sync();
 const msg=el("p",null,"muted");msg.setAttribute("role","status");
 const save=act("공개 범위 저장","button-primary",async()=>{
  if(!valid()||save.disabled)return;
  const row={organization_id:org.id};
  for(const [key,box] of Object.entries(inputs))row[key]=box.checked;
  const names=Object.values(inputs).filter(b=>b.checked).map(b=>b.parentElement.textContent);
  if(!confirm(org.name+" 활동 회원에게 공개할 항목을 확인하세요.\n"+(names.join("\n")||"공개 항목 없음")+"\n이미 내려받은 자료와 발급된 링크에는 즉시 반영되지 않을 수 있습니다."))return;
  save.disabled=true;msg.textContent="저장 중…";
  try{
   const result=await supabase.from("momo_visibility").upsert(row,{onConflict:"organization_id"}).select("organization_id").single();
   if(result.error)throw result.error;
   if(valid())msg.textContent="저장했습니다. 다음 조회부터 반영됩니다.";
  }catch{msg.textContent="저장하지 못했습니다. 권한과 연결을 확인하세요.";}
  finally{save.disabled=false;}
 });
 panel.append(el("p","증빙은 거래 상세를 공개할 때 선택할 수 있습니다. 전화번호와 증빙에 개인정보가 있는지 확인하세요.","muted"),save,msg);
}

async function loadModuleSettings(){
 const org=selectedOrg;
 $("momo-visibility")?.remove();
 $("planned-modules")?.remove();
 const host=$("builtin-module-settings");
 host.replaceChildren();
 $("module-order-list").replaceChildren();
 $("module-order-status").textContent="";
 if($("builtin-module-save"))$("builtin-module-save").disabled=true;
 const search=$("module-market-search"),count=$("module-market-count");
 const {data,error}=await supabase.from("organization_modules").select("module_key,enabled,settings").eq("organization_id",selectedOrg.id).order("module_key");
 if(error)throw error;const map=new Map((data||[]).map(x=>[x.module_key,x]));
 if(selectedOrg?.id!==org.id)return;
 if(canManageOrg(org))visibilitySettings(org).catch(()=>message("module-settings-message","공개 설정을 불러오지 못했습니다."));
 if(org.id==="a3d1fbfc-b556-4292-9544-330e6d5b70ad" && canManageOrg(org)){
  const planned=el("details",null,"module-card");
  planned.id="planned-modules";
  planned.append(el("summary","개발 중·예정 관리항목"));
  const pending=["tournament","offerings"].filter(key=>!map.get(key)?.enabled);
  if(pending.length){
   planned.append(el("h3","개발 중"));
   const list=el("ul");
   for(const key of pending)list.append(el("li",moduleInfo[key][1]+" · 서버 연결 대기"));
   planned.append(list);
  }
  planned.append(el("h3","개발 예정"));
  const groups=[["회원·활동",["직원관리","가족관리","팀 관리","경기 기록·순위","경조사","봉사활동"]],["예약·운영",["차량관리","차량예약","시설예약","일정예약","거래처 관리","업무관리","물품·재고관리"]],["교육·소통",["게시판","채팅"]],["회계",["후원금 관리","회계 확장"]]];
  for(const [category,names] of groups){
   planned.append(el("h3",category));
   const list=el("ul");
   for(const name of names)list.append(el("li",name));
   planned.append(list);
  }
  $("module-settings-dialog").append(planned);
 }
 moduleRegistry.forEach(module=>{
  const {key,version,releaseNotes=[]}=module,info=moduleInfo[key];
  const row=map.get(key)||{enabled:key==="members"||!!educationModules[key]&&selectedOrg.organization_type==="school",settings:{}},cfg=row.settings||{};
  const category=moduleCategories[key]||"기타";
  const installedVersion=cfg.installedVersion||(row.enabled?version:"");
  const updateAvailable=!!installedVersion&&compareModuleVersions(version,installedVersion)>0;
  const line=el("article",null,"module-setting-row");line.dataset.moduleKey=key;line._moduleSettings=cfg;
  line.dataset.search=(key+" "+info[1]+" "+info[2]+" "+memberTerms(info[1]+" "+info[2])+" "+category).toLocaleLowerCase();
  const head=el("label",null,"module-setting-head"),toggle=el("input");toggle.type="checkbox";toggle.checked=!!row.enabled;toggle.dataset.enabled="1";toggle.disabled=key==="members";
  const titleText=el("strong",info[0]+" "+memberTerms(info[1]));
  const badge=el("span",category,"module-category-badge");
  const state=el("span",updateAvailable?"업데이트 가능":row.enabled?"사용 중":"보관함","module-state-badge");state.dataset.state="1";
  toggle.addEventListener("change",()=>{state.textContent=toggle.checked?(updateAvailable?"업데이트 가능":"적용 예정"):"보관함";});
  head.append(toggle,titleText,badge,state);
  const fields=el("div",null,"module-setting-fields"),title=el("input"),desc=el("input");
  title.maxLength=80;title.value=localizedModuleLabel(cfg.title,info[1]);title.dataset.title="1";title.setAttribute("aria-label",info[1]+" 이름");
  desc.maxLength=300;desc.value=localizedModuleLabel(cfg.description,info[2]);desc.dataset.description="1";desc.setAttribute("aria-label",info[1]+" 설명");
  fields.append(title,desc);
  const versionLine=el("div",null,"module-version-line");
  versionLine.append(el("span","최신 버전 v"+version+" · "+(installedVersion?"설치 버전 v"+installedVersion:"아직 설치 안 됨")));
  if(updateAvailable){
   const update=act("업데이트 적용","button-ghost",async()=>{
    if(!selectedOrg||!canConfigureModules(selectedOrg))return;
    setBusy(update,true,"적용 중…");
    try{
     const appliedAt=new Date().toISOString();
     const history=[...(Array.isArray(cfg.updateHistory)?cfg.updateHistory:[])];
     history.unshift({from:installedVersion,to:version,appliedAt,appliedBy:currentUserId||null});
     const settings={...cfg,installedVersion:version,updateHistory:history.slice(0,20)};
     const result=await supabase.from("organization_modules").upsert({organization_id:selectedOrg.id,module_key:key,enabled:!!row.enabled,settings,updated_at:appliedAt},{onConflict:"organization_id,module_key"});
     if(result.error)throw result.error;
     await loadModuleSettings();message("module-settings-message",info[1]+" 모듈 버전 정보를 최신으로 갱신했습니다.",true);
    }catch(e){message("module-settings-message",e.message||"업데이트를 적용하지 못했습니다.");}
    finally{setBusy(update,false);}
   });
   versionLine.append(update);
  }
  const history=el("details",null,"module-release-history");
  const summary=el("summary","버전 변경 내역");
  const notes=el("ul");releaseNotes.forEach(note=>notes.append(el("li",note)));
  history.append(summary,notes);
  toggle.setAttribute("aria-label",memberTerms(info[1])+" 사용");
  const customize=el("details",null,"module-customize");
  customize.append(el("summary","이름·설명 및 버전"),fields,versionLine,history);
  line.append(head,customize);
  if(educationModules[key]){
   toggle.setAttribute("aria-label",info[1]+" 사용");
   const help={
    edu_students:"관리자 전용 · 학생 등록과 보호자·학생 계정 승인을 담당합니다.",
    edu_courses:"관리자 전용 · 학생관리에서 학생을 등록한 뒤 수업에 배정하세요.",
    edu_homework:"학습기록도 켜면 학습관리 한 곳에서 숙제와 학습기록을 관리합니다.",
    edu_records:"숙제관리와 함께 켜면 학습관리로 묶입니다.",
    edu_arrivals:"수강관리와 함께 켜면 출결관리에서 수업 출결과 등하원을 구분해 기록합니다.",
    edu_fees:"수납관리에서 학생별 수강료를 기록합니다. 일반 회비와 별도입니다.",
    edu_portal:"참여자용 · 학생관리를 함께 켜고 계정을 승인하세요. 수업 조회는 수강관리, 과제 제출은 수강관리와 숙제관리, 등하원 알림은 등하원 관리도 필요합니다."
   };
   line.append(el("p",help[key]||"관리자 전용 · 학생관리에서 학생을 먼저 등록하세요.","fine-print"));
  }
  host.append(line);
 });
 const updates=moduleRegistry.filter(module=>{
  const row=map.get(module.key);const installed=row?.settings?.installedVersion||(row?.enabled?module.version:"");
  return !!installed&&compareModuleVersions(module.version,installed)>0;
 });
 const historyItems=moduleRegistry.flatMap(module=>(Array.isArray(map.get(module.key)?.settings?.updateHistory)?map.get(module.key).settings.updateHistory:[]).map(item=>({...item,moduleName:module.name})))
  .sort((a,b)=>String(b.appliedAt||"").localeCompare(String(a.appliedAt||""))).slice(0,10);
 const notice=$("module-update-notice");
 if(notice){
  notice.replaceChildren();
  const heading=el("strong",updates.length?"🔔 업데이트 알림 "+updates.length+"건":"✓ 업데이트 알림 없음");
  const detail=el("p",updates.length?updates.map(module=>module.name+" v"+module.version).join(" · "):"현재 이 모임에서 사용 중인 모듈은 최신 버전입니다.");
  const history=el("details",null,"module-admin-update-history");
  history.append(el("summary","관리자 업데이트 이력 (최근 10건)"));
  const list=el("ul");
  if(historyItems.length){
   historyItems.forEach(item=>{
    const date=item.appliedAt?new Date(item.appliedAt).toLocaleString("ko-KR"):"날짜 미상";
    list.append(el("li",item.moduleName+" · v"+(item.from||"미상")+" → v"+item.to+" · "+date));
   });
  }else list.append(el("li","아직 업데이트 적용 이력이 없습니다."));
  history.append(list);notice.append(heading,detail,history);
 }
 const updateFilter=()=>{
  const term=(search?.value||"").trim().toLocaleLowerCase();let visible=0;
  host.querySelectorAll(".module-setting-row").forEach(row=>{
   const show=!term||row.dataset.search.includes(term);row.classList.toggle("search-hidden",!show);if(show)visible++;
  });
  let forms=0;
  for(const b of $("template-options").children){b.hidden=!b.dataset.terms.replace(/\s/g,"").includes(term.replace(/\s/g,""));if(!b.hidden)forms++;}
  if(count)count.textContent=visible+"개 기본 모듈 · "+forms+"개 기록 양식";
 };
 if(search&&!search.dataset.bound){search.addEventListener("input",updateFilter);search.dataset.bound="1";}
 if(search){search.value=search.dataset.jump||"";delete search.dataset.jump;}updateFilter();
 if(!$("builtin-module-save")){
  const save=act("모듈 설정 저장","button-primary",async()=>{
   setBusy(save,true,"저장 중…");
   try{await saveBuiltInModuleSettings();}
   catch(error){message("module-settings-message",error.message);}
   finally{setBusy(save,false);}
  });
  save.id="builtin-module-save";
  $("module-order-panel").after(save);
 }
 let customModules=[];
 try{customModules=await renderCustomModuleSettings();}
 catch{
  $("custom-module-list").replaceChildren(el("p","사용자 정의 관리항목을 불러오지 못했습니다.","muted"));
 }
 renderTemplateChoices(customModules);
 setupModuleOrder(host,customModules,map.get("members")?.settings?.moduleDisplayOrder);
 $("builtin-module-save").disabled=false;
}
async function renderCustomModuleSettings(){
 const host=$("custom-module-list");host.replaceChildren();
 const {data,error}=await supabase.from("organization_custom_modules").select("id,module_key,title,description,icon").eq("organization_id",selectedOrg.id).eq("is_active",true).order("sort_order").order("created_at");
 if(error)throw error;
 (data||[]).forEach(mod=>{
  const row=el("div",null,"custom-module-setting-row"),info=el("div");
  info.append(el("strong",(mod.icon||"📌")+" "+mod.title),el("small",mod.description||"설명 없음"));
  row.append(info,act("수정","button-ghost",()=>{
   delete $("custom-module-form").dataset.template;
   $("custom-module-id").value=mod.id;$("custom-module-title").value=mod.title;$("custom-module-description").value=mod.description||"";
   $("custom-module-icon").value=mod.icon||"📌";$("custom-module-save").textContent="변경사항 저장";$("custom-module-cancel").classList.remove("hidden");
  }),act("삭제","button-danger",async()=>{
   if(!confirm("이 관리항목을 목록에서 삭제할까요? 기존 자료는 보관됩니다."))return;
   const q=await supabase.from("organization_custom_modules").update({is_active:false,updated_at:new Date().toISOString()}).eq("organization_id",selectedOrg.id).eq("id",mod.id);
   if(q.error)return message("module-settings-message",q.error.message);
   renderTemplateChoices(await renderCustomModuleSettings());await renderOrganizationModules(selectedOrg);message("module-settings-message","관리항목을 삭제했습니다. 기존 자료는 보관되었습니다.",true);
  }));host.append(row);
 });
 return data||[];
}
import {templates,templateOf,packRecord,unpackRecord,actionCatalog,resolveAction,parseAction,scheduleWindow,periodBounds,attendanceText,duesPersonal,draftKinds,draftKind,draftFields,buildDraft,reportText} from "./modules/assistant-actions.mjs?v=3";
function renderTemplateChoices(modules){
 const host=$("template-options");
 if(!host)return;
 host.replaceChildren();
 for(const t of templates){
  const exists=modules.some(m=>templateOf(m.module_key)===t||m.title===t.name);
  const button=act(t.icon+" "+t.name+(exists?" · 사용 중":""),"button-ghost",()=>{
   if(exists||!selectedOrg||!canConfigureModules(selectedOrg))return;
   const form=$("custom-module-form");
   if(($("custom-module-title").value||$("custom-module-description").value)&&!confirm("작성 중인 관리항목을 새 양식으로 바꿀까요?"))return;
   resetCustomModuleForm();form.dataset.template=t.id;
   $("custom-module-title").value=t.name;
   $("custom-module-description").value=t.description;
   $("custom-module-icon").value=t.icon;
   $("custom-module-save").textContent="이 모임에 추가";
   $("custom-module-cancel").classList.remove("hidden");
   form.scrollIntoView({block:"center"});
  });
  button.disabled=exists;button.dataset.terms=[t.name,t.description,...t.aliases].join(" ");
  button.style.cssText="font-size:15px;min-height:44px;white-space:normal";
  host.append(button);
 }
 $("module-market-search").dispatchEvent(new Event("input"));
}
function renderRecordFields(mod){
 const t=templateOf(mod.module_key);
 const host=$("template-fields");
 host.replaceChildren();host.hidden=!t;
 $("custom-record-title").placeholder=t?.title||"관리할 내용의 제목";
 $("custom-record-content").placeholder=t?"추가 메모 (선택)":"내용을 입력하세요.";
 if(!t)return;
 t.fields.forEach((name,i)=>{
  const label=el("label",name);
  const node=el(t.choices&&i===2?"select":"input");
  if(t.choices&&i===2)for(const choice of t.choices)node.append(new Option(choice,choice));
  else if(i<t.numbers){node.type="number";node.min=t.numbers===2?"0":"1";node.max="99999";node.required=true;node.inputMode="numeric";}
  else node.maxLength=300;
  node.dataset.recordField=String(i);node.style.fontSize="16px";
  label.append(node);host.append(label);
 });
}
function recordControls(){return Array.from($("template-fields").querySelectorAll("[data-record-field]"));}
function fillRecordFields(record){
 const parsed=unpackRecord(templateOf(activeCustomModule.module_key),record.content||"");
 recordControls().forEach((node,i)=>{node.value=parsed.values[i]??"";});
 $("custom-record-content").value=parsed.memo;
}
function resetCustomModuleForm(){
 delete $("custom-module-form").dataset.template;
 $("custom-module-form").reset();$("custom-module-id").value="";$("custom-module-save").textContent="관리항목 추가";$("custom-module-cancel").classList.add("hidden");
}
$("module-settings-btn").addEventListener("click",async()=>{
 if(!selectedOrg||!canConfigureModules(selectedOrg))return;message("module-settings-message","");
 resetCustomModuleForm();openModuleDialog($("module-settings-dialog"));
 $("module-settings-dialog").scrollTop=0;
 try{await loadModuleSettings();}catch(e){message("module-settings-message","관리항목을 불러오지 못했습니다: "+e.message);}
});
$("module-settings-close").addEventListener("click",()=>closeModuleDialog($("module-settings-dialog")));
$("module-settings-dialog").addEventListener("close",()=>{if(selectedOrg)renderOrganizationModules(selectedOrg).catch(e=>console.warn(e));});
$("module-settings-dialog").addEventListener("submit",async e=>{
 if(e.target.id!=="custom-module-form")return;e.preventDefault();if(!selectedOrg||!canConfigureModules(selectedOrg))return;
 const button=$("custom-module-save");if(button.disabled)return;
 const template=templates.find(t=>t.id===e.target.dataset.template);
 setBusy(button,true,"저장 중…");
 try{
  const id=$("custom-module-id").value,title=$("custom-module-title").value.trim();if(!title)throw new Error("관리항목 이름을 입력해 주세요.");
  const payload={organization_id:selectedOrg.id,title,description:$("custom-module-description").value.trim(),icon:$("custom-module-icon").value,updated_at:new Date().toISOString()};
  if(id)delete payload.organization_id;
  const q=id?await supabase.from("organization_custom_modules").update(payload).eq("organization_id",selectedOrg.id).eq("id",id):
   await supabase.from("organization_custom_modules").insert({...payload,module_key:"custom_"+(template?.id||"")+crypto.randomUUID().replace(/-/g,"").slice(template?8:0),created_by:currentUserId});
  if(q.error)throw q.error;resetCustomModuleForm();await loadModuleSettings();await renderOrganizationModules(selectedOrg);
  message("module-settings-message",id?"관리항목을 수정했습니다.":"새 관리항목을 추가했습니다.",true);
 }catch(e){message("module-settings-message",e.message||"저장하지 못했습니다.");}finally{setBusy(button,false);}
});
$("custom-module-cancel").addEventListener("click",resetCustomModuleForm);
async function saveBuiltInModuleSettings(){
 if(!selectedOrg||!canConfigureModules(selectedOrg))return;
 const org=selectedOrg;
 const order=[...$("module-order-list").children].map(row=>row.dataset.orderKey);
 const rows=[...$("builtin-module-settings").querySelectorAll(".module-setting-row")];
 const payload=rows.map(row=>{
  const key=row.dataset.moduleKey,module=moduleRegistry.find(item=>item.key===key),previous=row._moduleSettings||{};
  const enabled=row.querySelector('[data-enabled="1"]').checked;
  return {
   organization_id:org.id,module_key:key,enabled,
   settings:{...previous,...(key==="members"?{moduleDisplayOrder:order}:{}),title:defaultModuleSetting(row.querySelector('[data-title="1"]').value.trim(),moduleInfo[key][1],org),description:defaultModuleSetting(row.querySelector('[data-description="1"]').value.trim(),moduleInfo[key][2],org),...(enabled?{installedVersion:module.version}:{})},
   updated_at:new Date().toISOString()
  };
 });
 const {error}=await supabase.from("organization_modules").upsert(payload,{onConflict:"organization_id,module_key"});
 if(error)throw error;
 if(selectedOrg?.id!==org.id)return;
 await renderOrganizationModules(org);
 message("module-settings-message","모듈 사용 설정과 표시 순서를 저장했습니다.",true);
 toast("모듈 설정을 저장했습니다.");
}


function resetCustomRecordForm(){
 $("custom-record-form").reset();$("custom-record-id").value="";
 $("custom-record-save").textContent="내용 등록";$("custom-record-cancel").classList.add("hidden");
}
async function renderCustomRecords(){
 const org=selectedOrg,mod=activeCustomModule,viewer=currentUserId;
 const host=$("custom-record-list");host.replaceChildren();
 const {data,error}=await supabase.from("organization_custom_records")
  .select("id,title,content,record_date,created_at").eq("organization_id",selectedOrg.id)
  .eq("module_id",activeCustomModule.id).eq("is_archived",false)
  .order("record_date",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false});
 if(error)throw error;
 if(org?.id!==selectedOrg?.id||mod!==activeCustomModule||viewer!==currentUserId)return;
 const search=makeListSearch("제목·내용·날짜 검색","건"),entries=[];
 if(data?.length)host.append(search.box);
 (data||[]).forEach(record=>{
  const card=el("article",null,"custom-record-card");
  entries.push([card,[record.title,record.content,record.record_date].join(" ")]);
  card.append(el("strong",record.title),el("small",record.record_date||"날짜 미지정"),el("p",record.content||""));
  if(canOperate("custom","update")||canOperate("custom","delete")){
   const actions=el("div",null,"custom-record-actions");
   if(canOperate("custom","update"))   actions.append(act("수정","button-ghost",()=>{
    $("custom-record-id").value=record.id;$("custom-record-title").value=record.title;
    $("custom-record-date").value=record.record_date||"";fillRecordFields(record);
    $("custom-record-save").textContent="변경사항 저장";$("custom-record-cancel").classList.remove("hidden");
    $("custom-record-title").focus();
   }));
   if(canOperate("custom","delete"))   actions.append(act("보관","button-danger",async()=>{
    if(!confirm("이 내용을 보관 처리할까요?"))return;
    const q=await supabase.from("organization_custom_records").update({is_archived:true,updated_by:currentUserId,updated_at:new Date().toISOString()})
     .eq("organization_id",selectedOrg.id).eq("module_id",activeCustomModule.id).eq("id",record.id);
    if(q.error)return message("custom-module-message",q.error.message);
    await renderCustomRecords();message("custom-module-message","내용을 보관했습니다.");
   }));
   card.append(actions);
  }
  host.append(card);
 });
 search.set(entries);
 if(!data?.length)host.append(el("p","아직 등록된 내용이 없습니다.","muted"));
}
const moduleDialogStack=[];
let moduleDialogSequence=0;
let closingModuleDialog=null;
const dialogHistorySession=Date.now().toString(36);

function openModuleDialog(dialog,replaceDialog=null){
 if(dialog.open||closingModuleDialog)return false;
 const previous=moduleDialogStack.at(-1);
 if(replaceDialog && (previous?.dialog!==replaceDialog||!replaceDialog.open))return false;
 const id=dialogHistorySession+"-"+(++moduleDialogSequence);
 dialog.showModal();
 const state={...history.state,momoModuleDialog:id};
 if(replaceDialog){
  history.replaceState(state,"");
  moduleDialogStack.pop();
  replaceDialog.close();
 }else history.pushState(state,"");
 moduleDialogStack.push({id,dialog});
 dialog.oncancel=event=>{
  if(event.defaultPrevented)return;
  event.preventDefault();
  closeModuleDialog(dialog);
 };
 return true;
}

function closeModuleDialog(dialog){
 const current=moduleDialogStack.at(-1);
 if(current?.dialog!==dialog||closingModuleDialog)return;
 closingModuleDialog=current.id;
 history.back();
}

window.addEventListener("popstate",event=>{
 closingModuleDialog=null;
 const keep=moduleDialogStack.findIndex(entry=>entry.id===event.state?.momoModuleDialog);
 while(moduleDialogStack.length>keep+1){
  const {dialog}=moduleDialogStack.pop();
  if(dialog.open)dialog.close();
 }
});

async function openCustomModule(mod){
 activeCustomModule=mod;$("custom-module-heading").textContent=mod.title;
 $("custom-module-help").textContent=mod.description||"이 모임에서 추가한 사용자 정의 관리항목입니다.";
 renderRecordFields(mod);resetCustomRecordForm();message("custom-module-message","");
 $("custom-record-form").classList.toggle("hidden",!canOperate("custom","create") && !canOperate("custom","update"));
 if(!openModuleDialog($("custom-module-dialog")))return;
 try{await renderCustomRecords();}catch(error){message("custom-module-message","자료를 불러오지 못했습니다: "+error.message);}
}
$("custom-module-close").addEventListener("click",()=>closeModuleDialog($("custom-module-dialog")));
$("custom-record-cancel").addEventListener("click",resetCustomRecordForm);
$("custom-record-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!selectedOrg||!activeCustomModule||!canOperate("custom",$("custom-record-id").value?"update":"create"))return;
 const button=$("custom-record-save");if(button.disabled)return;setBusy(button,true,"저장 중…");
 try{
  const id=$("custom-record-id").value,title=$("custom-record-title").value.trim();
  if(!title)throw new Error("제목을 입력해 주세요.");
  const payload={organization_id:selectedOrg.id,module_id:activeCustomModule.id,title,
   content:packRecord(templateOf(activeCustomModule.module_key),recordControls().map(n=>n.value),$("custom-record-content").value.trim()),record_date:$("custom-record-date").value||null,
   updated_by:currentUserId,updated_at:new Date().toISOString()};
  if(id){delete payload.organization_id;delete payload.module_id;}
  const q=id
   ?await supabase.from("organization_custom_records").update(payload).eq("organization_id",selectedOrg.id).eq("module_id",activeCustomModule.id).eq("id",id)
   :await supabase.from("organization_custom_records").insert({...payload,created_by:currentUserId});
  if(q.error)throw q.error;
  resetCustomRecordForm();await renderCustomRecords();message("custom-module-message",id?"내용을 수정했습니다.":"내용을 등록했습니다.",true);
 }catch(error){message("custom-module-message",error.message||"저장하지 못했습니다.");}
 finally{setBusy(button,false);}
});

// 핵심 모듈 화면: 회원·회비·재정·출석
let activeModule = null;
let activeAttendanceEvent = null;
let managerPermissionState = { organizationId: null, loaded: false, configured: false, grants: new Map() };
async function loadManagerPermissionState(org) {
  const state = managerPermissionState = { organizationId: org.id, loaded: false, configured: false, grants: new Map() };
  if (org.role !== "manager") {
    state.loaded = true;
    return;
  }
  try {
    const profile = await supabase.from("organization_member_permission_profiles")
      .select("membership_id").eq("organization_id", org.id).eq("user_id", currentUserId).maybeSingle();
    if(state!==managerPermissionState)return;
    if (profile.error) throw profile.error;
    if (!profile.data) {
      state.loaded = true;
      return;
    }
    const grants = await supabase.from("organization_member_module_permissions")
      .select("module_key,can_create,can_update,can_delete").eq("membership_id", profile.data.membership_id);
    if(state!==managerPermissionState)return;
    if (grants.error) throw grants.error;
    state.configured = true;
    state.grants = new Map((grants.data || []).map(item => [item.module_key, {
      create: item.can_create === true, update: item.can_update === true, delete: item.can_delete === true
    }]));
    state.loaded = true;
  } catch (error) {
    if(state!==managerPermissionState)return;
    // Fail closed when the permission profile cannot be verified.
    state.configured = true;
    state.loaded = true;
    state.grants = new Map();
    toast("운영진 권한을 확인하지 못해 쓰기 기능을 잠갔습니다.");
    console.warn("운영진 모듈 권한 조회 실패:", error.message);
  }
}
const canOperate = (moduleKey, action) => {
  if (!selectedOrg || !moduleKey) return false;
  if (["owner","admin"].includes(selectedOrg.role)) return true;
  if (selectedOrg.role !== "manager" || !managerPermissionState.loaded || managerPermissionState.organizationId !== selectedOrg.id) return false;
  if (!managerPermissionState.configured) return true;
  const grant = managerPermissionState.grants.get(moduleKey);
  if (!grant) return false;
  return action ? grant[action] === true : Object.values(grant).some(Boolean);
};
const wonFormatter=new Intl.NumberFormat("ko-KR");
const money = v => wonFormatter.format(Number(v||0))+"원";
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined&&text!==null)x.textContent=String(text);if(cls)x.className=cls;return x;}
function makeField(label,id,type,value,placeholder){const w=el("label",label);const x=el("input");x.id=id;x.type=type||"text";x.value=value??"";x.placeholder=placeholder||"";if(type==="number")x.min="0";w.append(x);return w;}
function makeSelect(label,id,opts,value){const w=el("label",label),s=el("select");s.id=id;opts.forEach(a=>{const o=el("option",a[1]);o.value=a[0];s.append(o);});s.value=value||opts[0][0];w.append(s);return w;}
function makeMoneyField(label,id,value){
 const field=el("div",null,"money-field");
 const labelField=makeField(label,id,"number",value,"금액");
 const input=labelField.querySelector("input");
 input.inputMode="numeric";
 const presets=el("div",null,"money-presets");
 presets.setAttribute("role","group");
 presets.setAttribute("aria-label",label+" 빠른 입력");
 const buttons=new Map();
 const updateSelection=()=>{
  for(const [amount,button] of buttons){
   button.setAttribute("aria-pressed",String(input.value!=="" && Number(input.value)===amount));
  }
 };
 for(const [caption,amount] of [["5천원",5000],["1만원",10000],["5만원",50000],["10만원",100000]]){
  const button=act(caption,"money-preset",()=>{
   input.value=String(amount);
   input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  buttons.set(amount,button);
  presets.append(button);
 }
 input.addEventListener("input",updateSelection);
 updateSelection();
 field.append(labelField,presets);
 return field;
}
function makeForm(id,submit){const f=el("form",null,"module-form");f.id=id;const b=el("button",submit,"button button-primary");b.type="submit";f.append(b);return f;}
function moduleMsg(t,ok){const m=$("module-message");if(m){m.textContent=t||"";m.style.color=ok?"#31845c":"#b34a3c";}}
function makeTable(headers,rows){const wrap=el("div",null,"module-table-wrap"),t=el("table",null,"module-table"),head=el("thead"),hr=el("tr");headers.forEach(h=>hr.append(el("th",h)));head.append(hr);t.append(head);const body=el("tbody");rows.forEach(row=>{const tr=el("tr");row.forEach(v=>{const td=el("td");if(v instanceof Node)td.append(v);else td.textContent=String(v??"");tr.append(td);});body.append(tr);});if(!rows.length){const tr=el("tr"),td=el("td","등록된 자료가 없습니다.");td.colSpan=headers.length;tr.append(td);body.append(tr);}t.append(body);wrap.append(t);return wrap;}
function act(text,cls,fn){const b=el("button",text,"button "+(cls||"button-ghost"));b.type="button";b.addEventListener("click",fn);return b;}

function csvCell(value){
 const s=String(value??"");
 const safe=(/^[=+@-]/.test(s)||s.startsWith("\t")||s.startsWith("\r"))?"'"+s:s;
 return '"'+safe.replace(/"/g,'""')+'"';
}
function downloadCsv(filename,headers,rows){
 const csv="\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.style.display="none";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function parseCsv(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];
  if(quoted){if(c==='"'&&n==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
  else if(c==='"')quoted=true;
  else if(c===","){row.push(cell);cell="";}
  else if(c==="\n"){row.push(cell);rows.push(row);row=[];cell="";}
  else if(c!=="\r")cell+=c;
 }
 if(cell.length||row.length){row.push(cell);rows.push(row);}
 return rows.filter(r=>r.some(v=>String(v).trim()!==""));
}
async function readTextFile(file){
 if(typeof file.text==="function")return await file.text();
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("CSV 파일을 읽지 못했습니다."));reader.readAsText(file,"UTF-8");});
}
function csvHeaderIndex(headers,names){return headers.findIndex(h=>names.includes(String(h||"").trim().toLowerCase()));}
function peopleList(){
 const org=selectedOrg.id;
 return loadPagedRows(()=>supabase.from("momo_directory")
  .select("id,full_name,linked_user_id,phone,member_grade,graduation_cohort,payment_plan,notes,is_active")
  .eq("organization_id",org).eq("is_active",true)
  .order("graduation_cohort",{ascending:true,nullsFirst:false}).order("full_name").order("id"));
}

const tournamentFormatNames={singles:"개인전",doubles:"복식",team:"단체전",knockout:"토너먼트",round_robin:"풀리그"};
function localToday(){
 const today=new Date();
 return [today.getFullYear(),today.getMonth()+1,today.getDate()]
   .map(part=>String(part).padStart(2,"0")).join("-");
}

function makeTournamentEntryFields(){
 const countField=makeField("참가 인원·팀 수","t-entry-count","number","2","2~128");
 const countInput=countField.querySelector("input");
 countInput.min="2";
 countInput.max="128";
 countInput.step="1";
 countInput.required=true;
 countInput.inputMode="numeric";
 const namesField=el("div",null,"tournament-entry-fields");
 const heading=el("strong","참가자·팀 이름");
 const inputs=[];
 const updateFields=()=>{
  const count=countInput.valueAsNumber;
  if(!Number.isInteger(count) || count<2 || count>128)return;
  while(inputs.length<count){
   const number=inputs.length+1;
   const field=makeField(number+"번 참가자·팀","t-entry-"+number,"text","","이름 입력");
   const input=field.querySelector("input");
   input.required=true;
   inputs.push({field,input});
  }
  namesField.replaceChildren(heading,...inputs.slice(0,count).map(({field})=>field));
 };
 countInput.addEventListener("input",updateFields);
 updateFields();
 return {
  countField,namesField,
  readNames(){
   const count=countInput.valueAsNumber;
   if(!Number.isInteger(count) || count<2 || count>128)throw new Error("참가 인원 또는 팀 수를 2~128 사이로 입력해 주세요.");
   const names=inputs.slice(0,count).map(({input})=>input.value.trim());
   const empty=names.findIndex(name=>!name);
   if(empty!==-1)throw new Error((empty+1)+"번 참가자·팀 이름을 입력해 주세요.");
   if(names.some(name=>[...name].length>120))throw new Error("참가자·팀 이름은 120자 이하로 입력해 주세요.");
   return names;
  }
 };
}
function buildKnockoutMatches(entries,organizationId,tournamentId,makeId=()=>crypto.randomUUID()){
 const size=2**Math.ceil(Math.log2(entries.length));
 const firstRoundCount=size/2;
 const byeCount=size-entries.length;
 const rounds=[];
 let entryIndex=0;
 for(let count=firstRoundCount;count>=1;count/=2){
  const roundNumber=rounds.length+1;
  const round=Array.from({length:count},(_,index)=>{
   const entryA=roundNumber===1?entries[entryIndex++].id:null;
   const entryB=roundNumber===1 && index>=byeCount?entries[entryIndex++].id:null;
   const byeWinner=entryA && !entryB?entryA:null;
   return {
    id:makeId(),organization_id:organizationId,tournament_id:tournamentId,
    round_number:roundNumber,match_number:index+1,entry_a_id:entryA,entry_b_id:entryB,
    winner_entry_id:byeWinner,status:byeWinner?"completed":"scheduled",score:byeWinner?"부전승":""
   };
  });
  const previous=rounds.at(-1)||[];
  previous.forEach((match,index)=>{
   const next=round[Math.floor(index/2)];
   const slot=index%2===0?"a":"b";
   match.next_match_id=next.id;
   match.next_slot=slot;
   if(match.winner_entry_id)next["entry_"+slot+"_id"]=match.winner_entry_id;
  });
  rounds.push(round);
 }
 return rounds.flat();
}
async function renderTournament(){
 const root=$("module-content");root.replaceChildren();
 const canCreateTournament=canOperate("tournament","create");
 const canUpdateTournament=canOperate("tournament","update");
 if(canCreateTournament){
  const form=makeForm("tournament-create-form","대회 만들기");
  const entrants=makeTournamentEntryFields();
  form.prepend(
   makeField("대회 이름","t-title","text","","예: 봄맞이 배드민턴 대회"),
   makeField("종목","t-sport","text","","테니스, 배드민턴, 탁구 등"),
   makeSelect("경기 유형","t-format",[["singles","개인전"],["doubles","복식"],["team","단체전"]],"singles"),
   makeSelect("경기 방식","t-type",[["knockout","토너먼트"],["round_robin","풀리그"]],"knockout"),
   makeField("경기 날짜 (선택)","t-date","date","",""),
   entrants.countField,
   entrants.namesField
  );
  form.addEventListener("submit",async e=>{
   e.preventDefault();const btn=form.querySelector('[type="submit"]');setBusy(btn,true,"대진표 생성 중…");
   try{
    const entryNames=entrants.readNames();
    const payload={organization_id:selectedOrg.id,title:$("t-title").value.trim(),sport:$("t-sport").value.trim(),match_format:$("t-format").value,competition_type:$("t-type").value,event_date:$("t-date").value||null,created_by:currentUserId};
    if(payload.title.length<2||payload.sport.length<2)throw new Error("대회 이름과 종목을 입력해 주세요.");
    const tr=await supabase.from("sports_tournaments").insert(payload).select("id").single();if(tr.error)throw tr.error;
    const entries=await supabase.from("sports_tournament_entries").insert(entryNames.map((entry_name,i)=>({organization_id:selectedOrg.id,tournament_id:tr.data.id,entry_name,seed_number:i+1}))).select("id,seed_number");
    if(entries.error)throw entries.error;
    const rows=entries.data.sort((a,b)=>a.seed_number-b.seed_number);
    let matches;
    if(payload.competition_type==="round_robin"){
     matches=[];
     for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)matches.push({organization_id:payload.organization_id,tournament_id:tr.data.id,round_number:1,match_number:matches.length+1,entry_a_id:rows[i].id,entry_b_id:rows[j].id});
    }else{
     matches=buildKnockoutMatches(rows,payload.organization_id,tr.data.id);
    }
    const saved=await supabase.from("sports_tournament_matches").insert(matches);
    if(saved.error)throw saved.error;
    await renderTournament();toast("대진표를 생성했습니다.");
   }catch(err){moduleMsg(err.message||"대진표를 만들지 못했습니다.");}finally{setBusy(btn,false);}
  });
  root.append(form);
 }else root.append(el("p","대회와 대진표는 운영진이 등록합니다.","muted"));
 const {data:tournaments,error}=await supabase.from("sports_tournaments").select("id,title,sport,match_format,competition_type,status,event_date,created_at").eq("organization_id",selectedOrg.id).order("created_at",{ascending:false});
 if(error)throw error;
 if(!tournaments?.length){root.append(el("p","등록된 대회가 없습니다.","muted"));return;}
 for(const t of tournaments){
  const section=el("section",null,"custom-record-card");
  const heading=el("div",null,"module-tools");heading.append(el("h3",t.title),el("span",t.event_date||"날짜 미정","muted"));
  section.append(heading,el("p",t.sport+" · "+tournamentFormatNames[t.match_format]+" · "+tournamentFormatNames[t.competition_type]));
  const [entries,matches]=await Promise.all([
   supabase.from("sports_tournament_entries").select("id,entry_name").eq("organization_id",selectedOrg.id).eq("tournament_id",t.id).order("seed_number"),
   supabase.from("sports_tournament_matches").select("id,round_number,match_number,court_name,scheduled_at,entry_a_id,entry_b_id,winner_entry_id,score,status,next_match_id,next_slot").eq("organization_id",selectedOrg.id).eq("tournament_id",t.id).order("round_number").order("match_number")
  ]);
  if(entries.error)throw entries.error;if(matches.error)throw matches.error;
  const names=new Map((entries.data||[]).map(x=>[x.id,x.entry_name]));
  if(matches.data?.length){
   const wrap=el("div",null,"module-table-wrap"),table=el("table",null,"module-table"),thead=el("thead"),tr=el("tr");
   ["라운드","경기","대진","결과","승자"].forEach(x=>tr.append(el("th",x)));thead.append(tr);table.append(thead);
   const body=el("tbody");
   for(const m of matches.data){
    const isBye=m.status==="completed" && m.winner_entry_id && (!m.entry_a_id || !m.entry_b_id);
    const emptySlot=isBye?"부전승":"대기";
    const row=el("tr");row.append(el("td",m.round_number+"R"),el("td",String(m.match_number)),el("td",(names.get(m.entry_a_id)||emptySlot)+" vs "+(names.get(m.entry_b_id)||emptySlot)),el("td",m.score||"-"));
    const cell=el("td");
    if(canUpdateTournament && m.entry_a_id && m.entry_b_id){
     const select=el("select");select.append(new Option("승자 선택",""),new Option(names.get(m.entry_a_id)||"선수 A",m.entry_a_id||""),new Option(names.get(m.entry_b_id)||"선수 B",m.entry_b_id||""));
     select.value=m.winner_entry_id||"";
     const save=act("결과 저장","button-ghost",async()=>{
      const winner=select.value;if(!winner)return moduleMsg("승자를 선택해 주세요.");
      const score=prompt("경기 점수(선택 입력)",m.score||"")??m.score;
      const up=await supabase.from("sports_tournament_matches").update({winner_entry_id:winner,status:"completed",score}).eq("organization_id",selectedOrg.id).eq("id",m.id);
      if(up.error)return moduleMsg(up.error.message);
      if(m.next_match_id){
       const col=m.next_slot==="a"?"entry_a_id":"entry_b_id";
       const adv=await supabase.from("sports_tournament_matches").update({[col]:winner}).eq("organization_id",selectedOrg.id).eq("id",m.next_match_id);
       if(adv.error)return moduleMsg(adv.error.message);
      }
      await renderTournament();toast("경기 결과를 저장했습니다.");
     });
     cell.append(select,save);
    }else cell.textContent=m.winner_entry_id?names.get(m.winner_entry_id):m.entry_a_id&&m.entry_b_id?"경기 전":"대진 확정 대기";
    row.append(cell);body.append(row);
   }
   table.append(body);wrap.append(table);section.append(wrap);
  }else section.append(el("p","대진표가 아직 생성되지 않았습니다.","muted"));
  root.append(section);
 }
}
async function renderOfferings(){
 const root=$("module-content");root.replaceChildren();
 const org=selectedOrg,viewer=currentUserId;
 const current=()=>selectedOrg?.id===org.id&&currentUserId===viewer&&activeModule==="offerings";
 const isAdmin=canManageOrg(org);
 const access=await supabase.from("religious_offering_managers").select("user_id").eq("organization_id",org.id).eq("user_id",currentUserId).maybeSingle();
 if(!current())return;
 if(access.error)throw access.error;
 const canEdit=isAdmin||!!access.data;
 if(isAdmin){
  const people=await supabase.from("organization_people").select("full_name,linked_user_id").eq("organization_id",org.id).eq("is_active",true).not("linked_user_id","is",null).order("full_name");
  if(!current())return;
  if(people.error)throw people.error;
  const managers=await supabase.from("religious_offering_managers").select("user_id").eq("organization_id",org.id);
  if(!current())return;
  if(managers.error)throw managers.error;
  const nameByUser=new Map((people.data||[]).map(p=>[p.linked_user_id,p.full_name]));
  const box=el("section",null,"custom-record-card");box.append(el("h3","헌금 담당자 지정"));
  const picker=el("select");picker.append(new Option("담당자 선택",""));
  (people.data||[]).filter(p=>!(managers.data||[]).some(m=>m.user_id===p.linked_user_id)).forEach(p=>picker.append(new Option(rosterName(p),p.linked_user_id)));
  const add=act("담당자 추가","button-primary",async()=>{
   if(!picker.value)return moduleMsg("먼저 담당자를 선택해 주세요.");
   const q=await supabase.from("religious_offering_managers").upsert({organization_id:org.id,user_id:picker.value,assigned_by:currentUserId},{onConflict:"organization_id,user_id"});
   if(q.error)return moduleMsg(q.error.message);await renderOfferings();toast("헌금 담당자를 지정했습니다.");
  });
  box.append(picker,add);
  (managers.data||[]).forEach(m=>{
   const row=el("div",null,"module-tools");row.append(el("span",nameByUser.get(m.user_id)||"연결 회원"));
   row.append(act("담당 해제","button-danger",async()=>{
    if(!confirm("이 회원의 헌금 전체 조회·관리 권한을 해제할까요?"))return;
    const q=await supabase.from("religious_offering_managers").delete().eq("organization_id",org.id).eq("user_id",m.user_id);
    if(q.error)return moduleMsg(q.error.message);await renderOfferings();toast("헌금 담당 권한을 해제했습니다.");
   }));box.append(row);
  });
  if(!people.data?.length)box.append(el("p",memberTerms("로그인 계정과 연결된 회원만 헌금 담당자로 지정할 수 있습니다."),"muted"));
  root.append(box);
 }
 if(canEdit){
  const people=await peopleList();
  if(!current())return;
  const form=makeForm("offering-create-form","헌금 납입 등록");
  const person=el("select");person.id="o-person";person.required=true;person.append(new Option("회원 선택",""));
  people.forEach(p=>person.append(new Option(rosterName(p),p.id)));
  const personLabel=el("label",memberTerms("회원"));personLabel.append(person);
  form.prepend(
   personLabel,
   makeSelect("헌금 종류","o-type",[["tithe","십일조"],["sunday","주일헌금"],["thanksgiving","감사헌금"],["mission","선교헌금"],["building","건축헌금"],["other","기타"]],"sunday"),
   makeMoneyField("금액","o-amount",""),
   makeField("납입 날짜","o-date","date",localToday(),""),
   makeField("메모 (선택)","o-memo","text","","")
  );
  form.addEventListener("submit",async e=>{
   e.preventDefault();const btn=form.querySelector('[type="submit"]');if(btn.disabled||!current())return;setBusy(btn,true,"저장 중…");
   try{
    const amount=Number($("o-amount").value);if(!Number.isSafeInteger(amount)||amount<=0)throw new Error("금액은 0보다 크게 입력해 주세요.");
    const payload={organization_id:org.id,person_id:$("o-person").value,offering_type:$("o-type").value,amount,offering_date:$("o-date").value||localToday(),memo:$("o-memo").value.trim(),entered_by:currentUserId};
    if(!payload.person_id)throw new Error("회원을 선택해 주세요.");
    const check=await supabase.from("religious_offering_records").select("id").eq("organization_id",org.id).eq("person_id",payload.person_id).eq("offering_date",payload.offering_date).eq("offering_type",payload.offering_type).eq("amount",amount).limit(1);
    if(!current())return;
    if(check.error)throw new Error("중복 헌금 여부를 확인할 수 없습니다. 다시 시도해 주세요.");
    if(check.data?.length&&!confirm("같은 회원·날짜·종류·금액의 헌금이 있습니다. 별도 건으로 추가할까요?"))return;
    const q=await supabase.from("religious_offering_records").insert(payload);if(q.error)throw q.error;
    if(current()){toast("헌금 내역을 등록했습니다.");await renderOfferings().catch(()=>moduleMsg("등록 완료 · 목록을 다시 열어 주세요."));}
   }catch(err){moduleMsg(err.message||"헌금 내역을 저장하지 못했습니다.");}finally{setBusy(btn,false);}
  });
  root.append(form);
 }else root.append(el("p",memberTerms("본인에게 연결된 회원 계정의 헌금 내역만 표시됩니다. 개인별 헌금 내역은 다른 회원에게 공개되지 않습니다."),"muted"));
 const data=await loadPagedRows(()=>supabase.from("religious_offering_records").select("id,offering_type,amount,offering_date,memo,person_id,organization_people(full_name,linked_user_id)").eq("organization_id",org.id).order("offering_date",{ascending:false}).order("id"));
 if(!current())return;
 const labels={tithe:"십일조",sunday:"주일헌금",thanksgiving:"감사헌금",mission:"선교헌금",building:"건축헌금",other:"기타"};
 const total=(data||[]).reduce((sum,x)=>sum+Number(x.amount||0),0);
 root.append(el("p",canEdit?"관리 권한으로 조회 가능한 내역 합계: "+total.toLocaleString("ko-KR")+"원":"본인 내역 합계: "+total.toLocaleString("ko-KR")+"원","attendance-summary"));
 const wrap=el("div",null,"module-table-wrap"),table=el("table",null,"module-table"),head=el("thead"),hr=el("tr");
 ["날짜","회원","헌금 종류","금액","메모"].forEach(x=>hr.append(el("th",x)));head.append(hr);table.append(head);
 const body=el("tbody");
 (data||[]).forEach(x=>{const row=el("tr");row.append(el("td",x.offering_date),el("td",x.organization_people?rosterName(x.organization_people):"본인"),el("td",labels[x.offering_type]||x.offering_type),el("td",Number(x.amount).toLocaleString("ko-KR")+"원"),el("td",x.memo||"-"));body.append(row);});
 table.append(body);wrap.append(table);root.append(wrap);
 if(!data?.length)root.append(el("p","조회 가능한 헌금 내역이 없습니다.","muted"));
}
async function openModule(key,entry=null){
 if(educationModules[key])return openEducationCard(key);
 if($("module-dialog").open)return;
 $("module-dialog").classList.toggle("member-management-dialog",key==="members");
 activeModule=key;$("module-title").textContent=memberTerms(moduleInfo[key]?.[1]||"모임 관리");$("module-content").replaceChildren();moduleMsg("");if(!openModuleDialog($("module-dialog")))return;
 return loadOpenModule(key,selectedOrg,currentUserId,entry);
}
async function loadOpenModule(key,org,viewer,entry=null){
 const current=()=>selectedOrg?.id===org?.id&&viewer===currentUserId&&activeModule===key&&$("module-dialog").open;
 if(!current())return;
 moduleMsg("");
 $("module-content").replaceChildren(el("p","불러오는 중…","muted"));
 try{
  if(org)await refreshNicknameDirectory(org,true);
  if(!current())return;
  $("module-content").replaceChildren();
  if(selectedOrg?.id!==org?.id||activeModule!==key||!$("module-dialog").open)return;
  if(["cohorts","officers","league","player_stats","trips","gear","shifts","suggestions"].includes(key)){
   const {renderClub}=await import("./modules/club.mjs?v=1");
   if(!current())return;
   const root=$("module-content");
   const openExpenses=async id=>{
    if(!current()||!workspaceHas("event_expenses"))return;
    activeModule="event_expenses";$("module-title").textContent=moduleInfo.event_expenses[1];moduleMsg("");
    const valid=()=>selectedOrg?.id===org.id&&currentUserId===viewer&&activeModule==="event_expenses"&&$("module-dialog").open;
    try{await renderEventExpenses(id);}catch{if(valid())moduleMsg("정산을 불러오지 못했습니다.");}
    if(!valid())return;
    root.prepend(act("← 여행 계획","button-ghost",()=>{
     if(!valid())return;
     activeModule=key;$("module-title").textContent=moduleInfo[key][1];loadOpenModule(key,org,viewer);
    }));
    root.querySelector("details[open]")?.scrollIntoView({block:"nearest"});
   };
   await renderClub({db:supabase,key,org:org.id,user:viewer,admin:canManageOrg(org),root,current,load:loadPagedRows,personName:rosterName,nickname:accountNickname,today:koreaDay(),openExpenses,expensesEnabled:workspaceHas("event_expenses")});
  }
  else if(key==="members")await renderPeople();
  else if(key==="dues")await renderDues();
  else if(key==="finance")await renderFinance({},entry);
  else if(key==="event_expenses")await renderEventExpenses();
  else if(key==="attendance")await renderAttendance();
  else if(key==="schedule")await renderSchedules();
  else if(key==="polls")await renderPolls();
  else if(key==="meetings")await renderMeetings();
  else if(key==="group_orders")await renderGroupOrders();
  else if(["duty_roster","volunteer_hours","study","welcome_guide","member_care","resource_booking","subgroups","activity_handover","scripture","class_passes","operation_requests","cooking","hiking","fishing","equipment_shops"].includes(key)){
   const {createCommunityModules}=await import("./modules/community.mjs?v=20261216-actions");
   const modules=createCommunityModules({activityPicker,
    $,el,act,makeForm,makeField,makeTextArea,makeSelect,loadPagedRows,canManageOrg,
    getContext:()=>({org:selectedOrg,userId:currentUserId,activeModule}),
    supabase,moduleMsg,localToday,safeExternalUrl,accountNickname,callMemberManager,setBusy,money,memberTerms,openSocialShare,rosterName
   });
   await modules[key]();
  }
  else if(key==="tasks")await renderTasks();
  else if(key==="notices")await renderNotices();
  else if(key==="photos")await renderPhotos();
  else if(key==="resources")await renderResources();
  else if(key==="meals")await renderMeals();
  else if(key==="tournament")await renderTournament();
  else if(key==="golf")await renderGolfRounds();
  else if(key==="running")await renderActivityLogs();
  else if(key==="riding")await renderActivityLogs(undefined,"bicycle");
  else if(key==="offerings")await renderOfferings();
  else $("module-content").append(el("p","준비 중인 기능입니다.","muted"));
 }catch(e){
  if(!current())return;
  moduleMsg(readMessage(e,navigator.onLine));
  $("module-content").replaceChildren(act("다시 불러오기","button-primary",()=>loadOpenModule(key,org,viewer)));
 }
}
$("module-close").addEventListener("click",()=>closeModuleDialog($("module-dialog")));

function memberImportKey(name,phone){
 return name.replace(/\s/g,"")+"|"+(phone||"").replace(/[\s.()-]/g,"");
}
function prepareMemberImport(rows,allPeople,organizationId,firstRow=1){
    const h=rows[0].map(x=>String(x).trim().toLowerCase());
    const ix={name:csvHeaderIndex(h,["이름","성명","회원명","full_name","name"]),phone:csvHeaderIndex(h,["전화번호","연락처","휴대폰","phone"]),cohort:csvHeaderIndex(h,["졸업기수","졸업 기수","기수","graduation_cohort"]),grade:csvHeaderIndex(h,["회원등급","회원 등급","등급","member_grade"]),plan:csvHeaderIndex(h,["회비방식","회비 납부 방식","납부방식","payment_plan"])};
    if(ix.name<0)throw new Error("이름 열을 찾을 수 없습니다. 첫 행에 '이름' 제목을 넣어 주세요.");
    const seen=new Set(),existing=new Set((allPeople.data||[]).map(p=>memberImportKey(p.full_name,p.phone)));
    const valid=[],errors=[];
    rows.slice(1).forEach((r,i)=>{
     if(!r.some(value=>String(value??"").trim()))return;
     const line=firstRow+i+1;
     const name=String(r[ix.name]||"").trim(),phone=ix.phone>=0?String(r[ix.phone]||"").trim():"";
     if(!name){errors.push(line+"행: 이름 없음");return;}
     const key=memberImportKey(name,phone);
     if(seen.has(key)||existing.has(key)){errors.push(line+"행: 중복 회원 제외");return;}
     const rawC=ix.cohort>=0?String(r[ix.cohort]||"").trim():"";
     const cohort=rawC?Number(rawC.replace(/회$/,"")):null;
     if(rawC&&(!Number.isInteger(cohort)||cohort<0)){errors.push(line+"행: 졸업기수 숫자 오류");return;}
     const rawPlan=ix.plan>=0?String(r[ix.plan]||"").trim().toLowerCase():"annual";
     const plan=rawPlan==="월납"||rawPlan==="monthly"?"monthly":rawPlan==="회비 제외"||rawPlan==="제외"||rawPlan==="exempt"?"exempt":"annual";
     const rawGrade=ix.grade>=0?String(r[ix.grade]||"").trim():"정회원";
     const grade=["정회원","운영진","명예회원"].includes(rawGrade)?rawGrade:"정회원";
     seen.add(key);
     valid.push({organization_id:organizationId,full_name:name,phone:phone||null,graduation_cohort:cohort,member_grade:grade,payment_plan:plan,is_active:true});
    });
 return {valid,errors};
}
function boardComposer(root,form,title,editing=false,extra=null){
 const panel=el("details"),heading=el("summary",editing?title+" 수정":title);
 heading.style.cssText="background:#17243a;color:white;border-radius:12px;min-height:46px;padding:12px 14px;font-size:16px;font-weight:700;cursor:pointer";
 panel.style.margin="8px 0";
 panel.open=!!editing;
 panel.append(heading);
 if(extra)panel.append(extra);
 panel.append(form);
 root.append(panel);
}
function boardDate(value){
 if(!value)return "";
 const d=new Date(value);
 if(!Number.isFinite(d.getTime()))return "";
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function makeListSearch(label,unit,note){
 const box=el("div"),field=el("input"),result=el("small","","muted");
 field.type="search";field.className="module-search";field.placeholder=label;
 field.setAttribute("aria-label",label);
 field.style.cssText="width:100%;min-width:0;min-height:44px;font-size:16px;box-sizing:border-box";
 result.setAttribute("role","status");
 const reset=act("검색 지우기","button-ghost",()=>{field.value="";apply();field.focus();});
 reset.style.minHeight="44px";
 box.style.margin="10px 0";
 box.append(field,result,reset);
 const normalize=value=>String(value??"").toLowerCase().replace(/[\s,]/g,"");
 let rows=[],count=0;
 function apply(appendOnly=false){
  const query=normalize(field.value);
  if(appendOnly!==true)count=0;
  for(const [row,value] of appendOnly===true?rows.slice(-1):rows){
   if(value.includes(query)){row.style.removeProperty("display");count++;}
   else row.style.setProperty("display","none","important");
  }
  result.textContent=query?(count?"검색 결과 "+count+unit+" / "+rows.length+unit:"검색 결과 없음")+(note?" · "+note:""):note?"":"전체 "+rows.length+unit;
  reset.style.display=query?"inline-flex":"none";
 }
 field.addEventListener("input",apply);
 return {box,add(node,value){rows.push([node,normalize(value)]);apply(true);},set(items){rows=items.map(([node,value])=>[node,normalize(value)]);apply();}};
}
function compactFileActions(bar,title){
 const files=el("details"),heading=el("summary",title),body=el("div",null,"module-tools");
 heading.style.cssText="cursor:pointer;padding:12px 10px;font-weight:600;min-height:44px";
 files.style.cssText="min-width:0;background:#f3f6fa;border-radius:12px;color:#243752";
 body.style.cssText="padding:0 10px 10px;margin:0";
 for(const node of Array.from(bar.children)){
  if(!node.classList.contains("button-primary"))body.append(node);
 }
 files.append(heading,body);
 bar.append(files);
 bar.style.cssText="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0";
 for(const node of bar.children)node.style.cssText+=";flex:1 1 118px;min-height:44px;width:auto";
 files.ontoggle=()=>{files.style.flexBasis=files.open?"100%":"118px";};
}
function annualDuesStats(members){
 const annual=members.filter(m=>m.dues.payment_plan==="annual");
 const paid=annual.filter(m=>m.controls[0].checked).length;
 const monthly=members.filter(m=>m.dues.payment_plan==="monthly").length;
 return (annual.length?"연납 완납 "+paid+"/"+annual.length+"명 ("+Math.round(100*paid/annual.length)+"%)":"연납 0명")+" · 월납 "+monthly+"명";
}
function financeRanges(today){
 const [year,month]=today.split("-").map(Number);
 const end=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
 return [["이번 달",today.slice(0,7)+"-01",end],["올해",year+"-01-01",year+"-12-31"],["전체 기간","",""]];
}
async function renderPeople(editId){
 const root=$("module-content");root.replaceChildren();const people=await peopleList();
 const organization=selectedOrg;
 const canRegister=canManageOrg(organization);
 const person=editId&&canOperate("members","update")?people.find(x=>x.id===editId):null;
 const registrationPanel=canRegister&&!person?el("section",null,"custom-record-card"):null;
 if(registrationPanel){
  registrationPanel.id="member-registration-panel";
  registrationPanel.hidden=true;
  registrationPanel.append(el("h3",memberTerms("회원 등록")));
 }
 if(person||registrationPanel){
  const p=person,f=makeForm("person-form",p?"변경사항 저장":"회원 등록");
  f.prepend(
   makeField("이름","p-name","text",p?.full_name,"회원 이름"),
   makeField("전화번호","p-phone","tel",p?.phone,"010-0000-0000"),
   makeField("졸업 기수","p-cohort","number",p?.graduation_cohort,"예: 1"),
   makeSelect(memberTerms("회원등급"),"p-grade",[["정회원","정회원"],["운영진","운영진"],["명예회원","명예회원"]],p?.member_grade||"정회원"),
   makeSelect("회비 납부 방식","p-plan",[["annual","연납"],["monthly","월납"],["exempt","회비 제외"]],p?.payment_plan||"annual")
  );
  if(p)f.append(act("취소","button-ghost",()=>renderPeople()));
  f.addEventListener("submit",async e=>{e.preventDefault();if(selectedOrg?.id!==organization.id||(!p&&!canManageOrg(selectedOrg)))return;const b=f.querySelector('[type="submit"]');setBusy(b,true,"저장 중…");try{const data={organization_id:selectedOrg.id,full_name:$("p-name").value.trim(),phone:$("p-phone").value.trim()||null,member_grade:$("p-grade").value,graduation_cohort:$("p-cohort").value?Number($("p-cohort").value):null,payment_plan:$("p-plan").value,is_active:true,updated_at:new Date().toISOString()};if(!data.full_name)throw new Error("이름을 입력해 주세요.");const q=p?await supabase.from("organization_people").update(data).eq("organization_id",selectedOrg.id).eq("id",p.id):await supabase.from("organization_people").insert(data);if(q.error)throw q.error;toast(p?"회원 정보 수정 완료":"회원 등록 완료");await renderPeople();}catch(err){moduleMsg(err.message);}finally{setBusy(b,false);}});
  (registrationPanel||root).append(f);
 }
 const search=el("input");search.className="module-search";search.type="search";search.placeholder="이름 또는 전화번호 검색";search.setAttribute("aria-label","회원 이름 또는 전화번호 검색");const host=el("div");const matchCount=el("strong");matchCount.style.cssText="display:block;margin-top:6px;font-size:16px";matchCount.setAttribute("role","status");root.append(search,matchCount);
 const tools=el("div",null,"module-tools");
 const memberHeaders=["졸업기수","이름","전화번호","회원등급","회비방식"];
 const memberRows=people.map(p=>[p.graduation_cohort??"",p.full_name,p.phone||"",p.member_grade,p.payment_plan,
  p.linked_user_id?accountNickname(p.linked_user_id,""):""]);
 const memberExportHeaders=[...memberHeaders,"별명"];
 tools.append(excelDownloadButton("회원 명단 엑셀 다운로드",()=>downloadExcel("모모_회원명단.xlsx",memberExportHeaders,memberRows)),
  act(memberTerms("회원 명단 CSV 다운로드"),"button-ghost",()=>downloadCsv("모모_회원명단.csv",memberExportHeaders,memberRows)));
 if(registrationPanel){
  const register=act(memberTerms("회원 등록"),"button-primary",()=>{
   registrationPanel.hidden=!registrationPanel.hidden;
   register.setAttribute("aria-expanded",String(!registrationPanel.hidden));
  });
  register.setAttribute("aria-controls",registrationPanel.id);
  register.setAttribute("aria-expanded","false");
  tools.prepend(register);
  const importTools=el("div",null,"module-tools");
  const fileInput=el("input");fileInput.type="file";fileInput.accept=".xlsx,.csv,text/csv";fileInput.hidden=true;
  const pick=act(memberTerms("회원 파일 올리기"),"button-ghost",()=>fileInput.click());
  const preview=el("section",null,"custom-record-card");
  preview.hidden=true;
  importTools.append(
   excelDownloadButton("회원 등록 엑셀 양식",()=>downloadExcel("모모_회원등록양식.xlsx",memberHeaders,[])),
   act(memberTerms("회원 등록 CSV 양식"),"button-ghost",()=>downloadCsv("모모_회원등록양식.csv",memberHeaders,[])),
   pick,fileInput
  );
  registrationPanel.append(el("h3","파일로 일괄 등록"),
   el("p","엑셀(.xlsx) 또는 CSV 파일을 올리세요. 엑셀에서 전화번호는 0으로 시작하는 번호가 유지되도록 텍스트로 입력해 주세요.","muted"),
   importTools,preview);
  fileInput.addEventListener("change",async()=>{
   const file=fileInput.files?.[0];if(!file)return;
   const organizationId=selectedOrg.id;
   preview.hidden=true;
   preview.replaceChildren();
   setBusy(pick,true,"파일 확인 중…");
   try{
    const {rows,firstRow}= /\.xlsx$/i.test(file.name)
     ?await readExcelRows(file)
     :{rows:parseCsv((await readTextFile(file)).replace(/^\uFEFF/,"")),firstRow:1};
    if(rows.length<2)throw new Error("제목 행 아래에 회원 정보가 있는 파일을 선택해 주세요.");
    const allPeople=await supabase.from("momo_directory").select("full_name,phone").eq("organization_id",organizationId);
    if(allPeople.error)throw allPeople.error;
    if(selectedOrg?.id!==organizationId||!root.contains(preview))return;
    const {valid,errors}=prepareMemberImport(rows,allPeople,organizationId,firstRow);
    if(!valid.length&&!errors.length)throw new Error("등록할 회원 정보가 없습니다.");
    if(valid.length>500)throw new Error("한 번에 최대 500명까지 등록할 수 있습니다. 파일을 나누어 다시 선택해 주세요.");
    preview.append(el("h3",memberTerms("회원 등록 미리보기")),el("p","등록 가능 "+valid.length+"명 · 제외 "+errors.length+"명"));
    if(valid.length){
     const names=el("ol");
     for(const person of valid.slice(0,20))names.append(el("li",person.full_name));
     preview.append(names);
     if(valid.length>20)preview.append(el("p","처음 20명의 이름을 표시했습니다.","muted"));
    }
    if(errors.length){
     const excluded=el("details");
     const reasons=el("ul");
     for(const error of errors)reasons.append(el("li",error));
     excluded.append(el("summary","제외 사유 보기"),reasons);
     preview.append(excluded);
    }
    const cancel=act("취소","button-ghost",()=>{preview.hidden=true;preview.replaceChildren();});
    const save=act(valid.length+"명 등록","button-primary",async()=>{
     if(selectedOrg?.id!==organizationId||!canManageOrg(selectedOrg))return;
     setBusy(save,true,"등록 중…");
     pick.disabled=true;
     cancel.disabled=true;
     try{
      const q=await supabase.from("organization_people").insert(valid);
      if(q.error)throw q.error;
      toast(valid.length+"명 회원 등록 완료");
      await renderPeople();
     }catch(err){moduleMsg("회원 등록 실패: "+err.message);}
     finally{setBusy(save,false);pick.disabled=false;cancel.disabled=false;}
    });
    const actions=el("div",null,"module-tools");
    actions.append(cancel);
    if(valid.length)actions.append(save);
    preview.append(actions);
    preview.hidden=false;
   }catch(err){moduleMsg("회원 가져오기 실패: "+err.message);}
   finally{setBusy(pick,false);fileInput.value="";}
  });
 }
 compactFileActions(tools,"명단 다운로드");
 root.append(tools);
 if(registrationPanel)root.append(registrationPanel);
 root.append(host);
 const paint=()=>{
  const term=search.value.trim().toLowerCase();
  const phoneTerm=term.replace(/[\s.()-]/g,"");
  const searchByPhone=/^\d+$/.test(phoneTerm);
  const matches=people.filter(person=>{
   const phone=person.phone||"";
   return (rosterName(person)+" "+person.full_name+" "+phone).toLowerCase().includes(term)
     || (searchByPhone && phone.replace(/[\s.()-]/g,"").includes(phoneTerm));
  });
  matchCount.textContent=(term?"검색 결과 "+matches.length+"명 / ":"")+"전체 "+people.length+"명";
  if(!matches.length){
   host.replaceChildren(el("p",term?"검색 결과가 없습니다.":"등록된 회원이 없습니다.","muted"));
   return;
  }
  const canEdit=canOperate("members","update");
  const headers=["기수","이름","전화번호",memberTerms("회원등급"),"회비 방식"];
  if(canEdit)headers.push("관리");
  const rows=matches.map(person=>{
   const cells=[
    person.graduation_cohort?person.graduation_cohort+"회":"-",
    rosterName(person),
    person.phone||"-",
    person.member_grade,
    person.payment_plan==="annual"?"연납":person.payment_plan==="monthly"?"월납":"제외"
   ];
   if(canEdit){
    const actions=el("div",null,"module-actions");
    actions.append(act("수정","button-ghost",()=>renderPeople(person.id)));
    actions.append(act("비활성","button-danger",async()=>{
     if(!confirm(person.full_name+" 회원을 비활성화할까요?"))return;
     const result=await supabase.from("organization_people").update({is_active:false,updated_at:new Date().toISOString()}).eq("organization_id",selectedOrg.id).eq("id",person.id);
     if(result.error)moduleMsg(result.error.message);
     else{toast(memberTerms("회원이 비활성화되었습니다."));renderPeople();}
    }));
    cells.push(actions);
   }
   return cells;
  });
  const table=makeTable(headers,rows);
  table.classList.add("member-list");
  for(const row of table.querySelectorAll("tbody tr")){
   Array.from(row.cells).forEach((cell,index)=>{cell.dataset.memberLabel=headers[index];});
  }
  host.replaceChildren(table);
 };
 search.addEventListener("input",paint);paint();
}
async function sendOrganizationEventNotification(type,title,body,targetId=null) {
 if(!selectedOrg || !canManageOrg(selectedOrg)) return;
 try {
  const {data,error}=await supabase.functions.invoke("momo-join-by-link",{body:{
   action:"notify_event",organization_id:selectedOrg.id,notification_type:type,title,message:body,target_id:targetId
  }});
  if(error) throw error;
  if(data?.error) throw new Error(data.error);
  if(Number(data?.sent||0)>0) {
   toast("회원 "+data.sent+"명에게 알림을 전달했습니다.");
  } else {
   toast(memberTerms("내용은 저장됐지만 알림을 받을 회원이 없습니다. 회원 상태와 알림 설정을 확인해 주세요."));
  }
 } catch(error) {
  console.warn("관리자 이벤트 알림 전달 실패:",error);
  toast("내용은 저장됐지만 알림 전송에 실패했습니다. 관리자에게 문의해 주세요.");
 }
}
function attendanceChanges(inputs,stored){
 return inputs.filter(({person,checkbox})=>person.is_active&&(!stored.has(person.id)||stored.get(person.id)!==checkbox.checked));
}
function matchFinanceSnapshot(query,orgId,row){
 let scoped=query.eq("organization_id",orgId).eq("id",row.id);
 for(const key of ["transaction_date","transaction_type","category","amount","description","receipt_path"]){
  scoped=row[key]==null?scoped.is(key,null):scoped.eq(key,row[key]);
 }
 return scoped.select("id").maybeSingle();
}
async function discardReceipt(path){
 try{
  const {error}=await supabase.storage.from("momo-receipts").remove([path]);
  if(error)throw error;
 }catch(error){console.warn("증빙 파일 정리 실패",error.message);return false;}
 return true;
}
async function renderDues(){
 const root=$("module-content");
 root.replaceChildren();
 const organizationId=selectedOrg.id;
 const [directory,access]=await Promise.all([peopleList(),visibilityRpc("momo_scope",organizationId)]);
 if(selectedOrg?.id!==organizationId||activeModule!=="dues")return;
 const people=access.dues?directory:directory.filter(p=>p.linked_user_id===currentUserId);
 if(!access.dues){
  const snapshot=await visibilityRpc("momo_totals",organizationId);
  if(selectedOrg?.id!==organizationId||activeModule!=="dues")return;
  root.append(el("p",summaryForMembers(snapshot,"dues"),"attendance-summary"));
  if(people.length!==1){root.append(el("p","내 회비를 보려면 관리자에게 회원 계정 연결을 확인해 주세요."));return;}
  root.append(el("strong","내 회비 납부 내역"));
 }
 const canSave=canManageOrg(selectedOrg);
 const yearField=makeField("납부 연도","dues-year","number",new Date().getFullYear());
 const yearInput=yearField.querySelector("input");
 yearInput.min="1";
 yearInput.max="9999";
 yearInput.required=true;
 const status=el("p",null,"muted");
 status.setAttribute("role","status");
 const host=el("div");
 root.append(yearField,status,host);
 let requestNumber=0;
 let displayedYear=Number(yearInput.value);
 let pendingChanges=new Map();
 let currentPlan="annual";

 async function load(){
  const year=yearInput.valueAsNumber;
  if(!yearInput.checkValidity()||!Number.isInteger(year)){
   status.textContent="올바른 납부 연도를 입력해 주세요.";
   return;
  }
  const request=++requestNumber;
  pendingChanges=new Map();
  status.textContent=year+"년 회비 현황을 불러오는 중…";
  host.replaceChildren();
  const result=await loadPagedRows(()=>supabase.from("organization_dues")
   .select("person_id,payment_plan,annual_paid,monthly_paid")
   .eq("organization_id",organizationId).eq("dues_year",year).order("person_id"))
   .then(data=>({data}),error=>({error}));
  if(request!==requestNumber||selectedOrg?.id!==organizationId)return;
  if(result.error){status.textContent=readMessage(result.error,navigator.onLine);host.append(act("다시 불러오기","button-primary",load));return;}
  displayedYear=year;
  const stored=new Map((result.data||[]).map(row=>[row.person_id,row]));
  const members=people.map(person=>({
   
   person,
   dues:stored.get(person.id)||{payment_plan:person.payment_plan||"annual",annual_paid:false,monthly_paid:{}},
   controls:[]
  }));
  const actions=el("div",null,"module-tools");
  const save=act("납부 현황 저장","button-primary",async()=>{
   if(save.disabled||!canSave||!pendingChanges.size||selectedOrg?.id!==organizationId||request!==requestNumber)return;
   if(yearInput.valueAsNumber!==year){moduleMsg("표시된 납부 연도를 확인해 주세요.");return;}
   let committed=false;
   setBusy(save,true,"저장 중…");
   yearInput.disabled=true;
   for(const member of members)for(const input of member.controls)input.disabled=true;
   status.textContent="변경한 회비 내역을 저장하고 있습니다…";
   try{
    const updatedAt=new Date().toISOString();
    const records=[...pendingChanges.values()].map(record=>({
     ...record,organization_id:organizationId,dues_year:year,updated_by:currentUserId,updated_at:updatedAt
    }));
    const q=await supabase.from("organization_dues").upsert(records,{onConflict:"organization_id,person_id,dues_year"});
    if(q.error)throw q.error;
    committed=true;
    pendingChanges.clear();
    await sendOrganizationEventNotification("dues","회비 납부 현황 변경",year+"년 회비 납부 현황이 업데이트되었습니다.");
    if(selectedOrg?.id!==organizationId||activeModule!=="dues"||!host.isConnected)return;
    await load();
    if(displayedYear===year && !pendingChanges.size && status.textContent===year+"년 회비 현황"){
     status.textContent=records.length+"명의 납부 내역을 저장했습니다.";
    }
   }catch(error){
    status.textContent=committed?"저장은 완료됐습니다. 회비 화면을 다시 열어 확인해 주세요.":"저장하지 못했습니다. 변경 내용을 확인하고 다시 시도해 주세요.";
    moduleMsg(error.message);
   }finally{
    yearInput.disabled=false;
    setBusy(save,false);
    save.disabled=!pendingChanges.size;
    for(const member of members)for(const input of member.controls)input.disabled=!canSave;
   }
  });
  save.disabled=true;
  const groups=new Map([
   ["annual",{title:"연납 회원",list:el("ul",null,"dues-member-list dues-annual-list")}],
   ["monthly",{title:"월납 확인",list:el("ul",null,"dues-member-list dues-monthly-list")}],
   ["exempt",{title:"회비 제외",list:el("ul",null,"dues-member-list dues-exempt-list")}]
  ]);
  const duesNames=new WeakMap();
  const duesSearch=makeListSearch("회비 명단에서 이름 검색","명","저장 시 다른 회원의 변경 사항도 포함됩니다");
  for(const member of members){
   const {person,dues,controls}=member;
   const payment=el("div",null,"dues-controls");
   const annual=dues.payment_plan==="annual";
   const monthly=dues.payment_plan==="monthly";
   const makeCheck=(label,checked)=>{
    const input=el("input");
    input.type="checkbox";
    input.checked=checked;
    input.disabled=!canSave;
    const item=el("label",label);
    item.prepend(input);
    controls.push(input);
    payment.append(item);
    input.addEventListener("change",()=>{
     const before=dues.monthly_paid||{};
     const monthlyPaid={...before};
     if(monthly)controls.forEach((control,index)=>{monthlyPaid[String(index+1)]=control.checked;});
     const annualPaid=annual?controls[0].checked:!!dues.annual_paid;
     const changed=annual?annualPaid!==!!dues.annual_paid:controls.some((control,index)=>control.checked!==!!before[String(index+1)]);
     if(changed)pendingChanges.set(person.id,{person_id:person.id,payment_plan:dues.payment_plan,annual_paid:annualPaid,monthly_paid:monthlyPaid});
     else pendingChanges.delete(person.id);
     save.disabled=!pendingChanges.size;
     status.textContent=pendingChanges.size?pendingChanges.size+"명의 변경 내용이 저장되지 않았습니다.":year+"년 회비 현황";
    });
   };
   if(annual)makeCheck("완납",!!dues.annual_paid);
   else if(monthly){
    for(let month=1;month<=12;month++)makeCheck(month+"월",!!dues.monthly_paid?.[String(month)]);
   }
   const row=el("li",null,"dues-member-row");
   row.append(el("strong",rosterName(person)));
   if(annual||monthly)row.append(payment);
   duesNames.set(row,rosterName(person));
   groups.get(annual?"annual":monthly?"monthly":"exempt").list.append(row);
  }
  const navigation=el("div",null,"dues-view-switch");
  navigation.setAttribute("role","group");
  navigation.setAttribute("aria-label","납부 방식별 보기");
  const panel=el("section");
  const viewButtons=new Map();
  function showPlan(plan){
   currentPlan=plan;
   const group=groups.get(plan);
   for(const [key,button] of viewButtons)button.setAttribute("aria-pressed",String(key===plan));
   duesSearch.set(Array.from(group.list.children,row=>[row,duesNames.get(row)]));
   panel.setAttribute("aria-label",group.title);
   panel.replaceChildren(group.list.children.length?group.list:el("p",memberTerms("해당하는 회원이 없습니다."),"muted"));
  }
  for(const [plan,group] of groups){
   const button=act(group.title+" "+group.list.children.length+"명","button-ghost",()=>showPlan(plan));
   viewButtons.set(plan,button);
   navigation.append(button);
  }
  showPlan(currentPlan);
  const exportRows=members.map(({person,dues})=>[
   rosterName(person),dues.payment_plan==="annual"?"연납":dues.payment_plan==="monthly"?"월납":"회비 제외",
   dues.payment_plan==="annual"?(dues.annual_paid?"완납":"미납"):"",
   ...Array.from({length:12},(_,i)=>dues.payment_plan==="monthly"?(dues.monthly_paid?.[String(i+1)]?"완납":"미납"):"")
  ]);
  if(canSave)actions.append(save);
  const duesHeaders=["회원","납부방식","연납 완납",...Array.from({length:12},(_,i)=>(i+1)+"월")];
  const duesFilename="모모_회비납부현황_"+year;
  actions.append(
   excelDownloadButton("회비 현황 엑셀 다운로드",()=>{
    if(pendingChanges.size)throw new Error("변경한 납부 현황을 먼저 저장해 주세요.");
    return downloadExcel(duesFilename+".xlsx",duesHeaders,exportRows);
   }),
   act("회비 납부 현황 CSV 다운로드","button-ghost",()=>{if(pendingChanges.size)return moduleMsg("변경한 납부 현황을 먼저 저장해 주세요.");downloadCsv(duesFilename+".csv",duesHeaders,exportRows);})
  );
  compactFileActions(actions,"회비 다운로드");
  const totals=el("div");
  totals.style.cssText="background:#eef5ff;color:#183453;font-weight:700;padding:10px 12px;border-radius:12px;margin:6px 0";
  totals.setAttribute("role","status");
  const refreshTotals=()=>{totals.textContent=annualDuesStats(members)+(pendingChanges.size?" · 저장 전":"");};
  panel.addEventListener("change",refreshTotals);
  refreshTotals();
  if(!access.dues){
   const m=members[0];
   host.append(el("p",year+"년 · "+(m.dues.payment_plan==="monthly"?"월납 확인 월 "+(Array.from({length:12},(_,i)=>i+1).filter(i=>m.dues.monthly_paid?.[i]).map(i=>i+"월").join(", ")||"없음"):m.dues.payment_plan==="annual"?(m.dues.annual_paid?"연납 완납":"연납 확인 전"):"회비 제외")));
   status.textContent="";return;
  }
  host.append(totals,navigation,actions,duesSearch.box,panel);
  status.textContent=year+"년 회비 현황";
 }
 yearInput.addEventListener("change",()=>{
  if(!yearInput.checkValidity()||!Number.isInteger(yearInput.valueAsNumber)){yearInput.value=String(displayedYear);moduleMsg("납부 연도는 1~9999 사이의 정수로 입력해 주세요.");return;}
  if(yearInput.valueAsNumber===displayedYear&&host.childElementCount)return;
  if(pendingChanges.size&&!confirm("저장하지 않은 변경 내용이 있습니다. 다른 연도를 볼까요?")){
   yearInput.value=String(displayedYear);
   return;
  }
  load().catch(error=>moduleMsg(error.message));
 });
 await load();
}
function escapeReportText(value){
 return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}


function loadFinanceTransactions(organizationId){
 return loadPagedRows(()=>supabase.from("finance_transactions")
  .select("id,transaction_date,transaction_type,category,amount,description,receipt_path")
  .eq("organization_id",organizationId).order("transaction_date",{ascending:false}).order("id"));
}




function financeReference(org,openEntry){
 const viewer=currentUserId,panel=el("details",null,"finance-secondary"),body=el("div");
 const valid=()=>panel.open&&panel.isConnected&&selectedOrg?.id===org.id&&currentUserId===viewer&&activeModule==="finance"&&canManageOrg(selectedOrg);
 const month=makeField("참고 집계 월","finance-reference-month","month",localToday().slice(0,7));
 const input=month.querySelector("input");
 const reload=act("다시 조회","button-ghost",refresh);
 panel.append(el("summary","회비·행사비·헌금 월별 대조"),el("p","참고 집계는 장부 잔액에 더하지 않습니다. 불러온 거래는 실제 입출금을 확인한 뒤 저장하세요.","muted"),month,reload,body);
 let version=0;
 async function refresh(){
  const request=++version;
  try{
  if(!valid())return;
  const period=input.value;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)){body.replaceChildren(el("p","조회 월을 선택해 주세요."));return;}
  const current=()=>request===version&&valid()&&input.value===period;
  const [year,m]=period.split("-").map(Number);
  const end=period+"-"+new Date(Date.UTC(year,m,0)).getUTCDate();
  const read=(table,cols,order,where=q=>q)=>loadPagedRows(()=>where(supabase.from(table).select(cols).eq("organization_id",org.id)).order(order));
  const byMonth=key=>q=>q.gte(key,period+"-01").lte(key,end);
  body.replaceChildren(el("p","장부를 확인하고 있습니다…"));
  const rows=await read("finance_transactions","transaction_type,transaction_date,amount","id",byMonth("transaction_date"));
  if(!current())return;
  body.replaceChildren(el("p",period+" 장부 · 수입 "+money(sumWon(rows.filter(r=>r.transaction_type==="income")))+" · 지출 "+money(sumWon(rows.filter(r=>r.transaction_type==="expense"))),"attendance-summary"));
  const section=async(key,title,run)=>{
   if(!workspaceHas(key))return;
   const box=el("section",null,"custom-record-card");
   box.append(el("h3",title),el("p","조회 중…"));body.append(box);
   try{
    const paint=await run();
    if(!current())return;
    box.replaceChildren(el("h3",title));paint(box);
   }catch{if(current())box.replaceChildren(el("h3",title),el("p","집계를 확인할 수 없습니다. 다시 조회해 주세요."));}
  };
  function draft(box,label,category,type,date,amount,description){
   if(!canOperate("finance","create"))return;
   const similar=amount&&rows.some(x=>x.transaction_date===date&&x.transaction_type===type&&Number(x.amount)===amount);
   if(similar)box.append(el("p","같은 날짜·구분·금액의 장부 거래가 있습니다.","muted"));
   box.append(act(label,"button-ghost",()=>{
    if(!current()||!canOperate("finance","create"))return;
    openEntry(null,null,{category,type,date,amount,description}).catch(e=>moduleMsg(e.message));
   }));
  }
  await Promise.all([
   section("dues","회비 납부 현황",async()=>{
    const [people,dues]=await Promise.all([
     read("organization_people","id,payment_plan","id",q=>q.eq("is_active",true)),
     read("organization_dues","person_id,payment_plan,annual_paid,monthly_paid","person_id",q=>q.eq("dues_year",year))
    ]);
    const d=duesSnapshot(people,dues,m);
    return box=>{
     box.append(el("p",year+"년 연납 완납 "+d.annualPaid+"/"+d.annual+"명 · "+m+"월 월납 납부 "+d.monthlyPaid+"/"+d.monthly+"명"),el("p","현재 활동 회원 기준 · 회비 금액과 실제 입금일은 직접 입력하세요.","muted"));
     draft(box,"회비 수입 입력","회비","income","",null,period+" 회비");
    };
   }),
   section("event_expenses","행사비 · 행사일 기준",async()=>{
    const events=await read("organization_event_expenses","id,title,event_date,total_amount","id",byMonth("event_date"));
    const shares=[];
    for(let i=0;i<events.length;i+=50){
     if(!current())return ()=>{};
     const ids=events.slice(i,i+50).map(e=>e.id);
     shares.push(...await loadPagedRows(()=>supabase.from("organization_event_expense_shares").select("expense_id,amount,paid").eq("organization_id",org.id).in("expense_id",ids).order("expense_id").order("participant_order")));
    }
    const list=eventSnapshot(events,shares).sort((a,b)=>b.event_date.localeCompare(a.event_date));
    return box=>{
     const total=sumWon(list,"cost"),complete=list.every(e=>e.paid!==null),paid=complete?sumWon(list,"paid"):null;
     box.append(el("p",list.length+"건 · 총비용 "+money(total)),el("p",complete?"분담금 납부 "+money(paid)+" · 남은 금액 "+money(total-paid):"일부 분담금 내역을 확인할 수 없습니다."));
     for(const e of list){
      const line=el("details");line.append(el("summary",e.event_date+" · "+e.title+" · "+money(e.cost)));
      line.append(el("p",e.paid==null?"납부액 확인 필요":"분담금 납부 "+money(e.paid)));
      draft(line,"행사비 지출 불러오기","행사비","expense",e.event_date,e.cost,e.title);
      box.append(line);
     }
    };
   }),
   section("offerings","헌금 · 납입일 기준",async()=>{
    const records=await read("religious_offering_records","offering_date,amount","id",byMonth("offering_date"));
    const daily=new Map();
    for(const row of records){const k=row.offering_date;if(!daily.has(k))daily.set(k,[]);daily.get(k).push(row);}
    return box=>{
     box.append(el("p","조회 가능한 헌금 합계 "+money(sumWon(records))),el("p","장부에 저장하면 재정 열람자에게 날짜와 합계가 공개됩니다. 이름과 메모는 가져오지 않습니다.","muted"));
     for(const date of [...daily.keys()].sort().reverse()){
      const amount=sumWon(daily.get(date));
      const line=el("details");line.append(el("summary",date+" · "+money(amount)));
      draft(line,"일별 헌금 수입 불러오기","헌금","income",date,amount,"일별 헌금 합계");
      box.append(line);
     }
    };
   })
  ]);
  }catch{if(request===version&&valid())body.replaceChildren(el("p","장부 조회 실패 · 다시 조회해 주세요."));}
 }
 panel.ontoggle=()=>{if(panel.open)refresh();else{version++;body.replaceChildren();}};
 input.onchange=refresh;
 return panel;
}
async function renderFinance(selectedPeriod={},entry=null){
 const viewer=currentUserId,frame=Symbol();
 const wrapper=$("module-dialog");
 wrapper.financeFrame=frame;
 const active=()=>wrapper.open&&wrapper.financeFrame===frame&&activeModule==="finance"&&viewer===currentUserId&&selectedOrg?.id===organization.id;
 const root=$("module-content");
 const organization=selectedOrg;
 const today=localToday();
 root.replaceChildren();
 const access=await visibilityRpc("momo_scope",organization.id);
 if(!active())return;
 if(!access.finance){
  const snapshot=await visibilityRpc("momo_totals",organization.id);
  if(!active())return;
  const info=el("section",null,"finance-current-balance");
  info.style.whiteSpace="pre-line";
  info.textContent=summaryForMembers(snapshot,"finance")+(snapshot.finance?"\n올해 수입 "+money(snapshot.finance.year_income)+" · 지출 "+money(snapshot.finance.year_expense):"");
  root.append(info,el("p","거래 상세와 증빙은 공개되지 않습니다.","muted"));return;
 }
 const [items,openingResult]=await Promise.all([
  loadFinanceTransactions(organization.id),
  supabase.from("finance_opening_balances").select("effective_date,amount")
   .eq("organization_id",organization.id).lte("effective_date",today)
   .order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false})
   .limit(1).maybeSingle()
 ]);
 if(!active())return;
 const opening=openingResult.data;
 const balance=el("section",null,"finance-current-balance");
 balance.setAttribute("aria-label","현재 잔액");
 balance.append(el("span","현재 잔액"),el("strong",openingResult.error?"조회할 수 없음":money(calculateFinanceBalance(opening,items,today))));
 if(!openingResult.error){
  balance.append(el("small",opening?"기준 잔액 "+money(opening.amount)+" · "+opening.effective_date:"등록된 거래 기준"));
 }
 root.append(balance);
 const filter=el("div",null,"finance-filter");
 filter.append(makeField("시작일","finance-from","date",selectedPeriod.from||""),makeField("종료일","finance-to","date",selectedPeriod.to||""));
 const apply=act("기간 조회","button-primary",()=>{const from=$("finance-from").value,to=$("finance-to").value;if(from&&to&&from>to)return moduleMsg("시작일은 종료일보다 늦을 수 없습니다.");moduleMsg("");renderReport(from,to).catch(error=>moduleMsg(error.message));});
 filter.append(apply);
 const filterPanel=el("details",null,"finance-secondary");
 filterPanel.append(el("summary","기간 선택"),filter);
 let filtered=items;
 let activeType=selectedPeriod.type==="expense"?"expense":"income";
 const summary=el("div",null,"finance-summary");
 const tableHost=el("div");
 const actionHost=el("div",null,"module-tools");
 const exportPanel=el("details",null,"finance-secondary");
 exportPanel.append(el("summary","다운로드·인쇄"),actionHost);
 root.append(summary);
 if(canOperate("finance","create")){
  root.append(act("＋ 새 거래 등록","button-primary",()=>openFinanceEntry().catch(error=>moduleMsg(error.message))));
 }
 if(canManageOrg(organization)&&["dues","event_expenses","offerings"].some(workspaceHas))root.append(financeReference(organization,openFinanceEntry));
 async function openFinanceEntry(p,replaceDialog=null,draft=null){
  if(!canOperate("finance",p?"update":"create")||root.querySelector(".finance-entry-dialog[open]:not(.finance-transaction-dialog)"))return;
  const dialog=el("dialog",null,"dialog finance-entry-dialog");
  const title=el("h2",p?"거래 수정":draft?.assistant?"거래 초안 확인":"새 거래 등록");
  title.id="finance-entry-title";
  dialog.setAttribute("aria-labelledby",title.id);
  const close=act("닫기","button-ghost",()=>closeModuleDialog(dialog));
  const heading=el("div",null,"dialog-head");
  heading.append(title,close);
  const message=el("p",null,"message");
  message.setAttribute("role","status");
  const f=makeForm("finance-form",p?"변경사항 저장":"거래 등록");
  dialog.append(heading,message,f);
  dialog.addEventListener("close",()=>dialog.remove());
  root.append(dialog);
  if(draft?.assistant){
   dialog.classList.add("assistant-transaction");
   fillReview(f,draft,organization.name,{makeField,makeMoneyField,makeSelect});
   f.querySelector('[type="submit"]').textContent="확인 후 등록";
  }else f.prepend(
   makeField("날짜","f-date","date",p?.transaction_date||localToday()),
   makeSelect("구분","f-type",[["income","수입"],["expense","지출"]],p?.transaction_type||"income"),
   makeField("항목","f-category","text",p?.category,"예: 회비, 행사비"),
   makeMoneyField("금액(원)","f-amount",p?.amount),
   makeField("내용 (선택)","f-desc","text",p?.description,"")
  );
  if(draft&&!draft.assistant){
   for(const [id,value] of Object.entries({"f-date":draft.date,"f-type":draft.type,"f-category":draft.category,"f-amount":draft.amount??"","f-desc":draft.description})){
    const node=f.querySelector("#"+id);node.value=value;node.dispatchEvent(new Event("input",{bubbles:true}));
   }
   message.textContent="입력 초안입니다. 실제 거래 날짜와 금액을 확인하세요.";
  }
  const receiptLabel=el("label","증빙 파일 (PDF/JPG/PNG/WEBP, 최대 10MB)");
  const receiptInput=el("input");receiptInput.type="file";receiptInput.accept="application/pdf,image/jpeg,image/png,image/webp";receiptLabel.append(receiptInput);f.insertBefore(receiptLabel,f.querySelector('[type="submit"]'));
  if(p?.receipt_path){
   const oldReceipt=await supabase.storage.from("momo-receipts").createSignedUrl(p.receipt_path,3600);
   if(!oldReceipt.error){const link=el("a","기존 증빙 보기");link.href=oldReceipt.data.signedUrl;link.target="_blank";link.rel="noopener noreferrer";link.className="receipt-link";f.append(link);}
  }
  dialog.addEventListener("cancel",e=>{if(close.disabled)e.preventDefault();});
  f.addEventListener("submit",async e=>{
   e.preventDefault();
   if(selectedOrg?.id!==organization.id)return;
   const btn=f.querySelector('[type="submit"]');
   if(btn.disabled||!dialog.open)return;
   setBusy(btn,true,"저장 중…");
   close.disabled=true;
   message.textContent="";
   let uploadedPath=null,writeStarted=false,committed=false;
   try{
    const data={organization_id:organization.id,transaction_date:$("f-date").value,transaction_type:$("f-type").value,category:$("f-category").value.trim(),amount:Number($("f-amount").value),description:$("f-desc").value.trim()||null,...(p?{}:{created_by:currentUserId}),receipt_path:p?.receipt_path||null};
    if(!data.transaction_date||!data.category||!Number.isSafeInteger(data.amount)||data.amount<=0)throw new Error("날짜와 항목을 확인하고 금액을 1원 이상의 정수로 입력해 주세요.");
    const file=receiptInput.files?.[0];
    const maySave=()=>active()&&dialog.open&&workspaceHas("finance")&&canOperate("finance",p?"update":"create");
    if(!maySave())throw new Error("모임과 거래 등록 권한을 다시 확인해 주세요.");
    if(draft?.assistant&&!confirm(confirmTransactionText(organization.name,data,file)))return;
    if(!p){
     const check=await supabase.from("finance_transactions").select("id").eq("organization_id",organization.id).eq("transaction_date",data.transaction_date).eq("transaction_type",data.transaction_type).eq("amount",data.amount).limit(1);
     if(check.error)throw new Error("중복 거래를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
     if(!dialog.open||selectedOrg?.id!==organization.id)return;
     if(check.data?.length&&!confirm("같은 날짜·구분·금액의 거래가 이미 있습니다. 별도 거래로 추가할까요?"))return;
     if(draft?.category==="헌금"&&!confirm("재정 장부 열람자가 이 거래의 날짜·금액·내용을 볼 수 있습니다. 저장할까요?"))return;
    }
    if(!maySave())throw new Error("화면이 변경되어 저장을 취소했습니다.");
    if(file){
     if(!["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw new Error("PDF/JPG/PNG/WEBP 형식의 10MB 이하 파일만 첨부할 수 있습니다.");
     const ext=file.type==="application/pdf"?"pdf":file.type==="image/jpeg"?"jpg":file.type.split("/")[1];
     uploadedPath=organization.id+"/"+crypto.randomUUID()+"."+ext;
     const up=await supabase.storage.from("momo-receipts").upload(uploadedPath,file,{upsert:false,contentType:file.type});
     if(up.error){uploadedPath=null;throw up.error;}
     data.receipt_path=uploadedPath;
    }
    if(!maySave())throw new Error("화면이 변경되어 저장을 취소했습니다.");
    writeStarted=true;
    const table=supabase.from("finance_transactions");
    const q=p?await matchFinanceSnapshot(table.update(data),organization.id,p):await table.insert(data);
    if(q.error){
     if(/^[0-9A-Z]{5}$/.test(q.error.code||"")&&q.error.code!=="40003"){
      writeStarted=false;
      throw new Error("거래를 저장하지 못했습니다. 입력 내용과 권한을 확인해 주세요.");
     }
     throw q.error;
    }
    if(p&&!q.data){writeStarted=false;throw new Error("거래가 변경되었거나 수정할 수 없습니다. 목록을 다시 열어 확인해 주세요.");}
    committed=true;
    const cleaned=!p?.receipt_path||!uploadedPath||await discardReceipt(p.receipt_path);
    if(selectedOrg?.id!==organization.id||!dialog.open)return;
    closeModuleDialog(dialog);
    toast(cleaned?"재정 거래 저장 완료":"저장 완료 · 이전 증빙 정리 실패");
    await renderFinance({from:$("finance-from").value,to:$("finance-to").value,type:data.transaction_type});
   }catch(e){
    if(uploadedPath&&!writeStarted&&!committed)await discardReceipt(uploadedPath);
    const warning=committed?"저장 완료 · 목록을 다시 열어 주세요.":writeStarted?"저장 결과를 확인하지 못했습니다. 재입력 전에 거래 목록을 확인해 주세요.":e.message;
    if(dialog.open)message.textContent=warning;else toast(warning);
   }finally{setBusy(btn,false);close.disabled=false;}
  });
  if(!openModuleDialog(dialog,replaceDialog))dialog.remove();
 }
 const shortcuts=el("div");
 shortcuts.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0";
 const ranges=financeRanges(today).map(([title,start,end])=>{
  const button=act(title,"button-ghost",()=>{
   $("finance-from").value=start;$("finance-to").value=end;
   filterPanel.open=false;
   apply.click();
  });
  button.style.cssText="padding:6px 2px;min-height:44px;font-size:15px";
  shortcuts.append(button);
  return {button,start,end};
 });
 root.append(shortcuts,filterPanel,tableHost,exportPanel);
 function openTransaction(transaction){
  if(root.querySelector(".finance-transaction-dialog[open]"))return;
  const dialog=el("dialog",null,"dialog finance-entry-dialog finance-transaction-dialog");
  const heading=el("div",null,"dialog-head");
  const title=el("h2",transaction.category);
  title.id="finance-transaction-title";
  dialog.setAttribute("aria-labelledby",title.id);
  const close=act("닫기","button-ghost",()=>closeModuleDialog(dialog));
  heading.append(title,close);
  const income=transaction.transaction_type==="income";
  dialog.append(heading,el("p",transaction.transaction_date+" · "+(income?"수입":"지출")+" · "+money(transaction.amount)));
  if(transaction.description)dialog.append(el("p",transaction.description));
  const receipt=el("div",null,"finance-transaction-receipt");
  const status=el("p",null,"muted");
  status.setAttribute("role","status");
  receipt.append(status);
  dialog.append(receipt);
  const actions=el("div",null,"module-tools");
  if(canOperate("finance","update")){
   actions.append(act("수정","button-ghost",()=>{
    openFinanceEntry(transaction,dialog).catch(error=>moduleMsg(error.message));
   }));
  }
  if(canOperate("finance","delete")){
   const remove=act("삭제","button-danger",async()=>{
    if(remove.disabled||selectedOrg?.id!==organization.id||!dialog.open)return;
    if(!confirm(transaction.transaction_date+" · "+(income?"수입":"지출")+" · "+transaction.category+" · "+money(transaction.amount)+"\n거래"+(transaction.receipt_path?"와 첨부 증빙을":"를")+" 삭제할까요?"))return;
    setBusy(remove,true,"삭제 중…");
    try{
     const q=await matchFinanceSnapshot(supabase.from("finance_transactions").delete(),organization.id,transaction);
     if(q.error)throw q.error;
     if(!q.data)throw new Error("거래가 변경되었거나 삭제할 수 없습니다. 목록을 다시 열어 주세요.");
     const cleaned=!transaction.receipt_path||await discardReceipt(transaction.receipt_path);
     if(selectedOrg?.id!==organization.id||!dialog.open)return;
     closeModuleDialog(dialog);
     toast(cleaned?"거래 삭제 완료":"거래 삭제 완료 · 증빙 정리 실패");
     await renderFinance({from:$("finance-from").value,to:$("finance-to").value,type:activeType}).catch(error=>moduleMsg(error.message));
    }catch(error){status.textContent=error.message;}
    finally{setBusy(remove,false);}
   });
   actions.append(remove);
  }
  if(actions.childElementCount)dialog.append(actions);
  dialog.addEventListener("close",()=>dialog.remove());
  root.append(dialog);
  if(!openModuleDialog(dialog)){dialog.remove();return;}
  if(!access.receipts||!transaction.receipt_path){
   status.textContent=access.receipts?"등록된 증빙서류가 없습니다.":"증빙파일은 비공개입니다.";
   return;
  }
  status.textContent="증빙서류를 불러오는 중…";
  supabase.storage.from("momo-receipts").createSignedUrl(transaction.receipt_path,3600).then(({data,error})=>{
   if(error||!data?.signedUrl){status.textContent="증빙서류를 열 수 없습니다.";return;}
   if(!dialog.open)return;
   const link=el("a","증빙서류 보기","button button-primary");
   link.href=data.signedUrl;
   link.target="_blank";
   link.rel="noopener noreferrer";
   receipt.replaceChildren(link);
  }).catch(()=>{status.textContent="증빙서류를 열 수 없습니다.";});
 }

 async function renderReport(from="",to=""){
  filtered=items.filter(p=>(!from||p.transaction_date>=from)&&(!to||p.transaction_date<=to));
  const inc=filtered.filter(x=>x.transaction_type==="income").reduce((s,x)=>s+Number(x.amount),0);
  const out=filtered.filter(x=>x.transaction_type==="expense").reduce((s,x)=>s+Number(x.amount),0);
  filterPanel.querySelector("summary").textContent="기간 변경 · "+((from||to)?(from||"처음")+" ~ "+(to||"마지막"):"전체 기간");
  for(const {button,start,end} of ranges){
   const selected=start===from&&end===to;
   button.setAttribute("aria-pressed",String(selected));
   button.style.background=selected?"#17243a":"#f3f6fa";
   button.style.color=selected?"white":"#243752";
  }
  summary.replaceChildren();
  [["총 수입",money(inc)],["총 지출",money(out)],["순수지",money(inc-out)]].forEach(a=>{const d=el("div");d.append(el("small",a[0]),el("strong",a[1]));summary.append(d);});
  const groups=[
   {key:"income",title:"수입",total:inc,rows:filtered.filter(row=>row.transaction_type==="income")},
   {key:"expense",title:"지출",total:out,rows:filtered.filter(row=>row.transaction_type==="expense")}
  ];
  const navigation=el("div",null,"finance-type-switch");
  navigation.setAttribute("role","group");
  navigation.setAttribute("aria-label","수입·지출 보기");
  const panel=el("section");
  const buttons=new Map();
  const transactionSearch=makeListSearch("항목·내용·금액 검색","건","합계와 다운로드는 조회 기간 기준입니다");
  function showType(group){
   activeType=group.key;
   panel.setAttribute("aria-label",group.title+" 거래 목록");
   for(const [key,button] of buttons)button.setAttribute("aria-pressed",String(key===activeType));
   if(!group.rows.length){
    transactionSearch.set([]);
    panel.replaceChildren(el("p","이 기간에 등록된 "+group.title+"이 없습니다.","muted"));
    return;
   }
   const list=el("ul",null,"finance-transaction-list");
   for(const transaction of group.rows){
    const row=el("li");
    const button=act(null,"finance-transaction-button",()=>openTransaction(transaction));
    const info=el("span",null,"finance-transaction-info");
    info.append(el("strong",transaction.category),el("small",transaction.transaction_date));
    button.append(info,el("span",money(transaction.amount),"finance-transaction-amount"));
    row.append(button);
    list.append(row);
   }
   transactionSearch.set(group.rows.map((t,i)=>[list.children[i],[t.category,t.description,t.transaction_date,t.amount,money(t.amount)].join(" ")]));
   panel.replaceChildren(list);
  }
  for(const group of groups){
   const button=act(null,"button-ghost",()=>showType(group));
   button.append(el("strong",group.title),el("span",group.rows.length+"건 · "+money(group.total)));
   buttons.set(group.key,button);
   navigation.append(button);
  }
  showType(groups.find(group=>group.key===activeType));
  tableHost.replaceChildren(navigation,transactionSearch.box,panel);
  const transactionHeaders=["날짜","구분","항목","금액","내용"];
  const transactionRows=filtered.map(p=>[p.transaction_date,p.transaction_type==="income"?"수입":"지출",p.category,Number(p.amount),p.description||""]);
  const rangeLabel=(from||to)?((from||"시작일 미지정")+" ~ "+(to||"종료일 미지정")):"전체 기간";
  actionHost.replaceChildren(
   excelDownloadButton("재정 거래 엑셀 다운로드",()=>downloadExcel(
    "모모_재정거래_"+(from||"시작")+"_"+(to||"종료")+".xlsx",
    transactionHeaders,transactionRows,{
     sheetName:"거래 내역",
     extraSheets:[{name:"기간 결산",rows:[["조회 기간",rangeLabel],["총 수입",inc],["총 지출",out],["순수지",inc-out]]}]
    }
   )),
   act("재정 거래 CSV 다운로드","button-ghost",()=>downloadCsv("모모_재정거래.csv",transactionHeaders,transactionRows)),
   act("기간별 결산 PDF 인쇄","button-primary",()=>{
    const win=window.open("","_blank");
    if(!win){moduleMsg("팝업이 차단되었습니다. 이 사이트의 팝업을 허용한 뒤 다시 시도해 주세요.");return;}
    const body=filtered.map(p=>"<tr><td>"+escapeReportText(p.transaction_date)+"</td><td>"+(p.transaction_type==="income"?"수입":"지출")+"</td><td>"+escapeReportText(p.category)+"</td><td class='num'>"+escapeReportText(money(p.amount))+"</td><td>"+escapeReportText(p.description||"")+"</td></tr>").join("");
    win.document.write("<!doctype html><html lang='ko'><meta charset='utf-8'><title>모모 재정 결산</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#202b3c}h1{margin:0 0 8px}p{color:#566174}.summary{display:flex;gap:28px;margin:24px 0;padding:16px;border:1px solid #ddd}.summary strong{display:block;font-size:20px;margin-top:6px}table{width:100%;border-collapse:collapse;margin-top:18px;font-size:12px}th,td{padding:9px;border:1px solid #ddd;text-align:left}.num{text-align:right}@media print{button{display:none}}</style><h1>"+escapeReportText(selectedOrg.name)+" 재정 결산</h1><p>조회 기간: "+escapeReportText(rangeLabel)+"</p><section class='summary'><div>총 수입<strong>"+escapeReportText(money(inc))+"</strong></div><div>총 지출<strong>"+escapeReportText(money(out))+"</strong></div><div>순수지<strong>"+escapeReportText(money(inc-out))+"</strong></div></section><table><thead><tr><th>날짜</th><th>구분</th><th>항목</th><th>금액</th><th>내용</th></tr></thead><tbody>"+body+"</tbody></table><p>모모 · 모두의 모임</p></html>");
    win.document.close();win.focus();setTimeout(()=>win.print(),350);
   })
  );
 }
 await renderReport(selectedPeriod.from,selectedPeriod.to);
 if(entry?.assistant&&active()&&workspaceHas("finance")&&canOperate("finance","create"))await openFinanceEntry(null,null,entry);
}
async function loadExcelLibrary(){
 try{return await import("https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs");}
 catch{throw new Error("엑셀 기능을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");}
}

function excelDownloadButton(label,download,onError=moduleMsg){
 const button=act(label,"button-ghost",async()=>{
  setBusy(button,true,"엑셀 만드는 중…");
  try{await download();}
  catch(error){onError(error.message);}
  finally{setBusy(button,false);}
 });
 return button;
}

async function downloadExcel(filename,headers,rows,{sheetName="명단",extraSheets=[]}={}){
 const excel=await loadExcelLibrary();
 const book=excel.utils.book_new();
 const sheet=excel.utils.aoa_to_sheet([headers,...rows]);
 excel.utils.book_append_sheet(book,sheet,sheetName);
 for(const {name,rows:sheetRows} of extraSheets){
  excel.utils.book_append_sheet(book,excel.utils.aoa_to_sheet(sheetRows),name);
 }
 excel.writeFile(book,filename);
}

async function readExcelRows(file){
 if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024){
  throw new Error("5MB 이하의 .xlsx 파일을 선택해 주세요.");
 }
 const excel=await loadExcelLibrary();
 const book=excel.read(await file.arrayBuffer(),{sheets:0,sheetRows:10002});
 const sheet=book.Sheets[book.SheetNames[0]];
 if(!sheet?.["!ref"])throw new Error("엑셀 첫 시트에 명단이 없습니다.");
 const range=excel.utils.decode_range(sheet["!fullref"]||sheet["!ref"]);
 if(range.e.r>10000||range.e.c>49)throw new Error("첫 시트는 제목행 외 10,000행, 최대 50열까지 읽을 수 있습니다.");
 const rows=excel.utils.sheet_to_json(sheet,{header:1,defval:"",blankrows:true,raw:false});
 return {rows,firstRow:range.s.r+1};
}

async function readAttendanceExcel(file,people,valueHeader){
 const {rows:[header,...rows],firstRow}=await readExcelRows(file);
 const clean=value=>String(value??"").trim();
 const columns=header.map(clean);
 const nameColumn=columns.findIndex(name=>name==="회원"||name==="이름");
 const idColumn=columns.indexOf("회원 ID");
 const valueColumn=columns.indexOf(valueHeader);
 const eventColumn=columns.indexOf("행사 ID");
 if((nameColumn<0&&idColumn<0)||valueColumn<0)throw new Error("첫 줄에 ‘이름’과 ‘"+valueHeader+"’ 열을 넣어 주세요.");

 const membersById=new Map(people.map(person=>[person.id,person]));
 const membersByName=new Map();
 for(const person of people){
  for(const name of new Set([clean(person.full_name),clean(rosterName(person))])){
   if(!membersByName.has(name))membersByName.set(name,[]);
   membersByName.get(name).push(person);
  }
 }
 const seen=new Set();
 const entries=[];
 for(const [index,row] of rows.entries()){
  if(!row.some(value=>clean(value)))continue;
  const line=firstRow+index+1;
  const id=clean(row[idColumn]);
  const name=clean(row[nameColumn]);
  const matches=membersByName.get(name)||[];
  const person=id?membersById.get(id):matches.length===1?matches[0]:null;
  if(!id&&matches.length>1)throw new Error(line+"행에 동명이인이 있습니다. 내려받은 양식의 회원 ID를 사용해 주세요.");
  if(!person)throw new Error(line+"행의 회원을 찾을 수 없습니다.");
  if(seen.has(person.id))throw new Error(line+"행의 회원이 파일에 여러 번 나옵니다.");
  seen.add(person.id);
  entries.push({person,value:clean(row[valueColumn]),eventId:clean(row[eventColumn]),line});
 }
 if(!entries.length)throw new Error("엑셀 파일에 회원 명단이 없습니다.");
 return entries;
}

function attendanceExcelUpload(label,onFile){
 const input=el("input");
 input.type="file";
 input.accept=".xlsx";
 input.hidden=true;
 const button=act(label,"button-ghost",()=>input.click());
 input.addEventListener("change",async()=>{
  const file=input.files[0];
  input.value="";
  if(!file||button.disabled)return;
  setBusy(button,true,"엑셀 읽는 중…");
  try{await onFile(file);}
  finally{setBusy(button,false);}
 });
 return [input,button];
}





function groupAttendanceTeams(records,people,teamFor){
 const members=new Map(people.map(person=>[person.id,person]));
 const teamsByEvent=new Map();
 for(const record of records){
  const person=members.get(record.person_id);
  const name=person?teamFor(person):"";
  if(!teamsByEvent.has(record.event_id))teamsByEvent.set(record.event_id,new Map());
  const teams=teamsByEvent.get(record.event_id);
  if(!teams.has(name))teams.set(name,[]);
  if(record.is_present)teams.get(name).push(person?rosterName(person):"이름 확인 불가");
 }
 for(const [eventId,teams] of teamsByEvent){
  const groups=[...teams].sort(([a],[b])=>a&&b?a.localeCompare(b,"ko"):Number(!a)-Number(!b));
  for(const [,names] of groups)names.sort((a,b)=>a.localeCompare(b,"ko"));
  teamsByEvent.set(eventId,groups);
 }
 return teamsByEvent;
}

function attendanceSummaryText(event,teams){
 const rate=Math.round(event.present/event.count*100);
 const lines=[
  event.title,
  "행사일 "+event.event_date,
  "참석 "+event.present+"명 · 불참 "+(event.count-event.present)+"명 · 출석률 "+rate+"%"
 ];
 if(teams?.length){
  lines.push("팀별 참석 인원 (현재 팀 배정)");
  for(const [team,names] of teams)lines.push((team||"팀 미지정")+" "+names.length+"명");
 }
 return lines.join("\n");
}

function openAttendanceSummary(event,teams,root){
 const {dialog,content}=attendanceDialog("출석 요약 공유","attendance-share-dialog");
 const field=el("textarea");
 field.value=attendanceSummaryText(event,teams);
 field.readOnly=true;
 field.rows=teams?.length?7:4;
 field.setAttribute("aria-label","공유할 출석 요약");
 const status=el("p",null,"message");
 status.setAttribute("role","status");
 const actions=el("div",null,"module-tools");
 actions.append(act("요약 복사","button-ghost",async()=>{
  try{
   await navigator.clipboard.writeText(field.value);
   status.textContent="복사했습니다. 카카오톡이나 밴드에 붙여넣으세요.";
  }catch{
   field.focus();
   field.select();
   status.textContent="선택된 내용을 길게 누르거나 키보드로 복사해 주세요.";
  }
 }));
 if(typeof navigator.share==="function"){
  actions.append(act("공유 앱 선택","button-primary",async()=>{
   try{await navigator.share({text:field.value});}
   catch(error){
    if(error.name!=="AbortError")status.textContent="공유 창을 열 수 없습니다. ‘요약 복사’를 이용해 주세요.";
   }
  }));
 }
 content.append(field,actions,status);
 root.append(dialog);
 if(!openModuleDialog(dialog))dialog.remove();
}

function attendanceDialog(titleText,className){
 const dialog=el("dialog",null,"dialog attendance-entry-dialog "+className);
 const title=el("h2",titleText);
 title.id=className+"-title";
 dialog.setAttribute("aria-labelledby",title.id);
 const heading=el("div",null,"dialog-head");
 const close=act("닫기","button-ghost",()=>closeModuleDialog(dialog));
 heading.append(title,close);
 const content=el("div");
 dialog.append(heading,content);
 dialog.addEventListener("close",()=>dialog.remove());
 return {dialog,content,close};
}

function workspaceHas(key){
 return !!$("module-grid").querySelector('[data-module-key="'+key+'"]');
}
function sameActivity(rows,date,title,ignoreId=null){
 const normalize=v=>String(v??"").trim().replace(/\s+/g," ").toLowerCase();
 return rows.some(r=>(ignoreId==null||r.id!==ignoreId)&&r.event_date===date&&normalize(r.title)===normalize(title));
}
function activityPicker(form,fields,sources){
 const orgId=selectedOrg?.id,viewer=currentUserId,module=activeModule;
 const definitions={
  schedule:["일정","organization_schedules","event_date","id,title,event_date,event_time,location,content"],
  attendance:["출석 행사","attendance_events","event_date","id,title,event_date"],
  meals:["식사 모임","meal_events","event_date","id,title,event_date"],
  duty_roster:["내 당번","organization_duties","duty_date","id,title,duty_date"]
 };
 const valid=()=>form.isConnected&&selectedOrg?.id===orgId&&currentUserId===viewer&&activeModule===module;
 const enabled=sources.filter(k=>definitions[k]&&workspaceHas(k));
 if(!enabled.length)return;
 const box=el("details"),head=el("summary",enabled.length===1?definitions[enabled[0]][0]+" 불러오기":"기존 행사 불러오기");
 head.style.cssText="padding:12px;background:#edf4fc;border-radius:10px;cursor:pointer;font-weight:700";
 const body=el("div"),status=el("p",null,"muted"),options=el("select"),query=el("input");
 status.setAttribute("role","status");
 query.type="search";query.placeholder="이름 또는 날짜 검색";query.setAttribute("aria-label",query.placeholder);
 query.addEventListener("keydown",e=>{if(e.key==="Enter")e.preventDefault();});
 options.setAttribute("aria-label","불러올 기록 선택");
 for(const input of [query,options])input.style.cssText="width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;font-size:16px";
 body.style.cssText="min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:6px";
 box.style.minWidth="0";
 const inputs=Object.entries(fields).map(([key,id])=>[key,form.querySelector("#"+id)]);
 const initial=new Map(inputs.map(([key,node])=>[key,node.value]));
 let records=[],version=0;
 function filter(){
  const term=query.value.trim().toLowerCase();
  const choices=records.filter(r=>r.label.toLowerCase().includes(term));
  options.replaceChildren(new Option(choices.length?"기록 선택 ("+choices.length+"건)":"해당 기록 없음",""),...choices.map(r=>new Option(r.label,r.id)));
  apply.disabled=true;
 }
 const apply=act("입력란에 적용","button-ghost",()=>{
  const row=records.find(r=>r.id===options.value);
  if(!valid()||!row||!workspaceHas(row.source)||form.querySelector('[type="submit"]').disabled)return;
  const changes=inputs.filter(([k,node])=>node.value!==row[k]&&row[k]!=null);
  if(changes.some(([k,node])=>node.maxLength>0&&row[k].length>node.maxLength)){status.textContent="입력 가능한 길이를 넘습니다. 직접 입력해 주세요.";return;}
  if(changes.some(([k,node])=>node.value&&node.value!==initial.get(k))&&!confirm("이미 입력한 항목을 선택한 기록으로 바꿀까요?"))return;
  for(const [k,node] of changes){node.value=row[k];node.dispatchEvent(new Event("input",{bubbles:true}));}
  box.open=false;head.textContent="다시 불러오기";
 });
 options.onchange=()=>{apply.disabled=!options.value;};
 query.oninput=filter;
 box.append(head,status,body);form.prepend(box);
 box.ontoggle=async()=>{
  const request=++version;
  if(!box.open||!valid())return;
  body.replaceChildren();status.textContent="기록을 불러오는 중…";
  const results=await Promise.allSettled(enabled.map(async key=>{
   const [label,table,date,columns]=definitions[key];
   const rows=await loadPagedRows(()=>{
    let q=supabase.from(table).select(columns).eq("organization_id",orgId);
    if(key==="duty_roster")q=q.eq("assignee_user_id",viewer).lte(date,localToday());
    return q.order(date,{ascending:false}).order("id");
   });
   return rows.map(r=>({source:key,id:key+":"+r.id,title:r.title,date:r[date],time:r.event_time?.slice(0,5)??"",place:r.location??"",description:r.content??"",label:r[date]+(r.event_time?" "+r.event_time.slice(0,5):"")+" · "+label+" · "+r.title}));
  }));
  if(!valid()||request!==version)return;
  records=results.flatMap(r=>r.status==="fulfilled"?r.value:[]).sort((x,y)=>y.date.localeCompare(x.date));
  const failed=results.flatMap((r,i)=>r.status==="rejected"?[definitions[enabled[i]][0]]:[]);
  status.textContent=failed.length?failed.join(", ")+" 조회 실패 · 접었다 열면 다시 시도합니다.":records.length?"입력만 도와드립니다. 내용을 확인한 뒤 저장하세요.":"불러올 기록이 없습니다.";
  if(records.length){query.value="";filter();body.append(query,options,apply);}
 };
}
async function renderAttendance(){
 const root=$("module-content");
 const organizationId=selectedOrg.id;
 root.replaceChildren();
 const [events,allPeople,settingsResult]=await Promise.all([
  loadPagedRows(()=>supabase.from("attendance_events").select("id,event_date,title,description")
   .eq("organization_id",organizationId).order("event_date",{ascending:false}).order("created_at",{ascending:false}).order("id")),
  loadPagedRows(()=>supabase.from("organization_people").select("id,full_name,linked_user_id,is_active")
   .eq("organization_id",organizationId).order("graduation_cohort",{nullsFirst:false}).order("full_name").order("id")),
  supabase.from("organization_attendance_settings")
   .select("period_start,period_end,teams,top_count,bottom_count").eq("organization_id",organizationId).maybeSingle()
 ]);
 if(selectedOrg?.id!==organizationId||activeModule!=="attendance")return;
 if(settingsResult.error)throw settingsResult.error;
 const today=localToday();
 const settings=settingsResult.data||{period_start:today.slice(0,4)+"-01-01",period_end:today.slice(0,4)+"-12-31",teams:{}};
 const topCount=settings.top_count??10,bottomCount=settings.bottom_count??5;
 const teamFor=person=>Object.hasOwn(settings.teams,person.id)?settings.teams[person.id]:"";
 const people=allPeople.filter(person=>person.is_active);
 const periodEvents=events.filter(event=>event.event_date>=settings.period_start&&event.event_date<=settings.period_end);
 const reports=new Map();
 let savingAttendance=false;
 async function readPeriod(selected,includeTeams){
  const result=[];
  for(let start=0;start<selected.length;start+=50){
   const ids=selected.slice(start,start+50).map(event=>event.id);
   result.push(...await loadPagedRows(()=>supabase.from("attendance_records").select("event_id,person_id,is_present")
    .eq("organization_id",organizationId).in("event_id",ids).order("event_id").order("person_id")));
  }
  const report=summarizeAttendancePeriod(people,selected,result,topCount,bottomCount,rosterName);
  if(includeTeams&&allPeople.some(person=>teamFor(person))){
   report.teamsByEvent=groupAttendanceTeams(result,allPeople,teamFor);
  }
  return report;
 }
 function showPeriod(mode){
  if(savingAttendance||(mode==="top"&&!topCount)||(mode==="bottom"&&!bottomCount))return;
  const title=mode==="history"?"행사별 출석 기록":mode==="top"?"출석률 상위 "+topCount+"명":"출석률 하위 "+bottomCount+"명";
  const {dialog,content}=attendanceDialog(title,"attendance-period-dialog");
  root.append(dialog);
  if(!openModuleDialog(dialog)){dialog.remove();return;}
  content.append(el("p","기록을 불러오는 중…","muted"));
  const historyView=mode==="history";
  if(!reports.has(historyView))reports.set(historyView,readPeriod(historyView?events:periodEvents,historyView));
  const request=reports.get(historyView);
  request.then(report=>{
   if(!dialog.open)return;
   const scope=historyView?"전체 행사":settings.period_start+" ~ "+settings.period_end;
   content.replaceChildren(el("p",scope,"muted"));
   const items=historyView?report.events:report[mode];
   if(!items.length){content.append(el("p","조회할 출석 기록이 없습니다.","muted"));return;}
   let visibleItems=items;
   let exportScope=scope;
   const downloadStatus=el("p",null,"message");
   downloadStatus.setAttribute("role","status");
   const exportButton=excelDownloadButton("엑셀 다운로드",()=>{
    downloadStatus.textContent="";
    if(!visibleItems.length)throw new Error("다운로드할 행사가 없습니다.");
    const headers=historyView
     ?["행사일","행사명","기록 상태","기록 인원","참석 인원","불참 인원","출석률(%)"]
     :["순위","회원","참석 횟수","기록 횟수","출석률(%)"];
    const rows=historyView
     ?visibleItems.map(event=>[event.event_date,event.title,event.count?"저장됨":"미저장",event.count,event.present,event.count-event.present,event.count?Math.round(event.present/event.count*100):""])
     :visibleItems.map(member=>[member.position,member.name,member.present,member.count,member.rate]);
    const suffix=historyView?"전체":settings.period_start+"_"+settings.period_end;
    const criteria=[["구분",title],["조회 범위",exportScope]];
    const extraSheets=[{name:"조회 기준",rows:criteria}];
    if(historyView&&report.teamsByEvent?.size){
     const teamRows=visibleItems.flatMap(event=>(report.teamsByEvent.get(event.id)||[]).map(([team,names])=>[
      event.event_date,event.title,team||"팀 미지정",names.length,names.join(", ")
     ]));
     if(teamRows.length)extraSheets.unshift({name:"팀별 참석자",rows:[["행사일","행사명","팀","참석 인원","참석자"],...teamRows]});
     if(teamRows.length)criteria.push(["팀 배정 기준","현재 팀 배정"]);
    }
    return downloadExcel("모모_"+title.replaceAll(" ","_")+"_"+suffix+".xlsx",headers,rows,{sheetName:title,extraSheets});
   },error=>{downloadStatus.textContent=error;});
   const exportActions=el("div",null,"module-tools");
   exportActions.append(exportButton);
   const list=el("ul",null,"attendance-period-list");
   if(historyView){
    const filter=el("div",null,"attendance-history-filter");
    const search=makeField("행사명 검색","attendance-history-search","search","","예: 정기 운동");
    const from=makeField("시작일","attendance-history-from","date","");
    const to=makeField("종료일","attendance-history-to","date","");
    filter.append(search,from,to);
    const resultStatus=el("p",null,"muted");
    resultStatus.setAttribute("role","status");
    content.append(filter,resultStatus,exportActions,downloadStatus);
    const eventRows=new Map();
    for(const event of items){
     const row=el("li");
     const info=el("div");
     const rate=event.count?"참석 "+event.present+"/"+event.count+"명 · "+Math.round(event.present/event.count*100)+"%":"미저장";
     info.append(el("strong",event.title),el("small",event.event_date+" · "+rate));
     const teams=report.teamsByEvent?.get(event.id);
     const actions=el("div",null,"module-tools");
     actions.append(act("명단 보기","button-ghost",()=>{
      if(selectEvent(event.id))closeModuleDialog(dialog);
     }));
     if(event.count)actions.append(act("요약 공유","button-ghost",()=>openAttendanceSummary(event,teams,root)));
     row.classList.add("attendance-event-history-row");
     row.append(info,actions);
     if(teams?.length){
      const details=el("details",null,"attendance-event-teams");
      const teamList=el("div");
      details.append(el("summary","팀별 참석자"),teamList);
      details.addEventListener("toggle",()=>{
       if(!details.open||teamList.childElementCount)return;
       teamList.append(el("small","현재 팀 배정 기준"));
       for(const [team,names] of teams){
        const group=el("p");
        group.append(el("strong",(team||"팀 미지정")+" · "+names.length+"명"),
         el("small",names.length?names.join(", "):"참석자 없음"));
        teamList.append(group);
       }
      });
      row.append(details);
     }
     eventRows.set(event.id,row);
    }
    const searchInput=search.querySelector("input");
    const fromInput=from.querySelector("input");
    const toInput=to.querySelector("input");
    const applyFilters=()=>{
     const term=searchInput.value.trim().toLocaleLowerCase("ko");
     const start=fromInput.value;
     const end=toInput.value;
     const invalid=start&&end&&start>end;
     visibleItems=invalid?[]:items.filter(event=>
      (!term||event.title.toLocaleLowerCase("ko").includes(term))&&
      (!start||event.event_date>=start)&&(!end||event.event_date<=end));
     exportScope=(start||end)?(start||"시작일 미지정")+" ~ "+(end||"종료일 미지정"):scope;
     if(term)exportScope+=" · 행사명 검색: "+searchInput.value.trim();
     exportButton.disabled=!visibleItems.length;
     resultStatus.textContent=invalid?"종료일은 시작일과 같거나 이후여야 합니다.":visibleItems.length?
      visibleItems.length+"개 행사":"검색 조건에 맞는 행사가 없습니다.";
     list.replaceChildren(...visibleItems.map(event=>eventRows.get(event.id)));
    };
    for(const input of [searchInput,fromInput,toInput])input.addEventListener("input",applyFilters);
    applyFilters();
   }else{
    content.append(exportActions,downloadStatus);
    content.append(el("p",memberTerms("회원별로 저장된 행사 기록 중 참석한 비율입니다. 출석률이 같으면 공동 순위로 표시합니다."),"muted"));
    for(const item of items){
     const row=el("li");
     const info=el("div");
     info.append(el("strong",item.position+"위 · "+item.name),el("small","참석 "+item.present+" / 기록 "+item.count));
     row.append(info,el("strong",item.rate+"%"));
     list.append(row);
    }
   }
   content.append(list);
  }).catch(error=>{
   if(reports.get(historyView)===request)reports.delete(historyView);
   if(dialog.open)content.replaceChildren(el("p","출석 기록을 불러오지 못했습니다. "+error.message,"message"));
  });
 }
 const dashboard=el("section",null,"attendance-dashboard");
 const dashHeading=el("div",null,"attendance-dashboard-heading");
 dashHeading.append(el("strong","출석률 대시보드"),el("small",settings.period_start+" ~ "+settings.period_end));
 const dashActions=el("div",null,"attendance-dashboard-actions");
 if(topCount)dashActions.append(act("상위 "+topCount+"명","button-ghost",()=>showPeriod("top")));
 if(bottomCount)dashActions.append(act("하위 "+bottomCount+"명","button-ghost",()=>showPeriod("bottom")));
 if(!topCount&&!bottomCount)dashHeading.append(el("small","출석 랭킹 비공개"));
 dashActions.append(act("행사별 기록","button-ghost",()=>showPeriod("history")));
 dashboard.append(dashHeading,dashActions);
 root.append(dashboard);
 if(canManageOrg(selectedOrg)){
  dashActions.append(act("기간·팀·랭킹 설정","button-ghost",()=>{
   if(savingAttendance)return;
   if(hasChanges&&!confirm("저장하지 않은 출석 체크가 있습니다. 설정 화면을 열까요?"))return;
   const {dialog,content,close}=attendanceDialog("출석 기간·팀·랭킹 설정","attendance-settings-dialog");
   const from=makeField("집계 시작일","attendance-period-start","date",settings.period_start);
   const to=makeField("집계 종료일","attendance-period-end","date",settings.period_end);
   const form=makeForm("attendance-settings-form","설정 저장");
   const topField=makeField("상위 공개 인원","attendance-rank-top","number",String(topCount));
   const bottomField=makeField("하위 공개 인원","attendance-rank-bottom","number",String(bottomCount));
   for(const field of [topField,bottomField]){const input=field.querySelector("input");input.min="0";input.max="1000";input.step="1";input.required=true;}
   const rankHint=el("p","0명으로 설정하면 해당 랭킹을 표시하지 않습니다. 행사별 기록은 그대로 조회할 수 있습니다.","muted");
   const teamFields=people.map(person=>({
    person,field:makeField(rosterName(person),"attendance-team-"+person.id,"text",teamFor(person),"예: 청룡팀")
   }));
   const teams=el("details",null,"attendance-team-settings");
   teams.append(el("summary",memberTerms("회원별 팀 배정")));
   const excelTools=el("div",null,"module-tools");
   const excelMessage=el("p",null,"message");
   excelMessage.setAttribute("role","status");
   const teamInputById=new Map(teamFields.map(({person,field})=>[person.id,field.querySelector("input")]));
   const downloadTeams=act("팀 배정 엑셀 양식 받기","button-ghost",async()=>{
    setBusy(downloadTeams,true,"엑셀 만드는 중…");
    try{
     await downloadExcel("모모_팀배정.xlsx",["이름","팀","회원 ID"],
      people.map(person=>[rosterName(person),teamInputById.get(person.id).value,person.id]));
    }catch(error){excelMessage.textContent=error.message;}
    finally{setBusy(downloadTeams,false);}
   });
   const [teamFile,uploadTeams]=attendanceExcelUpload("팀 배정 엑셀 올리기",async file=>{
    const submit=form.querySelector('[type="submit"]');
    if(submit.disabled)return;
    submit.disabled=true;
    excelMessage.textContent="";
    try{
     const entries=await readAttendanceExcel(file,people,"팀");
     for(const {value,line} of entries){
      if(value.length>50)throw new Error(line+"행의 팀 이름은 50자 이하로 입력해 주세요.");
     }
     if(!dialog.open||selectedOrg?.id!==organizationId)return;
     for(const {person,value} of entries)teamInputById.get(person.id).value=value;
     excelMessage.textContent=entries.length+"명의 팀 배정을 불러왔습니다. 내용을 확인한 뒤 ‘설정 저장’을 눌러 주세요.";
    }catch(error){excelMessage.textContent=error.message;}
    finally{submit.disabled=false;}
   });
   excelTools.append(downloadTeams,teamFile,uploadTeams);
   teams.append(el("p",memberTerms("팀 이름이 같으면 한 팀으로 표시됩니다. 엑셀에서 팀을 비워 두면 해당 회원의 팀 배정이 해제됩니다."),"muted"),
    excelTools,excelMessage,...teamFields.map(({field})=>field));
   const message=el("p",null,"message");
   message.setAttribute("role","status");
   form.prepend(from,to,topField,bottomField,rankHint,teams,message);
   form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(selectedOrg?.id!==organizationId||!canManageOrg(selectedOrg)||uploadTeams.disabled)return;
    const start=from.querySelector("input").value;
    const end=to.querySelector("input").value;
    if(!start||!end||start>end){message.textContent="올바른 집계 시작일과 종료일을 선택해 주세요.";return;}
    const top=topField.querySelector("input"),bottom=bottomField.querySelector("input");
    if(!top.value||!bottom.value||!top.checkValidity()||!bottom.checkValidity()){message.textContent="공개 인원은 0~1000 사이의 정수로 입력해 주세요.";return;}
    const assignments={...settings.teams};
    for(const {person,field} of teamFields){
     const name=field.querySelector("input").value.trim();
     if(name.length>50){message.textContent="팀 이름은 50자 이하로 입력해 주세요.";return;}
     if(name)assignments[person.id]=name;
     else delete assignments[person.id];
    }
    const submit=form.querySelector('[type="submit"]');
    setBusy(submit,true,"저장 중…");
    close.disabled=true;
    try{
     const q=await supabase.from("organization_attendance_settings").upsert({
      organization_id:organizationId,period_start:start,period_end:end,teams:assignments,top_count:Number(top.value),bottom_count:Number(bottom.value)
     },{onConflict:"organization_id"});
     if(q.error)throw q.error;
     closeModuleDialog(dialog);
     toast("출석 설정을 저장했습니다.");
     await renderAttendance();
    }catch(error){message.textContent=error.message;}
    finally{setBusy(submit,false);close.disabled=false;}
   });
   dialog.addEventListener("cancel",event=>{if(close.disabled)event.preventDefault();});
   content.append(form);
   root.append(dialog);
   if(!openModuleDialog(dialog))dialog.remove();
  }));
 }
 let hasChanges=false;
 function selectEvent(id){
  if(!events.length||savingAttendance)return false;
  if(hasChanges&&!confirm("저장하지 않은 출석 체크가 있습니다. 다른 행사를 볼까요?")){
   select.value=loadedEventId;
   return false;
  }
  select.value=id;
  moduleMsg("");
  load().catch(error=>moduleMsg(error.message));
  return true;
 }
 const actions=el("div",null,"module-tools");
 function openEventForm(existing=null){
  const operation=existing?"update":"create";
  const label=existing?"행사 정보 수정":"새 행사 등록";
  if(savingAttendance||!canOperate("attendance",operation))return;
  if(hasChanges&&!confirm("저장하지 않은 출석 체크가 있습니다. "+label+"을 계속할까요?"))return;
  const {dialog,content,close}=attendanceDialog(label,"attendance-event-dialog");
  const form=makeForm("event-form",existing?"변경사항 저장":"행사 등록");
  const date=makeField("행사 날짜","a-date","date",existing?.event_date||localToday());
  const eventTitle=existing?.title===existing?.event_date?"":existing?.title||"";
  const name=makeField("행사명 (선택)","a-title","text",eventTitle,"비워두면 날짜가 제목이 됩니다");
  const description=makeField("내용 (선택)","a-desc","text",existing?.description||"","");
  const message=el("p",null,"message");
  message.setAttribute("role","status");
  form.prepend(date,name,description);
  if(!existing)activityPicker(form,{date:"a-date",title:"a-title",description:"a-desc"},["schedule"]);
  async function refreshAfterSave(){
   if(activeModule!=="attendance"||selectedOrg?.id!==organizationId||!$("module-dialog").open)return;
   try{await renderAttendance();}
   catch(error){moduleMsg("행사는 저장됐지만 출석 화면을 새로 불러오지 못했습니다. "+error.message);}
  }
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||selectedOrg?.id!==organizationId||!canOperate("attendance",operation))return;
   const eventDate=date.querySelector("input").value;
   if(!eventDate){message.textContent="행사 날짜를 입력해 주세요.";return;}
   if(sameActivity(events,eventDate,name.querySelector("input").value.trim()||eventDate,existing?.id)&&!confirm("같은 날짜와 이름의 출석 행사가 있습니다. 그래도 저장할까요?"))return;
   setBusy(button,true,existing?"저장 중…":"등록 중…");
   close.disabled=true;
   message.textContent="";
   try{
    const values={
     event_date:eventDate,
     title:name.querySelector("input").value.trim()||eventDate,
     description:description.querySelector("input").value.trim()||null
    };
    const table=supabase.from("attendance_events");
    const query=existing
     ?table.update(values).eq("organization_id",organizationId).eq("id",existing.id)
     :table.insert({...values,organization_id:organizationId,created_by:currentUserId});
    const result=await query.select("id").single();
    if(result.error)throw result.error;
    if(selectedOrg?.id!==organizationId)return;
    activeAttendanceEvent=result.data.id;
    toast(existing?"행사 정보를 수정했습니다.":"행사를 등록했습니다.");
    if(dialog.open){
     dialog.addEventListener("close",refreshAfterSave,{once:true});
     closeModuleDialog(dialog);
    }else await refreshAfterSave();
   }catch(error){message.textContent=error.message;}
   finally{setBusy(button,false);close.disabled=false;}
  });
  dialog.addEventListener("cancel",event=>{if(close.disabled)event.preventDefault();});
  content.append(message,form);
  root.append(dialog);
  if(!openModuleDialog(dialog))dialog.remove();
 }
 if(canOperate("attendance","create"))actions.append(act("＋ 새 행사 등록","button-primary",()=>openEventForm()));
 if(!events.length){
  root.append(el("p","등록된 행사가 없습니다.","muted"),actions);
  return;
 }
 const selectedEvent=events.find(event=>event.id===activeAttendanceEvent)||events[0];
 const picker=makeSelect("행사 선택","a-event",events.map(event=>[event.id,event.event_date+" · "+event.title]),selectedEvent.id);
 const select=picker.querySelector("select");
 if(canOperate("attendance","update")){
  actions.append(act("행사 정보 수정","button-ghost",()=>{
   const event=events.find(item=>item.id===select.value);
   if(event)openEventForm(event);
  }));
 }
 const summary=el("p",null,"attendance-summary");
 const host=el("div");
 summary.setAttribute("role","status");
 root.append(picker,summary,actions,host);
 const canSave=canOperate("attendance","create")&&canOperate("attendance","update");
 let requestNumber=0;
 let loadedEventId=selectedEvent.id;
 let activeTeam="all";

 async function load(){
  const event=events.find(item=>item.id===select.value);
  if(!event)return;
  const request=++requestNumber;
  summary.textContent="출석 현황을 불러오는 중…";
  host.replaceChildren();
  let records;
  try{
   records=await loadPagedRows(()=>supabase.from("attendance_records").select("person_id,is_present")
    .eq("organization_id",organizationId).eq("event_id",event.id).order("person_id"));
  }catch(error){
   if(request===requestNumber){summary.textContent="출석 현황을 불러오지 못했습니다.";moduleMsg(error.message);}
   return;
  }
  if(request!==requestNumber||selectedOrg?.id!==organizationId)return;
  activeAttendanceEvent=event.id;
  loadedEventId=event.id;
  hasChanges=false;
  const stored=new Map(records.map(record=>[record.person_id,record.is_present]));
  const list=el("ul",null,"attendance-member-list");
  const roster=allPeople.filter(person=>person.is_active||stored.has(person.id));
  const names=[...new Set(roster.map(teamFor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ko"));
  if(!names.length||!roster.some(person=>activeTeam===(teamFor(person)?"team:"+teamFor(person):"none")))activeTeam="all";
  const inputs=roster.map(person=>{
   const checkbox=el("input");
   checkbox.type="checkbox";
   checkbox.checked=!!stored.get(person.id);
   checkbox.disabled=!canSave||!person.is_active;
   checkbox.setAttribute("aria-label",rosterName(person)+" 참석");
   const status=el("span",checkbox.checked?"참석":canSave||stored.has(person.id)?"불참":"미기록");
   const row=el("li");
   const label=el("label");
   const marker=el("span",null,"attendance-member-check");
   marker.append(checkbox,status);
   label.append(el("strong",rosterName(person)),marker);
   row.append(label);
   return {person,checkbox,status,row};
  });
  const attendanceSearch=makeListSearch("출석 명단에서 이름 검색","명","출석률은 선택한 팀 또는 전체 기준입니다");
  function updateSummary(refreshList=false){
   const visible=inputs.filter(item=>activeTeam==="all"||teamFor(item.person)===(activeTeam==="none"?"":activeTeam.slice(5)));
   const count=visible.filter(item=>item.checkbox.checked).length;
   const recorded=canSave?visible.length:visible.filter(item=>stored.has(item.person.id)).length;
   const rate=recorded?Math.round(count/recorded*100):0;
   summary.textContent=(activeTeam==="all"?"전체":activeTeam==="none"?"팀 미지정":activeTeam.slice(5))+" "+visible.length+"명 · 참석 "+count+"명 · 불참 "+(recorded-count)+"명 · 참석률 "+(recorded?rate+"%":"—");
   if(recorded<visible.length)summary.textContent+=" · 미기록 "+(visible.length-recorded)+"명";
   if(refreshList){list.replaceChildren(...visible.map(item=>item.row));attendanceSearch.set(visible.map(item=>[item.row,rosterName(item.person)]));}
  }
  for(const {checkbox,status} of inputs){
   checkbox.addEventListener("change",()=>{
    status.textContent=checkbox.checked?"참석":"불참";
    hasChanges=inputs.some(item=>item.checkbox.checked!==!!stored.get(item.person.id));
    updateSummary();
   });
  }
  const tools=el("div",null,"module-tools");
  if(canSave&&people.length){
   const save=act("출석 저장","button-primary",async()=>{
    if(selectedOrg?.id!==organizationId||savingAttendance)return;
    if(request!==requestNumber||event.id!==select.value||!host.contains(save))return;
    const changed=attendanceChanges(inputs,stored);
    if(!changed.length){hasChanges=false;toast("변경된 출석이 없습니다.");return;}
    if(!inputs.some(x=>x.person.is_active&&x.checkbox.checked)&&!confirm(event.event_date+" "+event.title+"\n활동 회원 전원이 불참으로 기록됩니다. 저장할까요?"))return;
    savingAttendance=true;
    setBusy(save,true,"저장 중…");
    select.disabled=true;
    for(const {checkbox} of inputs)checkbox.disabled=true;
    try{
     const now=new Date().toISOString();
     const records=changed.map(({person,checkbox})=>({organization_id:organizationId,event_id:event.id,person_id:person.id,is_present:checkbox.checked,updated_by:currentUserId,updated_at:now}));
     const q=await supabase.from("attendance_records").upsert(records,{onConflict:"organization_id,event_id,person_id"});
     if(q.error)throw q.error;
     hasChanges=false;
     reports.clear();
     toast("출석 "+records.length+"명 저장 완료");
     if(selectedOrg?.id===organizationId&&activeModule==="attendance"&&host.isConnected)await load();
    }catch(error){moduleMsg(error.message);}
    finally{
     savingAttendance=false;
     setBusy(save,false);
     select.disabled=false;
     for(const {person,checkbox} of inputs)checkbox.disabled=!person.is_active;
    }
   });
   tools.append(save);
  }
  const exportHeaders=["행사일","행사명","팀(현재 배정)","회원","출석"];
  function exportRows(members,hasIds){
   return [...members].sort((a,b)=>teamFor(a).localeCompare(teamFor(b),"ko")).map(person=>{
    const status=stored.has(person.id)?(stored.get(person.id)?"참석":"불참"):"";
    const row=[event.event_date,event.title,teamFor(person)||"팀 미지정",rosterName(person),status];
    return hasIds?[...row,person.id,event.id]:row;
   });
  }
  function canDownloadSavedAttendance(){
   if(hasChanges){moduleMsg("변경한 출석을 먼저 저장한 후 다운로드해 주세요.");return false;}
   if(!stored.size){moduleMsg("아직 저장된 출석 기록이 없습니다.");return false;}
   return true;
  }
  const basename="모모_출석명단_"+event.event_date;
  const savedPeople=roster.filter(person=>stored.has(person.id));
  tools.append(act("출석 명단 CSV 다운로드","button-ghost",()=>{
   if(canDownloadSavedAttendance())downloadCsv(basename+".csv",exportHeaders,exportRows(savedPeople,false));
  }));
  function excelButton(label,filename,members,requiresSaved){
   const button=act(label,"button-ghost",async()=>{
    if(requiresSaved&&!canDownloadSavedAttendance())return;
    setBusy(button,true,"엑셀 만드는 중…");
    try{await downloadExcel(filename,[...exportHeaders,"회원 ID","행사 ID"],exportRows(members,true));}
    catch(error){moduleMsg(error.message);}
    finally{setBusy(button,false);}
   });
   return button;
  }
  tools.append(excelButton("출석 명단 엑셀 다운로드",basename+".xlsx",savedPeople,true));
  if(canSave&&people.length){
   const editableById=new Map(inputs.map(item=>[item.person.id,item]));
   const [file,upload]=attendanceExcelUpload("출석 엑셀 올리기",async file=>{
    moduleMsg("");
    try{
     const entries=await readAttendanceExcel(file,roster,"출석");
     const changes=[];
     for(const {person,eventId,value,line} of entries){
      if(eventId&&eventId!==event.id)throw new Error(line+"행의 행사와 현재 선택한 행사가 다릅니다.");
      if(!value)continue;
      if(value!=="참석"&&value!=="불참")throw new Error(line+"행의 출석은 ‘참석’ 또는 ‘불참’으로 입력해 주세요.");
      const present=value==="참석";
      if(!person.is_active){
       if(stored.get(person.id)!==present)throw new Error(line+"행의 비활성 회원 출석은 수정할 수 없습니다.");
       continue;
      }
      changes.push({item:editableById.get(person.id),present});
     }
     if(!changes.length)throw new Error("‘참석’ 또는 ‘불참’이 입력된 활동 회원이 없습니다.");
     if(request!==requestNumber||selectedOrg?.id!==organizationId||activeModule!=="attendance"||
        !$("module-dialog").open||!host.contains(upload)||savingAttendance)return;
     for(const {item,present} of changes){
      item.checkbox.checked=present;
      item.status.textContent=present?"참석":"불참";
     }
     hasChanges=attendanceChanges(inputs,stored).length>0;
     updateSummary();
     moduleMsg(event.title+" 행사에 "+changes.length+"명의 출석을 불러왔습니다. 내용을 확인한 뒤 ‘출석 저장’을 눌러 주세요.",true);
    }catch(error){
     if(request===requestNumber&&host.contains(upload))moduleMsg(error.message);
    }
   });
   tools.append(excelButton("출석 엑셀 양식 받기","모모_출석양식_"+event.event_date+".xlsx",people,false),file,upload);
  }
  if(names.length){
   const options=[["all","전체 회원"],...names.map(name=>["team:"+name,name])];
   if(roster.some(person=>!teamFor(person)))options.push(["none","팀 미지정"]);
   const teamField=makeSelect("출석 명단","attendance-team",options,activeTeam);
   const teamSelect=teamField.querySelector("select");
   teamSelect.addEventListener("change",()=>{activeTeam=teamSelect.value;updateSummary(true);});
   host.append(teamField);
  }
  compactFileActions(tools,canSave?"명단 파일 관리":"명단 다운로드");
  host.append(tools,attendanceSearch.box,inputs.length?list:el("p",memberTerms("등록된 회원이 없습니다."),"muted"));
  updateSummary(true);
 }

 select.addEventListener("change",()=>selectEvent(select.value));
 await load();
}

$("back-btn").addEventListener("click",()=>{showView("dashboard-view");loadDashboardNotifications();});
$("new-org-btn").addEventListener("click",()=>{
 if($("org-dialog").open)return;
 typeSelections.clear();
 $("org-form").reset();$("org-description").closest("details")?.removeAttribute("open");message("org-message","");
 const first=document.querySelector('input[name="organization-type"][value="sports"]');if(first)first.checked=true;
 renderOrganizationModuleChoices("sports");openModuleDialog($("org-dialog"));
});
$("org-type-grid").addEventListener("change",e=>{if(e.target.name==="organization-type")renderOrganizationModuleChoices(e.target.value);});
$("close-dialog").addEventListener("click",()=>closeModuleDialog($("org-dialog")));
$("org-form").addEventListener("submit",async e=>{
 e.preventDefault();const button=$("create-org-submit");
 if(button.disabled)return;
 if(!$("org-name").value.trim()){message("org-message","모임 이름을 입력해 주세요.");$("org-name").focus();return;}
 setBusy(button,true,"모임 만드는 중…");message("org-message","");
 try{
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("로그인 후 다시 시도해 주세요.");
  const enabledModules=[...$("org-module-options").querySelectorAll('input[type="checkbox"]:checked')].map(x=>x.value);
  if(!enabledModules.includes("members"))enabledModules.push("members");
  const {data,error}=await supabase.functions.invoke("momo-create-organization",{body:{
   name:$("org-name").value.trim(),description:$("org-description").value.trim(),region:$("org-region").value.trim(),slug:createOrganizationSlug(),organization_type:selectedOrganizationType(),is_public:$("org-is-public").checked,enabled_modules:enabledModules.filter(k=>!educationModules[k]&&!clubModules[k])
  }});
  if(error||data?.error)throw new Error(data?.error||error.message);
  closeModuleDialog($("org-dialog"));
  const choices=[...Object.keys(educationModules),...Object.keys(clubModules).filter(k=>enabledModules.includes(k))].map(module_key=>({organization_id:data.organization.id,module_key,enabled:enabledModules.includes(module_key),settings:{}}));
  let saved=true;
  if(choices.some(x=>x.enabled)||selectedOrganizationType()==="school"){
   try{saved=!(await supabase.from("organization_modules").upsert(choices,{onConflict:"organization_id,module_key"})).error;}catch{saved=false;}
  }
  toast(saved?"선택한 관리항목으로 새 모임을 만들었습니다.":"모임을 만들었습니다. 관리항목 설정에서 선택한 추가 기능을 확인하세요.");await loadWorkspace();
  const created=memberships.find(x=>x.id===data.organization.id);if(created)await openOrganization(created,{showSetup:true});
 }catch(error){message("org-message",error.message||"모임을 만들지 못했습니다.");}finally{setBusy(button,false);}
});

const momoAi={recognition:null,speaking:false};
function momoAiStatus(text){$("momo-ai-status").textContent=text;}

function stopMomoAiRecording(){
 const recognition=momoAi.recognition;
 momoAi.recognition=null;
 if(recognition){recognition.onend=null;recognition.onerror=null;recognition.onresult=null;recognition.abort();}
 const mic=$("momo-ai-mic");
 mic.classList.remove("recording");
 mic.textContent="🎤 말하기";
 mic.setAttribute("aria-pressed","false");
}
function setMomoAiPanel(open,restoreFocus=false){
 $("momo-ai-panel").classList.toggle("hidden",!open);
 $("momo-ai-toggle").setAttribute("aria-expanded",String(open));
 if(!open){
  stopMomoAiRecording();
  if(momoAi.speaking){window.speechSynthesis.cancel();momoAi.speaking=false;}
  if(restoreFocus)$("momo-ai-toggle").focus();
 }
}
function setMomoAiVisibility(visible){
 $("momo-ai").classList.toggle("hidden",!visible);
 if(!visible){
  setMomoAiPanel(false);
  $("momo-ai-messages").replaceChildren();
  $("momo-ai-input").value="";
  momoAiStatus("");
 }
}
function momoAiSpeak(text){
 if(!window.speechSynthesis||typeof SpeechSynthesisUtterance!=="function"){
  momoAiStatus("이 브라우저에서는 답변 듣기를 사용할 수 없습니다.");return;
 }
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(text);
 utterance.lang="ko-KR";
 momoAi.speaking=true;
 utterance.onend=()=>{momoAi.speaking=false;};
 utterance.onerror=event=>{
  momoAi.speaking=false;
  if(!["canceled","interrupted"].includes(event.error))momoAiStatus("답변을 읽지 못했습니다. 화면의 안내를 확인해 주세요.");
 };
 window.speechSynthesis.speak(utterance);
}
function momoAiModuleCards(){
 return Object.fromEntries([...$("module-grid").querySelectorAll("[data-module-key]")]
  .map(card=>[card.dataset.moduleKey,card]));
}
function momoAiAction(answer){
 const workspace=!$("workspace-view").classList.contains("hidden");
 const dashboard=!$("dashboard-view").classList.contains("hidden");
 const viewer=currentUserId,orgId=selectedOrg?.id;
 const button=(label,target)=>({label,run:()=>{
  if(!target?.isConnected||currentUserId!==viewer||selectedOrg?.id!==orgId||workspace!==!$("workspace-view").hidden)return;
  setMomoAiPanel(false);target.click();
 }});
 if(answer.action==="inbox"&&workspace)return {button:button("알림함 열기",$("notification-inbox-btn"))};
 if(answer.module){
  const card=workspace?momoAiModuleCards()[educationCardKey(answer.module,educationKeys(selectedOrg))]:null;
  if(card)return {hint:"",button:button("‘"+(card.querySelector("h3")?.textContent||moduleInfo[answer.module][1])+"’ 열기",card)};
  if(!workspace)return {hint:"‘나의 모임’에서 모임을 먼저 선택해 주세요."};
  if(canConfigureModules(selectedOrg))return {hint:"이 모임에서 아직 사용하지 않는 관리항목입니다.",button:button("관리항목 설정 열기",$("module-settings-btn"))};
  return {hint:"이 모임에서 아직 사용하지 않는 관리항목입니다. 모임 관리자에게 문의해 주세요."};
 }
 if(answer.action==="create"){
  if(dashboard)return {button:button("새 모임 만들기",$("new-org-btn"))};
  if(workspace)return {hint:"‘나의 모임’으로 돌아가 새 모임을 만들 수 있습니다.",button:button("나의 모임으로 이동",$("back-btn"))};
 }
 const options={invite:["회원 권한 관리","members-permissions-btn"],settings:["관리항목 설정","module-settings-btn"],org:["단체 설정","org-settings-btn"]};
 if(options[answer.action]){
  if(!workspace)return {hint:"‘나의 모임’에서 모임을 먼저 선택해 주세요."};
  if(!canConfigureModules(selectedOrg))return {hint:"이 작업은 모임 소유자나 관리자가 할 수 있습니다."};
  const [label,id]=options[answer.action];return {button:button(label+" 열기",$(id))};
 }
 return {};
}
function momoAiAddMessage(text,who,action){
 const list=$("momo-ai-messages");
 const row=el("div",null,"momo-ai-message "+who);
 row.append(el("span",text));
 if(action)row.append(act(action.label,"momo-ai-open",action.run));
 if(who==="bot")row.append(act("🔊 답변 듣기","momo-ai-listen",()=>momoAiSpeak(text)));
 list.append(row);
 list.scrollTop=list.scrollHeight;
}
let assistantGeneration=0;
function resetAssistantContext(){
 assistantGeneration++;
 setMomoAiPanel(false);
 $("momo-ai-messages").replaceChildren();
 $("momo-ai-input").value="";
 momoAiStatus("");
}
async function assistantReport(spec,org,viewer,current){
 const key=spec.module,id=spec.id;
 const valid=()=>current()&&workspaceHas(key);
 const unavailable={text:"현재 모임에서 이 기능을 조회할 수 없습니다."};
 if(!valid())return unavailable;
 const scope=(table,columns,options)=>supabase.from(table).select(columns,options).eq("organization_id",org.id);
 const [membership,enabled]=await Promise.all([
  scope("organization_memberships","status").eq("user_id",viewer).eq("status","active").maybeSingle(),
  scope("organization_modules","enabled").eq("module_key",key).eq("enabled",true).maybeSingle()
 ]);
 if(membership.error||enabled.error)throw Error();
 if(!valid()||!membership.data||!enabled.data)return unavailable;
 const today=koreaDay(),year=Number(today.slice(0,4)),month=Number(today.slice(5,7));
 const reply=text=>valid()?{text:org.name+" · "+text,module:key}:unavailable;
 const page=make=>loadPagedRows(()=>{if(!valid())throw Error();return make();});
 if(id==="members.count"){
  const result=await scope("organization_people","id",{count:"exact",head:true}).eq("is_active",true);
  if(result.error||result.count==null)throw Error();
  return reply("활동 회원 "+result.count+"명\n회원 명단 기준 · 가입 대기 계정은 별도로 관리합니다.");
 }
 let person=null;
 if(id.includes(".mine")){
  const result=await scope("organization_people","id,payment_plan").eq("is_active",true).eq("linked_user_id",viewer).limit(2);
  if(result.error)throw Error();
  if(result.data.length!==1)return {text:result.data.length?"내 계정에 연결된 회원이 여러 명입니다. 관리자에게 연결 확인을 요청하세요.":"내 계정에 연결된 활동 회원 기록이 없습니다. 관리자에게 계정 연결을 요청하세요."};
  person=result.data[0];
 }
 if(key==="dues"){
  if(person){
   const r=await scope("organization_dues","payment_plan,annual_paid,monthly_paid").eq("dues_year",year).eq("person_id",person.id).maybeSingle();
   if(r.error)throw Error();
   return reply(year+"년 내 회비\n"+duesPersonal(person,r.data,month));
  }
  if(!canManageOrg(org))return reply(summaryForMembers(await visibilityRpc("momo_totals",org.id),"dues"));
  const [people,rows]=await Promise.all([
   page(()=>scope("organization_people","id,payment_plan").eq("is_active",true).order("id")),
   page(()=>scope("organization_dues","person_id,payment_plan,annual_paid,monthly_paid").eq("dues_year",year).order("person_id"))
  ]);
  const d=duesSnapshot(people,rows,month);
  return reply(year+"년 회비 현황\n연납 완납 "+d.annualPaid+"/"+d.annual+"명"+(d.annual?" ("+Math.round(100*d.annualPaid/d.annual)+"%)":"")+"\n"+month+"월 월납 확인 "+d.monthlyPaid+"/"+d.monthly+"명");
 }
 let [start,end]=periodBounds(id,today);
 if(key==="attendance"){
  if(id==="attendance.period"){
   const r=await scope("organization_attendance_settings","period_start,period_end").maybeSingle();
   if(r.error)throw Error();
   start=r.data?.period_start||year+"-01-01";end=r.data?.period_end||year+"-12-31";
  }
  const events=await page(()=>scope("attendance_events","id").gte("event_date",start).lte("event_date",end).order("id"));
  const rows=[];
  for(let i=0;i<events.length;i+=50){
   const ids=events.slice(i,i+50).map(e=>e.id);
   rows.push(...await page(()=>{
    let query=scope("attendance_records","event_id,is_present").in("event_id",ids);
    if(person)query=query.eq("person_id",person.id);
    return query.order("event_id").order("person_id");
   }));
  }
  return reply(start+" ~ "+end+"\n"+attendanceText(rows,events.length,!!person));
 }
 if(key==="finance"){
  if(!(await visibilityRpc("momo_scope",org.id)).finance)return reply(summaryForMembers(await visibilityRpc("momo_totals",org.id),"finance",id.split(".")[1]));
  const opening=await scope("finance_opening_balances","effective_date,amount").lte("effective_date",today).order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
  if(opening.error)throw Error();
  const base=opening.data;
  const rows=await page(()=>{
   let q=scope("finance_transactions","transaction_date,transaction_type,amount").lte("transaction_date",today);
   if(base)q=q.gte("transaction_date",id==="finance.balance"||base.effective_date<start?base.effective_date:start);
   return q.order("transaction_date").order("id");
  });
  const balance=calculateFinanceBalance(base,rows,today);
  if(!Number.isSafeInteger(balance))throw Error();
  const line=today+" 기준 잔액 "+money(balance);
  if(id==="finance.balance")return reply(line+(base?"\n"+base.effective_date+" 기준 잔액과 이후 거래 반영":"\n등록된 거래 기준"));
  const period=rows.filter(r=>r.transaction_date>=start);
  const income=sumWon(period.filter(r=>r.transaction_type==="income"));
  const expense=sumWon(period.filter(r=>r.transaction_type==="expense"));
  return reply(start+" ~ "+today+" · "+period.length+"건\n수입 "+money(income)+" · 지출 "+money(expense)+"\n순수지 "+money(income-expense)+"\n"+line);
 }
 return unavailable;
}
async function runAssistantRead(intent,org,viewer){
 const spec=resolveAction(intent);
 const current=()=>!!viewer&&!!org&&selectedOrg?.id===org.id&&currentUserId===viewer&&!$("workspace-view").hidden;
 if(!spec||!current())return {text:"나의 모임에서 조회할 모임을 먼저 선택해 주세요."};
 const prefix=org.name+" · ";
 if(spec.id==="notifications.unread"){
  const {count,error}=await withListTimeout(supabase.from("organization_notifications").select("id",{head:true,count:"exact"}).eq("organization_id",org.id).eq("recipient_user_id",viewer).is("read_at",null));
  if(error||count==null)throw Error();
  return {text:prefix+"안 읽은 알림 "+count+"건입니다.",action:"inbox"};
 }
 if(["members","attendance","dues","finance"].includes(spec.module))return withListTimeout(assistantReport(spec,org,viewer,current));
 if(spec.module!=="schedule"||!workspaceHas("schedule"))return {text:"사용할 수 있는 일정 메뉴가 없습니다.",module:"schedule"};
 const now=new Date(),[start,end]=scheduleWindow(spec.id,now);
 let q=supabase.from("organization_schedules").select("title,event_date,event_time,location")
  .eq("organization_id",org.id).gte("event_date",start);
 if(end)q=q.lte("event_date",end);
 else q=q.or("event_date.gt."+start+",event_time.is.null,event_time.gte."+new Date(now.getTime()+32400000).toISOString().slice(11,19));
 const {data,error}=await withListTimeout(q.order("event_date").order("event_time",{nullsFirst:false}).order("id").limit(end?6:1));
 if(error||!data)throw Error();
 const lines=data.slice(0,5).map(r=>[r.event_date,r.event_time?.slice(0,5)||"시간 미정",r.title,r.location].filter(Boolean).join(" · "));
 if(data.length>5)lines.push("추가 일정은 일정 메뉴에서 확인하세요.");
 return {text:prefix+spec.label+" (한국 시간)\n"+(lines.join("\n")||"등록된 모임 일정이 없습니다."),module:"schedule"};
}
function localModuleHelp(q,labels){
 const normalize=s=>s.replace(/\s/g,"").toLowerCase();
 const question=normalize(q);
 for(const [key,label] of Object.entries(labels)){
  if(!key.startsWith("custom:"))continue;
  const aliases=momoAiModuleCards()[key]?.dataset.aliases?.split(" ")||[];
  if([label,...aliases].some(v=>v&&normalize(v).length>=2&&question.includes(normalize(v))))return {module:key,text:label+"에서 등록된 기록을 조회하거나 검색할 수 있습니다."};
 }
 const t=templates.find(t=>[t.name,...t.aliases].some(v=>question.includes(normalize(v))));
 if(t)return {text:t.name+" 양식으로 "+t.description+" 기능을 추가할 수 있습니다.",action:"settings"};
 const best=$("workspace-view").hidden?null:matchMenu(q,menuListing())[0];
 if(best&&best.score>=50)return {text:best.label+" 기능을 찾았습니다.",module:best.key};
 return answerHelp(q,moduleRegistry,labels);
}
const aiForms=new WeakMap();
function aiRecord(viewer,org,kind,state,count=1){
 if(!viewer||!org)return;
 const key="momo-work-v1:"+viewer+":"+org;
 try{
  const items=JSON.parse(sessionStorage.getItem(key)||"[]");
  if(!kind)return Array.isArray(items)?items:[];
  sessionStorage.setItem(key,JSON.stringify([{kind,state,count,time:new Date().toLocaleString("ko-KR")},...(Array.isArray(items)?items:[])].slice(0,30)));
 }catch{if(!kind)return [];toast("이 브라우저에서는 작업 이력을 남길 수 없습니다.");}
}
function approveAi(form,title,count=1){
 const meta=aiForms.get(form);
 if(!meta)return true;
 if(meta.viewer!==currentUserId||meta.org!==selectedOrg?.id||!form.isConnected||!$("module-dialog").open)return false;
 const ok=confirm(selectedOrg.name+" · "+meta.kind+" "+count+"건\n"+title+"\n등록 화면의 최종 내용을 확인하고 저장할까요?");
 aiRecord(meta.viewer,meta.org,meta.kind,ok?"승인":"취소",count);
 meta.count=count;
 return ok;
}
function finishAi(form,success){
 const m=aiForms.get(form);
 if(m)aiRecord(m.viewer,m.org,m.kind,success?"등록 완료":"저장 확인 필요",m.count);
}
async function collectOps(org,day,handoff,valid){
 const sections=[];
 const pages=(table,columns,build)=>loadPagedRows(()=>{
  if(!valid())throw Error();
  return build(supabase.from(table).select(columns).eq("organization_id",org.id)).order("id");
 });
 const [start]=monthWindow(day);
 for(const [key,table,label] of [["schedule","organization_schedules","일정"],["attendance","attendance_events","출석 행사"]]){
  if(!workspaceHas(key)||handoff&&key==="attendance")continue;
  try{
   if(handoff){
    const {data,error}=await withListTimeout(supabase.from(table).select("event_date,title").eq("organization_id",org.id).gte("event_date",day).order("event_date").order("event_time").order("id").limit(10));
    if(error)throw error;
    sections.push("오늘부터 예정된 일정 (최대 10건)\n"+(data.map(r=>r.event_date+" · "+r.title).join("\n")||"예정된 일정 없음"));
   }else{
    const rows=await pages(table,"id,event_date",q=>q.gte("event_date",start).lte("event_date",day));
    sections.push(comparison(label,rows,"event_date",day));
   }
  }catch{sections.push(label+" 조회 실패");}
 }
 if(workspaceHas("tasks")){
  try{
   const rows=await pages("organization_tasks","id,title,due_date,assignee_user_id,completed",q=>q.eq("completed",false).order("due_date",{nullsFirst:false}));
   sections.push("현재 할 일 · "+summaryTasks(rows,day)+(handoff?"\n"+rows.slice(0,20).map(r=>(r.due_date||"마감 미정")+" · "+r.title+" · "+(r.assignee_user_id?accountNickname(r.assignee_user_id,"담당자 지정"):"담당자 없음")).join("\n")+(rows.length>20?"\n나머지 "+(rows.length-20)+"건은 할 일 화면에서 확인하세요.":""):""));
  }catch{sections.push("할 일 조회 실패");}
 }
 return sections;
}
function menuListing(){
 const cards=momoAiModuleCards();
 const all=moduleRegistry.map(m=>({key:m.key,label:cards[m.key]?.querySelector("h3")?.textContent||m.name,description:[m.name,m.description,m.category].join(" ")}));
 for(const [key,node] of Object.entries(cards))if(key.startsWith("custom:"))all.push({key,label:node.querySelector("h3").textContent,description:node.dataset.aliases||""});
 return all;
}
function extendedWork(kind,context){
 const {org,viewer,status,content,current,fields,question,source}=context;
 if(kind==="history"){
  const render=()=>{
   list.replaceChildren();
   const rows=aiRecord(viewer,org.id);
   if(!rows.length)list.append(el("p","이 탭에 저장된 이력이 없습니다."));
   for(const row of rows)list.append(el("p",row.time+" · "+row.kind+" "+row.count+"건 · "+row.state));
  };
  const list=el("div");
  content.append(el("p","현재 탭에서 이 모임의 최근 30건만 표시합니다. 제목과 본문은 남기지 않습니다."),list,act("이력 지우기","button-ghost",()=>{
   if(!current()||!confirm("이 탭의 작업 이력을 지울까요?"))return;
   try{sessionStorage.removeItem("momo-work-v1:"+viewer+":"+org.id);render();}catch{status.textContent="이력 삭제 실패";}
  }),status);
  render();return;
 }
 if(kind==="proposal"){
  const input=el("textarea");input.rows=6;input.setAttribute("aria-label","제안 JSON");
  const sample=JSON.stringify({version:1,kind:"task",title:"행사 장소 확인",date:koreaDay()});
  const template="다음 형식으로 JSON 한 개만 작성하세요. kind는 task(할 일) 또는 schedule(일정), date는 YYYY-MM-DD입니다. 다른 필드는 넣지 마세요. 예시 "+sample;
  content.append(el("p","외부 AI에 아래 형식을 알려주고 받은 JSON을 붙여 넣으세요. 모임 정보는 전송되지 않습니다."),el("p",sample),
   act("요청 형식 복사","button-ghost",async()=>{try{await navigator.clipboard.writeText(template);status.textContent="형식을 복사했습니다.";}catch{status.textContent=template;}}),
   input,act("제안 미리보기","button-primary",async()=>{
    if(!current())return;
    let data;
    try{data=proposal(input.value);}catch{status.textContent="형식이나 날짜를 확인하세요. 일정·할 일 제안만 허용됩니다.";return;}
    await prepareAssistantWork(data.kind,"","외부 제안",data);
   }),status);
  return;
 }
 const title=makeField("할 일","work-title","text",fields.title),date=makeField("첫 마감일","work-date","date",fields.date);
 title.querySelector("input").maxLength=120;
 content.append(title,date,el("p","반복 주기와 종료일, 담당자는 다음 등록 화면에서 선택하세요."),status);
 if(!canManageOrg(org)||!workspaceHas("tasks")){status.textContent="할 일 기능을 사용하는 소유자·관리자만 등록할 수 있습니다.";return;}
 content.append(act("할 일 등록 화면 열기","button-primary",async()=>{
  if(!current()||$("module-dialog").open)return;
  const name=title.querySelector("input").value.trim(),day=date.querySelector("input").value;
  if(!name){status.textContent="할 일을 입력하세요.";return;}
  await openModule("tasks");
  if(!current()||activeModule!=="tasks"||!$("module-dialog").open)return;
  const f=$("task-editor-form");if(!f){status.textContent="등록 권한을 확인하세요.";return;}
  $("task-title").value=name;$("task-deadline").value=day;
  $("task-repeat").value=repeatFromText(question);$("task-repeat").dispatchEvent(new Event("change"));
  aiForms.set(f,{viewer,org:org.id,kind:source+" · 할 일"});
  const panel=f.closest("details");if(panel)panel.open=true;
  f.scrollIntoView({block:"nearest"});moduleMsg("내용을 검토하고 등록을 눌러 주세요.",true);
 }));
}
function repeatFromText(q){return /격주|2주마다/.test(q)?"biweekly":/매주/.test(q)?"weekly":/매월/.test(q)?"monthly":"once";}
async function prepareAssistantWork(kind,question,source="도우미",provided=null){
 const reportMode=kind==="report"||kind==="handoff";
 const org=selectedOrg,viewer=currentUserId;
 if(!org||!viewer||$("workspace-view").hidden){momoAiStatus("먼저 나의 모임에서 모임을 선택해 주세요.");return;}
 if(reportMode&&!canManageOrg(org)){momoAiStatus("운영보고서와 인수인계는 소유자와 관리자만 조회할 수 있습니다.");return;}
 const {dialog,content}=attendanceDialog(draftKinds[kind]||toolsMenu[kind],"assistant-work");
 const current=()=>dialog.open&&viewer===currentUserId&&selectedOrg?.id===org.id&&!$("workspace-view").hidden;
 const allowed=key=>workspaceHas(key)&&(key==="tasks"?canManageOrg(org):canOperate(key,"create"));
 document.body.append(dialog);
 if(!openModuleDialog(dialog)){dialog.remove();return;}
 setMomoAiPanel(false);
 const status=el("p",null,"message");status.setAttribute("role","status");
 const output=el("textarea");output.rows=reportMode?13:7;
 output.setAttribute("aria-label","검토할 내용");
 const actions=el("div",null,"module-actions");
 content.append(el("strong",org.name),el("small",reportMode?"관리자용 · 저장이나 공유 전에 수치를 확인하세요.":"초안은 이 창을 닫으면 사라집니다. 실제 저장은 등록 화면에서 진행하세요.","muted"));
 const fields=provided?{...provided,time:"",place:""}:draftFields(speechText(question),koreaDay());
 if(["task","proposal","history"].includes(kind))return extendedWork(kind,{org,viewer,status,content,current,fields,question,source});
 function tools(){
  actions.append(act("복사","button-ghost",async()=>{
   try{await navigator.clipboard.writeText(output.value);status.textContent="복사했습니다.";}
   catch{output.focus();output.select();status.textContent="선택된 내용을 직접 복사해 주세요.";}
  }));
  actions.append(act("텍스트 저장","button-ghost",()=>{
   if(!current())return;
   const url=URL.createObjectURL(new Blob(["\ufeff",output.value],{type:"text/plain;charset=utf-8"}));
   const link=el("a");link.href=url;link.download="모모_"+(draftKinds[kind]||toolsMenu[kind])+"_"+koreaDay()+".txt";
   content.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }));
 }
 if(reportMode){
  content.append(status);
  status.textContent="이 모임의 운영 기록을 확인하고 있습니다…";
  const membership=await withListTimeout(supabase.from("organization_memberships").select("role").eq("organization_id",org.id).eq("user_id",viewer).eq("status","active").maybeSingle()).catch(()=>null);
  if(!current())return;
  if(!membership?.data||!canManageOrg(membership.data)){status.textContent="관리자 권한을 확인하지 못했습니다.";return;}
  const day=koreaDay();
  const ops=await collectOps(org,day,kind==="handoff",current);
  if(!current())return;
  if(kind==="handoff"){
   output.value=[org.name+" 운영 인수인계 · "+day,...ops,"추가 전달 사항\n"].join("\n\n");
   status.textContent=ops.length?"담당자와 일정을 확인하고 필요한 내용을 보충하세요.":"일정과 할 일 모듈이 꺼져 있습니다.";
   tools();content.append(output,actions);return;
  }
  const ids=["members.count","attendance.month","dues.summary","finance.month"];
  const specs=ids.map(id=>resolveAction({id,version:1})).filter(s=>s&&workspaceHas(s.module));
  if(!specs.length&&!ops.length){status.textContent="사용 중인 회원·출석·회비·재정 기능이 없습니다.";return;}
  const sections=await Promise.all(specs.map(async spec=>{
   const result=await withListTimeout(assistantReport(spec,org,viewer,current)).catch(()=>null);
   const label={"members":"회원","attendance":"출석","dues":"회비","finance":"재정"}[spec.module];
   return "【"+label+"】\n"+(result?.module===spec.module?result.text.slice(org.name.length+3):"조회하지 못했습니다. 해당 관리 화면을 확인하세요.");
  }));
  if(!current())return;
  output.value=reportText(org.name,day,[...sections,...ops]);
  status.textContent="사용 중인 항목만 표시합니다. 이 창에서 수정해도 원본 기록은 바뀌지 않습니다.";
  tools();content.append(output,actions);return;
 }

 const nodes={};
 const fieldBox=el("div");
 for(const [key,label,type] of [["title","행사명","text"],["date","날짜","date"],["time","시간","time"],["place","장소","text"]]){
  const item=makeField(label,"draft-"+key,type,fields[key]);nodes[key]=item.querySelector("input");fieldBox.append(item);
 }
 function values(){return Object.fromEntries(Object.entries(nodes).map(([k,node])=>[k,node.value.trim()]));}
 let last="",scheduleId="";
 function fill(){
  last=kind==="schedule"?"":buildDraft(kind,org.name,values());
  output.value=last;
 }
 fill();
 fieldBox.addEventListener("input",()=>{scheduleId="";if(output.value===last)fill();else status.textContent="수정한 내용은 유지했습니다. 행사 정보가 본문과 일치하는지 확인하세요.";});
 if(kind!=="schedule"&&workspaceHas("schedule")){
  const choose=act("기존 일정 불러오기","button-ghost",async()=>{
   if(choose.disabled||!current())return;
   choose.disabled=true;
   try{
    const rows=await withListTimeout(loadPagedRows(()=>supabase.from("organization_schedules").select("id,title,event_date,event_time,location").eq("organization_id",org.id).order("event_date",{ascending:false}).order("id")));
    if(!current())return;
    if(!rows.length){status.textContent="등록된 일정이 없습니다.";return;}
    const select=el("select");select.setAttribute("aria-label","기존 일정 선택");
    select.append(new Option("일정 선택",""));
    for(const r of rows)select.append(new Option(r.event_date+" · "+r.title,r.id));
    select.onchange=()=>{
     const r=rows.find(x=>x.id===select.value);if(!r)return;
     if(!confirm("선택한 일정으로 입력 내용과 초안을 바꿀까요?")){select.value="";return;}
     scheduleId=r.id;nodes.title.value=r.title;nodes.date.value=r.event_date;nodes.time.value=r.event_time?.slice(0,5)||"";nodes.place.value=r.location||"";fill();status.textContent="";
    };
    choose.replaceWith(select);
   }catch{status.textContent="일정을 불러오지 못했습니다. 직접 입력하거나 다시 시도하세요.";}
   finally{choose.disabled=false;}
  });
  content.append(choose);
 }
 const label=el("label",kind==="checklist"?"준비 목록 · 한 줄에 한 항목":kind==="schedule"?"일정 내용 (선택)":"공지 본문");
 label.append(output);content.append(fieldBox,label,status,actions);
 if(kind!=="schedule")actions.append(act("초안 다시 작성","button-ghost",()=>{if(output.value===last||confirm("수정한 초안을 다시 작성할까요?")){fill();status.textContent="";}}));
 const target=kind==="notice"?"notices":kind==="schedule"?"schedule":"tasks";
 async function transfer(data){
  if(!current()||!allowed(target)||$("module-dialog").open)return;
  status.textContent="등록 화면을 불러오는 중…";
  await openModule(target);
  if(!current()||activeModule!==target||!$("module-dialog").open||!allowed(target))return;
  const form=$(target==="tasks"?"task-editor-form":target==="schedule"?"schedule-form":"notice-form");
  if(!form||!$("module-content").contains(form)){status.textContent="등록 화면을 확인하지 못했습니다. 초안은 유지됩니다.";return;}
  for(const [id,value] of Object.entries(data)){
   const node=form.querySelector("#"+id);
   if(node){node.value=value;node.dispatchEvent(new Event("input",{bubbles:true}));}
  }
  aiForms.set(form,{viewer,org:org.id,kind:source+" · "+draftKinds[kind]});
  if(target==="schedule"&&$("s-repeat")){
   $("s-repeat").value=repeatFromText(question);$("s-repeat").dispatchEvent(new Event("input"));
  }
  const panel=form.closest("details");if(panel)panel.open=true;
  form.scrollIntoView({block:"start"});
  moduleMsg("초안을 불러왔습니다. 내용을 확인하고 등록을 눌러 주세요.",true);
  status.textContent="등록 화면을 닫으면 초안으로 돌아옵니다.";
 }
 if(allowed(target)){
  if(kind==="checklist"){
   const list=el("div");content.append(list);
   const show=()=>{
    list.replaceChildren();
    const tasks=[...new Set(output.value.split("\n").map(s=>s.trim()).filter(Boolean))];
    if(!tasks.length){status.textContent="준비할 일을 한 줄씩 입력하세요.";return;}
    for(const task of tasks)list.append(act(task+" · 할 일로 옮기기","button-ghost",()=>{
     const title=[values().title,task].filter(Boolean).join(" · ");
     if(title.length>120){status.textContent="행사명과 할 일을 합쳐 120자 이내로 줄여 주세요.";return;}
     transfer({"task-title":title,"task-schedule":scheduleId});
    }));
   };
   output.addEventListener("input",()=>list.replaceChildren());
   fieldBox.addEventListener("input",()=>list.replaceChildren());
   actions.append(act("할 일 선택","button-primary",show));
   const invalidate=()=>list.replaceChildren();
   content.addEventListener("change",e=>{if(e.target.tagName==="SELECT")invalidate();});
   actions.firstElementChild.addEventListener("click",invalidate);
  }else actions.append(act(kind==="notice"?"공지 등록 화면 열기":"일정 등록 화면 열기","button-primary",()=>{
   const v=values();
   if(!v.title||(kind==="schedule"&&!v.date)){status.textContent="행사명을 입력하고 일정 등록 시 날짜도 선택하세요.";return;}
   if(kind==="notice"&&!output.value.trim()){status.textContent="공지 본문을 입력하세요.";return;}
   transfer(kind==="notice"?{"n-title":v.title+" 안내","n-content":output.value}:{"s-title":v.title,"s-date":v.date,"s-time":v.time,"s-location":v.place,"s-content":output.value});
  }));
 }else status.textContent="등록하려면 해당 기능을 켜고 등록 권한을 확인하세요. 초안은 복사할 수 있습니다.";
 tools();
}

async function momoAiSubmit(question,fromVoice=false){
 const q=question.trim();if(!q)return;
 const transaction=transactionDraft(q,koreaDay());
 if(transaction){
  assistantGeneration++;
  if(!currentUserId||!selectedOrg||$("workspace-view").hidden)return momoAiStatus("먼저 나의 모임에서 모임을 선택해 주세요.");
  if(!workspaceHas("finance")||!canOperate("finance","create"))return momoAiStatus("이 모임의 재정관리 사용 여부와 거래 등록 권한을 확인하세요.");
  if($("module-dialog").open)return momoAiStatus("현재 창을 닫고 다시 시도해 주세요.");
  setMomoAiPanel(false);
  await openModule("finance",transaction);
  return;
 }
 const work=workIntent(q)||draftKind(q);
 if(work){
  assistantGeneration++;momoAiAddMessage(q,"user");momoAiStatus("");
  try{await prepareAssistantWork(work,q,fromVoice?"음성":"도우미");}catch{momoAiStatus("업무 준비 화면을 열지 못했습니다. 다시 시도하세요.");}
  return;
 }
 const viewer=currentUserId,org=selectedOrg,workspace=!$("workspace-view").hidden;
 const generation=++assistantGeneration;
 const valid=()=>generation===assistantGeneration&&currentUserId===viewer&&selectedOrg?.id===org?.id&&workspace===!$("workspace-view").hidden;
 const labels=workspace?Object.fromEntries(Object.entries(momoAiModuleCards()).map(([key,card])=>[key,card.querySelector("h3")?.textContent])):{};
 const intent=parseAction(q);
 momoAiAddMessage(q,"user");
 let answer;
 try{
  if(intent)momoAiStatus("모임 기록을 확인하고 있습니다…");
  answer=intent?await runAssistantRead(intent,org,viewer):localModuleHelp(q,labels);
 }catch{answer={text:"기록을 확인하지 못했습니다. 잠시 후 다시 조회해 주세요."};}
 if(!valid())return;
 const {hint,button}=momoAiAction(answer);
 const response=[answer.text,hint].filter(Boolean).join(" ");
 momoAiAddMessage(response,"bot",button);
 momoAiStatus("");
 if(fromVoice&&!$("momo-ai-panel").classList.contains("hidden")){
  if(["finance","dues"].includes(resolveAction(intent)?.module))momoAiStatus("금액과 회비 정보는 답변 듣기를 눌러 들을 수 있습니다.");
  else momoAiSpeak(response);
 }
}
const shortcuts=$("momo-ai-shortcuts");
const quickReport=el("select");
quickReport.setAttribute("aria-label","모임 현황 조회");
quickReport.append(new Option("업무 준비·조회 선택",""));
const workGroup=el("optgroup");workGroup.label="업무 준비";
for(const label of Object.values({...draftKinds,...toolsMenu}))workGroup.append(new Option(label,label));
quickReport.append(workGroup);
for(const [name,keys] of [["회원·출석",["members","attendance"]],["회비·재정",["dues","finance"]],["일정·알림",["schedule",undefined]]]){
 const group=el("optgroup");group.label=name;
 for(const item of actionCatalog.filter(x=>keys.includes(x.module)))group.append(new Option(item.label,item.label));
 quickReport.append(group);
}
quickReport.onchange=()=>{const label=quickReport.value;quickReport.value="";if(label)momoAiSubmit(label);};
shortcuts.append(quickReport);
for(const [label,question] of [["지출 등록","지출 등록"],["수입 등록","수입 등록"],["공지 초안","공지 초안"],["행사 준비","행사 준비 목록"],["내 출석","올해 내 출석"],["회비 현황","회비 현황"],["오늘 일정","오늘 일정"],["안 읽은 알림","안 읽은 알림"],...helpShortcuts]){
 shortcuts.append(act(label,"momo-ai-shortcut",()=>momoAiSubmit(question)));
}
$("momo-ai-toggle").addEventListener("click",()=>setMomoAiPanel($("momo-ai-panel").classList.contains("hidden")));
$("momo-ai-close").addEventListener("click",()=>setMomoAiPanel(false,true));
$("momo-ai-panel").addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();setMomoAiPanel(false,true);}});
$("momo-ai-form").addEventListener("submit",event=>{
 event.preventDefault();const input=$("momo-ai-input");
 momoAiSubmit(input.value);input.value="";
});
$("momo-ai-mic").addEventListener("click",()=>{
 if(momoAi.recognition){stopMomoAiRecording();momoAiStatus("음성 입력을 취소했습니다.");return;}
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Recognition){momoAiStatus("이 브라우저에서는 음성 입력을 지원하지 않습니다. 질문 버튼이나 글로 입력해 주세요.");return;}
 const recognition=new Recognition();
 momoAi.recognition=recognition;
 recognition.lang="ko-KR";recognition.interimResults=false;recognition.maxAlternatives=1;
 const mic=$("momo-ai-mic");mic.classList.add("recording");mic.setAttribute("aria-pressed","true");mic.textContent="⏹ 듣는 중";
 momoAiStatus("질문을 말씀해 주세요. 말이 끝나면 자동으로 답합니다.");
 let transcript="",problem="";
 recognition.onresult=event=>{transcript=event.results?.[0]?.[0]?.transcript?.trim()||"";};
 recognition.onerror=event=>{problem=event.error==="not-allowed"?"마이크 사용 권한을 허용해 주세요.":event.error==="no-speech"?"음성이 들리지 않았습니다. 다시 말씀해 주세요.":"음성 입력에 문제가 생겼습니다. 질문 버튼이나 글로 입력해 주세요.";};
 recognition.onend=()=>{
  if(momoAi.recognition!==recognition)return;
  momoAi.recognition=null;stopMomoAiRecording();
  if(problem)momoAiStatus(problem);
  else if(transcript)momoAiSubmit(transcript,true);
  else momoAiStatus("질문이 들리지 않았습니다. 다시 말하거나 글로 입력해 주세요.");
 };
 try{recognition.start();}
 catch{stopMomoAiRecording();momoAiStatus("마이크를 시작하지 못했습니다. 다시 시도해 주세요.");}
});

const createIntentKey="momo-create-after-sign-in";
function takeCreateIntent(){
 try{
  const timestamp=Number(localStorage.getItem(createIntentKey));
  localStorage.removeItem(createIntentKey);
  const age=Date.now()-timestamp;
  return timestamp>0&&age>=0&&age<86400000;
 }catch{return false;}
}
$("landing-create").addEventListener("click",()=>{
 if(currentUserId){
  if(!$("nickname-dialog").open)showNicknameDialog(true);
  return;
 }
 try{localStorage.setItem(createIntentKey,String(Date.now()));}catch{}
 setAuthMode("signup");
 message("auth-message","가입하거나 로그인하면 모임 만들기로 이어집니다.",true);
 $("auth-form").scrollIntoView({block:"center"});
});
for(const type of ["privacy","terms"]){
 $(type+"-open").addEventListener("click",()=>$(type+"-dialog").showModal());
}
const betaFeedbackForm=$("beta-feedback-form");
const betaFeedbackDialog=$("beta-feedback-dialog");
const betaHistory=$("beta-history")||document.createElement("details"),betaList=$("beta-list")||document.createElement("div"),betaMore=$("beta-more")||document.createElement("button");
let betaEpoch=0,betaRetry=null,betaLimit=10,betaViewer=null;
function clearBeta(){
 $("beta-desk")?.replaceChildren();
 betaEpoch++;betaViewer=null;betaRetry=null;betaLimit=10;
 betaHistory.open=false;betaHistory.hidden=true;betaList.replaceChildren();betaMore.hidden=true;
 betaFeedbackForm.reset();betaFeedbackForm.hidden=true;
}
betaFeedbackDialog.addEventListener("close",()=>{if(!betaFeedbackDialog.open)clearBeta();});
$("beta-feedback-open").addEventListener("click",()=>{
 clearBeta();betaViewer=currentUserId;
 betaHistory.hidden=betaFeedbackForm.hidden=!currentUserId;
 message("beta-feedback-status",currentUserId?"":"오류 신고와 개선 요청은 로그인 후 보낼 수 있습니다.");
 betaFeedbackDialog.showModal();
 const host=$("beta-desk"),viewer=betaViewer;
 if(host&&viewer&&supabase.rpc)import("./modules/beta-tools.mjs?v=1").then(m=>m.mountDesk({host,db:supabase,valid:()=>viewer===currentUserId&&betaViewer===viewer&&betaFeedbackDialog.open})).catch(()=>{});
});
async function betaRead(){
 const user=betaViewer,epoch=++betaEpoch;
 const valid=()=>user&&currentUserId===user&&betaFeedbackDialog.open&&betaHistory.open&&epoch===betaEpoch;
 if(!valid())return;
 betaList.textContent="불러오는 중…";betaMore.hidden=true;
 try{
  const {data,error}=await withListTimeout(supabase.from("momo_beta_feedback")
   .select("category,message,status,created_at,reply,id").eq("user_id",user)
   .order("created_at",{ascending:false}).order("id",{ascending:false}).limit(betaLimit+1));
  if(!valid())return;
  if(error||!data)throw error;
  betaList.replaceChildren();
  if(!data.length)betaList.textContent="보낸 의견이 없습니다.";
  for(const item of data.slice(0,betaLimit)){
   const row=document.createElement("article");
   const add=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;row.append(n);};
   const status={received:"접수",reviewing:"검토 중",resolved:"처리 완료",closed:"종료"}[item.status]||"확인 중";
   const category={bug:"오류 신고",suggestion:"개선 요청",accessibility:"사용 불편",other:"기타"}[item.category];
   add("strong",category+" · "+status);
   add("small",new Date(item.created_at).toLocaleString("ko-KR"));
   add("p",item.message);
   if(item.reply){add("strong","운영자 답변");add("p",item.reply);}
   betaList.append(row);
  }
  betaMore.hidden=data.length<=betaLimit;
 }catch{if(valid())betaList.textContent="조회하지 못했습니다. 새로고침을 눌러 주세요.";}
}
betaHistory.ontoggle=()=>{if(betaHistory.open)betaRead();else betaEpoch++;};
if($("beta-refresh"))$("beta-refresh").onclick=betaRead;
betaMore.onclick=()=>{betaLimit+=10;betaRead();};
betaFeedbackForm.addEventListener("submit",async e=>{
 e.preventDefault();
 const user=currentUserId,button=$("beta-feedback-submit"),field=$("beta-feedback-message"),kind=$("beta-feedback-category");
 const content=field.value.trim(),category=kind.value;
 if(!user||user!==betaViewer||button.disabled)return;
 if(Array.from(content).length<5||content.length>1000)return message("beta-feedback-status","앞뒤 공백을 제외하고 5자 이상 입력해 주세요.");
 if(!betaRetry||betaRetry.message!==content||betaRetry.category!==category)
  betaRetry={category,message:content,app_version:"0.9-prebeta",request_id:crypto.randomUUID()};
 const payload=betaRetry;
 const valid=()=>user===currentUserId&&betaFeedbackDialog.open&&payload===betaRetry;
 setBusy(button,true,"접수 중…");field.readOnly=true;kind.disabled=true;
 try{
  const {error}=await withListTimeout(supabase.from("momo_beta_feedback").insert(payload));
  if(error&&error.code==="23505"){
   const check=await withListTimeout(supabase.from("momo_beta_feedback").select("message,category").eq("user_id",user).eq("request_id",payload.request_id).maybeSingle());
   if(check.error||check.data?.message!==content||check.data?.category!==category)throw error;
  }else if(error)throw error;
  if(valid()){
   betaFeedbackForm.reset();betaRetry=null;
   message("beta-feedback-status","의견이 접수되었습니다. 내 의견에서 처리 결과를 확인하세요.",true);
   if(betaHistory.open)betaRead();
  }
 }catch{
  if(valid())message("beta-feedback-status","접수 여부를 내 의견에서 확인한 뒤 다시 시도해 주세요.");
 }finally{setBusy(button,false);field.readOnly=false;kind.disabled=false;}
});
let withdrawalEpoch=0;
const withdrawalDialog=$("withdrawal-dialog"),withdrawalSubmit=$("withdrawal-submit"),withdrawalCancel=$("withdrawal-cancel");
async function withdrawalAction(action){
 const user=currentUserId;
 if(!user||!withdrawalDialog.open)return;
 if(action==="submit"&&!confirm("모모 계정 탈퇴를 요청할까요?"))return;
 if(action==="cancel"&&!confirm("탈퇴 요청을 취소하고 계정을 유지할까요?"))return;
 const token=++withdrawalEpoch;
 const valid=()=>withdrawalDialog.open&&currentUserId===user&&withdrawalEpoch===token;
 withdrawalSubmit.disabled=true;
 if(withdrawalCancel)withdrawalCancel.hidden=true;
 message("withdrawal-status","접수 내역을 확인하고 있습니다.");
 try{
  const table=()=>supabase.from("account_withdrawal_requests");
  if(action==="submit"){
   const {error}=await withListTimeout(table().insert({user_id:user}));
   if(error&&error.code!=="23505")throw error;
  }
  if(action==="cancel"){
   const {error}=await withListTimeout(table().delete().eq("user_id",user).is("review_started_at",null));
   if(error)throw error;
  }
  if(!valid())return;
  const {data,error}=await withListTimeout(table().select("requested_at,review_started_at").eq("user_id",user).maybeSingle());
  if(!valid())return;
  if(error)throw error;
  withdrawalSubmit.disabled=!!data;
  if(withdrawalCancel)withdrawalCancel.hidden=!data||!!data.review_started_at;
  message("withdrawal-status",data?(data.review_started_at?"운영자가 검토 중입니다.":"탈퇴 요청이 접수되었습니다.")+" · "+new Date(data.requested_at).toLocaleString("ko-KR"):action==="cancel"?"탈퇴 요청을 취소했습니다.":"접수된 요청이 없습니다.",true);
 }catch{if(valid())message("withdrawal-status","처리 결과를 확인하지 못했습니다. 창을 닫고 다시 열어 확인하세요.");}
}
$("withdrawal-open").addEventListener("click",()=>{if(currentUserId){withdrawalDialog.showModal();withdrawalAction("check");}});
withdrawalSubmit.onclick=()=>withdrawalAction("submit");
if(withdrawalCancel)withdrawalCancel.onclick=()=>withdrawalAction("cancel");
supabase.auth.onAuthStateChange((event,session)=>{
 $("withdrawal-open").hidden=!session;
 if(session?.user.id!==currentUserId&&withdrawalDialog.open)withdrawalDialog.close();
 if(!session||(betaViewer&&session.user.id!==betaViewer)){clearBeta();if(betaFeedbackDialog.open)betaFeedbackDialog.close();}
 if(session){
  setMomoAiVisibility(true);
  if(event==="SIGNED_IN"&&session.user.id!==currentUserId&&!$("auth-submit").disabled)
   setTimeout(()=>{if(session.user.id!==currentUserId&&!$("auth-submit").disabled)loadWorkspace().catch(console.warn);},0);
 }else{
  setMomoAiVisibility(false);
  clearWorkspaceIdentity();
  showView("auth-view");
 }
});
try{
 const {data:{session}}=await supabase.auth.getSession();
 if(session)await loadWorkspace();
 else{
  showView("auth-view");
  await loadInvitePreview();
 }
}catch(error){
 if(!$("startup-view").hidden)showView("auth-view");
 console.warn("시작 화면을 열지 못했습니다.",error);
}
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js", { scope:"./" })
    .catch(error => console.warn("모모 서비스 워커 등록 실패:",error));
}
setInterval(()=>{
  if(!document.hidden&&!$("dashboard-view").classList.contains("hidden"))loadDashboardNotifications();
},60000);
let hiddenSince=0;
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){hiddenSince=Date.now();return;}
 if(!currentUserId||!hiddenSince||Date.now()-hiddenSince<30000)return;
 hiddenSince=0;
 if(!$("dashboard-view").hidden)loadDashboardNotifications();
 else if(!$("workspace-view").hidden&&selectedOrg){
  refreshPendingJoinAlert(true);
  loadOrganizationNotifications();
 }
});

// 확장 모듈 v2: 일정, 공지, 사진첩, 자료실, 식사 참석
function makeTextArea(label,id,value,placeholder){
 const w=el("label",label),x=el("textarea");x.id=id;x.value=value||"";x.placeholder=placeholder||"";x.rows=5;w.append(x);return w;
}
function moduleDate(value){return value?new Date(value+"T00:00:00").toLocaleDateString("ko-KR"):"-";}
function safeExternalUrl(value){
 try{const u=new URL(value);return ["http:","https:"].includes(u.protocol)?u.href:null;}catch{return null;}
}
const scheduleSurveyChoices=[["yes","참석 가능"],["no","참석 어려움"],["maybe","미정"]];

function scheduleSurveyKoreaDate(){
 return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}

function openScheduleSurvey(schedule,root,organization){
 const {dialog,content}=attendanceDialog("참석 가능 인원 조사","schedule-survey-dialog");
 const deadline=schedule.attendance_survey_deadline||schedule.event_date;
 const userId=currentUserId;
 const canSeeTotals=["owner","admin","manager"].includes(organization.role);
 const status=el("p",null,"message");
 status.setAttribute("role","status");
 const body=el("div");
 content.append(el("h3",schedule.title),el("p","행사 "+schedule.event_date+" · 응답 마감 "+deadline+" (한국 시간)"),status,body);
 root.append(dialog);
 if(!openModuleDialog(dialog)){dialog.remove();return;}
 const isCurrent=()=>dialog.open&&selectedOrg?.id===organization.id&&currentUserId===userId;
 const responseQuery=()=>supabase.from("schedule_attendance_responses").select("user_id,response")
  .eq("organization_id",organization.id).eq("schedule_id",schedule.id);

 async function load(){
  const responses=await loadPagedRows(()=> {
   const query=responseQuery();
   return (canSeeTotals?query:query.eq("user_id",userId)).order("user_id");
  });
  if(!isCurrent())return;
  const mine=responses.find(row=>row.user_id===userId)?.response;
  const choiceLabel=scheduleSurveyChoices.find(([value])=>value===mine)?.[1]||"미응답";
  body.replaceChildren(el("p","내 응답 · "+choiceLabel));
  if(canSeeTotals){
   const counts=scheduleSurveyChoices.map(([value,label])=>label+" "+responses.filter(row=>row.response===value).length+"명");
   body.append(el("p",counts.join(" · "),"attendance-summary"));
  }
  if(scheduleSurveyKoreaDate()>deadline){
   body.append(el("p","응답이 마감되었습니다.","muted"));
   return;
  }
  const actions=el("div",null,"module-tools");
  actions.setAttribute("role","group");
  actions.setAttribute("aria-label","나의 참석 가능 여부");
  const buttons=scheduleSurveyChoices.map(([response,label])=>{
   const button=act(label,mine===response?"button-primary":"button-ghost",async()=>{
    if(!isCurrent()||button.disabled)return;
    if(scheduleSurveyKoreaDate()>deadline){status.textContent="응답이 마감되었습니다.";return;}
    for(const control of buttons)control.disabled=true;
    status.textContent="응답을 저장하는 중…";
    try{
     const result=await supabase.from("schedule_attendance_responses").upsert({
      organization_id:organization.id,schedule_id:schedule.id,user_id:userId,response,updated_at:new Date().toISOString()
     },{onConflict:"organization_id,schedule_id,user_id"});
     if(result.error)throw result.error;
    }catch(error){
     if(isCurrent())status.textContent="응답을 저장하지 못했습니다. 일정이 마감됐는지 확인하고 다시 시도해 주세요.";
     return;
    }finally{
     for(const control of buttons)control.disabled=false;
    }
    if(!isCurrent())return;
    status.textContent="응답을 저장했습니다.";
    try{await load();}
    catch(error){if(isCurrent())status.textContent="응답은 저장됐습니다. 조사 창을 다시 열면 최신 응답을 볼 수 있습니다.";}
   });
   button.setAttribute("aria-pressed",String(mine===response));
   return button;
  });
  actions.append(...buttons);
  body.append(actions);
 }
 status.textContent="응답을 불러오는 중…";
 load().then(()=>{if(isCurrent())status.textContent="";}).catch(()=>{
  if(isCurrent())status.textContent="응답을 불러오지 못했습니다. 조사 창을 다시 열어 주세요.";
 });
}

function runningDistance(meters){
 return new Intl.NumberFormat("ko-KR",{maximumFractionDigits:2}).format(meters/1000)+"km";
}
function runningDuration(seconds){
 return (Math.floor(seconds/60))+"분 "+(seconds%60)+"초";
}
function runningPace(meters,seconds){
 const pace=Math.round(seconds*1000/meters);
 return runningDuration(pace)+"/km";
}

function ridingSpeed(meters,seconds){
 return new Intl.NumberFormat("ko-KR",{maximumFractionDigits:1}).format(meters*3.6/seconds)+"km/h";
}

async function renderActivityLogs(month=localToday().slice(0,7),kind=null){
 const riding=kind!==null;
 const moduleKey=riding?"riding":"running";
 const tableName=riding?"organization_riding_logs":"organization_running_logs";
 const label=riding?"라이딩":"러닝";
 const metric=riding?ridingSpeed:runningPace;
 const maxDistance=riding?2000:500;
 const refresh=(nextMonth=month)=>renderActivityLogs(nextMonth,kind);
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const current=()=>selectedOrg?.id===org.id&&currentUserId===userId&&activeModule===moduleKey&&$("module-dialog").open;
 root.replaceChildren(el("p",label+" 기록을 불러오는 중…","muted"));
 const start=month+"-01";
 const [year,number]=month.split("-").map(Number);
 const end=new Date(Date.UTC(year,number,1)).toISOString().slice(0,10);
 const [rows,total]=await Promise.all([
  loadPagedRows(()=>{
   const query=supabase.from(tableName).select("id,run_date,distance_m,duration_s"+(riding?",route":""))
    .eq("organization_id",org.id).eq("user_id",userId).gte("run_date",start).lt("run_date",end);
   return (riding?query.eq("kind",kind):query).order("run_date",{ascending:false}).order("id");
  }),
  supabase.rpc(riding?"riding_month_total":"running_month_total",
   {p_org:org.id,p_month:start,...(riding?{p_kind:kind}:{})}).single()
 ]);
 if(!current())return;
 const monthField=makeField("조회 월","running-month","month",month);
 const input=monthField.querySelector("input");
 input.addEventListener("change",()=>{if(/^\d{4}-\d{2}$/.test(input.value))refresh(input.value).catch(error=>moduleMsg(error.message));});
 root.replaceChildren();
 if(riding){
  const tabs=el("div",null,"module-tools");
  tabs.setAttribute("role","group");
  tabs.setAttribute("aria-label","라이딩 종류");
  for(const [value,name] of [["bicycle","자전거"],["motorcycle","오토바이"]]){
   const tab=act(name,value===kind?"button-primary":"button-ghost",()=>renderActivityLogs(month,value).catch(error=>moduleMsg(error.message)));
   tab.setAttribute("aria-pressed",String(value===kind));
   tabs.append(tab);
  }
  root.append(tabs);
 }
 root.append(monthField);
 const personalDistance=rows.reduce((sum,row)=>sum+row.distance_m,0);
 const personalTime=rows.reduce((sum,row)=>sum+row.duration_s,0);
 root.append(el("p","내 기록 "+rows.length+"회 · "+runningDistance(personalDistance)+(personalDistance?(riding?" · 평균 속도 ":" · 평균 페이스 ")+metric(personalDistance,personalTime):""),"attendance-summary"));
 root.append(el("p",total.error?"모임 합계를 불러오지 못했습니다.":
  "모임 전체 "+total.data.runs+"회 · "+runningDistance(total.data.distance_m),"attendance-summary"));
 function editRun(run=null){
  const {dialog,content}=attendanceDialog(label+(run?" 기록 수정":" 기록 추가"),"running-edit-dialog");
  const form=makeForm("running-edit-form","기록 저장");
  const date=makeField("날짜","running-date","date",run?.run_date||localToday());
  const distance=makeField("거리 (km)","running-distance","number",run?run.distance_m/1000:"","예: 5.25");
  const minutes=makeField("시간 (분)","running-minutes","number",run?Math.floor(run.duration_s/60):"","");
  const seconds=makeField("나머지 시간 (초)","running-seconds","number",run?run.duration_s%60:0,"");
  const route=riding?makeField("코스 (선택)","riding-route","text",run?.route||"","예: 중랑천 왕복"):null;
  if(route)route.querySelector("input").maxLength=120;
  const value=field=>field.querySelector("input");
  value(date).max=localToday();
  value(distance).min="0.01";
  value(distance).max=String(maxDistance);
  value(distance).step="0.01";
  value(distance).inputMode="decimal";
  value(minutes).max="2880";
  value(seconds).max="59";
  const status=el("p",null,"message");
  status.setAttribute("role","status");
  form.prepend(date,...(route?[route]:[]),distance,minutes,seconds,status);
  content.append(form);
  root.append(dialog);
  if(!openModuleDialog(dialog)){dialog.remove();return;}
  const id=run?.id||crypto.randomUUID();
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||!current()||!dialog.open)return;
   const runDate=value(date).value;
   const km=Number(value(distance).value);
   const elapsed=Number(value(minutes).value)*60+Number(value(seconds).value);
   if(!runDate||runDate>localToday()||!Number.isFinite(km)||km<0.01||km>maxDistance||
      !Number.isInteger(elapsed)||elapsed<1||elapsed>172800){
    status.textContent="날짜, 거리, 운동 시간을 확인해 주세요.";
    return;
   }
   setBusy(button,true,"저장 중…");
   try{
    const values={run_date:runDate,distance_m:Math.round(km*1000),duration_s:elapsed,...(route?{route:value(route).value.trim()||null}:{})};
    const table=supabase.from(tableName);
    const query=run?table.update(values).eq("id",id).eq("organization_id",org.id).eq("user_id",userId):
     table.insert({...values,id,organization_id:org.id,user_id:userId,...(riding?{kind}:{})});
    const result=await query.select("id").maybeSingle();
    if(!run&&result.error?.code==="23505"){
     let lookup=supabase.from(tableName).select("id").eq("id",id)
      .eq("organization_id",org.id).eq("user_id",userId).eq("run_date",runDate)
      .eq("distance_m",values.distance_m).eq("duration_s",elapsed);
     if(riding){
      lookup=lookup.eq("kind",kind);
      lookup=values.route?lookup.eq("route",values.route):lookup.is("route",null);
     }
     const retry=await lookup.maybeSingle();
     if(retry.error||!retry.data)throw new Error("이전에 저장한 기록을 확인해 주세요.");
    }else if(result.error)throw result.error;
    else if(!result.data)throw new Error("저장할 기록을 찾을 수 없습니다.");
    toast(label+" 기록을 저장했습니다.");
    if(current()&&dialog.open){
     dialog.addEventListener("close",()=>{if(current())refresh(runDate.slice(0,7)).catch(error=>moduleMsg(error.message));},{once:true});
     closeModuleDialog(dialog);
    }
   }catch(error){if(dialog.open)status.textContent=error.message;}
   finally{setBusy(button,false);}
  });
 }
 root.append(act("＋ "+label+" 기록 추가","button-primary",()=>editRun()));
 for(const run of rows){
  const card=el("article",null,"notice-card");
  card.append(el("strong",run.run_date+(run.route?" · "+run.route:"")),el("p",runningDistance(run.distance_m)+" · "+runningDuration(run.duration_s)+" · "+metric(run.distance_m,run.duration_s)));
  const actions=el("div",null,"module-tools");
  const remove=act("삭제","button-danger",async()=>{
   if(!current()||remove.disabled||!confirm("이 "+label+" 기록을 삭제할까요?"))return;
   setBusy(remove,true,"삭제 중…");
   try{
    const result=await supabase.from(tableName).delete().eq("id",run.id).eq("organization_id",org.id).eq("user_id",userId);
    if(result.error)throw result.error;
    if(current())await refresh();
   }catch(error){if(current())moduleMsg(error.message);}
   finally{setBusy(remove,false);}
  });
  actions.append(act("수정","button-ghost",()=>editRun(run)),remove);
  card.append(actions);
  root.append(card);
 }
 if(!rows.length)root.append(el("p","이 달에 등록한 "+label+" 기록이 없습니다.","muted"));
}

function golfStandings(groups){
 const scored=groups.flatMap((group,index)=>group.players
  .filter(player=>Number.isInteger(player.strokes))
  .map(player=>({...player,group:index+1})));
 scored.sort((a,b)=>a.strokes-b.strokes||a.name.localeCompare(b.name,"ko")||a.group-b.group);
 let rank=0;
 return scored.map((player,index)=>{
  if(index===0||player.strokes!==scored[index-1].strokes)rank=index+1;
  return {...player,rank};
 });
}

async function renderGolfRounds(openId=null){
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const admin=canManageOrg(org);
 const current=()=>selectedOrg?.id===org.id&&activeModule==="golf"&&$("module-dialog").open;
 root.replaceChildren(el("p","라운드를 불러오는 중…","muted"));
 const rounds=await loadPagedRows(()=>supabase.from("organization_golf_rounds")
  .select("id,title,course,round_date,holes,groups,revision").eq("organization_id",org.id)
  .order("round_date",{ascending:false}).order("id"));
 if(!current())return;
 root.replaceChildren();
 function editRound(round=null){
  const {dialog,content}=attendanceDialog(round?"라운드 수정":"골프 라운드 등록","golf-round-dialog");
  const form=makeForm("golf-round-form","라운드 저장");
  const title=makeField("라운드 이름","golf-title","text",round?.title||"","예: 12월 정기 라운드");
  const date=makeField("라운드 날짜","golf-date","date",round?.round_date||localToday());
  const course=makeField("골프장","golf-course","text",round?.course||"","");
  const holes=makeSelect("홀 수","golf-holes",[["18","18홀"],["9","9홀"]],String(round?.holes||18));
  for(const field of [title,course])field.querySelector("input").maxLength=120;
  const groupHost=el("div",null,"golf-editor-groups");
  const status=el("p",null,"message");
  status.setAttribute("role","status");
  const groups=[];
  let nextKey=0;
  const add=act("조 추가","button-ghost",()=>addGroup());
  function renumberGroups(){
   groups.forEach((group,index)=>{group.legend.textContent=(index+1)+"조";group.remove.disabled=groups.length===1;});
   add.disabled=groups.length>=30;
  }
  function addGroup(existing={}){
   if(groups.length>=30)return;
   const key=++nextKey;
   const enclosure=el("fieldset",null,"golf-editor-group");
   const legend=el("legend");
   const tee=makeField("티오프 시간 (선택)","golf-tee-"+key,"time",existing.tee_time||"");
   const players=Array.from({length:4},(_,index)=>{
    const person=existing.players?.[index];
    const fields=el("div",null,"golf-player-fields");
    const name=makeField("참가자 "+(index+1),"golf-player-"+key+"-"+index,"text",person?.name||"","");
    const strokes=makeField("총타수","golf-strokes-"+key+"-"+index,"number",person?.strokes??"","");
    name.querySelector("input").maxLength=50;
    strokes.querySelector("input").max="999";
    fields.append(name,strokes);
    return {fields,name:name.querySelector("input"),strokes:strokes.querySelector("input")};
   });
   const remove=act("이 조 빼기","button-ghost",()=>{
    if(groups.length===1)return;
    groups.splice(groups.findIndex(group=>group.enclosure===enclosure),1);
    enclosure.remove();
    renumberGroups();
   });
   enclosure.append(legend,tee,...players.map(player=>player.fields),remove);
   groupHost.append(enclosure);
   groups.push({enclosure,legend,tee:tee.querySelector("input"),players,remove});
   renumberGroups();
  }
  for(const group of round?.groups||[{}])addGroup(group);
  form.prepend(title,date,course,holes,groupHost,add,status);
  content.append(form);
  root.append(dialog);
  if(!openModuleDialog(dialog)){dialog.remove();return;}
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||!current()||!dialog.open)return;
   status.textContent="";
   const count=Number(holes.querySelector("select").value);
   const values={title:title.querySelector("input").value.trim(),course:course.querySelector("input").value.trim(),
    round_date:date.querySelector("input").value,holes:count,groups:[]};
   if(!values.title||!values.course||!values.round_date){
    status.textContent="라운드 이름, 골프장, 날짜를 입력해 주세요.";
    return;
   }
   for(const [index,group] of groups.entries()){
    const players=[];
    for(const field of group.players){
     const name=field.name.value.trim();
     const raw=field.strokes.value;
     const strokes=raw===""?null:Number(raw);
     if(!name&&strokes===null)continue;
     if(!name||field.strokes.validity.badInput||
        (strokes!==null&&(!Number.isInteger(strokes)||strokes<count||strokes>999))){
      status.textContent=(index+1)+"조의 참가자 이름과 총타수를 확인해 주세요. 총타수는 "+count+"~999 사이 정수입니다.";
      return;
     }
     players.push({name,strokes});
    }
    if(!players.length){status.textContent=(index+1)+"조 참가자를 한 명 이상 입력해 주세요.";return;}
    values.groups.push({tee_time:group.tee.value||null,players});
   }
   setBusy(button,true,"저장 중…");
   try{
    const table=supabase.from("organization_golf_rounds");
    const query=round?table.update({...values,revision:round.revision+1}).eq("organization_id",org.id)
     .eq("id",round.id).eq("revision",round.revision):table.insert({...values,organization_id:org.id,created_by:userId});
    const result=await query.select("id").maybeSingle();
    if(result.error)throw result.error;
    if(!result.data){status.textContent="다른 관리자가 먼저 수정했습니다. 창을 닫고 새로고침한 뒤 다시 편집해 주세요.";return;}
    toast("라운드를 저장했습니다.");
    if(current()&&dialog.open){
     dialog.addEventListener("close",()=>{if(current())renderGolfRounds(result.data.id).catch(error=>moduleMsg(error.message));},{once:true});
     closeModuleDialog(dialog);
    }
   }catch(error){if(dialog.open)status.textContent=error.message;}
   finally{setBusy(button,false);}
  });
 }
 if(admin)root.append(act("＋ 골프 라운드 등록","button-primary",()=>editRound()));
 if(!rounds.length)root.append(el("p","등록된 골프 라운드가 없습니다.","muted"));
 for(const round of rounds){
  const card=el("article",null,"notice-card");
  const groups=round.groups;
  const details=el("details",null,"golf-round-details");
  details.open=round.id===openId;
  const ranked=golfStandings(groups);
  const numPlayers=groups.reduce((sum,group)=>sum+group.players.length,0);
  card.append(el("h3",round.title),el("p",round.round_date+" · "+round.course+" · "+round.holes+"홀 · "+numPlayers+"명","muted"));
  details.append(el("summary","조 편성·총타수 순위"));
  for(const [index,group] of groups.entries()){
   const heading=(index+1)+"조"+(group.tee_time?" · 티오프 "+group.tee_time:" · 시간 미정");
   details.append(el("p",heading+"\n"+group.players.map(player=>player.name+(player.strokes===null?"":" "+player.strokes+"타")).join(" · ")));
  }
  details.append(el("h4","총타수 순위"),ranked.length?
   makeTable(["순위","참가자","조","총타수"],ranked.map(entry=>[entry.rank+"위",entry.name,entry.group+"조",entry.strokes+"타"])):
   el("p","총타수가 입력되면 순위가 표시됩니다.","muted"));
  card.append(details);
  if(admin)card.append(act("조 편성·타수 수정","button-ghost",()=>editRound(round)));
  root.append(card);
 }
}

function eventExpensePreview(total,count){
 if(!Number.isInteger(total)||total<1||total>1000000000)return "총비용을 1원부터 10억원 사이로 입력해 주세요.";
 if(!count)return "분담할 참가자를 선택해 주세요.";
 if(count>500)return "참가자는 최대 500명까지 선택할 수 있습니다.";
 if(total<count)return "총비용은 참가자 수 이상이어야 합니다.";
 const base=Math.floor(total/count);
 const extra=total%count;
 return extra
  ?count+"명 · 앞 "+extra+"명 "+money(base+1)+", 나머지 "+(count-extra)+"명 "+money(base)
  :count+"명 · 1인당 "+money(base);
}

async function renderEventExpenses(openId=null){
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const admin=canManageOrg(org);
 const current=()=>selectedOrg?.id===org.id&&activeModule==="event_expenses"&&$("module-dialog").open;
 root.replaceChildren(el("p","정산 내역을 불러오는 중…","muted"));
 const [expenses,shares]=await Promise.all([
  loadPagedRows(()=>supabase.from("organization_event_expenses").select("id,title,event_date,total_amount")
   .eq("organization_id",org.id).order("event_date",{ascending:false}).order("id")),
  loadPagedRows(()=>{
   const q=supabase.from("organization_event_expense_shares").select("expense_id,user_id,amount,paid,paid_at,participant_order")
    .eq("organization_id",org.id);
   return (admin?q:q.eq("user_id",userId)).order("expense_id").order("participant_order");
  })
 ]);
 if(!current())return;
 root.replaceChildren();
 const sharesByExpense=new Map();
 for(const share of shares){
  if(!sharesByExpense.has(share.expense_id))sharesByExpense.set(share.expense_id,[]);
  sharesByExpense.get(share.expense_id).push(share);
 }

 if(admin){
  const editor=el("details",null,"custom-record-card");
  editor.append(el("summary","새 행사비 정산 등록"));
  root.append(editor);
  const rosterStatus=el("p",null,"muted");
  rosterStatus.setAttribute("role","status");
  editor.append(rosterStatus);
  let rosterLoading=false;
  let rosterLoaded=false;
  editor.addEventListener("toggle",async()=>{
   if(!editor.open||rosterLoading||rosterLoaded||!current())return;
   rosterLoading=true;
   rosterStatus.textContent="참가자 명단을 불러오는 중…";
   try{
    const [memberResult]=await Promise.all([callMemberManager("list"),refreshNicknameDirectory(org)]);
    if(!current()||!root.contains(editor))return;
    const members=(memberResult?.members||[]).filter(member=>member.status==="active")
     .sort((a,b)=>accountNickname(a.user_id).localeCompare(accountNickname(b.user_id),"ko")||a.user_id.localeCompare(b.user_id));
    if(!members.length){
     editor.append(el("p",memberTerms("모모에 가입한 활성 회원이 있어야 정산을 등록할 수 있습니다."),"muted"));
    }else{
     const form=makeForm("event-expense-form","정산 등록");
     const title=makeField("행사명","expense-title","text","","예: 송년회 식사비");
     const date=makeField("행사 날짜","expense-date","date",localToday());
     const total=makeMoneyField("총비용 (원)","expense-amount","");
     const amountInput=total.querySelector("input");
     title.querySelector("input").maxLength=120;
     amountInput.min="1";
     amountInput.max="1000000000";
     const picker=el("fieldset",null,"event-expense-participants");
     picker.append(el("legend","참가자"));
     const search=el("input");
     search.type="search";
     search.placeholder=memberTerms("회원 별명 검색");
     search.setAttribute("aria-label","참가자 별명 검색");
     const list=el("div",null,"event-expense-member-list");
     const preview=el("p",null,"attendance-summary");
     preview.setAttribute("role","status");
     const status=el("p",null,"message");
     status.setAttribute("role","status");
     const selected=new Set();
     const requestId=crypto.randomUUID();
     const refreshPreview=()=>{preview.textContent=eventExpensePreview(Number(amountInput.value),selected.size);};
     for(const preset of total.querySelectorAll(".money-preset"))preset.addEventListener("click",refreshPreview);
     const entries=members.map(member=>{
      const name=accountNickname(member.user_id);
      const label=el("label");
      const box=el("input");
      box.type="checkbox";
      box.addEventListener("change",()=>{
       if(box.checked)selected.add(member.user_id);
       else selected.delete(member.user_id);
       refreshPreview();
      });
      label.append(box,el("span",name));
      list.append(label);
      return {label,name:name.toLocaleLowerCase("ko")};
     });
     search.addEventListener("input",()=>{
      const term=search.value.trim().toLocaleLowerCase("ko");
      for(const entry of entries)entry.label.hidden=!entry.name.includes(term);
     });
     amountInput.addEventListener("input",refreshPreview);
     picker.append(search,list);
     form.prepend(title,date,total,picker,preview,status);
     activityPicker(form,{title:"expense-title",date:"expense-date"},["schedule","attendance","meals"]);
     editor.append(form);
     refreshPreview();
     form.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=form.querySelector('[type="submit"]');
      if(!current()||button.disabled)return;
      const name=title.querySelector("input").value.trim();
      const eventDate=date.querySelector("input").value;
      const amount=Number(amountInput.value);
      const participants=members.filter(member=>selected.has(member.user_id)).map(member=>member.user_id);
      if(!name||!eventDate){status.textContent="행사명과 날짜를 입력해 주세요.";return;}
      if(!Number.isInteger(amount)||amount<1||amount>1000000000||!participants.length||participants.length>500||amount<participants.length){
       status.textContent=eventExpensePreview(amount,participants.length);
       return;
      }
      if(!confirm((sameActivity(expenses,eventDate,name)?"같은 날짜와 이름의 정산이 이미 있습니다.\n":"")+name+" · "+money(amount)+"을 "+participants.length+"명에게 분담할까요?"))return;
      setBusy(button,true,"등록 중…");
      status.textContent="";
      try{
       const result=await supabase.rpc("create_event_expense",{
        p_id:requestId,p_org:org.id,p_title:name,p_date:eventDate,p_total:amount,p_participants:participants
       });
       if(result.error)throw result.error;
       toast("행사비 정산을 등록했습니다.");
       if(current())await renderEventExpenses(requestId);
      }catch(error){if(current())status.textContent=error.message;}
      finally{setBusy(button,false);}
     });
    }
    rosterStatus.remove();
    rosterLoaded=true;
   }catch{
    rosterStatus.textContent="참가자 명단을 불러오지 못했습니다. 등록 항목을 닫았다가 다시 열어 주세요.";
   }finally{rosterLoading=false;}
  });
 }

 for(const expense of expenses){
  const participants=sharesByExpense.get(expense.id)||[];
  if(!admin&&!participants.length)continue;
  const card=el("article",null,"notice-card");
  card.append(el("h3",expense.title),el("p","행사일 "+expense.event_date,"muted"));
  if(!admin){
   const own=participants[0];
   card.append(el("p","내 부담액 "+money(own.amount)+" · "+(own.paid?"입금 확인 완료":"입금 확인 대기"),"attendance-summary"));
   root.append(card);
   continue;
  }
  const paid=participants.filter(share=>share.paid);
  const paidTotal=paid.reduce((sum,share)=>sum+share.amount,0);
  card.append(el("p","총비용 "+money(expense.total_amount)+" · "+participants.length+"명 분담","attendance-summary"),
   el("p","입금 확인 "+paid.length+"명 · "+money(paidTotal)+" · 확인 대기 "+money(expense.total_amount-paidTotal)));
  const details=el("details",null,"event-expense-details");
  details.open=expense.id===openId;
  details.append(el("summary","참가자별 부담액과 입금 확인"));
  const status=el("p",null,"message");
  status.setAttribute("role","status");
  const actions=el("div",null,"module-tools");
  actions.append(excelDownloadButton("정산 엑셀 다운로드",()=>{
   status.textContent="";
   const rows=participants.map(share=>[accountNickname(share.user_id),share.amount,share.paid?"입금 확인":"확인 대기",
    share.paid_at?new Date(share.paid_at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"}):""]);
   return downloadExcel("모모_행사비정산_"+expense.event_date+".xlsx",["참가자","부담액(원)","입금 상태","확인 시각(한국 시간)"],rows,{
    sheetName:"참가자별 정산",
    extraSheets:[{name:"정산 요약",rows:[["행사",expense.title],["행사일",expense.event_date],["총비용(원)",expense.total_amount],
     ["참가자",participants.length],["입금 확인(원)",paidTotal],["확인 대기(원)",expense.total_amount-paidTotal]]}]
   });
  },error=>{status.textContent=error;}));
  details.append(actions,status);
  for(const share of participants){
   const row=el("div",null,"event-expense-share");
   const description=el("div");
   const name=accountNickname(share.user_id);
   description.append(el("strong",name),el("small",money(share.amount)+" · "+(share.paid?"입금 확인":"확인 대기")));
   const button=act(share.paid?"확인 취소":"입금 확인",share.paid?"button-ghost":"button-primary",async()=>{
    if(!current()||button.disabled)return;
    if(share.paid&&!confirm(name+"님의 입금 확인을 취소할까요?"))return;
    setBusy(button,true,"저장 중…");
    try{
     const result=await supabase.from("organization_event_expense_shares").update({paid:!share.paid})
      .eq("organization_id",org.id).eq("expense_id",expense.id).eq("user_id",share.user_id)
      .eq("paid",share.paid).select("user_id").maybeSingle();
     if(result.error)throw result.error;
     if(!current())return;
     await renderEventExpenses(expense.id);
     if(!result.data)moduleMsg("다른 관리자가 먼저 변경했습니다. 최신 입금 상태를 확인해 주세요.");
    }catch(error){if(current())status.textContent=error.message;}
    finally{setBusy(button,false);}
   });
   row.append(description,button);
   details.append(row);
  }
  card.append(details);
  root.append(card);
 }
 if(!expenses.length)root.append(el("p",admin?"등록된 행사비 정산이 없습니다.":"내게 배정된 행사비 정산이 없습니다.","muted"));
}

async function renderTasks(filter="open",editId=null){
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const current=()=>currentUserId===userId&&selectedOrg?.id===org.id&&activeModule==="tasks"&&$("module-dialog").open;
 const manager=canManageOrg(org);
 root.replaceChildren();
 const [items,schedules,memberResult]=await Promise.all([
  loadPagedRows(()=>supabase.from("organization_tasks").select("id,title,due_date,schedule_id,assignee_user_id,completed")
   .eq("organization_id",org.id).order("due_date",{nullsFirst:false}).order("created_at",{ascending:false}).order("id")),
  loadPagedRows(()=>supabase.from("organization_schedules").select("id,title,event_date")
   .eq("organization_id",org.id).order("event_date",{ascending:false}).order("id")),
  manager?callMemberManager("list").catch(()=>null):null
 ]);
 if(!current())return;
 const scheduleById=new Map(schedules.map(item=>[item.id,item]));
 const t=manager?items.find(item=>item.id===editId):null;
 const filters=[["open","진행 중"],["unassigned","담당자 없음"],["mine","내 할 일"],["done","완료"]];
 const visible=task=>filter==="done"?task.completed:
  filter==="mine"?task.assignee_user_id===userId:
  !task.completed&&(filter!=="unassigned"||!task.assignee_user_id);

 async function changeTask(button,task,values){
  if(!current()||button.disabled)return;
  setBusy(button,true,"저장 중…");
  moduleMsg("");
  try{
   let query=supabase.from("organization_tasks").update(values).eq("organization_id",org.id).eq("id",task.id);
   if(!manager||!t){
    query=query.eq("completed",task.completed);
    query=task.assignee_user_id?query.eq("assignee_user_id",task.assignee_user_id):query.is("assignee_user_id",null);
   }
   const result=await query.select("id").maybeSingle();
   if(result.error)throw result.error;
   if(!result.data){
    await renderTasks(filter);
    moduleMsg(memberTerms("다른 회원이 먼저 변경했습니다. 새로 표시된 목록을 확인해 주세요."));
    return;
   }
   toast("할 일을 저장했습니다.");
   if(current())await renderTasks(filter);
  }catch(error){if(current())moduleMsg(error.message);}
  finally{setBusy(button,false);}
 }

 if(manager){
  const members=(memberResult?.members||[]).filter(member=>member.status==="active");
  const form=makeForm("task-editor-form",t?"변경사항 저장":"할 일 등록");
  const title=makeField("할 일","task-title","text",t?.title||"","예: 송년회 식당 예약");
  title.querySelector("input").maxLength=120;
  const deadline=makeField("마감일 (선택)","task-deadline","date",t?.due_date||"");
  const memberOptions=[["","회원 자원 신청 받기"],...members.map(member=>[member.user_id,accountNickname(member.user_id)])];
  if(t?.assignee_user_id&&!members.some(member=>member.user_id===t.assignee_user_id)){
   memberOptions.push([t.assignee_user_id,accountNickname(t.assignee_user_id,"기존 담당자")]);
  }
  const assignee=makeSelect("담당자","task-assignee",memberOptions,t?.assignee_user_id||"");
  const schedule=makeSelect("연결할 일정 (선택)","task-schedule",
   [["","일정 연결 없음"],...schedules.map(item=>[item.id,item.event_date+" · "+item.title])],t?.schedule_id||"");
  form.prepend(title,deadline,assignee,schedule);
  const plan=t?null:repeatControls(form,deadline.querySelector("input"));
  if(!t)form.append(form.querySelector('[type="submit"]'));
  if(!memberResult)form.prepend(el("p",memberTerms("회원 목록을 불러오지 못했습니다. 담당자를 비워 두면 자원 신청을 받을 수 있습니다."),"muted"));
  if(t)form.append(act("취소","button-ghost",()=>renderTasks(filter)));
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(!current()||button.disabled)return;
   const name=title.querySelector("input").value.trim();
   if(!name){moduleMsg("할 일 이름을 입력해 주세요.");return;}
   const values={
    title:name,due_date:deadline.querySelector("input").value||null,
    assignee_user_id:assignee.querySelector("select").value||null,
    schedule_id:schedule.querySelector("select").value||null
   };
   if(t){
    if(values.assignee_user_id!==t.assignee_user_id)values.completed=false;
    await changeTask(button,t,values);
    return;
   }
   setBusy(button,true,"등록 중…");
   moduleMsg("");
   try{
    const dates=plan();
    const repeated=dates.length>1;
    if(repeated&&items.some(x=>x.title===name&&dates.includes(x.due_date)&&x.assignee_user_id===values.assignee_user_id)){
     moduleMsg("같은 제목·담당자·마감일의 할 일이 있습니다. 반복 기간을 확인하세요.");return;
    }
    const detail=name+(repeated?" · "+dates[0]+" ~ "+dates.at(-1):"");
    if(repeated&&!aiForms.has(form)&&!confirm(detail+"\n할 일 "+dates.length+"건을 한 번에 등록할까요?"))return;
    if(!approveAi(form,detail,dates.length))return;
    const result=await supabase.from("organization_tasks").insert(dates.map(due_date=>({...values,due_date,organization_id:org.id,created_by:userId})));
    finishAi(form,!result.error);
    if(result.error)throw result.error;
    toast(repeated?"할 일 "+dates.length+"건을 등록했습니다.":"할 일을 등록했습니다.");
    if(current())await renderTasks(filter==="done"||filter==="mine"?"open":filter);
   }catch(error){if(current())moduleMsg(error.message);}
   finally{setBusy(button,false);}
  });
  const editor=el("details",null,"custom-record-card");
  editor.open=!!t;
  editor.append(el("summary",t?"할 일 수정":"새 할 일 등록"),form);
  root.append(editor);
 }
 const navigation=el("div",null,"module-tools");
 navigation.setAttribute("role","group");
 navigation.setAttribute("aria-label","할 일 보기");
 for(const [value,label] of filters){
  const button=act(label,value===filter?"button-primary":"button-ghost",()=>{
   moduleMsg("");
   renderTasks(value).catch(error=>moduleMsg(error.message));
  });
  button.setAttribute("aria-pressed",String(value===filter));
  navigation.append(button);
 }
 root.append(navigation);
 const list=el("div");
 for(const task of items.filter(visible)){
  const card=el("article",null,"notice-card");
  const schedule=scheduleById.get(task.schedule_id);
  const details=[task.completed?"완료":"진행 중",task.assignee_user_id===userId?"담당자 나":
   task.assignee_user_id?"담당자 "+(accountNickname(task.assignee_user_id)):"담당자 없음"];
  if(task.due_date)details.push("마감 "+task.due_date);
  if(schedule)details.push("일정 "+schedule.event_date+" "+schedule.title);
  card.append(el("h3",task.title),el("p",details.join(" · "),"muted"));
  const actions=el("div",null,"module-tools");
  if(!task.completed&&!task.assignee_user_id){
   const claim=act("제가 맡을게요","button-primary",()=>changeTask(claim,task,{assignee_user_id:userId}));
   actions.append(claim);
  }
  if(!task.completed&&task.assignee_user_id&&(manager||task.assignee_user_id===userId)){
   const complete=act("완료","button-primary",()=>changeTask(complete,task,{completed:true}));
   actions.append(complete);
  }
  if(manager){
   actions.append(act("수정","button-ghost",()=>renderTasks(filter,task.id).catch(error=>moduleMsg(error.message))));
   if(task.completed){
    const reopen=act("다시 진행","button-ghost",()=>changeTask(reopen,task,{completed:false}));
    actions.append(reopen);
   }
  }
  card.append(actions);
  list.append(card);
 }
 if(!list.childElementCount)list.append(el("p","표시할 할 일이 없습니다.","muted"));
 root.append(list);
}

async function renderMeetings(editId=null){
 const root=$("module-content");
 const org=selectedOrg;
 const admin=canManageOrg(org);
 const current=()=>selectedOrg?.id===org.id&&activeModule==="meetings"&&$("module-dialog").open;
 root.replaceChildren(el("p","회의록을 불러오는 중…","muted"));
 const fetch= (table,fields)=>loadPagedRows(()=>supabase.from(table).select(fields).eq("organization_id",org.id).order("id"));
 const [meetings,polls,tasks]=await Promise.all([
  loadPagedRows(()=>supabase.from("organization_meetings")
   .select("id,title,meeting_date,agenda,decisions,follow_up,poll_id,task_id,revision")
   .eq("organization_id",org.id).order("meeting_date",{ascending:false}).order("id")),
  fetch("organization_polls","id,question,kind,choices,deadline,closed"),
  fetch("organization_tasks","id,title,assignee_user_id,due_date,completed")
 ]);
 if(!current())return;
 root.replaceChildren();
 const pollMap=new Map(polls.map(poll=>[poll.id,poll]));
 const taskMap=new Map(tasks.map(task=>[task.id,task]));
 const editing=admin?meetings.find(row=>row.id===editId):null;
 if(admin){
  const editor=el("details",null,"custom-record-card");
  editor.open=!!editing;
  const form=makeForm("meeting-form",editing?"회의록 수정 저장":"회의록 등록");
  const title=makeField("회의명","meeting-title","text",editing?.title||"","예: 정기총회");
  const date=makeField("회의 날짜","meeting-date","date",editing?.meeting_date||localToday());
  const agenda=makeTextArea("안건","meeting-agenda",editing?.agenda||"","");
  const decisions=makeTextArea("의결 결과 (선택)","meeting-decisions",editing?.decisions||"","");
  const follow=makeTextArea("후속 조치 (선택)","meeting-follow",editing?.follow_up||"","");
  const poll=makeSelect("관련 투표·설문 (선택)","meeting-poll",[["","연결 없음"],...polls.map(row=>[row.id,row.question])],editing?.poll_id||"");
  const task=makeSelect("관련 할 일 (선택)","meeting-task",[["","연결 없음"],...tasks.map(row=>[row.id,row.title])],editing?.task_id||"");
  const status=el("p",null,"message");
  status.setAttribute("role","status");
  title.querySelector("input").maxLength=120;
  for(const field of [agenda,decisions,follow])field.querySelector("textarea").maxLength=4000;
  form.prepend(title,date,agenda,decisions,follow,poll,task,status);
  if(editing)form.append(act("취소","button-ghost",()=>renderMeetings().catch(error=>moduleMsg(error.message))));
  editor.append(el("summary",editing?"회의록 수정":"새 회의록 작성"),form);
  root.append(editor);
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(!current()||button.disabled)return;
   const value=field=>field.querySelector("input,textarea,select").value.trim();
   const values={title:value(title),meeting_date:value(date),agenda:value(agenda),decisions:value(decisions),
    follow_up:value(follow),poll_id:value(poll)||null,task_id:value(task)||null};
   if(!values.title||!values.meeting_date||!values.agenda){status.textContent="회의명, 날짜, 안건을 입력해 주세요.";return;}
   setBusy(button,true,"저장 중…");
   try{
    const table=supabase.from("organization_meetings");
    const query=editing?table.update({...values,revision:editing.revision+1}).eq("organization_id",org.id)
     .eq("id",editing.id).eq("revision",editing.revision):table.insert({...values,organization_id:org.id,created_by:currentUserId});
    const result=await query.select("id").maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)throw new Error("다른 관리자가 먼저 수정했습니다. 회의록을 다시 열어 주세요.");
    toast("회의록을 저장했습니다.");
    if(current())await renderMeetings();
   }catch(error){if(current())status.textContent=error.message;}
   finally{setBusy(button,false);}
  });
 }
 for(const meeting of meetings){
  const card=el("article",null,"notice-card");
  card.append(el("h3",meeting.title),el("p",meeting.meeting_date,"muted"));
  const detail=el("details");
  detail.append(el("summary","안건·의결 결과 보기"));
  for(const [label,value] of [["안건",meeting.agenda],["의결 결과",meeting.decisions],["후속 조치",meeting.follow_up]]){
   if(value)detail.append(el("strong",label),el("p",value));
  }
  const poll=pollMap.get(meeting.poll_id);
  if(poll)detail.append(act("관련 투표 · "+poll.question,"button-ghost",()=>openPoll(poll,root,org,admin)));
  const task=taskMap.get(meeting.task_id);
  if(task)detail.append(el("p","관련 할 일 · "+task.title+" · "+(task.completed?"완료":"진행 중")+
   (task.assignee_user_id?" · 담당 "+accountNickname(task.assignee_user_id):"")+(task.due_date?" · 마감 "+task.due_date:"")));
  card.append(detail);
  if(admin)card.append(act("회의록 수정","button-ghost",()=>renderMeetings(meeting.id).catch(error=>moduleMsg(error.message))));
  root.append(card);
 }
 if(!meetings.length)root.append(el("p","등록된 회의록이 없습니다.","muted"));
}

function groupOrderTotals(options,items){
 const totals=options.map(()=>0);
 for(const item of items)totals[item.option_index]+=item.quantity;
 return totals;
}

async function renderGroupOrders(openId=null){
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const admin=canManageOrg(org);
 const current=()=>selectedOrg?.id===org.id&&currentUserId===userId&&activeModule==="group_orders"&&$("module-dialog").open;
 root.replaceChildren(el("p","단체 주문을 불러오는 중…","muted"));
 const orders=await loadPagedRows(()=>supabase.from("organization_group_orders")
  .select("id,title,description,options,deadline,closed").eq("organization_id",org.id)
  .order("deadline",{ascending:false}).order("id"));
 if(!current())return;
 root.replaceChildren();

 async function save(button,status,run,next){
  if(!current()||button.disabled)return;
  setBusy(button,true,"저장 중…");
  status.textContent="";
  try{
   const result=await run();
   if(result.error)throw result.error;
   if(current())await next(result.data);
  }catch(error){if(current())status.textContent=error.message;}
  finally{setBusy(button,false);}
 }
 if(admin){
  const editor=el("details",null,"custom-record-card");
  const form=makeForm("group-order-form","주문 열기");
  const title=makeField("주문 제목","group-order-title","text","","예: 단체 유니폼 주문");
  const description=makeTextArea("주문 안내 (선택)","group-order-description","","");
  const options=makeTextArea("사이즈·옵션 (한 줄에 하나)","group-order-options","","예: M\nL\nXL");
  const deadline=makeField("마감일","group-order-deadline","date",scheduleSurveyKoreaDate());
  const status=el("p",null,"message");
  status.setAttribute("role","status");
  form.prepend(title,description,options,deadline,status);
  form.addEventListener("submit",event=>{
   event.preventDefault();
   const deadlineValue=deadline.querySelector("input").value;
   const titleValue=title.querySelector("input").value.trim();
   const descriptionValue=description.querySelector("textarea").value.trim();
   const values=options.querySelector("textarea").value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean);
   if(!titleValue||titleValue.length>120||descriptionValue.length>2000){status.textContent="제목은 120자, 안내는 2,000자까지 입력할 수 있습니다.";return;}
   if(!deadlineValue||deadlineValue<scheduleSurveyKoreaDate()){status.textContent="오늘 이후의 마감일을 선택해 주세요.";return;}
   if(!values.length||values.length>20||new Set(values).size!==values.length||values.some(value=>value.length>60)){
    status.textContent="서로 다른 옵션을 1~20개 입력해 주세요. 옵션은 60자까지 입력할 수 있습니다.";return;
   }
   save(form.querySelector('[type="submit"]'),status,()=>supabase.from("organization_group_orders").insert({
    organization_id:org.id,title:titleValue,description:descriptionValue,options:values,deadline:deadlineValue,created_by:userId
   }).select("id").single(),data=>renderGroupOrders(data.id));
  });
  editor.append(el("summary","새 단체 주문 만들기"),form);
  root.append(editor);
 }
 for(const order of orders){
  const isClosed=()=>order.closed||order.deadline<scheduleSurveyKoreaDate();
  const card=el("article",null,"notice-card");
  card.append(el("h3",order.title),el("p",(isClosed()?"마감 · ":"신청 중 · ")+order.deadline+" (한국 시간)","muted"));
  if(order.description)card.append(el("p",order.description));
  const details=el("details");
  const body=el("div");
  details.append(el("summary",admin?"내 신청·전체 주문 집계":"내 신청 보기"),body);
  card.append(details);
  root.append(card);
  const loadItems=()=>loadPagedRows(()=>{
   const query=supabase.from("organization_group_order_items").select("user_id,option_index,quantity")
    .eq("organization_id",org.id).eq("order_id",order.id);
   return (admin?query:query.eq("user_id",userId)).order("option_index").order("user_id");
  });
  let loading=false;
  async function loadDetail(){
   if(loading||!current()||!details.open)return;
   loading=true;
   body.replaceChildren(el("p","신청 내역을 불러오는 중…","muted"));
   try{
    const [items]=await Promise.all([loadItems(),admin?refreshNicknameDirectory(org):null]);
    if(!current()||!details.open)return;
    const status=el("p",null,"message");
    status.setAttribute("role","status");
    body.replaceChildren(status);
    const mine=items.filter(item=>item.user_id===userId);
    body.append(el("h4","내 신청"));
    for(const item of mine){
     const line=el("div",null,"module-tools");
     line.append(el("span",order.options[item.option_index]+" · "+item.quantity+"개"));
     if(!isClosed()){
      const cancel=act("신청 취소","button-ghost",()=>{
       if(!confirm("이 옵션의 신청을 취소할까요?"))return;
       save(cancel,status,()=>supabase.from("organization_group_order_items").delete().eq("organization_id",org.id)
        .eq("order_id",order.id).eq("user_id",userId).eq("option_index",item.option_index).select("option_index").single(),()=>renderGroupOrders(order.id));
      });
      line.append(cancel);
     }
     body.append(line);
    }
    if(!mine.length)body.append(el("p","신청 내역이 없습니다.","muted"));
    if(!isClosed()){
     const form=makeForm("group-order-item-"+order.id,"수량 저장");
     const option=makeSelect("사이즈·옵션","group-order-option-"+order.id,order.options.map((name,index)=>[String(index),name]),"0");
     const quantity=makeField("수량","group-order-count-"+order.id,"number","1","");
     const optionInput=option.querySelector("select");
     const quantityInput=quantity.querySelector("input");
     quantityInput.min="1";
     quantityInput.max="99";
     const showQuantity=()=>{quantityInput.value=mine.find(item=>item.option_index===Number(optionInput.value))?.quantity||1;};
     optionInput.addEventListener("change",showQuantity);
     showQuantity();
     form.prepend(option,quantity);
     form.addEventListener("submit",event=>{
      event.preventDefault();
      const count=Number(quantityInput.value);
      if(!Number.isInteger(count)||count<1||count>99){status.textContent="수량은 1~99개로 입력해 주세요.";return;}
      save(form.querySelector('[type="submit"]'),status,()=>supabase.from("organization_group_order_items").upsert({
       organization_id:org.id,order_id:order.id,user_id:userId,option_index:Number(optionInput.value),quantity:count
      },{onConflict:"organization_id,order_id,user_id,option_index"}),()=>renderGroupOrders(order.id));
     });
     body.append(form);
    }
    if(admin){
     const totals=groupOrderTotals(order.options,items);
     const sums=order.options.map((name,index)=>[name,totals[index]]);
     const total=totals.reduce((sum,value)=>sum+value,0);
     body.append(el("h4","옵션별 집계 · 총 "+total+"개"));
     const list=el("ul");
     for(const [name,count] of sums)list.append(el("li",name+" · "+count+"개"));
     body.append(list);
     const search=makeField("신청자 별명 검색","group-order-search-"+order.id,"search","","별명 입력");
     const results=el("div");
     const renderMatches=()=>{
      const term=search.querySelector("input").value.trim().toLocaleLowerCase("ko");
      const matches=items.filter(item=>accountNickname(item.user_id).toLocaleLowerCase("ko").includes(term));
      results.replaceChildren(matches.length?makeTable(["별명","사이즈·옵션","수량"],
       matches.map(item=>[accountNickname(item.user_id),order.options[item.option_index],item.quantity])):
       el("p","검색된 신청 내역이 없습니다.","muted"));
     };
     search.querySelector("input").addEventListener("input",renderMatches);
     renderMatches();
     body.append(search,results);
     const actions=el("div",null,"module-tools");
     actions.append(excelDownloadButton("주문 엑셀 다운로드",async()=>{
      const [latest]=await Promise.all([loadItems(),refreshNicknameDirectory(org)]);
      if(!current())return;
      const totals=groupOrderTotals(order.options,latest);
      return downloadExcel("모모_단체주문_"+order.deadline+".xlsx",["별명","사이즈·옵션","수량"],
       latest.map(item=>[accountNickname(item.user_id),order.options[item.option_index],item.quantity]),{
        sheetName:"신청 내역",extraSheets:[{name:"옵션별 집계",rows:[["주문",order.title],["마감일",order.deadline],["사이즈·옵션","수량"],
         ...order.options.map((name,index)=>[name,totals[index]]),["합계",totals.reduce((sum,value)=>sum+value,0)]]}]
       });
     },error=>{status.textContent=error;}));
     if(!isClosed()){
      const close=act("주문 마감","button-ghost",()=>{
       if(!confirm("이 단체 주문의 신청을 마감할까요?"))return;
       save(close,status,()=>supabase.from("organization_group_orders").update({closed:true})
        .eq("organization_id",org.id).eq("id",order.id).select("id").single(),()=>renderGroupOrders(order.id));
      });
      actions.append(close);
     }
     body.append(actions);
    }
   }catch(error){if(current())body.replaceChildren(el("p",error.message,"message"));}
   finally{loading=false;}
  }
  details.addEventListener("toggle",loadDetail);
  if(order.id===openId)details.open=true;
 }
 if(!orders.length)root.append(el("p","등록된 단체 주문이 없습니다.","muted"));
}

async function renderPolls(){
 const root=$("module-content");
 const org=selectedOrg;
 const current=()=>selectedOrg?.id===org.id&&activeModule==="polls"&&$("module-dialog").open;
 root.replaceChildren();
 const canCreate=canManageOrg(org);
 const canActivateAttendance=canOperate("schedule","update");
 const [polls,schedules]=await Promise.all([
  loadPagedRows(()=>supabase.from("organization_polls").select("id,question,kind,choices,deadline,closed")
   .eq("organization_id",org.id).order("created_at",{ascending:false}).order("id")),
  loadPagedRows(()=>{
   const query=supabase.from("organization_schedules")
    .select("id,title,event_date,attendance_survey_enabled,attendance_survey_deadline").eq("organization_id",org.id);
   return (canActivateAttendance?query:query.eq("attendance_survey_enabled",true)).order("event_date",{ascending:false}).order("id");
  })
 ]);
 if(!current())return;
 function appendForm(title,form){
  const panel=el("details",null,"custom-record-card");
  panel.append(el("summary",title),form);
  root.append(panel);
 }
 function saveForm(form,save){
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||!current())return;
   setBusy(button,true,"저장 중…");
   moduleMsg("");
   try{
    await save();
    toast("저장했습니다.");
    if(current())await renderPolls();
   }catch(error){if(current())moduleMsg(error.message);}
   finally{setBusy(button,false);}
  });
 }
 if(canCreate){
  const form=makeForm("poll-create-form","등록");
  const question=makeField("질문","poll-question","text","","예: 송년회 식사 장소는 어디가 좋을까요?");
  question.querySelector("input").maxLength=160;
  const kind=makeSelect("응답 방식","poll-kind",[["choice","선택형 투표"],["text","주관식 설문"]],"choice");
  const choices=makeTextArea("선택지 (한 줄에 하나)","poll-choices","","예: 한식\n중식");
  const deadline=makeField("응답 마감일","poll-deadline","date",scheduleSurveyKoreaDate());
  const kindInput=kind.querySelector("select");
  kindInput.addEventListener("change",()=>{choices.hidden=kindInput.value==="text";});
  form.prepend(question,kind,choices,deadline);
  saveForm(form,async()=>{
   const title=question.querySelector("input").value.trim();
   const date=deadline.querySelector("input").value;
   const type=kindInput.value;
   const options=type==="choice"?choices.querySelector("textarea").value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean):[];
   if(!title||title.length>160)throw new Error("질문을 1~160자로 입력해 주세요.");
   if(!date||date<scheduleSurveyKoreaDate())throw new Error("오늘 이후의 응답 마감일을 선택해 주세요.");
   if(type==="choice"&&(options.length<2||options.length>10||new Set(options).size!==options.length||options.some(item=>item.length>100))){
    throw new Error("서로 다른 선택지를 2~10개 입력해 주세요. 선택지는 100자까지 입력할 수 있습니다.");
   }
   const result=await supabase.from("organization_polls").insert({
    organization_id:org.id,question:title,kind:type,choices:options,deadline:date,created_by:currentUserId
   });
   if(result.error)throw result.error;
  });
  appendForm("새 투표·설문 만들기",form);
 }
 const available=schedules.filter(item=>!item.attendance_survey_enabled&&item.event_date>=scheduleSurveyKoreaDate());
 if(canActivateAttendance&&available.length){
  const form=makeForm("poll-attendance-form","참석 조사 시작");
  const event=makeSelect("조사할 일정","poll-attendance-event",
   [["","일정을 선택하세요"],...available.map(item=>[item.id,item.event_date+" · "+item.title])],"");
  const deadline=makeField("응답 마감일 (선택)","poll-attendance-deadline","date","");
  form.prepend(event,deadline);
  saveForm(form,async()=>{
   const item=available.find(row=>row.id===event.querySelector("select").value);
   if(!item)throw new Error("조사할 일정을 선택해 주세요.");
   const date=deadline.querySelector("input").value||null;
   if(date&&(date<scheduleSurveyKoreaDate()||date>item.event_date))throw new Error("마감일은 오늘부터 행사일 사이로 정해 주세요.");
   const result=await supabase.from("organization_schedules")
    .update({attendance_survey_enabled:true,attendance_survey_deadline:date})
    .eq("organization_id",org.id).eq("id",item.id).eq("attendance_survey_enabled",false).select("id").single();
   if(result.error)throw result.error;
  });
  appendForm("기존 일정에 참석 조사 만들기",form);
 }
 const attendance=schedules.filter(item=>item.attendance_survey_enabled);
 function section(title,items,card){
  const group=el("section");
  group.append(el("h3",title));
  for(const item of items)group.append(card(item));
  if(!items.length)group.append(el("p","등록된 항목이 없습니다.","muted"));
  root.append(group);
 }
 section("행사 참석 조사",attendance,item=>{
  const card=el("article",null,"notice-card");
  const deadline=item.attendance_survey_deadline||item.event_date;
  card.append(el("strong",item.title),el("p","행사 "+item.event_date+" · 마감 "+deadline,"muted"),
   act(deadline<scheduleSurveyKoreaDate()?"마감된 조사 보기":"참석 조사 열기","button-ghost",()=>openScheduleSurvey(item,root,org)));
  return card;
 });
 section("투표·설문",polls,poll=>{
  const card=el("article",null,"notice-card");
  const closed=poll.closed||poll.deadline<scheduleSurveyKoreaDate();
  card.append(el("strong",poll.question),el("p",(poll.kind==="choice"?"선택형 투표":"주관식 설문")+" · 마감 "+poll.deadline,"muted"),
   act(closed?"마감된 항목 보기":"응답하기","button-ghost",()=>openPoll(poll,root,org,canCreate)));
  return card;
 });
}

function openPoll(poll,root,org,canManage){
 const {dialog,content}=attendanceDialog("투표·설문 응답","poll-response-dialog");
 const userId=currentUserId;
 const status=el("p",null,"message");
 status.setAttribute("role","status");
 const body=el("div");
 content.append(el("h3",poll.question),el("p","응답 마감 "+poll.deadline+" (한국 시간)"),status,body);
 root.append(dialog);
 if(!openModuleDialog(dialog)){dialog.remove();return;}
 const current=()=>dialog.open&&selectedOrg?.id===org.id&&currentUserId===userId;
 const isClosed=()=>poll.closed||poll.deadline<scheduleSurveyKoreaDate();
 async function load(){
  const responses=await loadPagedRows(()=>{
   const query=supabase.from("organization_poll_responses").select("user_id,choice_index,answer")
    .eq("organization_id",org.id).eq("poll_id",poll.id);
   return (canManage?query:query.eq("user_id",userId)).order("user_id");
  });
  if(!current())return;
  body.replaceChildren();
  const mine=responses.find(row=>row.user_id===userId);
  body.append(el("p","내 응답 · "+(mine?(poll.kind==="choice"?poll.choices[mine.choice_index]:mine.answer):"미응답")));
  if(canManage){
   body.append(el("p","응답 "+responses.length+"명","attendance-summary"));
   const list=el("ul");
   if(poll.kind==="choice")poll.choices.forEach((choice,index)=>list.append(el("li",choice+" · "+responses.filter(row=>row.choice_index===index).length+"명")));
   else for(const row of responses)list.append(el("li",row.answer));
   body.append(list);
  }
  if(isClosed()){body.append(el("p","응답이 마감되었습니다.","muted"));return;}
  const form=makeForm("poll-response-form","응답 저장");
  const field=poll.kind==="choice"
   ?makeSelect("선택지","poll-response-choice",[["","선택하세요"],...poll.choices.map((choice,i)=>[String(i),choice])],mine?String(mine.choice_index):"")
   :makeTextArea("나의 의견","poll-response-answer",mine?.answer||"","");
  form.prepend(field);
  const input=field.querySelector("select,textarea");
  if(poll.kind==="text")input.maxLength=500;
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||!current()||isClosed())return;
   const value=input.value.trim();
   if(!value){status.textContent="응답을 입력해 주세요.";return;}
   setBusy(button,true,"저장 중…");
   try{
    const result=await supabase.from("organization_poll_responses").upsert({
     organization_id:org.id,poll_id:poll.id,user_id:userId,
     choice_index:poll.kind==="choice"?Number(value):null,answer:poll.kind==="text"?value:null,
     updated_at:new Date().toISOString()
    },{onConflict:"organization_id,poll_id,user_id"});
    if(result.error)throw result.error;
    if(current()){status.textContent="응답을 저장했습니다.";await load();}
   }catch(error){if(current())status.textContent=error.message;}
   finally{setBusy(button,false);}
  });
  body.append(form);
  if(canManage){
   const close=act("응답 마감하기","button-ghost",async()=>{
    if(!current()||!confirm("이 투표·설문의 응답을 마감할까요?"))return;
    setBusy(close,true,"마감 중…");
    try{
     const result=await supabase.from("organization_polls").update({closed:true})
      .eq("organization_id",org.id).eq("id",poll.id).select("id").single();
     if(result.error)throw result.error;
     poll.closed=true;
     if(current()){status.textContent="응답을 마감했습니다.";await load();}
    }catch(error){if(current())status.textContent=error.message;}
    finally{setBusy(close,false);}
   });
   body.append(close);
  }
 }
 status.textContent="응답을 불러오는 중…";
 load().then(()=>{if(current())status.textContent="";}).catch(error=>{if(current())status.textContent=error.message;});
}

function scheduleDeadlineForDate(firstDate,deadline,eventDate){
 if(!deadline)return null;
 const offset=Date.parse(firstDate)-Date.parse(deadline);
 return new Date(Date.parse(eventDate)-offset).toISOString().slice(0,10);
}

function courseCalendar(org){
 const panel=el("details"),body=el("div");
 const title=el("summary","수업 시간표 · 휴강 보기");
 title.style.cssText="padding:12px;min-height:44px;cursor:pointer;font-weight:700;background:#eef4fb;border-radius:12px";
 panel.append(title,body);
 let version=0;
 panel.ontoggle=async()=>{
  const request=++version;
  if(!panel.open)return;
  const current=()=>panel.isConnected&&version===request&&selectedOrg?.id===org.id&&activeModule==="schedule"&&canManageOrg(selectedOrg)&&educationKeys(selectedOrg).includes("edu_courses");
  if(!current())return;
  body.replaceChildren(el("p","수업 시간표를 불러오는 중…"));
  try{
   const read=(table,columns)=>loadPagedRows(()=>supabase.from(table).select(columns).eq("organization_id",org.id).order("id"));
   const [courses,breaks]=await Promise.all([read("education_classes","id,title,weekday,start_time,end_time,room"),read("education_breaks","class_id,lesson_date,status")]);
   if(!current())return;
   const dates=courses.flatMap(c=>upcomingLessons(c).map(day=>({day,c}))).sort((a,b)=>a.day.localeCompare(b.day)||a.c.start_time.localeCompare(b.c.start_time));
   const closed=new Set(breaks.filter(b=>b.status==="closed").map(b=>b.class_id+"/"+b.lesson_date));
   body.replaceChildren(el("p","수업별 다음 4회 · 한국 시간 기준 · 학생별 보강은 수업관리에서 확인하세요.","muted"));
   if(!dates.length)body.append(el("p","표시할 정기 수업이 없습니다."));
   for(const {day,c} of dates){
    const off=closed.has(c.id+"/"+day);
    const row=el("p");
    row.append(el("strong",day+" · "+(off?"휴강":c.start_time.slice(0,5))+" · "+c.title));
    if(!off&&c.room)row.append(el("span"," · "+c.room));
    body.append(row);
   }
   body.append(act("수업관리 열기","button-ghost",()=>{if(current())openEducationCard("edu_courses");}));
  }catch{if(current())body.replaceChildren(el("p","수업을 불러오지 못했습니다. 접었다 다시 열어 주세요.","message"));}
 };
 return panel;
}
async function renderSchedules(editId){
 const root=$("module-content");const organization=selectedOrg;root.replaceChildren();
 const items=await loadPagedRows(()=>supabase.from("organization_schedules").select("*")
  .eq("organization_id",organization.id).order("event_date",{ascending:false}).order("id"));
 if(selectedOrg?.id!==organization.id||activeModule!=="schedule")return;
 if(!editId&&canManageOrg(organization)&&educationKeys(organization).includes("edu_courses"))root.append(courseCalendar(organization));
 if(editId?canOperate("schedule","update"):canOperate("schedule","create")){
  const p=items.find(x=>x.id===editId),f=makeForm("schedule-form",p?"일정 수정":"일정 등록");

  const dateField=makeField("날짜","s-date","date",p?.event_date||localToday());
  const firstDate=dateField.querySelector("input");
  const repeatField=makeSelect("반복","s-repeat",[["once","반복 없음"],["weekly","매주"],["biweekly","2주마다"],["monthly","매월"]],"once");
  const repeat=repeatField.querySelector("select");
  const endField=makeField("반복 종료일","s-repeat-end","date","");
  const endDate=endField.querySelector("input");
  const preview=el("p",null,"muted schedule-repeat-preview");
  preview.setAttribute("role","status");
  function refreshRepeat(){
   const enabled=repeat.value!=="once";
   endField.hidden=!enabled;
   preview.hidden=!enabled;
   endDate.min=firstDate.value;
   if(!enabled)return;
   try{
    const dates=scheduleDatePlan(firstDate.value,repeat.value,endDate.value);
    preview.textContent=dates.length+"개 일정 · "+dates.map(moduleDate).join(", ");
   }catch(error){preview.textContent=error.message;}
  }
  if(!p){
   for(const input of [firstDate,repeat,endDate])input.addEventListener("input",refreshRepeat);
   refreshRepeat();
  }

  const surveyLabel=el("label","참석 가능 인원 조사","schedule-survey-toggle");
  const surveyEnabled=el("input");surveyEnabled.type="checkbox";surveyEnabled.checked=!!p?.attendance_survey_enabled;
  surveyLabel.prepend(surveyEnabled);
  const surveyDeadline=makeField("응답 마감일 (선택)","s-survey-deadline","date",p?.attendance_survey_deadline||"");
  const surveyNote=el("small","마감일을 비워 두면 행사 당일까지 응답할 수 있습니다. 반복 일정에는 첫 행사와 마감일 사이의 일수를 똑같이 적용합니다.","muted");
  const showDeadline=()=>{surveyDeadline.hidden=!surveyEnabled.checked;surveyNote.hidden=!surveyEnabled.checked;};
  surveyEnabled.addEventListener("change",showDeadline);
  showDeadline();
  f.prepend(
    makeField("일정명","s-title","text",p?.title,"예: 정기 모임"),
    dateField,...(p?[]:[repeatField,endField,preview]),
    makeField("시간 (선택)","s-time","time",p?.event_time||""),
    makeField("장소 (선택)","s-location","text",p?.location||"","장소 입력"),
    makeTextArea("내용 (선택)","s-content",p?.content||"","일정 안내"),surveyLabel,surveyDeadline,surveyNote
  );
  if(p)f.append(act("취소","button-ghost",()=>renderSchedules()));
  f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector('[type="submit"]');if(b.disabled||selectedOrg?.id!==organization.id||!canOperate("schedule",p?"update":"create"))return;setBusy(b,true,"저장 중…");try{
   const data={organization_id:selectedOrg.id,title:$("s-title").value.trim(),event_date:$("s-date").value,event_time:$("s-time").value||null,location:$("s-location").value.trim()||null,content:$("s-content").value.trim()||null,created_by:currentUserId,updated_at:new Date().toISOString()};
   data.attendance_survey_enabled=surveyEnabled.checked;
   data.attendance_survey_deadline=surveyEnabled.checked?surveyDeadline.querySelector("input").value||null:null;
   if(data.attendance_survey_deadline&&data.attendance_survey_deadline>data.event_date)throw new Error("응답 마감일은 행사 날짜와 같거나 이전이어야 합니다.");
   if(!data.title||!data.event_date)throw new Error("일정명과 날짜를 입력해 주세요.");
   const dates=scheduleDatePlan(data.event_date,p?"once":repeat.value,endDate.value);
   const records=dates.map(eventDate=>({
    ...data,event_date:eventDate,
    attendance_survey_deadline:scheduleDeadlineForDate(data.event_date,data.attendance_survey_deadline,eventDate)
   }));
   if(!approveAi(f,data.title+" · "+dates[0],dates.length))return;
   const table=supabase.from("organization_schedules");
   const query=p?table.update(records[0]).eq("organization_id",organization.id).eq("id",p.id):table.insert(records);
   const result=await query.select("id,event_date");
   finishAi(f,!result.error&&result.data?.length===dates.length);
   if(result.error)throw result.error;
   if(result.data.length!==dates.length)throw new Error("일정 저장 결과를 확인하지 못했습니다. 일정 목록을 다시 확인해 주세요.");
   const first=result.data.find(row=>row.event_date===dates[0]);
   const many=dates.length>1;
   if(first&&selectedOrg?.id===organization.id){
    await sendOrganizationEventNotification("schedule",p?"일정 변경":many?"반복 일정 등록":"새 일정 등록",
     data.title+" · "+moduleDate(dates[0])+(many?" 외 "+(dates.length-1)+"개 일정":""),first.id);
   }
   toast(many?dates.length+"개 일정을 등록했습니다.":"일정이 저장되었습니다.");
   if(selectedOrg?.id===organization.id&&activeModule==="schedule")await renderSchedules();
  }catch(err){moduleMsg(err.message);}finally{setBusy(b,false);}});
  boardComposer(root,f,p?"일정":"일정 등록",p);
 }
 const rows=items.map(p=>{const a=el("div",null,"module-actions");
 const title=el("div",p.title,"schedule-title");
 a.append(act("SNS 공유","button-ghost",()=>shareOrganizationRecord(organization,"schedule",p.id)));
 if(p.attendance_survey_enabled&&workspaceHas("polls")){
  const closed=(p.attendance_survey_deadline||p.event_date)<scheduleSurveyKoreaDate();
  a.prepend(act(closed?"마감된 조사 보기":"참석 조사 열기","button-ghost",()=>{
   if(activeModule==="schedule"&&selectedOrg?.id===organization.id&&workspaceHas("polls"))openScheduleSurvey(p,root,organization);
  }));
 }
 if(canOperate("schedule","update") || canOperate("schedule","delete")){if(canOperate("schedule","update"))a.append(act("수정","button-ghost",()=>renderSchedules(p.id)));if(canOperate("schedule","delete"))a.append(act("삭제","button-danger",async()=>{if(!confirm("이 일정을 삭제할까요?"))return;const q=await supabase.from("organization_schedules").delete().eq("organization_id",selectedOrg.id).eq("id",p.id);if(q.error)moduleMsg(q.error.message);else{toast("일정이 삭제되었습니다.");renderSchedules();}}));}
 return[moduleDate(p.event_date),p.event_time||"-",title,p.location||"-",p.content||"",a];});
 const table=makeTable(["날짜","시간","일정","장소","내용","관리"],rows);const finder=makeListSearch("일정명·장소·내용·날짜 검색","건");
 const entries=[];
 table.querySelectorAll("tbody tr").forEach((tr,index)=>{
  const p=items[index];if(!p)return;
  tr.dataset.notificationTarget=p.id;
  entries.push([tr,[p.title,p.location,p.content,p.event_date,moduleDate(p.event_date),p.event_time].join(" ")]);
 });
 finder.set(entries);
 if(entries.length)root.append(finder.box);
 root.append(table);
}
function openNoticeAcknowledgements(org,notice,root){
 const {dialog,content}=attendanceDialog("중요 공지 확인 현황","notice-acknowledgement-dialog");
 content.append(el("h3",notice.title),el("p","현재 확인 현황을 불러오는 중…","muted"));
 root.append(dialog);
 if(!openModuleDialog(dialog)){dialog.remove();return;}
 Promise.all([
  callMemberManager("list"),
  loadPagedRows(()=>supabase.from("organization_notice_acknowledgements").select("user_id")
   .eq("organization_id",org.id).eq("notice_id",notice.id)
   .eq("acknowledgement_version",notice.acknowledgement_version).order("user_id"))
 ]).then(([membership,confirmations])=>{
  if(!dialog.open||selectedOrg?.id!==org.id)return;
  const active=(membership.members||[]).filter(member=>member.status==="active");
  const confirmedIds=new Set(confirmations.map(row=>row.user_id));
  const confirmed=active.filter(member=>confirmedIds.has(member.user_id));
  const pending=active.filter(member=>!confirmedIds.has(member.user_id));
  content.replaceChildren(el("h3",notice.title),
   el("p","확인 "+confirmed.length+"명 · 미확인 "+pending.length+"명 · 전체 "+active.length+"명","attendance-summary"));
  for(const [label,members] of [["미확인",pending],["확인",confirmed]]){
   const group=el("details",null,"custom-record-card");
   group.open=label==="미확인";
   group.append(el("summary",label+" "+members.length+"명"));
   if(members.length){
    const list=el("ul");
    for(const member of members)list.append(el("li",accountNickname(member.user_id)));
    group.append(list);
   }
   content.append(group);
  }
 }).catch(error=>{
  if(dialog.open)content.replaceChildren(el("p","확인 현황을 불러오지 못했습니다. "+error.message,"message"));
 });
}

async function renderNotices(editId){
 const root=$("module-content");
 const org=selectedOrg;
 const userId=currentUserId;
 const current=()=>selectedOrg?.id===org.id&&activeModule==="notices"&&$("module-dialog").open;
 root.replaceChildren();
 const items=await loadPagedRows(()=>supabase.from("organization_notices").select("*").eq("organization_id",org.id)
  .order("is_pinned",{ascending:false}).order("created_at",{ascending:false}).order("id"));
 if(!current())return;
 const p=items.find(item=>item.id===editId);
 if(editId?canOperate("notices","update"):canOperate("notices","create")){
  const form=makeForm("notice-form",p?"공지 수정":"공지 등록");
  const title=makeField("제목","n-title","text",p?.title||"","공지 제목");
  const content=makeTextArea("내용 (선택)","n-content",p?.content||"","공지 내용을 입력해 주세요.");
  function checkbox(label,id,checked){
   const wrapper=el("label",null,"notice-pin-option");
   const control=el("input");
   control.type="checkbox";
   control.id=id;
   control.checked=!!checked;
   wrapper.append(control,el("span",label));
   return {wrapper,control};
  }
  const pin=checkbox("상단 고정","n-pin",p?.is_pinned);
  const acknowledgement=checkbox("회원에게 확인 요청","n-acknowledgement",p?.acknowledgement_required);
  acknowledgement.control.addEventListener("change",()=>{if(acknowledgement.control.checked)pin.control.checked=true;});
  form.prepend(title,content,pin.wrapper,acknowledgement.wrapper);
  if(p)form.append(act("취소","button-ghost",()=>renderNotices().catch(error=>moduleMsg(error.message))));
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled||!current()||!canOperate("notices",p?"update":"create"))return;
   const data={
    title:title.querySelector("input").value.trim(),content:content.querySelector("textarea").value.trim(),
    is_pinned:pin.control.checked,acknowledgement_required:acknowledgement.control.checked,
    updated_at:new Date().toISOString()
   };
   if(!data.title){moduleMsg("제목을 입력해 주세요.");return;}
   if(p?.acknowledgement_required&&data.acknowledgement_required&&
      (p.title!==data.title||(p.content||"")!==data.content)&&
      !confirm("제목이나 본문을 바꾸면 회원이 변경된 공지를 다시 확인해야 합니다. 수정할까요?"))return;
   setBusy(button,true,"저장 중…");
   try{
    if(!approveAi(form,data.title))return;
    const table=supabase.from("organization_notices");
    const query=p?table.update(data).eq("organization_id",org.id).eq("id",p.id):
     table.insert({...data,organization_id:org.id,created_by:userId});
    const result=await query.select("id").single();
    finishAi(form,!result.error);
    if(result.error)throw result.error;
    if(!current())return;
    await sendOrganizationEventNotification("notice",p?"공지사항 수정":"새 공지사항 등록",data.title,result.data.id);
    toast("공지사항이 저장되었습니다.");
    if(current())await renderNotices();
   }catch(error){if(current())moduleMsg(error.message);}
   finally{setBusy(button,false);}
  });
  boardComposer(root,form,p?"공지":"공지 등록",p);
 }
 const confirmed=new Set();
 let confirmationReadError=false;
 if(items.some(item=>item.acknowledgement_required)){
  try{
   const mine=await loadPagedRows(()=>supabase.from("organization_notice_acknowledgements")
    .select("notice_id,acknowledgement_version").eq("organization_id",org.id).eq("user_id",userId)
    .order("notice_id").order("acknowledgement_version"));
   for(const row of mine)confirmed.add(row.notice_id+":"+row.acknowledgement_version);
  }catch{confirmationReadError=true;}
 }
 if(!current())return;
 const finder=makeListSearch("공지 제목·내용·날짜 검색","건"),entries=[];
 if(items.length)root.append(finder.box);
 for(const notice of items){
  const card=el("article",null,"notice-card");
  card.dataset.notificationTarget=notice.id;
  const head=el("div",null,"notice-card-head");
  head.append(el("strong",(notice.is_pinned?"📌 ":"")+notice.title),el("small",new Date(notice.created_at).toLocaleString("ko-KR")));
  card.append(head);
  if(notice.content?.trim())card.append(el("p",notice.content));
  const actions=el("div",null,"module-tools");
  actions.append(act("SNS 공유","button-ghost",()=>shareOrganizationRecord(org,"notices",notice.id)));
  if(notice.acknowledgement_required){
   const status=el("p",null,"muted");
   status.setAttribute("role","status");
   const key=notice.id+":"+notice.acknowledgement_version;
   if(confirmed.has(key))status.textContent="확인 완료";
   else{
    const confirmButton=act("확인했어요","button-primary",async()=>{
     setBusy(confirmButton,true,"저장 중…");
     try{
      const result=await supabase.from("organization_notice_acknowledgements").insert({
       organization_id:org.id,notice_id:notice.id,acknowledgement_version:notice.acknowledgement_version,user_id:userId
      });
      if(result.error&&result.error.code!=="23505")throw result.error;
      status.textContent="확인 완료";
      confirmButton.remove();
     }catch(error){
      status.textContent=error.code==="42501"?"공지 내용이 변경됐을 수 있습니다. 공지사항을 다시 열어 주세요.":"확인을 저장하지 못했습니다. 다시 시도해 주세요.";
     }finally{setBusy(confirmButton,false);}
    });
    status.textContent=confirmationReadError?"확인 여부를 불러오지 못했습니다.":"확인이 필요한 공지입니다.";
    actions.append(confirmButton);
   }
   card.append(status);
   if(canManageOrg(org))actions.append(act("확인 현황","button-ghost",()=>openNoticeAcknowledgements(org,notice,root)));
  }
  if(canOperate("notices","update"))actions.append(act("수정","button-ghost",()=>renderNotices(notice.id).catch(error=>moduleMsg(error.message))));
  if(canOperate("notices","delete"))actions.append(act("삭제","button-danger",async()=>{
   if(!confirm("이 공지를 삭제할까요?"))return;
   const result=await supabase.from("organization_notices").delete().eq("organization_id",org.id).eq("id",notice.id);
   if(result.error)moduleMsg(result.error.message);
   else if(current()){toast("공지가 삭제되었습니다.");await renderNotices().catch(error=>moduleMsg(error.message));}
  }));
  if(actions.childElementCount)card.append(actions);
  entries.push([card,[notice.title,notice.content,boardDate(notice.created_at)].join(" ")]);
  root.append(card);
 }
 finder.set(entries);
 if(!items.length)root.append(el("p","등록된 공지사항이 없습니다.","muted"));
}
async function renderResources(editId){
 const root=$("module-content");root.replaceChildren();
 const r=await supabase.from("organization_resources").select("*").eq("organization_id",selectedOrg.id).order("created_at",{ascending:false});
 if(r.error)throw r.error;const items=r.data||[];
 if(editId?canOperate("resources","update"):canOperate("resources","create")){
  const p=items.find(x=>x.id===editId),f=makeForm("resource-form",p?"자료 수정":"자료 등록");
  f.prepend(makeField("자료명","r-title","text",p?.title||"","자료 제목"));
  f.prepend(makeField("관련 링크(URL)","r-url","url",p?.resource_url||"","https://"));
  f.prepend(makeTextArea("설명","r-desc",p?.description||"","자료 설명"));
  if(p)f.append(act("취소","button-ghost",()=>renderResources()));
  f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector('[type="submit"]');setBusy(b,true,"저장 중…");try{
   const raw=$("r-url").value.trim();const data={organization_id:selectedOrg.id,title:$("r-title").value.trim(),description:$("r-desc").value.trim()||null,resource_url:raw?safeExternalUrl(raw):null,created_by:currentUserId,updated_at:new Date().toISOString()};
   if(!data.title)throw new Error("자료명을 입력해 주세요.");if(raw&&!data.resource_url)throw new Error("http 또는 https로 시작하는 올바른 주소를 입력해 주세요.");
   const q=p?await supabase.from("organization_resources").update(data).eq("organization_id",selectedOrg.id).eq("id",p.id):await supabase.from("organization_resources").insert(data);
   if(q.error)throw q.error;toast("자료가 저장되었습니다.");await renderResources();
  }catch(err){moduleMsg(err.message);}finally{setBusy(b,false);}});
  boardComposer(root,f,p?"자료":"자료 등록",p);
 }
 const finder=makeListSearch("자료명·설명·링크 검색","건"),entries=[];
 if(items.length)root.append(finder.box);
 items.forEach(p=>{const card=el("article",null,"resource-card");card.append(el("strong",p.title));if(p.description)card.append(el("p",p.description));if(p.resource_url){const a=el("a","자료 열기");a.href=safeExternalUrl(p.resource_url)||"#";a.target="_blank";a.rel="noopener noreferrer";card.append(a);}
  if(canOperate("resources","update") || canOperate("resources","delete")){const actions=el("div",null,"module-actions");if(canOperate("resources","update"))actions.append(act("수정","button-ghost",()=>renderResources(p.id)));if(canOperate("resources","delete"))actions.append(act("삭제","button-danger",async()=>{if(!confirm("이 자료를 삭제할까요?"))return;const q=await supabase.from("organization_resources").delete().eq("organization_id",selectedOrg.id).eq("id",p.id);if(q.error)moduleMsg(q.error.message);else{toast("자료가 삭제되었습니다.");renderResources();}}));card.append(actions);}entries.push([card,[p.title,p.description,p.resource_url].join(" ")]);root.append(card);
 });
 finder.set(entries);
 if(!items.length)root.append(el("p","등록된 자료가 없습니다.","muted"));
}
async function renderMeals(){
 const root=$("module-content");root.replaceChildren();
 const r=await supabase.from("meal_events").select("*").eq("organization_id",selectedOrg.id).order("event_date",{ascending:false});
 if(r.error)throw r.error;const events=r.data||[];
 if(canOperate("meals","create")){
  const f=makeForm("meal-event-form","식사 모임 만들기");
  f.prepend(makeField("모임명","me-title","text","","예: 운동 후 아침 식사"));
  f.prepend(makeField("날짜","me-date","date",localToday()));
  f.prepend(makeField("시간","me-time","time",""));
  f.prepend(makeField("장소","me-location","text","","식당 또는 장소"));
  activityPicker(f,{date:"me-date",title:"me-title",time:"me-time",place:"me-location"},["schedule","attendance"]);
  if(events.length)root.append(el("p",memberTerms("운영진이 식사 모임을 등록하면 회원이 참석 여부를 선택할 수 있습니다."),"muted"));
  f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector('[type="submit"]');setBusy(b,true,"등록 중…");try{
   const data={organization_id:selectedOrg.id,title:$("me-title").value.trim(),event_date:$("me-date").value,event_time:$("me-time").value||null,location:$("me-location").value.trim()||null,created_by:currentUserId};
   if(!data.title||!data.event_date)throw new Error("모임명과 날짜를 입력해 주세요.");
   if(sameActivity(events,data.event_date,data.title)&&!confirm("같은 날짜와 이름의 식사 모임이 있습니다. 추가로 등록할까요?"))return;
   const q=await supabase.from("meal_events").insert(data);if(q.error)throw q.error;toast("식사 모임이 등록되었습니다.");await renderMeals();
  }catch(err){moduleMsg(err.message);}finally{setBusy(b,false);}});
  root.append(f);
 }
 if(!events.length){root.append(el("p","등록된 식사 모임이 없습니다.","muted"));return;}
 for(const ev of events){
  const [rr,mine]=await Promise.all([
   supabase.from("meal_responses").select("response,guest_count").eq("organization_id",selectedOrg.id).eq("event_id",ev.id),
   supabase.from("meal_responses").select("response,guest_count,note").eq("organization_id",selectedOrg.id).eq("event_id",ev.id).eq("user_id",currentUserId).maybeSingle()
  ]);
  if(rr.error)throw rr.error;if(mine.error)throw mine.error;
  const yes=(rr.data||[]).filter(x=>x.response==="yes").length,no=(rr.data||[]).filter(x=>x.response==="no").length,guests=(rr.data||[]).filter(x=>x.response==="yes").reduce((n,x)=>n+Number(x.guest_count||0),0);
  const card=el("article",null,"meal-card");card.append(el("h3",ev.title),el("p",moduleDate(ev.event_date)+" · "+(ev.event_time||"시간 미정")+" · "+(ev.location||"장소 미정")));
  card.append(el("p","참석 "+yes+"명 · 불참 "+no+"명 · 동반 "+guests+"명","attendance-summary"));
  const f=el("form",null,"meal-response-form"),select=makeSelect("참석 여부","meal-choice-"+ev.id,[["yes","참석"],["no","불참"]],mine.data?.response||"yes"),guestsField=makeField("동반 인원","meal-guests-"+ev.id,"number",mine.data?.guest_count||0,"0");guestsField.querySelector("input").max="20";guestsField.querySelector("input").min="0";
  f.append(select,guestsField);const save=el("button","참석 여부 저장","button button-primary");save.type="submit";f.append(save);
  f.addEventListener("submit",async e=>{e.preventDefault();setBusy(save,true,"저장 중…");try{const response=$("meal-choice-"+ev.id).value,guest_count=Number($("meal-guests-"+ev.id).value||0);if(!Number.isInteger(guest_count)||guest_count<0||guest_count>20)throw new Error("동반 인원은 0~20명으로 입력해 주세요.");const q=await supabase.from("meal_responses").upsert({organization_id:selectedOrg.id,event_id:ev.id,user_id:currentUserId,response,guest_count,note:null,updated_at:new Date().toISOString()},{onConflict:"organization_id,event_id,user_id"});if(q.error)throw q.error;toast("참석 여부가 저장되었습니다.");await renderMeals();}catch(err){moduleMsg(err.message);}finally{setBusy(save,false);}});
  card.append(f);
  if(canOperate("meals","delete"))card.append(act("모임 삭제","button-danger",async()=>{if(!confirm("이 식사 모임과 참석 응답을 모두 삭제할까요?"))return;const q=await supabase.from("meal_events").delete().eq("organization_id",selectedOrg.id).eq("id",ev.id);if(q.error)moduleMsg(q.error.message);else{toast("식사 모임이 삭제되었습니다.");renderMeals();}}));
  root.append(card);
 }
}
async function renderPhotos(){
 const root=$("module-content");root.replaceChildren();
 const note=el("p",memberTerms("회원은 사진을 올리고 본인이 올린 사진을 삭제할 수 있습니다. 사진은 모임별 비공개 저장소에 보관됩니다."),"muted");
 const form=el("form",null,"photo-upload-form"),label=el("label","사진 선택"),input=el("input");input.type="file";input.accept="image/jpeg,image/png,image/webp";input.multiple=true;label.append(input);form.append(label);const caption=makeField("사진 설명(선택)","photo-caption","text","","사진 설명");form.append(caption);const upload=el("button","사진 올리기","button button-primary");upload.type="submit";const optimize=el("input");optimize.type="checkbox";optimize.checked=true;
 const option=el("label",null,"photo-optimize");option.append(optimize,el("span","사진 용량 줄이기 · 큰 JPG·PNG는 긴 변 최대 2,000px로 변환하고 작아진 경우에만 적용"));
 form.append(option,upload);boardComposer(root,form,"사진 올리기",false,note);
 const finder=makeListSearch("사진 설명·날짜 검색 (예: 2026-12)","장");
 root.append(finder.box);
 let version=0;
 const grid=el("div",null,"photo-grid");root.append(grid);
 const org=selectedOrg,viewer=currentUserId,dialog=$("module-dialog");
 const current=()=>grid.isConnected&&dialog.open&&activeModule==="photos"&&selectedOrg?.id===org.id&&currentUserId===viewer;
 let observer=null;
 let cleanup=()=>{};
 const stop=()=>{version++;cleanup();observer?.disconnect();};
 dialog.addEventListener("close",stop,{once:true});
 async function load(){
  if(!current())return;
  stop();
  const request=version,valid=()=>version===request&&current();
  grid.replaceChildren();finder.set([]);finder.box.hidden=true;
  const loading=el("p","사진 목록을 불러오는 중…","muted");
  grid.before(loading);
  const queue=new Set(),jobs=new Map();
  let running=0;
  function pump(){
   if(!valid()||document.hidden)return;
   while(running<4&&queue.size){
    const card=queue.values().next().value;queue.delete(card);
    const job=jobs.get(card);
    if(!job||job.busy)continue;
    running++;job.busy=true;
    observer?.unobserve(card);
    job.run().finally(()=>{job.busy=false;running--;pump();});
   }
  }
  if(typeof IntersectionObserver==="function"){
   observer=new IntersectionObserver(entries=>{
    if(!valid())return;
    for(const entry of entries){
     if(entry.isIntersecting)queue.add(entry.target);else queue.delete(entry.target);
    }
    pump();
   },{root:dialog,rootMargin:"320px 0px"});
  }
  const resume=()=>{if(!document.hidden)pump();};
  document.addEventListener("visibilitychange",resume);
  cleanup=()=>document.removeEventListener("visibilitychange",resume);
  function appendPhoto(p){
   const card=el("article",null,"photo-card"),img=el("img");
   img.alt=p.caption||"모임 사진";img.loading="lazy";img.decoding="async";
   const placeholder=el("div","사진 불러오는 중…","muted");
   placeholder.style.cssText="min-height:110px;display:grid;place-items:center;background:#f1f5f9";
   card.append(placeholder);
   if(p.caption)card.append(el("p",p.caption));
   card.append(el("small",new Date(p.created_at).toLocaleString("ko-KR")));
   function retry(){
    if(!valid())return;
    if(img.parentNode)img.replaceWith(placeholder);
    placeholder.replaceChildren(act("사진 다시 불러오기","button-ghost",()=>{
     placeholder.textContent="불러오는 중…";queue.add(card);pump();
    }));
   }
   jobs.set(card,{run:async()=>{
    try{
     const signed=await supabase.storage.from("momo-photos").createSignedUrl(p.storage_path,3600);
     if(!valid())return;
     if(signed.error||!signed.data?.signedUrl){retry();return;}
     img.onerror=retry;
     img.onload=()=>jobs.delete(card);
     img.src=signed.data.signedUrl;placeholder.replaceWith(img);
    }catch{retry();}
   }});
   if(p.uploaded_by===viewer||canOperate("photos","delete")){
    const remove=act("삭제","button-danger",async()=>{
     if(!valid()||remove.disabled||!confirm("이 사진을 삭제할까요?"))return;
     remove.disabled=true;
     try{
      const del=await supabase.from("organization_photos").delete().eq("organization_id",org.id).eq("id",p.id).select("id").single();
      if(del.error)throw del.error;
      const rm=await supabase.storage.from("momo-photos").remove([p.storage_path]);
      if(!valid())return;
      toast(rm.error?"사진 삭제 완료 · 파일 정리 실패":"사진이 삭제되었습니다.");
      await load();
     }catch(error){if(current())moduleMsg(error.message);}
     finally{remove.disabled=false;}
    });
    card.append(remove);
   }
   grid.append(card);
   finder.add(card,[p.caption,boardDate(p.created_at)].join(" "));
   if(observer)observer.observe(card);else{queue.add(card);pump();}
  }
  try{
   const size=250;
   for(let offset=0;valid();offset+=size){
    const q=await supabase.from("organization_photos").select("id,storage_path,caption,uploaded_by,created_at")
     .eq("organization_id",org.id).order("created_at",{ascending:false}).order("id").range(offset,offset+size-1);
    if(!valid())return;
    if(q.error)throw q.error;
    for(const p of q.data)appendPhoto(p);
    finder.box.hidden=!grid.children.length;
    if(q.data.length<size)break;
    loading.textContent=grid.children.length+"장 확인 · 목록을 더 불러오는 중…";
   }
   if(valid()&&!grid.children.length)grid.append(el("p","아직 등록된 사진이 없습니다.","muted"));
  }catch(error){
   if(valid())grid.append(act("사진 목록 다시 불러오기","button-ghost",load));
  }finally{loading.remove();}
 }
 form.addEventListener("submit",async e=>{e.preventDefault();if(!current()||upload.disabled)return;const captionText=caption.querySelector("input").value.trim()||null;const files=[...input.files||[]];if(!files.length)return moduleMsg("사진을 선택해 주세요.");if(files.length>12)return moduleMsg("한 번에 최대 12장까지 올릴 수 있습니다.");setBusy(upload,true,"업로드 중…");moduleMsg("");
  const uploadedPaths=[],savedPaths=[],shrink=optimize.checked;let savedBytes=0;
  try{
   for(const original of files){
    if(!current())return;
    if(!["image/jpeg","image/png","image/webp"].includes(original.type)||original.size>10*1024*1024)throw new Error("JPG, PNG, WEBP 형식의 10MB 이하 사진만 올릴 수 있습니다.");
    upload.textContent=(savedPaths.length+1)+" / "+files.length+"장 처리 중…";
    const file=await photoFile(original,shrink,optimizeOrganizationImage);
    savedBytes+=original.size-file.size;
    if(!current())return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw new Error("JPG, PNG, WEBP 형식의 10MB 이하 사진만 올릴 수 있습니다.");
    const ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1],path=org.id+"/"+crypto.randomUUID()+"."+ext;
    const up=await supabase.storage.from("momo-photos").upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;uploadedPaths.push(path);
    const ins=await supabase.from("organization_photos").insert({organization_id:org.id,storage_path:path,caption:captionText,uploaded_by:viewer});if(ins.error)throw ins.error;savedPaths.push(path);
   }
   if(!current())return;
   input.value="";caption.querySelector("input").value="";toast(files.length+"장 업로드 완료"+(savedBytes?" · "+storageBytes(savedBytes)+" 절약":""));await load();
  }catch(err){const orphaned=uploadedPaths.filter(path=>!savedPaths.includes(path));if(orphaned.length){const rm=await supabase.storage.from("momo-photos").remove(orphaned);if(rm.error)console.warn("업로드 실패 파일 정리 실패",rm.error.message);}if(current()){
   if(savedPaths.length){input.value="";await load();}
   moduleMsg((savedPaths.length?savedPaths.length+"장은 저장됐습니다. 나머지 사진만 선택하세요. ":"")+err.message);
  }}
  finally{setBusy(upload,false);}
 });
 await load();
}

$("org-backup-btn")?.addEventListener("click",async()=>{
 const org=selectedOrg,viewer=currentUserId;
 if(!org||!canManageOrg(org)||!viewer)return;
 const {dialog,content}=attendanceDialog("저장공간 · 백업 및 복원","storage-tools");
 document.body.append(dialog);
 if(!openModuleDialog(dialog)){dialog.remove();return;}
 const valid=()=>dialog.open&&selectedOrg?.id===org.id&&currentUserId===viewer&&canManageOrg(selectedOrg);
 await mountStorage({org,content,valid,db:supabase});
 if(valid())try{
  const m=await import("./modules/beta-tools.mjs?v=1");
  if(valid())m.mountFiles({org,content,valid,db:supabase});
 }catch{if(valid())content.append(el("p","파일 백업 도구를 불러오지 못했습니다. 다시 열어 주세요."));}
});

$("education-admin-btn")?.addEventListener("click",()=>{
 const org=selectedOrg;
 const viewer=currentUserId;
 if(!org||!canManageOrg(org))return;
 const allowed=educationKeys(org).flatMap(k=>educationModules[k][3]);
 if(allowed.includes("students"))allowed.push("letters");
 if(allowed.includes("classes"))allowed.push("breaks");
 if(!allowed.length||$("education-admin-dialog").open)return;
 const showAbsence=$("education-admin-btn").dataset.absence==="1";delete $("education-admin-btn").dataset.absence;
 const section=$("education-admin-btn").dataset.section;
 const startKey=section==="edu_arrivals"&&allowed.includes("attendance")?"attendance":educationModules[section]?.[3][0];
 const dialog=$("education-admin-dialog"),host=$("education-admin-content");
 const valid=()=>viewer===currentUserId&&selectedOrg?.id===org.id&&canManageOrg(selectedOrg)&&dialog.open;
 const configs=[
 ["letters","보호자 공지",[["student_id","학생","students"],["title","공지 제목","text"],["content","공지 내용","text"]]],
 ["breaks","휴강관리",[["class_id","수업","classes"],["lesson_date","날짜","date"],["status","구분","closure"]]],
 ["students","학생관리",[["full_name","학생 이름","text"],["grade","학년·반","text"]]],
 ["classes","수업 시간표",[["title","수업명","text"],["weekday","요일","weekday"],["start_time","시작 시간","time"],["end_time","종료 시간","time"],["room","교실","text"],["capacity","정원","number"],["allow_requests","보호자 수강 신청","applications"],["instructor_user_id","담당 강사","teachers"]]],
 ["enrollments","수강 등록",[["student_id","학생","students"],["class_id","수업","classes"],["status","상태","enrollmentStatus"]]],
 ["attendance","수업 출결",[["enrollment_id","수강 학생","enrollments"],["lesson_date","수업 날짜","date"],["status","출결","attendanceStatus"]]],
 ["fees","수강료",[["student_id","학생","students"],["billing_month","청구 월","month"],["amount","수강료","number"],["paid_amount","납부액","number"]]],
 ["assignments","숙제 등록",[["class_id","수업","classes"],["title","과제명","text"],["instructions","내용","text"],["due_date","제출기한","date"]]],
 ["arrival_logs","등하원 기록",[["student_id","학생","students"],["event_type","구분","arrivalStatus"]]],
 ["learning_logs","학습일지",[["student_id","학생","students"],["lesson_date","날짜","date"],["content","학습 내용","text"]]],
 ["grades","성적관리",[["enrollment_id","수강 학생","enrollments"],["title","평가명","text"],["score","점수","number"],["max_score","만점","number"]]],
 ["consultations","상담관리",[["student_id","학생","students"],["appointment_at","상담 일시","datetime-local"],["content","상담 내용","text"],["status","상태","appointmentStatus"]]],
 ["makeups","수동 보강 기록",[["enrollment_id","수강 학생","enrollments"],["original_date","기존 수업일","date"],["makeup_date","보강일","date"],["status","상태","appointmentStatus"]]],
 ["submissions","숙제 제출 기록",[["assignment_id","과제","assignments"],["enrollment_id","수강 학생","enrollments"],["content","제출 내용","text"],["submitted_at","제출 일시","datetime-local"]]]
 ];
 const options={applications:[["false","접수 닫기"],["true","접수 열기"]],closure:[["closed","휴강"],["restored","정상 수업"]],appointmentStatus:[["pending","대기"],["confirmed","확정"],["completed","완료"],["cancelled","취소"]],weekday:[["1","월"],["2","화"],["3","수"],["4","목"],["5","금"],["6","토"],["7","일"]],enrollmentStatus:[["pending","신청"],["enrolled","등록"],["waitlisted","대기"],["cancelled","취소"]],attendanceStatus:[["present","출석"],["absent","결석"],["late","지각"],["early_leave","조퇴"]],arrivalStatus:[["arrival","등원"],["departure","하원"]]};
 const tabs=$("education-admin-tabs");tabs.replaceChildren();host.replaceChildren();
 const read=key=>loadPagedRows(()=>supabase.from("education_"+key).select("*").eq("organization_id",org.id).order("id"));
 let seq=0;
 async function render(config,preset={}){
  if(!config||!allowed.includes(config[0]))return;
  selectGroup(educationGroup(config[0]));
  for(const b of tabs.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.page===config[0]));
  const version=++seq;host.replaceChildren(el("p","불러오는 중…"));
  try{
   const [key,title,fields]=config;
   await eduFlow(supabase,org.id,"access",{page:key});if(!valid()||version!==seq)return;
   const refs={};
   for(const [, ,type] of fields)if(["students","classes","enrollments","assignments"].includes(type))refs[type]=await read(type);
   if(fields.some(([, ,type])=>type==="teachers")){const {data,error}=await supabase.from("organization_memberships").select("user_id,role").eq("organization_id",org.id).eq("status","active");if(error)throw error;refs.teachers=(data||[]).filter(m=>["owner","admin","manager","member"].includes(m.role));}
   if(refs.enrollments){refs.students=await read("students");refs.classes=await read("classes");}
   let billed=0;
   if(key==="fees"&&allowed.includes("students")&&valid()&&version===seq)billed=await eduAction(org,"bill");
   const rows=await read(key);
   const breaks=key==="classes"?await read("breaks"):[];
   const receipts=key==="letters"&&rows.length?await loadPagedRows(()=>supabase.from("education_receipts").select("letter_id,read_at").in("letter_id",rows.map(r=>r.id)).order("id")):[];
   const seats=new Map();
   if(key==="classes")for(const entry of await read("enrollments")){
    if(!seats.has(entry.class_id))seats.set(entry.class_id,{enrolled:0,waitlisted:0});
    if(["enrolled","waitlisted"].includes(entry.status))seats.get(entry.class_id)[entry.status]++;
   }
   if(!valid()||version!==seq)return;
   const label=(type,value)=>{
    if(options[type])return options[type].find(x=>x[0]===String(value))?.[1]||String(value??"");
    const row=refs[type]?.find(x=>x.id===value);
    if(type==="teachers")return value?accountNickname(value,"강사")+" · "+value.slice(0,8):"미지정";
    if(type==="enrollments"&&row)return label("students",row.student_id)+" / "+label("classes",row.class_id);
    return row?.full_name||row?.title||String(value??"");
   };
   host.replaceChildren(el("h3",title));
   if(key==="letters")host.append(el("p","선택한 학생의 승인된 보호자에게만 표시됩니다. 게시 후 수정할 수 없습니다."));
   if(key==="students"){
    const headers=["학생 이름","학년·반","동의 구분","관리번호"],file=el("input"),status=el("p"),filter=el("select");
    file.type="file";file.accept=".xlsx";file.hidden=true;
    filter.setAttribute("aria-label","학급 필터");
    filter.append(new Option("전체 학급",""));
    for(const grade of [...new Set(rows.map(r=>r.grade||"미지정"))].sort())filter.append(new Option(grade,grade));
    filter.onchange=()=>{
     let count=0;
     for(const card of host.querySelectorAll("[data-grade]")){
      card.hidden=!!filter.value&&card.dataset.grade!==filter.value;
      if(!card.hidden)count++;
     }
     status.textContent=count+"명 표시";
    };
    const upload=act("학생 엑셀 등록","button-primary",()=>file.click());
    file.onchange=async()=>{
     const source=file.files[0];file.value="";
     if(!source||upload.disabled)return;
     upload.disabled=true;
     try{
      const {rows:input}=await readExcelRows(source);
      if(!headers.every((h,i)=>input[0]?.[i]?.trim()===h)||input.length>501)throw Error("양식의 첫 네 열을 유지하고 500명 이하로 등록하세요.");
      const seen=new Set(rows.map(r=>JSON.stringify([r.full_name.trim(),(r.grade||"").trim()])));
      const batch=[];let skipped=0;
      for(const line of input.slice(1)){
       const name=String(line[0]||"").trim(),grade=String(line[1]||"").trim();
       if(!name||name.length>100||grade.length>100)throw Error("학생 이름과 학급을 확인하세요. 각 항목은 100자 이내입니다.");
       const id=JSON.stringify([name,grade]);
       if(seen.has(id)){skipped++;continue;}
       seen.add(id);batch.push({name,grade,...proofRow(line)});
      }
      if(!valid()||version!==seq)return;
      status.textContent="신규 "+batch.length+"명 · 이름과 학급 중복 "+skipped+"명 제외";
      if(!batch.length||!confirm(status.textContent+" · 모든 학생의 동의 서류와 관리번호를 확인했나요? 일괄 등록합니다."))return;
      const {error}=await supabase.rpc("momo_edu_batch",{o:org.id,records:batch});
      if(error)throw Error("일괄 저장 실패 · 동의 구분, 관리번호 중복과 권한을 확인하세요.");
      if(valid()&&version===seq){toast(batch.length+"명 등록 완료");await render(config);}
     }catch(e){status.textContent=e.message;}finally{upload.disabled=false;}
    };
    host.append(el("p","엑셀 동의 구분은 법정대리인, 본인(만 14세 이상), 가상 중 하나로 입력하세요. 기관에서 신원과 서면 동의를 확인하고 개인정보가 없는 고유 관리번호를 사용하세요."));
    host.append(excelDownloadButton("학생 엑셀 양식",()=>downloadExcel("모모_학생등록.xlsx",headers,[]),toast),upload,file,filter,status);
   }
   if(key==="fees"&&allowed.includes("students")){
    const rates=await eduAction(org,"rates");
    if(!valid()||version!==seq)return;
    const panel=el("details"),select=el("select"),amount=el("input");
    for(const student of refs.students)select.append(new Option(student.full_name+" · "+(student.grade||"학급 미지정"),student.id));
    select.onchange=()=>amount.value=rates[select.value]||0;
    amount.type="number";amount.min=0;amount.max=999999999;select.onchange();
    panel.append(el("summary","학생별 월 자동 청구 설정"),el("p","이 화면을 열면 활동 중인 수강생에게 이번 달 금액을 한 번 기록합니다. 기존 청구는 변경하지 않습니다. 0원은 중지입니다. 실제 결제는 없습니다."),select,el("label","월 금액(원)"),amount,eduButton("월 금액 설정",async()=>{
     if(!valid()||version!==seq||!select.value||!amount.value||!amount.checkValidity()||!confirm(select.selectedOptions[0].text+" 월 "+amount.value+"원으로 설정하고 이번 달 미생성 청구를 등록할까요?"))return;
     await eduAction(org,"rate",{subject:select.value,val:amount.value});
     if(valid()&&version===seq)await render(config);
    }));
    host.append(el("p","이번 달 자동 청구 신규 "+billed+"건"),panel);
   }
   if(key==="arrival_logs"){
    const camera=el("input"),kind=el("select"),token=el("input"),msg=el("p");
    camera.type="file";camera.accept="image/*";camera.setAttribute("capture","environment");
    kind.append(new Option("등원","arrival"),new Option("하원","departure"));
    token.placeholder="QR 인식 결과 또는 일회용 코드";
    camera.onchange=async()=>{
     token.value="";
     if(!camera.files[0])return;
     try{
      const bitmap=await createImageBitmap(camera.files[0]);
      try{
       const [code]=await new BarcodeDetector({formats:["qr_code"]}).detect(bitmap);
       token.value=code.rawValue;
       msg.textContent="코드를 확인하고 저장하세요.";
      }finally{bitmap.close();}
     }catch{msg.textContent="QR을 읽지 못했습니다. 학생의 일회용 코드를 붙여 넣으세요.";}
     camera.value="";
    };
    host.append(el("h4","학생 QR 체크"),kind,camera,token,msg,eduButton("QR 기록 저장",async()=>{
     if(!valid()||version!==seq||!token.value.trim()||!confirm(kind.selectedOptions[0].text+" 기록을 저장할까요?"))return;
     await eduAction(org,"scan",{target:token.value.trim(),val:kind.value});
     if(valid()&&version===seq)await render(config);
    }));
   }
   if(key==="consultations"){
    const filter=el("select");filter.append(new Option("전체 상담 이력",""));
    for(const st of refs.students)filter.append(new Option(st.full_name+" · "+(st.grade||""),st.id));
    filter.onchange=()=>host.querySelectorAll("[data-history]").forEach(c=>c.hidden=!!filter.value&&filter.value!==c.dataset.history);
    host.append(filter);
    rows.sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending")||Date.parse(a.appointment_at)-Date.parse(b.appointment_at));
    host.append(el("p","승인 대기 "+rows.filter(r=>r.status==="pending").length+"건 · 수정에서 상태를 확정 또는 취소로 변경하세요. 상담 내용은 관리자만 볼 수 있습니다."));
   }
   const form=el("form");const controls={};let editing=null;
   for(const [name,caption,type] of fields){
    const wrapper=el("label",caption);let input;
    if(options[type]||refs[type]){
     input=el("select");const list=options[type]||refs[type].map(x=>[type==="teachers"?x.user_id:x.id,label(type,type==="teachers"?x.user_id:x.id)]);
     if(["teachers"].includes(type)||name==="instructor_user_id"){const none=el("option","담당 강사 선택 (선택 사항)");none.value="";input.append(none);}
     for(const [v,l] of list){const opt=el("option",l);opt.value=v;input.append(opt);}
    }else{input=el("input");input.type=type;if(type==="number"){input.min=name==="capacity"?"1":"0";input.step="1";}}
    input.required=!["grade","room","instructions","capacity","instructor_user_id"].includes(name);controls[name]=input;wrapper.append(input);form.append(wrapper);
   }
   for(const [name,value] of Object.entries(preset)){
    if(controls[name])controls[name].value=value;
   }
   const proof=key==="students"?proofFields(form):null;
   const save=el("button","저장","button button-primary");save.type="submit";form.append(save);
   const reset=el("button","새로 등록","button button-ghost");reset.type="button";reset.onclick=()=>{editing=null;if(proof)proof.box.hidden=false;form.reset();save.textContent="저장";};form.append(reset);host.append(form);
   form.onsubmit=async e=>{
    e.preventDefault();if(!valid()||version!==seq||save.disabled)return;
    const payload={organization_id:org.id};
   for(const [name,,type] of fields){const v=controls[name].value.trim();payload[name]=type==="applications"?v==="true":v===""?null:type==="number"||type==="weekday"?Number(v):type==="month"?v+"-01":type==="datetime-local"?new Date(v).toISOString():v;}
    const consent=proof&&!editing?proof.values():null;if(proof&&!editing&&!consent)return toast("동의 확인 방법, 관리번호와 확인란을 확인하세요.");
    const duplicate=educationDuplicate(key,rows,payload,editing);
    let question=duplicate?duplicate+" 기록이 이미 있습니다. 기존 기록을 검토하려면 취소를 누르세요. 그래도 저장할까요?":"입력한 교육 정보를 저장하시겠습니까?";
    if(key==="classes"&&editing){
     const previous=rows.find(r=>r.id===editing)?.capacity;
     const count=seats.get(editing)?.enrolled||0;
     if(payload.capacity!==null&&payload.capacity<count)return toast("등록된 "+count+"명보다 정원을 적게 설정할 수 없습니다.");
     if(previous!=null&&payload.capacity===null)question="정원 제한을 해제하면 대기자 전원이 등록됩니다. 저장하시겠습니까?";
     else if(previous!=null&&payload.capacity>previous)question="정원을 "+payload.capacity+"명으로 늘리면 빈자리만큼 대기자가 자동 등록됩니다. 저장하시겠습니까?";
    }
    if(!confirm(question))return;
    setBusy(save,true,"저장 중…");
    try{let q=supabase.from("education_"+key);const {data,error}=consent?{data:await eduFlow(supabase,org.id,"register",{name:payload.full_name,grade:payload.grade,...consent})}:await (editing?q.update(payload).eq("organization_id",org.id).eq("id",editing):q.insert(payload)).select(key==="enrollments"?"id,status":"id").single();if(error||!data)throw error||new Error("저장되지 않았습니다.");toast(data.status==="waitlisted"?"대기자로 저장했습니다.":"저장했습니다.");if(valid()&&version===seq)await render(config);}catch(e){toast("저장 실패: "+e.message);}finally{setBusy(save,false);}
   };
   for(const c of Object.values(controls))c.dataset.initial=c.value;
   if(["classes","enrollments","attendance","assignments"].includes(key)){
    host.append(excelDownloadButton(title+" 엑셀 다운로드",async()=>{
     if(!valid()||version!==seq||!confirm("현재 목록을 개인 기기에 저장합니다. 안전하게 보관해 주세요."))return;
     const sheet=await loadExcelLibrary();
     if(!valid()||version!==seq)return;
     const cols=fields.filter(([name])=>name!=="instructor_user_id"&&name!=="instructions");
     const book=sheet.utils.book_new();
     sheet.utils.book_append_sheet(book,sheet.utils.aoa_to_sheet([cols.map(f=>f[1]),...rows.map(row=>cols.map(([n,,t])=>String(label(t,row[n]))))]),title);
     sheet.writeFile(book,"모모_"+title+".xlsx");
    },toast));
   }
   host.append(el("h4","등록 기록 ("+rows.length+"건)"));
   for(const row of rows){
    const card=el("section",null,"card");card.style.padding="12px";
    for(const [name,caption,type] of fields)card.append(el("p",caption+": "+(type==="datetime-local"&&row[name]?new Date(row[name]).toLocaleString("ko-KR"):label(type,row[name]))));
    if(key==="classes"){
     const preview=lessonPreview(row,breaks);if(preview)card.append(preview);
     const {enrolled,waitlisted}=seats.get(row.id)||{enrolled:0,waitlisted:0};
     card.append(el("strong","등록 "+enrolled+"명 · 대기 "+waitlisted+"명 · "+(row.capacity==null?"정원 제한 없음":"잔여 "+Math.max(0,row.capacity-enrolled)+"명")));
    }
    if(key==="students")for(const [kind,caption] of [["guardian","보호자"],["student","학생"]]){
     card.append(act(caption+" 코드 발급","button-ghost",async()=>{
      if(!valid()||version!==seq||!confirm(row.full_name+" "+caption+"용 코드를 새로 발급할까요? 이전 코드는 만료됩니다."))return;
      const {data,error}=await supabase.rpc("edu_issue",{o:org.id,s:row.id,k:kind});
      if(valid()&&version===seq){if(error)toast("발급 실패");else prompt("본인 확인 후 개인적으로 전달하세요. 24시간 내 한 번 사용 가능합니다.",data);}
     }));
    }
    if(key==="consultations")card.dataset.history=row.student_id;
    const jump=(destination,title,preset)=>{
     if(!allowed.includes(destination))return;
     card.append(act(title,"button-ghost",()=>{
      if(!valid()||version!==seq)return;
      if([...form.elements].some(c=>c.matches("input,select,textarea")&&c.dataset.initial!==c.value)&&!confirm("작성 중인 내용이 사라집니다. 이동할까요?"))return;
      dialog.scrollTop=0;
      render(configs.find(c=>c[0]===destination),preset);
     }));
    };
    if(key==="students"){
     jump("enrollments","수강 등록",{student_id:row.id});
     jump("letters","보호자 공지",{student_id:row.id});
     jump("arrival_logs","등하원 기록",{student_id:row.id});
     jump("learning_logs","학습일지",{student_id:row.id,lesson_date:koreaDay()});
     jump("consultations","상담 예약",{student_id:row.id});
    }
    if(key==="classes"){
     jump("enrollments","수강생 등록",{class_id:row.id});
     jump("assignments","숙제 등록",{class_id:row.id});
     jump("breaks","휴강 등록",{class_id:row.id});
    }
    if(key==="enrollments"&&row.status==="enrolled"){
     jump("attendance","출결 입력",{enrollment_id:row.id,lesson_date:koreaDay()});
     jump("grades","성적 입력",{enrollment_id:row.id});
     jump("makeups","보강 등록",{enrollment_id:row.id});
    }
    if(key==="students")card.dataset.grade=row.grade||"미지정";
    if(key==="letters"){
     const reads=receipts.filter(r=>r.letter_id===row.id);
     card.append(el("strong",reads.length?"읽음 "+reads.length+"명":"아직 읽음 확인 없음"));
    }else if(key==="arrival_logs")card.append(el("p",new Date(row.event_at).toLocaleString("ko-KR")));
    else{const edit=el("button","수정","button button-ghost");edit.type="button";edit.onclick=()=>{editing=row.id;if(proof)proof.box.hidden=true;for(const [name,,type] of fields)controls[name].value=type==="month"?String(row[name]||"").slice(0,7):type==="time"?String(row[name]||"").slice(0,5):type==="datetime-local"&&row[name]?new Date(new Date(row[name]).getTime()-new Date(row[name]).getTimezoneOffset()*60000).toISOString().slice(0,16):row[name]??"";save.textContent="수정 저장";form.scrollIntoView({block:"start"});};card.append(edit);}
    host.append(card);
   }
  }catch(e){if(valid()&&version===seq)host.replaceChildren(el("p","조회 실패: "+e.message));}
 }
 for(const config of configs.filter(c=>allowed.includes(c[0]))){const b=el("button",config[1],"button button-ghost");b.type="button";b.dataset.page=config[0];b.onclick=()=>render(config);tabs.append(b);}
 const summary=act("교육 현황","button-primary",async()=>{
  selectGroup("교육 현황");
  const version=++seq;
  for(const b of tabs.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b===summary));
  host.replaceChildren(el("p","집계 중…"));
  try{
   await eduFlow(supabase,org.id,"access",{page:"summary"});if(!valid()||version!==seq)return;
   const {data,error}=await supabase.rpc("edu_overview",{o:org.id});
   if(error||!data)throw Error();
   const items=configs.filter(([k])=>allowed.includes(k)).map(config=>{
    const [key,title]=config,stat=data[key];
    let label=stat.count+"건";
    if(key==="students")label=stat.count+"명 · "+stat.groups+"개 학급";
    if(key==="enrollments")label="신청 "+stat.pending+"건 · 등록 "+stat.enrolled+"건 · 대기 "+stat.waiting+"건";
    if(key==="consultations")label="승인 대기 "+stat.pending+"건";
    if(key==="fees")label="청구 잔액 "+Number(stat.balance).toLocaleString("ko-KR")+"원";
    return act(title+" · "+label,"button-ghost",()=>render(config));
   });
   if(valid()&&version===seq)host.replaceChildren(el("h3","교육기관 현황 · 전체 기간"),...items);
  }catch{if(valid()&&version===seq)host.replaceChildren(el("p","집계 실패 · 다시 시도하세요."));}
 });
 tabs.prepend(summary);
 tabs.append(act("월간 운영보고서","button-ghost",()=>{
  for(const b of tabs.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.textContent==="월간 운영보고서"));
  const v=++seq,month=el("input"),body=el("section");
  month.type="month";month.value=koreaDay().slice(0,7);
  const run=eduButton("보고서 조회",async()=>{
   const period=month.value;
   if(!period||!valid()||v!==seq)return;
   const lines=[];
   for(const [key,field,label] of [["attendance","lesson_date","수업 출결"],["fees","billing_month","수강료"],["consultations","appointment_at","상담"],["submissions","submitted_at","숙제 제출"]]){
    if(!allowed.includes(key))continue;
    const cols=key==="fees"?",amount,paid_amount":key==="attendance"?",status":"";
    const [year,num]=period.split("-").map(Number);
    const next=new Date(Date.UTC(year,num,1)).toISOString().slice(0,10);
    const suffix=field.endsWith("_at")?"T00:00:00+09:00":"";
    const data=await loadPagedRows(()=>supabase.from("education_"+key).select("id,"+field+cols).eq("organization_id",org.id).gte(field,period+"-01"+suffix).lt(field,next+suffix).order("id"));
    const rows=data.filter(r=>r[field]&&(field.endsWith("_at")?new Date(+new Date(r[field])+32400000).toISOString():r[field]).startsWith(period));
    lines.push(el("h4",label+" "+rows.length+"건"));
    if(key==="attendance")lines.push(attendanceBar(rows.reduce((a,r)=>{a[r.status]=(a[r.status]||0)+1;return a;},{})));
    if(key==="fees")for(const [col,title] of [["amount","청구액"],["paid_amount","해당 청구분 납부액"]])lines.push(el("p",title+" "+rows.reduce((a,r)=>a+Number(r[col]),0).toLocaleString("ko-KR")+"원"));
   }
   if(valid()&&v===seq)body.replaceChildren(el("h3",period+" 운영보고서"),...lines);
  });
  host.replaceChildren(month,run,body);run.click();
 }));

 async function approvals(){
  for(const b of tabs.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.textContent==="계정 승인·철회"));
  const v=++seq;
  host.replaceChildren(el("p","신청을 확인하고 있습니다."));
  try{
   await eduFlow(supabase,org.id,"access",{page:"approvals"});if(!valid()||v!==seq)return;
   const students=await read("students"),list=el("div");
   for(const [key,col,title] of [["guardian_links","guardian_user_id","보호자"],["student_accounts","user_id","학생"]]){
    for(const r of await read(key)){
     if(!["pending","approved"].includes(r.status))continue;
     const name=students.find(x=>x.id===r.student_id)?.full_name;
     if(!name)continue;
     const desc=name+" · "+title+" 신청자 "+accountNickname(r[col])+" ("+r[col]+")";
     const item=el("section",null,"card");item.append(el("p",desc));
     for(const [status,caption] of r.status==="approved"?[["revoked","승인 철회"]]:[["approved","승인"],["rejected","거절"]]){
      item.append(act(caption,"button-ghost",async()=>{
       if(!valid()||v!==seq||!confirm(desc+"\n계정과 관계를 직접 확인했으며 "+caption+"하시겠습니까?"))return;
       const {error}=await supabase.from("education_"+key).update({status,reviewed_at:new Date().toISOString(),reviewed_by:currentUserId}).eq("organization_id",org.id).eq("id",r.id).eq("student_id",r.student_id).eq("requested_at",r.requested_at).eq("status",r.status).select("id").single();
       if(error)toast("처리 실패 · 신청 상태를 확인하세요.");
       if(valid()&&v===seq)approvals();
      }));
     }
     list.append(item);
    }
   }
   if(valid()&&v===seq)host.replaceChildren(list.children.length?list:el("p","연결 신청이 없습니다."));
  }catch{if(valid()&&v===seq)host.replaceChildren(el("p","신청 조회 실패"));}
 }
 function flowTab(privacy){
  const key=privacy?"privacy":"absence",b=act(privacy?"동의·열람 이력":"결석·보강","button-ghost",()=>{
   selectGroup(educationGroup(key));const v=++seq;
   for(const t of tabs.querySelectorAll("button"))t.setAttribute("aria-pressed",String(t===b));
   mountFlow({host,valid:()=>valid()&&v===seq,db:supabase,org,privacy,nickname:id=>accountNickname(id,id.slice(0,8))});
  });
  b.dataset.page=key;tabs.append(b);return b;
 }
 const absenceTab=allowed.includes("classes")&&allowed.includes("students")?flowTab(false):null;
 if(allowed.includes("students"))flowTab(true);
 if(allowed.includes("students")){
  const approve=act("계정 승인·철회","button-ghost",approvals);
  approve.dataset.page="approvals";tabs.prepend(approve);
 }
 const picker=el("select");
 picker.setAttribute("aria-label","교육 메뉴 이동");
 picker.style.cssText="width:100%;font-size:17px;font-weight:700;min-height:44px;padding:8px";
 const pages=new Map();
 for(const key of ["students","classes","attendance","arrival_logs","assignments","learning_logs","fees"]){
  if(allowed.includes(key)&&!pages.has(educationGroup(key)))pages.set(educationGroup(key),configs.find(c=>c[0]===key));
 }
 for(const title of [...pages.keys(),"교육 현황"])picker.append(new Option(title,title));
 function selectGroup(group){
  picker.value=group;
  for(const b of tabs.querySelectorAll("button")){
   const visible=educationGroup(b.dataset.page)===group;
   b.style.display=visible?"inline-flex":"none";
   b.style.minHeight="44px";
  }
 }
 picker.onchange=()=>{dialog.scrollTop=0;const c=pages.get(picker.value);if(c)render(c);else summary.click();};
 tabs.prepend(picker);
 dialog.addEventListener("close",()=>{seq++;if(!dialog.open){host.replaceChildren();tabs.replaceChildren();}},{once:true});
 if(openModuleDialog(dialog)){if(showAbsence&&absenceTab)absenceTab.click();else if(startKey&&allowed.includes(startKey))render(configs.find(c=>c[0]===startKey));else summary.click();}
});
$("education-admin-close")?.addEventListener("click",()=>closeModuleDialog($("education-admin-dialog")));

$("education-family-btn")?.addEventListener("click",async()=>{
 const org=selectedOrg,dialog=$("education-family-dialog"),host=$("education-family-content"),viewer=currentUserId;
 if(!org||!educationKeys(org).includes("edu_portal")||!viewer)return;
 const showAbsence=$("education-family-btn").dataset.absence==="1";delete $("education-family-btn").dataset.absence;
 const valid=()=>selectedOrg?.id===org.id&&currentUserId===viewer&&dialog.open;
 let channel=null,sequence=0;
 const text=(tag,value,cls)=>el(tag,value==null?"":String(value),cls);
 const showError=()=>host.replaceChildren(text("p","교육 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.","message"));
 async function load(){
  const version=++sequence;host.replaceChildren(text("p","교육 정보를 확인하고 있습니다.","muted"));
  if(channel){supabase.removeChannel(channel);channel=null;}
  try{
   await eduFlow(supabase,org.id,"access",{page:"family"});if(!valid()||version!==sequence)return;
   const [guardianResult,studentResult]=await Promise.all([
    supabase.from("education_guardian_links").select("id,student_id,status,relationship").eq("organization_id",org.id).eq("guardian_user_id",viewer),
    supabase.from("education_student_accounts").select("student_id,status").eq("organization_id",org.id).eq("user_id",viewer)
   ]);
   if(guardianResult.error)throw guardianResult.error;if(studentResult.error)throw studentResult.error;
   if(!valid()||version!==sequence)return;
   const section=(title)=>{const s=text("section",null,"card");s.style.cssText="padding:14px;margin:12px 0";s.append(text("h3",title));return s;};
   const parent=section("학부모·보호자 연결");
   const requestForm=document.createElement("form");requestForm.style.cssText="display:grid;grid-template-columns:1fr;gap:8px;align-items:end";
   const codeLabel=text("label","교육기관에서 받은 학부모 연결 코드");const code=document.createElement("input");code.required=true;code.maxLength=36;code.autocomplete="off";code.placeholder="연결 코드";codeLabel.append(code);
   const relationLabel=text("label","학생과의 관계");const relation=document.createElement("select");for(const [v,l] of [["parent","학부모"],["guardian","보호자"],["other_caregiver","기타 보호자"]]){const o=text("option",l);o.value=v;relation.append(o);}relationLabel.append(relation);
   const request=document.createElement("button");request.type="submit";request.className="button button-primary";request.textContent="연결 신청";requestForm.append(codeLabel,relationLabel,request);
   const parentStatus=text("p",null,"message");parentStatus.setAttribute("role","status");requestForm.onsubmit=async e=>{e.preventDefault();if(!valid())return;request.disabled=true;parentStatus.textContent="신청 중…";try{const {error}=await supabase.rpc("education_claim_guardian",{p_organization_id:org.id,p_code:code.value.trim(),p_relationship:relation.value});if(error)throw error;parentStatus.textContent="연결 신청을 보냈습니다. 교육기관 승인 후 자녀 정보를 볼 수 있습니다.";code.value="";await load();}catch(err){parentStatus.textContent="신청하지 못했습니다. 코드를 확인하거나 교육기관에 문의해 주세요.";}finally{request.disabled=false;}};
   parent.append(requestForm,parentStatus);
   const links=guardianResult.data||[],approved=links.filter(x=>x.status==="approved");
   for(const link of links.filter(x=>x.status!=="approved"))parent.append(text("p",link.status==="pending"?"연결 신청이 승인 대기 중입니다.":"연결 신청 상태: "+link.status,"muted"));
   if(approved.length){
    const ids=approved.map(x=>x.student_id);
    const {data:children,error:childError}=await supabase.from("education_students").select("id,full_name,grade").eq("organization_id",org.id).in("id",ids);
    if(childError)throw childError;
    const [enrollmentResult,arrivalResult]=await Promise.all([
     supabase.from("education_enrollments").select("id,student_id,class_id,status").eq("organization_id",org.id).in("student_id",ids),
     supabase.from("education_arrival_logs").select("id,student_id,event_type,event_at").eq("organization_id",org.id).in("student_id",ids).order("event_at",{ascending:false}).limit(40)
    ]);
    if(enrollmentResult.error)throw enrollmentResult.error;if(arrivalResult.error)throw arrivalResult.error;
    const enrolled=(enrollmentResult.data||[]).filter(x=>x.status==="enrolled"),classIds=[...new Set(enrolled.map(x=>x.class_id))];
    const [classResult,attendanceResult,assignmentResult,submissionResult]=await Promise.all([
     classIds.length?supabase.from("education_classes").select("id,title,weekday,start_time,end_time,room").eq("organization_id",org.id).in("id",classIds):Promise.resolve({data:[],error:null}),
     enrolled.length?supabase.from("education_attendance").select("id,enrollment_id,lesson_date,status").eq("organization_id",org.id).in("enrollment_id",enrolled.map(x=>x.id)).order("lesson_date",{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
     classIds.length?supabase.from("education_assignments").select("id,class_id,title,instructions,due_date").eq("organization_id",org.id).in("class_id",classIds).order("due_date"):Promise.resolve({data:[],error:null}),
     enrolled.length?supabase.from("education_submissions").select("id,assignment_id,enrollment_id,submitted_at").eq("organization_id",org.id).in("enrollment_id",enrolled.map(x=>x.id)):Promise.resolve({data:[],error:null})
    ]);
    for(const r of [classResult,attendanceResult,assignmentResult,submissionResult])if(r.error)throw r.error;
    const classes=classResult.data||[],attendance=attendanceResult.data||[],assignments=assignmentResult.data||[],submissions=submissionResult.data||[];
    const familyRows=async(key,field,values)=>values.length?loadPagedRows(()=>supabase.from("education_"+key).select(key==="submissions"?"id,enrollment_id,submitted_at":"*").eq("organization_id",org.id).in(field,values).order("id")):[];
    const [breaks,makeups,letters]=await Promise.all([familyRows("breaks","class_id",classIds),familyRows("makeups","enrollment_id",enrolled.map(e=>e.id)),familyRows("letters","student_id",ids)]);
    const receipts=letters.length?await loadPagedRows(()=>supabase.from("education_receipts").select("letter_id").eq("reader",viewer).in("letter_id",letters.map(l=>l.id)).order("id")):[];
    for(const child of children||[]){
     const card=section(child.full_name+(child.grade?" · "+child.grade:""));
     const guardianLink=approved.find(g=>g.student_id===child.id);
     card.append(act("보호자 연결 해제","button-ghost",async()=>{
      if(!valid()||version!==sequence||!confirm(child.full_name+" 학생과 연결을 해제할까요? 다시 보려면 재승인이 필요합니다."))return;
      try{await eduFlow(supabase,org.id,"unlink",{id:guardianLink.id});if(valid()&&version===sequence)await load();}catch(e){toast(e.message);}
     }));
     card.append(text("h4","수강 수업"));const own=enrolled.filter(x=>x.student_id===child.id);
     if(!own.length)card.append(text("p","등록된 수업이 없습니다.","muted"));
     for(const item of own){const c=classes.find(x=>x.id===item.class_id);if(c)card.append(text("p",c.title+" · "+["월","화","수","목","금","토","일"][Number(c.weekday)-1]+"요일 · "+String(c.start_time||"").slice(0,5)+(c.room?" · "+c.room:"")));}
     const att=attendance.filter(x=>own.some(e=>e.id===x.enrollment_id));card.append(text("h4","최근 출결"));
     if(!att.length)card.append(text("p","출결 기록이 없습니다.","muted"));else att.slice(0,8).forEach(x=>card.append(text("p",x.lesson_date+" · "+({present:"출석",absent:"결석",late:"지각",early_leave:"조퇴"}[x.status]||x.status))));
     card.append(text("h4","숙제 및 제출"));const work=assignments.filter(x=>own.some(e=>e.class_id===x.class_id));
     if(!work.length)card.append(text("p","등록된 숙제가 없습니다.","muted"));else work.slice(0,12).forEach(x=>{const sub=submissions.find(s=>s.assignment_id===x.id&&own.some(e=>e.id===s.enrollment_id));card.append(text("p",x.title+(x.due_date?" · 제출기한 "+x.due_date:"")+(sub?" · 제출 완료":" · 미제출")));});
     card.append(text("h4","등·하원 기록"));const logs=(arrivalResult.data||[]).filter(x=>x.student_id===child.id).slice(0,5);
     if(!logs.length)card.append(text("p","최근 등·하원 기록이 없습니다.","muted"));else logs.forEach(x=>card.append(text("p",new Date(x.event_at).toLocaleString("ko-KR")+" · "+(x.event_type==="arrival"?"등원":"하원"))));
     for(const item of own){
      const course=classes.find(x=>x.id===item.class_id);
      const preview=course&&lessonPreview(course,breaks,makeups.filter(m=>m.enrollment_id===item.id));
      if(preview){preview.firstChild.textContent=course.title+" · "+preview.firstChild.textContent;card.append(preview);}
     }
     const info=text("section");
     const active=()=>valid()&&version===sequence;
     function showDetails(details){
      info.replaceChildren(text("h4","학습 리포트"));
      const counts=details.attendance;
      if(counts)info.append(attendanceBar(counts));
      info.append(text("p",counts?"최근 30일 · 출석 "+(counts.present||0)+"회 · 지각 "+(counts.late||0)+"회 · 조퇴 "+(counts.early_leave||0)+"회 · 결석 "+(counts.absent||0)+"회":"최근 30일 표시할 출결이 없습니다."));
      if(details.grades?.length){
       info.append(text("strong","최근 평가"));
       for(const grade of details.grades)info.append(text("p",grade.title+" · "+grade.score+" / "+grade.max_score+"점"));
      }
      if(details.fees?.length){
       info.append(text("h4","수강료 납부 안내"),text("small","등록 내역 기준입니다. 이미 납부했다면 반영 여부를 확인해 주세요."));
       for(const fee of details.fees)info.append(text("p",fee.month.slice(0,7)+" · 남은 금액 "+Number(fee.remaining).toLocaleString("ko-KR")+"원"));
      }
      if(!details.records)return;
      info.append(text("h4","상담 예약 · 한국 시간"));
      const states={pending:"승인 대기",confirmed:"예약 확정",completed:"상담 완료",cancelled:"취소"};
      for(const row of details.appointments||[])info.append(text("p",new Date(row.at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})+" · "+states[row.state]));
      const form=document.createElement("form"),label=text("label","희망 일시 (90일 이내)"),date=document.createElement("input"),result=text("p","","message");
      result.setAttribute("role","status");
      date.type="datetime-local";date.required=true;date.style.cssText="font-size:16px;width:100%;min-height:44px";
      const send=text("button","상담 신청","button button-primary");send.type="submit";
      label.append(date);form.append(label,send,result);info.append(form,text("small","관리자가 승인하면 예약이 확정됩니다."));
      form.onsubmit=async event=>{
       event.preventDefault();
       if(!active()||send.disabled)return;
       send.disabled=true;
       try{
        const {data,error}=await supabase.rpc("edu_family_details",{org:org.id,child:child.id,requested:new Date(date.value+"+09:00").toISOString()});
        if(error)throw error;
        if(active())showDetails(data);
       }catch{result.textContent="신청하지 못했습니다. 기존 신청과 희망 일시를 확인해 주세요.";}
       finally{send.disabled=false;}
      };
     }
     const detail=await supabase.rpc("edu_family_details",{org:org.id,child:child.id});
     if(!active())return;
     if(detail.error||!detail.data)info.append(text("p","추가 정보를 불러오지 못했습니다."));
     else showDetails(detail.data);
     card.append(info);
     for(const letter of letters.filter(l=>l.student_id===child.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))){
      const note=text("details");
      note.append(text("summary","공지 · "+letter.title),text("p",letter.content));
      const button=act("읽음 확인","button-ghost",async()=>{
       if(!active()||button.disabled)return;
       button.disabled=true;
       try{
        const {error}=await supabase.from("education_receipts").insert({letter_id:letter.id});
        if(error&&error.code!=="23505")throw error;
        button.textContent="읽음 완료";
       }catch{button.disabled=false;button.textContent="확인 실패 · 다시 시도";}
      });
      if(receipts.some(r=>r.letter_id===letter.id)){button.disabled=true;button.textContent="읽음 완료";}
      note.append(button);card.append(note);
     }
     if(educationKeys(org).includes("edu_courses")){
      const catalog=await eduAction(org,"catalog",{subject:child.id});
      if(!active())return;
      if(Array.isArray(catalog))for(const course of catalog){
       if(course.status==="enrolled")continue;
       const cancel=["pending","waitlisted"].includes(course.status);
       const caption=course.title+(cancel?(course.status==="pending"?" · 신청 취소":" · 대기 취소"):" · 수강 신청");
       card.append(eduButton(caption,async()=>{
        if(!active()||!confirm(caption+"하시겠습니까?"))return;
        await eduAction(org,cancel?"cancel":"request",{subject:child.id,target:course.id});
        if(active())await load();
       }));
      }
     }
     const month=text("input");month.type="month";month.value=new Date(Date.now()+32400000).toISOString().slice(0,7);month.setAttribute("aria-label","학습보고서 월");
     const report=act("월간 보고서 · PDF 저장","button-ghost",async()=>{
      if(!active()||!month.value)return;
      const period=month.value,win=window.open("","_blank");
      if(!win){toast("팝업을 허용해 주세요.");return;}
      win.opener=null;
      try{
       const access=await supabase.rpc("edu_family_details",{org:org.id,child:child.id});
       if(access.error||!access.data)throw Error();
       const ids=own.map(e=>e.id);
       const [attendance,submissions]=await Promise.all(["attendance","submissions"].map(k=>familyRows(k,"enrollment_id",ids)));
       if(!active()){win.close();return;}
       const doc=win.document;
       doc.title="월간 학습보고서";
       doc.body.style.cssText="font:16px/1.8 sans-serif;margin:8%;color:#13243b";
       const line=(tag,value)=>{const n=doc.createElement(tag);n.textContent=value;doc.body.append(n);};
       line("h1",period+" 월간 학습보고서");line("h2",child.full_name+" · 현재 수강 수업 기준");
       for(const e of own){
        const days=attendance.filter(a=>a.enrollment_id===e.id&&a.lesson_date.startsWith(period)).sort((a,b)=>a.lesson_date.localeCompare(b.lesson_date));
        const submitted=submissions.filter(a=>a.enrollment_id===e.id&&new Date(new Date(a.submitted_at).getTime()+32400000).toISOString().startsWith(period));
        line("h3",classes.find(c=>c.id===e.class_id)?.title||"수업");
        line("p","출결 기록 "+days.length+"건 · 숙제 제출 "+submitted.length+"건");
        for(const d of days)line("div",d.lesson_date+" · "+({present:"출석",absent:"결석",early_leave:"조퇴",late:"지각"}[d.status]||d.status));
       }
       if(!own.length)line("p","현재 수강 중인 수업이 없습니다.");
       win.focus();win.print();
      }catch{win.close();toast("보고서를 만들지 못했습니다.");}
     });
     card.append(month,report,text("small","인쇄 화면에서 PDF로 저장을 선택하세요."));parent.append(card);
    }
    if(channel){await supabase.removeChannel(channel);channel=null;}
    if(!valid()||version!==sequence)return;
    const connection=text("p","등하원 알림 연결 중…","muted");
    connection.setAttribute("role","status");
    parent.prepend(connection);
    const seen=new Set(arrivalResult.data.map(row=>row.id));
    channel=supabase.channel("education-arrivals-"+org.id+"-"+viewer).on("postgres_changes",{event:"INSERT",schema:"public",table:"education_arrival_logs",filter:"organization_id=eq."+org.id},payload=>{
     const log=payload.new;if(version!==sequence||!valid()||!ids.includes(log.student_id))return;
     if(log.id&&seen.has(log.id))return;
     if(log.id)seen.add(log.id);
     const child=(children||[]).find(x=>x.id===log.student_id);const event=log.event_type==="arrival"?"등원":"하원";
     const message=(child?.full_name||"자녀")+" 학생이 "+event+"했습니다.";
     const status=text("p",message,"message");status.setAttribute("role","status");host.prepend(status);
     if(window.Notification?.permission==="granted"){
      const notify=async()=>{
       const registration=await navigator.serviceWorker?.getRegistration("./");
       if(!valid()||version!==sequence)return;
       const options={body:"새 등하원 기록이 있습니다."};
       if(registration?.showNotification)await registration.showNotification("모모 등하원 알림",options);
       else new Notification("모모 등하원 알림",options);
      };
      notify().catch(()=>{connection.textContent="기기 알림을 표시하지 못했습니다. 이 화면에서 기록을 확인하세요.";});
     }
    }).subscribe(state=>{
     if(!valid()||version!==sequence)return;
     connection.textContent=state==="SUBSCRIBED"?"이 화면을 열어 두면 등하원 알림이 표시됩니다.":"알림 연결이 끊겼습니다. 화면을 다시 열어 최신 기록을 확인하세요.";
    });
   }
   const student=section("학생 계정 연결 및 숙제 제출");
   const studentForm=document.createElement("form");studentForm.style.cssText="display:flex;gap:8px;flex-wrap:wrap";const studentCode=document.createElement("input");studentCode.required=true;studentCode.maxLength=36;studentCode.autocomplete="off";studentCode.placeholder="학생 계정 연결 코드";const claim=document.createElement("button");claim.type="submit";claim.className="button button-primary";claim.textContent="학생 계정 연결 신청";studentForm.append(studentCode,claim);const studentStatus=text("p",null,"message");
   studentForm.onsubmit=async e=>{e.preventDefault();claim.disabled=true;studentStatus.textContent="신청 중…";try{const {error}=await supabase.rpc("education_claim_student",{p_organization_id:org.id,p_code:studentCode.value.trim()});if(error)throw error;studentStatus.textContent="학생 계정 연결을 신청했습니다. 교육기관 승인 후 숙제를 제출할 수 있습니다.";studentCode.value="";await load();}catch{studentStatus.textContent="신청하지 못했습니다. 코드를 확인하거나 교육기관에 문의해 주세요.";}finally{claim.disabled=false;}};
   student.append(text("p","내 계정 확인 번호 · "+viewer),studentForm,studentStatus);for(const account of studentResult.data||[])student.append(text("p",account.status==="approved"?"학생 계정이 승인되었습니다.":"학생 계정 연결 승인 대기 중입니다.","muted"));
   const activeAccount=(studentResult.data||[]).find(x=>x.status==="approved");
   if(activeAccount&&educationKeys(org).includes("edu_arrivals")){
    const box=text("div");
    student.append(eduButton("등하원 QR 발급",async()=>{
     if(!valid()||version!==sequence)return;
     const {qrcode}=await import("./modules/edu-qr.mjs");
     const token=await eduAction(org,"pass",{subject:activeAccount.student_id});
     if(!valid()||version!==sequence)return;
     const qr=qrcode(0,"M");qr.addData(token);qr.make();
     const image=text("img");image.alt="등하원 QR";image.src=qr.createDataURL(6,24);image.style.maxWidth="100%";
     const code=text("input");code.readOnly=true;code.value=token;code.onclick=()=>code.select();
     box.replaceChildren(text("p","2분 내 한 번 사용 · 관리자에게만 보여주세요."),image,code);
     setTimeout(()=>{if(box.contains(code))box.replaceChildren(text("p","코드가 만료되었습니다."));},120000);
    }),box);
   }
   if(activeAccount){const {data:enrollments,error}=await supabase.from("education_enrollments").select("id,class_id,status").eq("organization_id",org.id).eq("student_id",activeAccount.student_id).eq("status","enrolled");if(error)throw error;const ids=[...(enrollments||[]).map(x=>x.class_id)];
    if(ids.length){const {data:assignments,error:assignmentError}=await supabase.from("education_assignments").select("id,class_id,title,instructions,due_date").eq("organization_id",org.id).in("class_id",ids).order("due_date");if(assignmentError)throw assignmentError;
     const select=document.createElement("select");select.required=true;select.append(new Option("제출할 숙제 선택",""));(assignments||[]).forEach(a=>select.append(new Option(a.title+(a.due_date?" · "+a.due_date:""),a.id)));
     const content=document.createElement("textarea");content.required=true;content.maxLength=5000;content.placeholder="숙제 내용을 입력하세요.";const form=document.createElement("form");form.style.cssText="display:grid;gap:8px;margin-top:12px";form.append(select,content);const submit=document.createElement("button");submit.type="submit";submit.className="button button-primary";submit.textContent="숙제 제출";form.append(submit);const submitStatus=text("p",null,"message");form.onsubmit=async e=>{e.preventDefault();const assignment=(assignments||[]).find(a=>a.id===select.value);const enrollment=(enrollments||[]).find(x=>x.class_id===assignment?.class_id);if(!valid()||version!==sequence||!assignment||!enrollment)return;submit.disabled=true;try{const {error}=await supabase.from("education_submissions").insert({organization_id:org.id,assignment_id:assignment.id,enrollment_id:enrollment.id,content:content.value.trim(),submitted_at:new Date().toISOString()});if(error)throw error;submitStatus.textContent="숙제를 제출했습니다.";content.value="";}catch(err){submitStatus.textContent="제출하지 못했습니다: "+err.message;}finally{submit.disabled=false;}};student.append(form,submitStatus);
    }else student.append(text("p","등록된 수업이 없습니다.","muted"));
   }
   const teacher=section("내 담당 수업");
   const {data:courses,error:courseError}=await supabase.from("education_classes").select("id,title").eq("organization_id",org.id).eq("instructor_user_id",viewer);
   if(courseError)throw courseError;
   for(const course of courses){
    const day=text("input");day.type="date";day.max=day.value=koreaDay();
    teacher.append(text("h4",course.title),day);
    const {data:roster,error}=await supabase.from("education_enrollments").select("id,student_id").eq("organization_id",org.id).eq("class_id",course.id).eq("status","enrolled");
    if(error)throw error;
    if(!roster.length){teacher.append(text("p","등록 학생 없음"));continue;}
    const names=await supabase.from("education_students").select("id,full_name").eq("organization_id",org.id).in("id",roster.map(x=>x.student_id));
    const answers=await supabase.from("education_submissions").select("enrollment_id,content").eq("organization_id",org.id).in("enrollment_id",roster.map(x=>x.id));
    if(names.error||answers.error)throw Error();
    for(const entry of roster){
     teacher.append(text("strong",names.data.find(x=>x.id===entry.student_id)?.full_name));
     const state=text("select"),result=text("p");
     for(const [value,label] of [["","출결 선택"],["present","출석"],["absent","결석"],["late","지각"],["early_leave","조퇴"]])state.append(new Option(label,value));
     teacher.append(state,eduButton("출결 저장",async()=>{
      if(!valid()||version!==sequence||!day.value||!state.value||!confirm(day.value+" "+state.selectedOptions[0].text+"으로 저장할까요? 기존 출결이 있으면 수정됩니다."))return;
      const date=day.value,caption=state.selectedOptions[0].text;
      await eduAction(org,"mark",{target:entry.id,val:state.value,day:date});
      result.textContent=date+" · "+caption+" 저장 완료";
     }),result);
     answers.data.filter(x=>x.enrollment_id===entry.id).forEach(x=>teacher.append(text("p",x.content)));
    }
   }
   if(valid()&&version===sequence)host.replaceChildren(parent,student,...(courses.length?[teacher]:[]));
   if(valid()&&version===sequence&&educationKeys(org).includes("edu_courses")&&educationKeys(org).includes("edu_students")&&(approved.length||courses.length)){
    const details=el("details",null,"edu-flow-toggle"),panel=el("div");
    details.append(el("summary","결석·보강 신청 및 확인"),panel);host.prepend(details);
    details.ontoggle=()=>{if(details.open)mountFlow({host:panel,db:supabase,org,valid:()=>valid()&&version===sequence&&details.open});else panel.replaceChildren();};
    details.open=showAbsence;
   }
  }catch(error){if(valid()&&version===sequence)showError(error);}
 }
 dialog.addEventListener("close",()=>{sequence++;if(!dialog.open)host.replaceChildren();if(channel)supabase.removeChannel(channel);channel=null;},{once:true});
 if(openModuleDialog(dialog))await load();
});
$("education-family-close")?.addEventListener("click",()=>closeModuleDialog($("education-family-dialog")));
