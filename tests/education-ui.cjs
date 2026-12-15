const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),xlsx=require('xlsx')
async function main(){
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
try{
const p=await browser.newPage({viewport:{width:360,height:800}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const src=fs.readFileSync('app.js','utf8')
await p.setContent(fs.readFileSync('index.html','utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''))
await p.addScriptTag({path:require.resolve('xlsx/dist/xlsx.full.min.js')})
await p.addScriptTag({content:`
const $=id=>document.getElementById(id),currentUserId='demo',selectedOrg={organization_type:'school',id:'org'},canManageOrg=()=>true,accountNickname=()=> '가상계정',toast=console.log,setBusy=()=>{},openModuleDialog=d=>{d.showModal();return true},closeModuleDialog=d=>d.close(),loadExcelLibrary=async()=>XLSX,loadPagedRows=async f=>(await f()).data;
const rows={guardian_links:[{guardian_user_id:'demo',student_id:'a',status:'approved'}],student_accounts:[{student_id:'a',status:'approved'}],students:[{id:'a',full_name:'가상하늘'}],classes:[{id:'c',title:'가상수학',instructor_user_id:'demo',weekday:1}],enrollments:[{id:'e',class_id:'c',student_id:'a',status:'enrolled'}],assignments:[{id:'x',class_id:'c',title:'가상숙제'}],submissions:[{enrollment_id:'e',assignment_id:'x',content:'가상답안'}]};
const supabase={from(t){return {data:rows[t.slice(10)]||[],select(){return this},order(){return this},limit(){return this},eq(){return this},in(){return this},insert(v){window.saved=v;return {}}}},channel(){return {on(a,b,f){window.notify=f;return this},subscribe(cb){window.state=cb;cb('SUBSCRIBED');return this}}},removeChannel(){}};
`+src.match(/function el\(tag,text,cls\).*\n/)[0]+src.match(/function act\(text,cls,fn\).*\n/)[0]+src.slice(src.indexOf('function excelDownloadButton'),src.indexOf('async function downloadExcel'))+src.slice(src.indexOf('$("education-admin-btn")?.addEventListener'))})
await p.evaluate(()=>document.querySelector('#education-family-btn').click())
await p.waitForSelector('#education-family-content textarea',{timeout:3000})
await p.evaluate(()=>{
 for(const student_id of ['other','a','a'])notify({new:{id:student_id,student_id,event_type:'arrival'}})
 state('CHANNEL_ERROR')
})
assert.equal(await p.getByText(/등원했습니다/).count(),1)
assert.equal(await p.getByText(/연결이 끊겼습니다/).count(),1)
assert.match(await p.locator('#education-family-content').innerText(),/등원했습니다[\s\S]*가상답안/)
await p.locator('form:has(textarea) select').last().selectOption('x')
await p.locator('#education-family-content textarea').fill('내 답안')
await p.getByRole('button',{name:'숙제 제출',exact:true}).click()
assert.equal(await p.evaluate(()=>saved.enrollment_id),'e')
await p.click('#education-family-close')
await p.evaluate(()=>document.querySelector('#education-admin-btn').click())
await p.getByText('계정 승인·철회',{exact:true}).click()
await p.getByText('승인 철회',{exact:true}).first().waitFor({timeout:3000})
await p.getByText('수강 등록',{exact:true}).first().click()
p.on('dialog',d=>d.accept())
const dl=p.waitForEvent('download',{timeout:4000})
await p.getByText('수강 등록 엑셀 다운로드').click({timeout:3000})
const book=xlsx.readFile(await (await dl).path())
assert.deepEqual(xlsx.utils.sheet_to_json(book.Sheets['수강 등록'],{header:1})[1],['가상하늘','가상수학','등록'])
assert.deepEqual(errors,[])
console.log('PASS mobile fixture, simulated arrival, submission, approval list, XLSX')
}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
