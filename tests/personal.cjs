const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
 try{
 const p=await browser.newPage({viewport:{width:360,height:800}})
 p.setDefaultTimeout(3000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const src=fs.readFileSync('app.js','utf8')
 const html=fs.readFileSync('index.html','utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'')
 await p.route('https://demo.invalid/**',route=>route.fulfill({contentType:'text/html',body:html}))
 await p.goto('https://demo.invalid/')
 await p.addStyleTag({content:fs.readFileSync('styles.css','utf8')})
 await p.addScriptTag({content:`
 const $=id=>document.getElementById(id),toast=console.log,withListTimeout=x=>x,memberTerms=x=>x,setOrgLogo=()=>{},listLoadError=()=>{throw Error('load')};
 const memberships=[{id:'one',name:'가상모임1'},{id:'two',name:'가상모임2'}],pendingOrganizations=[];
 let currentUserId='a',selectedOrg=memberships[0];
 const openPushNotification=(org,id)=>window.opened=[org.id,id];
 const data=Array.from({length:25},(_,i)=>({id:String(i),title:'알림'+i,created_at:new Date(),organization_id:i%2?'one':'two',read_at:i%3?null:'read'}));
 const supabase={from(){let rows=data;return {select(){return this},eq(){return this},order(){return this},in(k,v){rows=rows.filter(r=>v.includes(r[k]));return this},is(){rows=rows.filter(r=>!r.read_at);return this},get count(){return rows.length},range(a,b){return {data:rows.slice(a,b+1)}}}}};
 `+src.match(/function el\(tag,text,cls\).*\n/)[0]+src.match(/function act\(text,cls,fn\).*\n/)[0]+src.slice(src.indexOf('function arrangeHome'),src.indexOf('function orderedModuleKeys'))+src.slice(src.indexOf('function personalStore'),src.indexOf('function setupModuleFinder'))+`
 $('dashboard-view').hidden=false;$('dashboard-view').classList.remove('hidden');$('dashboard-notifications').classList.remove('hidden');
 renderOrganizations();loadDashboardNotifications();
 window.mount=(user,index)=>{
  currentUserId=user;selectedOrg=memberships[index];$('dashboard-view').hidden=true;$('workspace-view').hidden=false;$('workspace-view').classList.remove('hidden');
  const cards=new Map();
  for(let i=1;i<=7;i++){const card=el('article');card.append(el('h3','항목'+i));cards.set('m'+i,card)}
  $('module-grid').replaceChildren(...cards.values());personalTools(selectedOrg,cards);
 };`})
 await p.waitForSelector('[data-news]')
 assert.equal(await p.locator('[data-news]').count(),10)
 assert.equal(await p.innerText('#dashboard-notification-count'),'16')
 await p.getByText('알림 더 보기').click()
 assert.equal(await p.locator('[data-news]').count(),20)
 await p.selectOption('#news-org','one');await p.selectOption('#news-status','unread')
 await p.waitForFunction(()=>document.querySelectorAll('[data-news]').length===8)
 await p.locator('[data-news]').first().click()
 assert.deepEqual(await p.evaluate(()=>window.opened),['one','1'])
 await p.selectOption('#home-first','two');await p.selectOption('#home-order','news')
 await p.evaluate(()=>renderOrganizations())
 assert.equal(await p.inputValue('#home-first'),'two')
 assert.equal(await p.evaluate(()=>document.querySelector('#org-grid').previousElementSibling.id),'dashboard-notifications')
 await p.evaluate(()=>mount('a',0))
 await p.click('#pin-edit');await p.locator('#pin-options input').first().check()
 await p.evaluate(()=>document.querySelectorAll('#module-grid article').forEach(c=>c.click()))
 assert.equal(await p.locator('#recent-tools button').count(),5)
 assert.equal(await p.locator('#recent-tools button').first().innerText(),'항목7')
 for(const [u,i] of [['b',0],['a',1]]){
  await p.evaluate(([u,i])=>mount(u,i),[u,i])
  assert.equal(await p.locator('#pinned button,#recent-tools button').count(),0)
 }
 await p.evaluate(()=>mount('a',0))
 await p.click('#pinned button')
 assert.equal(await p.locator('#recent-tools button').first().innerText(),'항목1')
 await p.click('#recent-clear')
 assert.equal(await p.locator('#recent-tools button').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS personal shortcuts, isolation, ordering, filters, pagination, deep links')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
