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