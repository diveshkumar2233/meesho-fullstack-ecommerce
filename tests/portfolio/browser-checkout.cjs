const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
   const page=await browser.newPage();const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('http://127.0.0.1:8000/api/**',async route=>{
     const url=route.request().url().replace(':8000/',':8104/');
     await route.fulfill({response:await route.fetch({url})});
   });
   await page.goto('http://127.0.0.1:3000/search?q=Draped+saree');
   await page.locator('.shop-grid h3').first().click();
   await page.getByRole('button',{name:'Buy Now',exact:true}).filter({visible:true}).first().click();
   await page.waitForURL('**/checkout');
   const values={name:'Browser QA',phone:'9999999999',email:'checkout@example.org',address:'Portfolio test',city:'Test',state:'Test',pincode:'110001'};
   for(const [key,value] of Object.entries(values))await page.locator('#ship-'+key).fill(value);
   const completed=page.waitForResponse(r=>r.url().endsWith('/orders/guest') && r.request().method()==='POST');
   await page.getByRole('button',{name:'Place Order'}).click();
   const response=await completed;
   assert.equal(response.status(),200,await response.text());
   const {order}=await response.json();
   await page.getByRole('heading',{name:'Order received'}).waitFor();
   await page.getByText(order.id,{exact:true}).waitFor();
   assert.equal(order.payment_method,'cod');assert.equal(order.payment_status,'pending');
   assert.deepEqual(errors,[]);console.log('QA guest COD: browser confirmation matches persisted order',order.id);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
