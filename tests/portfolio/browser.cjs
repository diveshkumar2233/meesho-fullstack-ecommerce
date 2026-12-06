const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  for(const width of [1440,820,390]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const page=await context.newPage();page.setDefaultTimeout(15000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:3000');
   const product=page.locator('.shop-grid h3').first();
   await product.waitFor();
   await page.screenshot({path:path.join(__dirname,'../../docs/screenshots/home-'+width+'.png')});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const image=page.locator('.shop-grid img').first();
   assert(await image.evaluate(i=>i.complete && i.naturalWidth>0));
   await page.getByLabel('Search products').fill('Draped saree');
   await page.getByLabel('Search products').press('Enter');
   await product.waitFor();await product.click();
   await page.getByRole('button',{name:'Add to Cart',exact:true}).filter({visible:true}).first().click();
   await page.waitForResponse(r=>r.url().endsWith('/basket') && r.request().method()==='POST').catch(async()=>{await page.locator('.market-bar a[href="/cart"]').filter({hasText:'(1)'}).waitFor();});
   await page.locator('.market-bar a[href="/cart"]').click();
   await page.reload();await page.getByText(/Draped saree/).first().waitFor();
   assert.equal(errors.length,0,errors.join('\n'));
   console.log(width,'pass: search, product image, add to cart, persistence, page errors, width');
   await context.close();
  }
  const page=await browser.newPage();
  try{
   const r=await page.goto('https://www.meesho.com/',{timeout:20000,waitUntil:'domcontentloaded'});
   if(r.ok() && await page.locator('input').count()){for(const width of [1440,820,390]){await page.setViewportSize({width,height:900});await page.screenshot({path:path.join(__dirname,'../../docs/screenshots/reference-'+width+'.png')});}console.log('Reference captured');}
   else console.log('Official reference HTTP',r.status(),'screenshots skipped');
  }catch(e){console.log('Official reference unavailable:',e.message.slice(0,150));}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1})
