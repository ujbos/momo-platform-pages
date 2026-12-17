const {test,expect}=require('@playwright/test');
test('signed-out landing and password toggle',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Block all non-read requests to the production database.
 await page.route('**/*.supabase.co/**',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
 const response=await page.goto('/');
 expect(response.ok()).toBeTruthy();
 await expect(page.locator('#email')).toBeVisible({timeout:30000});
 await expect(page.locator('#password')).toHaveAttribute('type','password');
 await page.locator('#show-password').check();
 await expect(page.locator('#password')).toHaveAttribute('type','text');
 await page.locator('#show-password').uncheck();
 await expect(page.locator('#password')).toHaveAttribute('type','password');
 await expect(page.locator('#workspace-view')).toBeHidden();
 expect(errors).toEqual([]);
});
test('accessibility audit (report only)',async({page},testInfo)=>{
 const {AxeBuilder}=require('@axe-core/playwright');
 await page.route('**/*.supabase.co/**',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
 await page.goto('/');
 await expect(page.locator('#email')).toBeVisible({timeout:30000});
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 await testInfo.attach('accessibility.json',{body:JSON.stringify(result.violations,null,2),contentType:'application/json'});
 console.log('Accessibility violations:',result.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length})));
});

test('release regression suite',async({},testInfo)=>{
 test.skip(testInfo.project.name!=='desktop','Run node tests once');
 const {execFileSync}=require('node:child_process');
 execFileSync(process.execPath,['--test','tests/assistant-actions.test.mjs','tests/stability.test.mjs','tests/group-home.test.mjs','tests/club.test.mjs','tests/ops.test.mjs','tests/storage.test.mjs','tests/transaction-draft.test.mjs'],{cwd:require('node:path').resolve(__dirname,'../..')});
});

test('failed entry offers reload and quick pins stay scoped',async({page})=>{
 // Isolate the actual shortcut component with fake keys. Never connect a user.
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const start=source.indexOf('function personalStore('),end=source.indexOf('function setupModuleFinder(',start);
 expect(start).toBeGreaterThan(0);expect(end).toBeGreaterThan(start);
 const fixture=[
  'import {recentWithoutPins} from "./modules/reads.mjs?v=1";',
  'const $=id=>document.getElementById(id),currentUserId="qa",selectedOrg={id:"a"},educationCardKey=k=>k,educationKeys=()=>[],toast=()=>{};',
  source.split('\n').find(s=>s.startsWith('function el(tag')),
  source.split('\n').find(s=>s.startsWith('function act(text')),
  source.slice(start,end),
  'document.body.replaceChildren($("personal-tools"),$("pinned"),$("recent-wrap"),$("module-grid"));',
  'const card=el("article");card.append(el("h3","모임 출석관리"));$("module-grid").append(card);',
  'savePersonal("qa","a",{recent:["attendance"]});personalTools(selectedOrg,new Map([["attendance",card]]));'
 ].join('\n');
 let failed=true;
 await page.route('**/*.supabase.co/**',route=>route.abort());
 await page.route('**/app.js*',route=>failed?route.abort():route.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 await expect(page.locator('#startup-retry')).toBeVisible();
 failed=false;
 await page.locator('#startup-retry button').click();
 const pin=page.getByRole('button',{name:'모임 출석관리 즐겨찾기에 고정'});
 await expect(pin).toBeVisible();
 expect((await pin.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await pin.click();
 await expect(page.locator('#pinned button')).toHaveText('모임 출석관리');
 await expect(page.locator('#recent-tools button')).toHaveCount(0);
 await expect(page.locator('#pin-options input')).toBeChecked();
 expect(await page.evaluate(()=>localStorage.getItem('momo-personal:qa:b'))).toBeNull();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('group home, large type, guidance and navigation',async({page},testInfo)=>{
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:`
 import {mountHome} from "./modules/group-home.mjs?v=1";
 const section=document.getElementById("workspace-view");
 document.body.replaceChildren(section);
 section.hidden=false;section.className="";
 const root=document.createElement("section");
 root.id="group-home";root.tabIndex=-1;
 const input=document.getElementById("hub-query");
 section.replaceChildren(root,input);
 const cards=new Map(["schedule","attendance","dues","notices"].map(k=>[k,{click:()=>root.dataset.open=k}]));
 const options={root,cards,day:"2026-12-17",admin:false,preferences:{},valid:()=>true,large:false,
  read:()=>async k=>k==="schedule"?"09:30 친선 경기":"강당 예약 안내",
  save:v=>root.dataset.guide=String(v.guideSeen),setLarge:v=>document.documentElement.classList.toggle("large-momo",v),
  back:()=>{},assistant:()=>{},settings:()=>{}};
 mountHome(options);
 window.switchHome=()=>mountHome({...options,admin:true,preferences:{guideSeen:true}});
 `}));
 await page.goto('/');
 const root=page.locator('#group-home');
 await expect(root.locator('.today-cards button')).toHaveCount(4);
 await root.getByText('09:30 친선 경기').click();
 await expect(root).toHaveAttribute('data-open','schedule');
 await expect(root.getByText('내 회비')).toBeVisible();
 await root.getByText('확인했어요').click();
 await expect(root).toHaveAttribute('data-guide','true');
 const toggle=root.getByText('큰 글씨');
 await toggle.click();await expect(toggle).toHaveAttribute('aria-pressed','true');
 expect(await root.locator('.today-cards strong').first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(19);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(testInfo.project.name==='mobile'){
  await root.getByText('기능 찾기').click();
  await expect(page.locator('#hub-query')).toBeFocused();
 }else await expect(root.locator('nav')).toBeHidden();
 await toggle.click();
 await page.evaluate(()=>window.switchHome());
 await expect(root.getByText('회비 현황')).toBeVisible();
 await expect(root.getByText('확인했어요')).toBeHidden();
});

test('club module cards, forms and private actions',async({page})=>{
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:`
 import {renderClub} from "./modules/club.mjs?v=1";
 const root=document.createElement("main");document.body.replaceChildren(root);
 const people=[{id:"p",full_name:"모모",graduation_cohort:2}];
 const row={day:"2026-12-01",id:"r",person_id:"p",title:"청팀",extra:"백팀",detail:"2026",score_a:2,score_b:1,state:"신청",expense_id:"bill"};
 const db={from:table=>({select(){return this},eq(){return this},order(){return this},table})};
 window.club=(key,admin)=>renderClub({key,db,root,org:"sample",user:"user",admin,current:()=>true,
 load:async fn=>({organization_people:people,organization_club_entries:key==="trips"?[row,{...row,id:"r2"}]:[row],
 organization_event_expenses:[{id:"bill",title:"경비",total_amount:35000,event_date:row.day}]})[fn().table]||[],
 expensesEnabled:true,openExpenses:()=>{},today:"2026-12-17",personName:p=>p.full_name,nickname:()=>"사용자"});
 await window.club("league",true);
 `}));
 await page.goto('/');
 const panel=page.locator('.club-panel');
 await expect(panel.locator('.club-summary')).toContainText('1위 청팀');
 await panel.getByText('＋ 경기 결과 등록').click();
 await expect(panel.locator('form input[type=number]')).toHaveCount(2);
 for(const key of ['officers','player_stats','gear','shifts','suggestions','cohorts','trips']){
  await page.evaluate(k=>window.club(k,true),key);
  await expect(panel.locator('article').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await expect(panel.locator('.club-summary')).toContainText('35,000원');
 await page.evaluate(()=>window.club('shifts',false));
 await expect(panel.getByText('＋ 휴가 신청')).toBeVisible();
 await expect(panel.getByText('처리·답변')).toHaveCount(0);
 await page.evaluate(()=>window.club('suggestions',false));
 await panel.getByText('＋ 건의 작성').click();
 await expect(panel.locator('textarea')).toBeVisible();
 await expect(panel.getByText('보관')).toHaveCount(0);
});

test('recurring tasks require review and record the confirmed outcome',async({page})=>{
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const fixture=[
  'import {repeatControls} from "./modules/ops.mjs?v=1";',
  'const $=id=>document.getElementById(id),currentUserId="qa",selectedOrg={id:"test",name:"QA"},activeModule="tasks",canManageOrg=()=>true,loadPagedRows=async()=>[],callMemberManager=async()=>({members:[]}),toast=()=>{},setBusy=(b,x)=>{b.disabled=x;};',
  'window.writes=[];const supabase={from:()=>({insert:data=>{window.writes.push(data);return Promise.resolve({error:null});}})};',
  ...["el","makeField","makeForm","makeSelect","act","moduleMsg"].map(k=>source.split("\n").find(l=>l.startsWith("function "+k+"("))),
  source.slice(source.indexOf('const aiForms=new WeakMap();'),source.indexOf('async function collectOps(')),
  source.slice(source.indexOf('async function renderTasks('),source.indexOf('async function renderMeetings(')),
  'const dialog=$("module-dialog");document.body.replaceChildren(dialog);dialog.showModal();await renderTasks();',
  'const form=$("task-editor-form");form.closest("details").open=true;aiForms.set(form,{viewer:"qa",org:"test",kind:"음성 · 할 일"});',
  'window.records=()=>aiRecord("qa","test");'
 ].join("\n");
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 await page.locator('#task-title').fill('가상 점검');
 await page.locator('#task-deadline').fill('2028-01-31');
 await page.locator('#task-repeat').selectOption('monthly');
 await page.locator('#task-end').fill('2028-03-31');
 await expect(page.locator('.task-recurrence small')).toContainText('2028-02-29');
 const submit=page.locator('#task-editor-form [type=submit]');
 page.once('dialog',d=>d.dismiss());
 await submit.click();
 expect(await page.evaluate(()=>window.writes.length)).toBe(0);
 page.once('dialog',d=>d.accept());
 await submit.click();
 expect(await page.evaluate(()=>window.writes[0].map(x=>x.due_date))).toEqual(['2028-01-31','2028-02-29','2028-03-31']);
 expect(await page.evaluate(()=>window.records().map(x=>x.state))).toEqual(['등록 완료','승인','취소']);
 expect(await page.evaluate(()=>JSON.stringify(window.records()))).not.toContain('가상 점검');
});
test('storage usage and review before restore',async({page})=>{
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const fn=source.slice(source.indexOf('async function optimizeOrganizationImage'),source.indexOf('function canManageOrg'));
 const data=Object.fromEntries(["organization_people","attendance_events","organization_attendance_settings","attendance_records","organization_dues","finance_opening_balances","finance_transactions","organization_notices","organization_schedules"].map(k=>[k,[]]));
 const fixture=fn+`
 import {mountStorage,photoFile} from "./modules/storage.mjs?v=1";
 const dialog=document.createElement("dialog");dialog.className="dialog storage-tools";const content=document.createElement("div");dialog.append(content);document.body.replaceChildren(dialog);dialog.showModal();
 const data=${JSON.stringify(data)};
 window.applied=0;
 const db={rpc:async(name,args)=>({data:name==="momo_group_storage"?{"momo-photos":{files:2,bytes:2048,unknown:0}}:name==="momo_core_snapshot"?{data,organization_id:"qa",format:"momo-core-export-v2",exported_at:"2026-12-17"}:args.p_confirm?(window.applied++,{applied:true}):{counts:{...Object.fromEntries(Object.keys(data).map(k=>[k,0])),organization_notices:args.p_data.organization_notices.length},token:"qa"}})};
 window.compress=async()=>{
  const canvas=document.createElement("canvas");canvas.width=2400;canvas.height=240;
  const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(2400,240);
  for(let i=0;i<pixels.data.length;i++)pixels.data[i]=i%4===3?255:Math.random()*255;
  ctx.putImageData(pixels,0,0);
  const blob=await new Promise(r=>canvas.toBlob(r,"image/png"));
  const file=new File([blob],"photo.png",{type:"image/png"});
  const out=await photoFile(file,true,optimizeOrganizationImage);
  return [out.type,(await createImageBitmap(out)).width,out.size<file.size];
 };
 await mountStorage({org:{id:"qa",name:"테스트"},valid:()=>true,db,content});
 `;
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 await expect(page.locator('.storage-tools h3').first()).toContainText('2.0 KiB');
 expect(await page.evaluate(()=>window.compress())).toEqual(["image/webp",2000,true]);
 page.once("dialog",d=>d.accept());
 const downloaded=page.waitForEvent('download');
 await page.getByText("기초 자료 백업 받기").click();
 const backup=await downloaded;
 expect(backup.suggestedFilename()).toMatch(/^momo-qa-.*\.json$/);
 await page.locator('.storage-tools input[type=file]').setInputFiles(await backup.path());
 await page.getByText("누락된 자료 비교").click();
 await expect(page.getByText("복원할 누락 기록이 없습니다.")).toBeVisible();
 data.organization_notices=[{id:"note",organization_id:"qa",title:"QA"}];
 await page.locator('.storage-tools input[type=file]').setInputFiles({name:"test.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"momo-core-export-v1",organization_id:"qa",exported_at:"2026-12-17",data}))});
 await page.getByText("누락된 자료 비교").click();
 const apply=page.getByText("누락 1건 추가 복원");
 await expect(apply).toBeVisible();
 page.once("dialog",d=>d.dismiss());await apply.click();expect(await page.evaluate(()=>window.applied)).toBe(0);
 page.once("dialog",d=>d.accept());await apply.click();await expect(page.getByText(/1건을 복원했습니다/)).toBeVisible();
});

test('modules first, separate admin checks',async({page},info)=>{
 if(info.project.name==='mobile')await page.setViewportSize({width:360,height:720});
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 const fixture=`
 import {mountHome} from "./modules/group-home.mjs?v=2";
 const $=id=>document.getElementById(id),org={id:'qa',role:'admin'},selectedOrg=org,currentUserId='test';
 const canManageOrg=o=>o.role==='admin',canConfigureModules=canManageOrg,moduleCategories={},educationModules={};
 import {recentWithoutPins} from "./modules/reads.mjs?v=1";
 const educationCardKey=k=>k,educationKeys=()=>[],toast=()=>{};
 ${slice('function personalStore(','function setupModuleFinder(')}
 const matchMenu=()=>[],menuListing=()=>[],moduleInfo=Object.fromEntries(Array.from({length:40},(_,i)=>['k'+i,['📅', ['회원관리','출석관리','회비관리','재정관리','공지사항','일정관리'][i]||'모듈 '+i,'설명']]));
 const moduleRegistry=Object.keys(moduleInfo).map(key=>({key,version:'1'})),memberTerms=s=>s,localizedModuleLabel=(s,f)=>s||f,compareModuleVersions=()=>0;
 const visibilitySettings=async()=>{},renderCustomModuleSettings=async()=>[],renderTemplateChoices=()=>{},setupModuleOrder=()=>{},act=(s,c,fn)=>{const b=el('button',s,c);b.onclick=fn;return b;};
 const supabase={from:()=>({select(){return this},eq(){return this},order(){return {data:[]}}})};
 ${slice('function el(tag,text,cls)','\n')}
 ${slice('function setupModuleFinder','let currentHome=')}
 ${slice('async function loadModuleSettings','async function renderCustomModuleSettings')}
 const view=$('workspace-view');document.querySelector('main').replaceChildren(view);view.hidden=false;view.className='';
 $('workspace-name').textContent='모모 기능 테스트 모임';
 for(const k of ['notification-inbox-btn','module-settings-btn','logout-btn','user-label'])$(k).classList.remove('hidden');
 $('user-label').textContent='테스트';$('workspace-getting-started').hidden=false;
 const cards=new Map();
 for(const [key,[icon,name,desc]] of Object.entries(moduleInfo)){
  const card=el('article',null,'module-card module-card-active');card.dataset.moduleKey=key;
  card.append(el('div',icon,'module-icon'),el('h3',name),el('p',desc));card.onclick=()=>view.dataset.open=key;
  cards.set(key,card);$('module-grid').append(card);
 }
 const root=el('section');root.id='group-home';root.tabIndex=-1;$('workspace-getting-started').before(root);
 mountHome({root,cards,admin:true,day:'2026-12-17',preferences:{},read:()=>async()=>'',valid:()=>true,save:()=>{},setLarge:()=>{},back:()=>{},assistant:()=>{},settings:()=>{}});
 $('module-settings-btn').onclick=()=>{$('module-settings-dialog').showModal();loadModuleSettings();};
 setupModuleFinder(org,cards);
 window.asMember=()=>{org.role='member';setupModuleFinder(org,cards);};
 `;
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 const cards=page.locator('#module-grid article');
 await expect(cards).toHaveCount(40);
 const visible=await cards.evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-64&&r.width>0;}).length);
 console.log('MODULES_VISIBLE',info.project.name,visible);
 expect(visible).toBeGreaterThanOrEqual(6);
 await page.locator('#org-photo-banner').evaluate(node=>{node.hidden=false;});
 const withPhoto=await cards.evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-64&&r.width>0;}).length);
 console.log('MODULES_VISIBLE_WITH_PHOTO',info.project.name,withPhoto);
 expect(withPhoto).toBeGreaterThanOrEqual(6);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.locator('#hub-panel')).toBeHidden();
 await cards.first().click();await expect(page.locator('#workspace-view')).toHaveAttribute('data-open','k0');
 await page.locator('#hub-options').click();await expect(page.locator('#hub-category')).toBeVisible();
 await page.locator('#pin-edit').click();
 await page.locator('#pin-options input').first().check();
 await page.locator('#hub-options').click();
 await expect(page.locator('#pinned button')).toHaveText('회원관리');
 await page.locator('#hub-query').fill('출석');await expect(page.locator('#module-grid article:visible')).toHaveCount(1);
 await page.locator('#hub-reset').click();await page.locator('#hub-add').click();
 const checkbox=page.locator('#builtin-module-settings [data-enabled]').first();
 await expect(checkbox).toBeVisible();await checkbox.check();await expect(checkbox).toBeChecked();
 await page.keyboard.press('Escape');await page.evaluate(()=>window.asMember());await expect(page.locator('#hub-add')).toBeHidden();
});

test('group introduction fills the form and counts existing and edited text',async({page},info)=>{
 if(info.project.name==='mobile')await page.setViewportSize({width:360,height:720});
 await page.route('**/*.supabase.co/**',route=>route.abort());
 await page.route('**/app.js*',route=>route.fulfill({contentType:'text/javascript',body:'export {}'}));
 await page.goto('/');
 for(const prefix of ['settings','org']){
  const field=page.locator('#'+prefix+'-description');
  await field.evaluate(n=>{
   n.value='축구 모임';
   if(n.closest('details'))n.closest('details').open=true;
   n.closest('dialog').showModal();
  });
  const count=page.locator('#'+prefix+'-description-count');
  await expect(count).toHaveText('5 / 500자');
  const metrics=await field.evaluate(n=>{
   const rect=n.getBoundingClientRect(),style=getComputedStyle(n);
   return [Math.abs(rect.width-n.parentElement.clientWidth)<2,rect.height>=150,parseFloat(style.fontSize)>=16,rect.left>=0&&rect.right<=innerWidth];
  });
  expect(metrics).toEqual([true,true,true,true]);
  const intro='매주 일요일\n함께 운동해요.';
  await field.fill(intro);
  await expect(field).toHaveValue(intro);
  await expect(count).toHaveText(intro.length+' / 500자');
  await field.fill('가'.repeat(510));
  await expect(count).toHaveText('500 / 500자');
  expect(await field.evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
  await field.evaluate(n=>{n.form.reset();n.closest('dialog').close();});
  await expect(count).toHaveText('0 / 500자');
 }
});


test('pre-beta feedback requires sign-in and handles submit success or failure',async({page})=>{
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const start=source.indexOf('const betaFeedbackForm='),end=source.indexOf('$("withdrawal-open").addEventListener',start);
 expect(start).toBeGreaterThan(0);expect(end).toBeGreaterThan(start);
 const fixture=[
 'const $=id=>document.getElementById(id);let currentUserId=null;',
 'window.signIn=()=>{currentUserId="qa"};window.writes=[];window.fail=false;',
 'const message=(id,text)=>{$(id).textContent=text;};const setBusy=(b,v)=>{b.disabled=v;};const withListTimeout=p=>p;',
 'const supabase={from:table=>({select(){return this},eq(k,v){if(k==="user_id"&&v!=="qa")throw Error();return this},order(){return this},limit(){return {data:window.rows||[]}},maybeSingle(){return {data:window.writes[0].data}},insert:async data=>{window.writes.push({table,data});return {error:window.fail?new Error("test"):window.repeat?{code:"23505"}:null};}})};',
 source.slice(start,end)
 ].join('\n');
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 await page.locator('#beta-feedback-open').click();
 await expect(page.locator('#beta-feedback-form')).toBeHidden();
 await expect(page.locator('#beta-feedback-status')).toContainText('로그인');
 await page.locator('#beta-feedback-dialog form[method=dialog] button').click();
 await page.evaluate(()=>window.signIn());
 await page.locator('#beta-feedback-open').click();
 await expect(page.locator('#beta-feedback-form')).toBeVisible();
 await page.locator('#beta-feedback-category').selectOption('suggestion');
 await page.locator('#beta-feedback-message').fill('가상 개선 의견');
 await page.evaluate(()=>window.fail=true);
 await page.locator('#beta-feedback-submit').click();
 await expect(page.locator('#beta-feedback-status')).toContainText('다시 시도');
 await expect(page.locator('#beta-feedback-message')).toHaveValue('가상 개선 의견');
 await page.evaluate(()=>{window.fail=false;window.repeat=true;});
 await page.locator('#beta-feedback-submit').click();
 await expect(page.locator('#beta-feedback-status')).toContainText('접수되었습니다');
 await expect(page.locator('#beta-feedback-message')).toHaveValue('');
 expect(await page.evaluate(()=>window.writes[1])).toEqual({table:'momo_beta_feedback',data:{category:'suggestion',message:'가상 개선 의견',app_version:'0.9-prebeta',request_id:expect.any(String)}});
 expect(await page.evaluate(()=>window.writes[0].data.request_id===window.writes[1].data.request_id)).toBeTruthy();
 await page.locator('#beta-history summary').click();
 await expect(page.locator('#beta-list')).toContainText('보낸 의견이 없습니다');
 await page.evaluate(()=>window.rows=Array.from({length:11},(_,i)=>({category:'bug',message:'신고 '+i,status:'reviewing',reply:'<b>검토합니다</b>',created_at:'2026-12-17'})));
 await page.locator('#beta-refresh').click();
 await expect(page.locator('#beta-list article')).toHaveCount(10);
 await expect(page.locator('#beta-list article').first()).toContainText('검토 중');
 await expect(page.locator('#beta-list article').first()).toContainText('<b>검토합니다</b>');
 await expect(page.locator('#beta-list b')).toHaveCount(0);
 await page.locator('#beta-more').click();
 await expect(page.locator('#beta-list article')).toHaveCount(11);
 await page.keyboard.press('Escape');
 await expect(page.locator('#beta-list')).toBeEmpty();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('beta attachments and operator controls with isolated fixtures',async({page})=>{
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:`
 import {mountFiles,mountDesk,pack,unpack} from './modules/beta-tools.mjs?v=1';
 const content=document.createElement('div'),host=document.createElement('div');
 document.body.replaceChildren(content,host);
 const row={bucket:'momo-photos',path:'group/photo.jpg',size:3,present:false};
 const fixture=await pack('group',[row],async()=>new Blob(['abc']));
 window.rejected=0;
 for(const [org,b] of [['other',fixture],['group',new Blob([fixture.slice(0,-1),'z'])]]){
  try{await unpack(org,b);}catch{window.rejected++;}
 }
 window.uploads=[];
 const storage={from:()=>({upload:async(p,b,o)=>{window.uploads.push([p,await b.text(),o.upsert]);row.present=true;return {};}})};
 const db={storage,rpc:async()=>({data:[row]})};
 mountFiles({org:{id:'group',name:'QA'},content,db,valid:()=>true});
 const dt=new DataTransfer();dt.items.add(new File([fixture],'test.momo'));content.querySelector('input').files=dt.files;
 await mountDesk({host,db:{rpc:async()=>({data:false})},valid:()=>true});
 window.blocked=!host.children.length;
 const desk={rpc:async(_,p)=>({data:p.op==='list'?{summary:[],withdrawals:[],reports:[{id:'x',status:'received',category:'bug',message:'QA report',created_at:'2026-12-17'}]}:true})};
 await mountDesk({host,db:desk,valid:()=>true});
 `}));
 await page.goto('/');
 await expect(page.getByText('베타 운영자 관리')).toBeVisible();
 expect(await page.evaluate(()=>[window.rejected,window.blocked])).toEqual([2,true]);
 await page.getByText('사진첩·재정 증빙 원본 백업 및 복구').click();
 await page.getByText('누락 파일 비교').click();
 await expect(page.getByText('누락 파일 복구',{exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByText('누락 파일 복구',{exact:true}).click();
 await expect(page.getByText(/1개 복구 완료/)).toBeVisible();
 expect(await page.evaluate(()=>window.uploads)).toEqual([['group/photo.jpg','abc',false]]);
 await page.getByText('누락 파일 비교').click();
 await expect(page.getByText(/복구 가능 0개/)).toBeVisible();
 await page.getByText('베타 운영자 관리').click();await page.getByText(/접수 · 오류/).click();
 await expect(page.getByText('QA report')).toBeVisible();
});

test('OpenUI finance draft checks access, edit, cancel, then save once',async({page},info)=>{
 if(info.project.name==='mobile')await page.setViewportSize({width:360,height:720});
 const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../app.js'),'utf8');
 const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 const fixture=[
 source.split('\n').find(s=>s.startsWith('import ')&&s.includes('/transaction-draft.mjs')),
 slice('function el(tag,text,cls)','function moduleMsg('),
 source.split('\n').find(s=>s.startsWith('function act(text')),
 slice('function setBusy(button,','function createOrganizationSlug'),
 slice(' async function openFinanceEntry(',' const shortcuts=el("div");'),
 slice('async function momoAiSubmit(','const shortcuts=$("momo-ai-shortcuts")'),
 `
 const $=id=>document.getElementById(id),root=$("module-content"),organization={id:'qa',name:'테스트 모임'},selectedOrg=organization,currentUserId="q";
 const active=()=>$("module-dialog").open,workspaceHas=()=>true,canOperate=()=>window.allowed,koreaDay=()=>"2026-12-17",localToday=koreaDay;
 let assistantGeneration=0;
 const momoAiStatus=s=>$("momo-ai-status").textContent=s,setMomoAiPanel=()=>{},toast=()=>{},renderFinance=async()=>{};
 const openModuleDialog=d=>{d.showModal();return true;},closeModuleDialog=d=>d.close();
 async function openModule(key,draft){if(key!=="finance")throw Error(key);$("module-dialog").showModal();await openFinanceEntry(null,null,draft);}
 const supabase={from:()=>({select(){return this},eq(){return this},limit:async()=>({data:[]}),insert:async data=>{window.writes.push(data);return {};}})};
 window.writes=[];window.allowed=false;
 $("workspace-view").hidden=false;
 window.ask=()=>momoAiSubmit("오늘 생수 구입비 14,000원 지출 등록해줘",true);
 `].join('\n');
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('/');
 await page.evaluate(()=>window.ask());
 await expect(page.locator('#momo-ai-status')).toContainText('권한');
 await expect(page.locator('#finance-form')).toHaveCount(0);
 await page.evaluate(()=>{window.allowed=true;return window.ask();});
 await expect(page.locator('#f-amount')).toHaveValue('14000');
 await expect(page.locator('#f-desc')).toHaveValue('생수');
 await expect(page.locator('#f-category')).toHaveValue('소모품구입비');
 await expect(page.locator('#f-date')).toHaveValue('2026-12-17');
 await expect(page.locator('#f-type')).toHaveValue('expense');
 expect(await page.locator('.assistant-transaction').evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBeTruthy();
 await page.locator('#finance-form .money-preset').first().click();
 await expect(page.locator('.transaction-preview')).toContainText('5,000원');
 await page.locator('#f-amount').fill('15000');
 const save=page.locator('#finance-form button[type=submit]');
 let prompt='';
 page.once('dialog',async d=>{prompt=d.message();await d.dismiss();});await save.click();
 expect(prompt).toContain('15,000원');
 expect(await page.evaluate(()=>window.writes.length)).toBe(0);
 await expect(page.locator('#f-amount')).toHaveValue('15000');
 page.once('dialog',d=>d.accept());await save.click();
 await expect(page.locator('#finance-form')).toHaveCount(0);
 expect(await page.evaluate(()=>window.writes.map(x=>x.amount))).toEqual([15000]);
});

test('education consent, absence approval and makeup reservation on mobile',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.route('**/*.supabase.co/**',r=>r.abort());
 await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:`
 import {mountFlow,proofFields} from './modules/education-flow.mjs?v=1';
 const host=document.createElement('main'),form=document.createElement('form');
 document.body.replaceChildren(form,host);
 window.proof=proofFields(form);
 const data={today:'2026-12-17',now:'2026-12-17T09:00:00',students:[{id:'e',class_id:'c',weekday:4,title:'미술',full_name:'테스트',staff:true,family:true}],slots:[{id:'s',course:'c',day:'2026-12-18',starts:'13:00',ends:'14:00',remaining:1,capacity:1}],requests:[]};
 const db={rpc:async(name,{op,p})=>{
 if(op==='request')data.requests.push({id:'r',enrollment:p.id,day:p.date,state:'pending'});
 if(op==='approve')Object.assign(data.requests[0],{state:'approved',expires:p.date});
 if(op==='book')Object.assign(data.requests[0],{state:'booked',slot:p.slot});
 return {data};
 }};
 mountFlow({host,valid:()=>true,db,org:{id:'test'}});
 `}));
 await page.goto('/');
 await expect(page.getByLabel('동의 확인 방법')).toBeVisible();
 expect(await page.evaluate(()=>window.proof.values())).toBeNull();
 await page.getByLabel('동의 확인 방법').selectOption('demo');
 await page.getByLabel('동의 관리번호').fill('TEST-01');
 await page.getByRole('checkbox').check();
 expect(await page.evaluate(()=>window.proof.values())).toEqual({mode:'demo',ref:'TEST-01'});
 const press=async name=>{page.once('dialog',d=>d.accept());await page.getByRole('button',{name,exact:true}).click();};
 await press('결석 신청');
 await expect(page.getByText('2026-12-17 · 승인 대기')).toBeVisible();
 await press('결석 승인');
 await expect(page.getByText(/잔여 1회 · 예약 0회/)).toBeVisible();
 await press('보강 예약');
 await expect(page.getByText('2026-12-17 · 예약 확정')).toBeVisible();
 await expect(page.getByRole('button',{name:'보강 완료'})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
