import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await b.newPage({viewport:{width:1300,height:900}}),errors=[];
 p.setDefaultTimeout(5500);p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto("http://localhost:8183");await p.waitForSelector("body:not(.opening)");
 await p.evaluate(()=>go("brandkit"));
 await p.click("[data-act=editBrand]");
 await p.fill("#f-domain","photos.example.invalid");
 await p.fill("#f-signature","The studio");
 await p.selectOption("#f-days","14");await p.selectOption("#f-place","Lower left");
 await p.check("[name=white]");await p.click("#brandEdit .primary");
 await p.waitForSelector(".brandSample");
 const values=await p.evaluate(()=>{
   state.bookings.push({id:"booking",client:"Test",service:"Sample",date:studioDate(Date.now()+86400000),start:"12:00",studioId:activeStudio,status:"Confirmed"});
   state.invoices.push({id:"money",client:"Test",number:"QA",amount:45,status:"Unpaid"});
   state.galleries.push({id:"g",title:"Test",links:[{recipient:"a@example.invalid",route:"exp",registered:true,active:true,until:Date.now()+86400000},{recipient:"b@example.invalid",route:"ok",registered:true,active:true}]});
   return [Math.round((Date.parse(studioExpiry())-Date.now())/DAY_MS),brandedOrigin(),deliveryQueue().map(j=>j.key),publicIdentity().white];
 });
 assert.equal(values[0],14);assert.equal(values[1],"http://localhost:8183/");assert.ok(values[3]);
 for(const start of ["booking-booking","invoice-money","expiry-exp","ready-ok"])assert.ok(values[2].some(k=>k.startsWith(start)));
 await p.evaluate(()=>go("outbox"));
 const before=await p.locator("[data-act=openDraft]").count();
 await p.locator("[data-act=handleDraft]").first().click();
 assert.equal(await p.locator("[data-act=openDraft]").count(),before-1);
 await p.evaluate(()=>{go("portfolio");acts.designSite()});
 await p.click("[data-look=Editorial]");
 await p.locator(".dragGrip").nth(0).dragTo(p.locator(".dragGrip").nth(1));
 assert.equal(await p.inputValue("#f-firstrow"),"Portrait pair");
 await p.click("#close-modal");
 await p.setViewportSize({width:390,height:844});
 for(const view of ["brandkit","outbox","security"]){
   await p.evaluate(v=>go(v),view);assert.equal(await p.evaluate(()=>document.body.scrollWidth),390,view);
 }
 await p.evaluate(()=>{
   user={$id:"owner"};save=async()=>true;
   const g=galleryGet("g");
   g.client="Test";g.media=[];g.links=[];
   publishWaiting=async()=>"";sharePanel(g.id);
 });
 await p.click("#invitePhotographer");await p.check("[name=share_view]");
 await p.fill("#f-galleryRecipient","editor@example.invalid");await p.fill("#galleryPassword","Sample passphrase");
 await p.fill("[name=shareAlias]","sunrise");
 await p.click("#extraLinks button.primary");
 await p.waitForSelector(".link-card");
 assert.deepEqual(await p.evaluate(()=>{
   const s=galleryGet("g").links[0];return [s.team,s.mode,s.recipient,linkUrl(s).endsWith("/sunrise"),s.until>Date.now()];
 }),[true,"view","editor@example.invalid",true,true]);
 await p.click("#close-modal");
 await p.evaluate(async()=>{go("galleries");await acts.archiveGallery("g")});
 await p.click("[data-act=showArchive]");await p.click("[data-act=restoreGallery][data-id=g]");
 assert.equal(await p.evaluate(()=>archiveEligible(galleryGet("g"))),false);
 assert.deepEqual(errors,[]);
 console.log("Brand preferences, unverified domain isolation, expiry, four draft types, drag order and mobile views passed.");
}finally{await b.close()}
