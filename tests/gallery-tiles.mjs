import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 for(const touch of [false,true]){
   const p=await browser.newPage({hasTouch:touch,viewport:{width:touch?360:1280,height:840}});
   p.setDefaultTimeout(4000);
   const errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
   await p.goto("http://localhost:8183/");
   await p.waitForSelector("body:not(.opening)");
   await p.evaluate(()=>{
     state.galleries.unshift({id:"trial",title:"The ceremony",kind:"wedding",client:"Demo Client",shared:true,status:"Review",media:[]});
     go("galleries");
   });
   const tile=p.locator(".galleryTile").first(),title=tile.locator(".tileTitle"),menu=tile.locator(".tileMenu");
   assert.equal((await tile.innerText()).trim(),"The ceremony");
   assert.equal(await menu.isVisible(),false);
   if(touch){
     await title.tap();
     assert.equal(await menu.isVisible(),true);
     await p.locator("h1").tap();assert.equal(await menu.isVisible(),false);
     await tile.locator(".cover").tap({force:true});
   }else{
     await tile.hover();
     assert.equal(await menu.isVisible(),true);
     await p.mouse.move(0,0);assert.equal(await menu.isVisible(),false);
     await p.locator("#search").focus();await p.keyboard.press("Tab");
     assert.equal(await menu.isVisible(),true);
     await p.keyboard.press("Escape");assert.equal(await menu.isVisible(),false);
     await p.locator("#search").focus();await p.keyboard.press("Tab");await p.keyboard.press("Tab");
     assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),"viewGallery");
   }
   assert.equal(await menu.locator("button:visible").count(),4);
   if(process.env.REVIEW)await p.screenshot({path:touch?"/tmp/touch.jpg":"/tmp/desk.jpg"});
   if(touch)await menu.locator("[data-act=viewGallery]").tap();
   else await p.keyboard.press("Enter");
   await p.waitForSelector("#modal[open]");
   assert.equal(await p.textContent("#modal-title"),"The ceremony");
   await p.click("#close-modal");
   await p.evaluate(()=>{role="client";go("galleries")});
   assert.equal(await p.locator(".galleryTile .tileMenu").first().locator("button").count(),1);
   assert.deepEqual(errors,[]);
   console.log(touch?"Touch OK":"Hover and keyboard OK");
   await p.close();
 }
}finally{await browser.close()}
