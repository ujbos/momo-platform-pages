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
 execFileSync(process.execPath,['--test','tests/assistant-actions.test.mjs','tests/stability.test.mjs'],{cwd:require('node:path').resolve(__dirname,'../..')});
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
  'document.body.replaceChildren($("personal-tools"),$("recent-wrap"),$("module-grid"));',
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
