import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 for(const touch of [false,true]){
   const p=await browser.newPage({hasTouch:touch,viewport:{width:touch?360:1280,height:840}});
   p.setDefaultTimeout(5000);
   const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
   await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
   await p.goto("http://localhost:8183/");
   await p.waitForSelector("body:not(.opening)");
   await p.evaluate(async()=>{
     const file=new File([await(await fetch("mark.webp")).blob()],"sample.webp",{type:"image/webp"});
     const media=[];
     for(let i=0;i<3;i++){
       const m=await storeOriginal(file,()=>{},()=>false);
       m.name="File "+i;m.groupId=i<2?"a":"b";media.push(m);
     }
     state.galleries.unshift({id:"trial",title:"The ceremony",kind:"wedding",client:"Demo Client",shared:true,status:"Review",media,groups:[{id:"a",name:"First"},{id:"b",name:"Second"}],coverId:media[1].id,display:{...looks.Editorial,welcome:"Welcome"}});
     state.studio.site={design:looks.Noir};
     const pic=await imageData(file);state.portfolio.forEach(x=>x.image=pic);
     go("galleries");
   });
   const tile=p.locator(".galleryTile").first(),title=tile.locator(".tileTitle"),menu=tile.locator(".tileMenu");
   const use=async locator=>touch?locator.tap():locator.click();
   const close=async()=>{await use(p.locator(".previewClose"));await p.waitForSelector(".collectionPreview",{state:"detached"})};
   assert.equal((await tile.innerText()).trim(),"The ceremony");
   assert.equal(await menu.isVisible(),false);
   if(!touch){
     await tile.hover();assert.equal(await menu.isVisible(),true);
     await p.mouse.move(0,0);assert.equal(await menu.isVisible(),false);
     await p.locator("#search").focus();await p.keyboard.press("Tab");
     assert.equal(await menu.isVisible(),true);
     await p.keyboard.press("Escape");assert.equal(await menu.isVisible(),false);
   }
   await use(tile.locator(".cover"));
   await p.waitForSelector("#heroArt img");
   assert.equal(await p.locator("#sfGrid article").count(),3);
   assert.deepEqual(await p.locator("#sfGrid article").evaluateAll(nodes=>nodes.map(n=>n.dataset.span)),["6","3","3"]);
   assert.equal(await p.textContent(".sf-welcome"),"Welcome");
   await p.selectOption(".collectionPreview select","0");
   assert.equal(await p.locator("#sfGrid article:visible").count(),2);
   assert.deepEqual(await p.locator("#sfGrid article:visible").evaluateAll(nodes=>nodes.map(n=>n.dataset.span)),["6","6"]);
   await use(p.locator("#sfGrid .sf-photo").first());await p.waitForSelector(".previewFrame img");
   await p.keyboard.press("ArrowRight");assert.equal(await p.textContent(".folioLight strong"),"File 1");
   await p.keyboard.press("Escape");await close();
   await use(title);await use(p.locator(".previewOptions"));await use(p.locator(".previewActions [data-act=viewGallery]"));
   await p.waitForSelector("#modal[open]");assert.equal(await p.textContent("#modal-title"),"The ceremony");
   await p.click("#close-modal");
   await p.evaluate(()=>go("portfolio"));
   await p.mouse.move(0,0);
   assert.equal((await tile.innerText()).trim(),"Coastal wedding");
   const draft=p.locator(".portfolioTile").last();
   if(!touch){
     await draft.hover();assert.ok(await draft.locator("[data-act=editWork]").isVisible());
   }
   if(process.env.REVIEW)await p.screenshot({path:touch?"/tmp/newtouch.jpg":"/tmp/newdesk.jpg"});
   await use(draft.locator(".cover"));
   await p.waitForSelector(".collectionPreview .folioHero img");
   assert.equal(await p.textContent(".folioHero h1"),"Island in motion");
   assert.equal(await p.locator(".folioWork article").count(),4);
   if(process.env.REVIEW)await p.screenshot({path:touch?"/tmp/pretouch.jpg":"/tmp/predesk.jpg"});
   await use(p.locator(".folioPhoto").first());await p.waitForSelector(".folioLight img");await p.keyboard.press("Escape");
   await use(p.locator(".previewScope"));assert.equal(await p.locator(".folioWork article").count(),3);
   assert.equal(await p.locator(".folioWork").innerText().then(t=>t.includes("Island in motion")),false);
   await close();
   await use(title);await use(p.locator(".previewOptions"));await use(p.locator(".previewActions [data-act=editWork]"));
   await p.waitForSelector("#record-form");await p.click("#close-modal");
   await p.evaluate(()=>{role="client";go("galleries")});
   assert.equal(await p.locator(".galleryTile .tileMenu").first().locator("button").count(),1);
   assert.deepEqual(errors,[]);
   console.log(touch?"Touch previews and options OK":"Hover, keyboard and full previews OK");
   await p.close();
 }
}finally{await browser.close()}
