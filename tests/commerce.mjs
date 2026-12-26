import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await b.newPage({viewport:{width:390,height:844}}),errors=[];
 p.setDefaultTimeout(7000);p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto("http://localhost:8184/");await p.waitForSelector("body:not(.opening)");
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 for(const page of ["overview","shop","tasks","insights"]){
  await p.evaluate(page=>go(page),page);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page);
 }
 await p.selectOption('#period','7');
 await p.evaluate(()=>go("tasks"));
 await p.click('[data-act=editTask]');await p.fill('#f-title','Studio edit');await p.click('#record-form .primary');
 await p.click('[data-act=toggleTask]');await p.selectOption('#taskStatus','Completed');
 assert.match(await p.innerText('#taskList'),/Studio edit/);
 await p.click('.studioDock [data-id=shop]');
 for(const kind of ['Print','Digital','Package','Album']){
  await p.click('[data-act=addProduct]:not([data-id]:not([data-id=""]))');await p.selectOption('#f-kind',kind);await p.fill('#f-name',kind);await p.fill('#f-amount','49.99');await p.click('#record-form .primary');
 }
 assert.equal(await p.locator('.shopGrid article').count(),4);
 assert.equal(await p.evaluate(()=>publicCatalogue()),undefined);
 await p.click('[data-act=shopSettings]');await p.selectOption('#f-status','Open');await p.fill('#f-terms','Test only');await p.click('#record-form .primary');
 assert.equal(await p.evaluate(()=>{state.studio.shop.discounts=[{code:"PRIVATE"}];return JSON.stringify(websiteData().shop).includes("PRIVATE")}),false);
 assert.deepEqual(errors,[]);console.log("Mobile, app worker, tasks, product types and publication passed");
}finally{await b.close()}
