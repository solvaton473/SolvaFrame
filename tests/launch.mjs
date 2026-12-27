import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const p=await browser.newPage(),errors=[];
 p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(6500);
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 const base="http://localhost:8183/";
 await p.goto(base);await p.waitForSelector("#welcomeStudio");
 for(const width of [1440,810,390,320]){
   await p.setViewportSize({width,height:840});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.REVIEW&&width===1440)await p.screenshot({path:'/tmp/launchdesk.png'});
 }
 await p.click("#enterStudio");await p.waitForSelector("#email");await p.click("#close-modal");
 assert.equal(await p.locator("#tourStudio").count(),0);
 await p.click(".studioShortcut");await p.waitForSelector("#email");
 assert.ok(p.url().endsWith("?studio=galleries"));
 await p.click("#close-modal");await p.waitForSelector("#welcomeStudio");
 await p.goto(base+"?demo=1");await p.waitForSelector("#welcomeStudio");
 assert.equal(await p.isVisible(".shell"),false);
 await p.goto(base);
 await p.reload();await p.waitForSelector("#privateURL");
 const fragment="#recipient="+"a".repeat(36)+"."+"b".repeat(64)+"/sample";
 for(const link of ["https://example.com/"+fragment,base+"#recipient=partial"]){
   await p.fill("#privateURL",link);await p.click("#openInvitation button");
   assert.ok((await p.innerText("#openInvitation small")).length);assert.equal(p.url(),base);
 }
 await p.fill("#privateURL",base+"?v=1.7.0"+fragment);await p.click("#openInvitation button");
 await p.waitForSelector("#inviteEmail");assert.equal(new URL(p.url()).hash,fragment);
 assert.equal(await p.locator("#welcomeStudio,#sfGrid").count(),0);
 assert.deepEqual(errors,[]);console.log("Landing, sign-in, commercial entry, gallery handoff and mobile layout passed");
}finally{await browser.close()}
