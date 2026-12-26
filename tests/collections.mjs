import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:850}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 p.setDefaultTimeout(5000);
 await p.addInitScript(()=>Object.defineProperty(window,"showSaveFilePicker",{value:undefined}));
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto("http://localhost:8183/");
 await p.waitForSelector("body:not(.opening)");
 await p.evaluate(async()=>{
   const photo=await(await fetch("mark.webp")).blob();
   const g={id:"trial",title:"Wedding",client:"Test",kind:"wedding",media:[],status:"Review"};
   state.galleries.unshift(g);
   for(const name of ["01","02","10","15"]){
     const f=new File([photo],name+".webp",{type:"image/webp"});
     g.media.push(await storeOriginal(f,()=>{},()=>false));
   }
   await save();go("galleries");galleryView(g.id);
 });
 await p.click("[data-act=organizeGallery]");
 for(const name of ["Ceremony","Evening","Extra"]){
   await p.fill("#groupName",name);await p.click("#addGroup");
 }
 await p.locator("#groupList button:has-text('Remove')").last().click();
 await p.locator("#groupList input[aria-label^=Rename]").last().fill("Reception");
 await p.locator("#groupList input[aria-label^=Rename]").last().press("Tab");
 await p.locator("[aria-label='Move group earlier']").last().click();
 const boxes=p.locator("#albumTiles input");
 await boxes.nth(0).check();await boxes.nth(2).check();
 await p.selectOption("#moveTo",{label:"Ceremony"});await p.click("#moveFiles");
 await p.selectOption("#groupFilter",{label:"Ungrouped"});
 await p.click("#selectVisible");await p.selectOption("#moveTo",{label:"Reception"});await p.click("#moveFiles");
 await p.selectOption("#groupFilter","all");
 await p.locator("#albumTiles article button").nth(2).click();
 await p.selectOption("#groupSort","Group order");
 await p.waitForSelector("#albumTiles img");
 if(process.env.REVIEW)await p.screenshot({path:"/tmp/group.png"});
 assert.ok(await p.evaluate(()=>$("#modal").scrollWidth<=$("#modal").clientWidth+1));
 await p.click("#saveAlbum");
 await p.reload();await p.waitForSelector("body:not(.opening)");
 const result=await p.evaluate(()=>{
   const g=galleryGet("trial");go("galleries");galleryView(g.id);
   return [coverPhoto(g).name,albumInfo(g,{mediaIds:g.media.map(x=>x.id)})];
 });
 assert.deepEqual(result,["10.webp",{names:["Reception","Ceremony"],assign:[1,0,1,0],cover:2,order:[1,3,0,2]}]);
 await p.selectOption('[aria-label="Show group"]',{label:"Ceremony"});
 await p.selectOption('[aria-label="Sort files"]',"Name Z–A");
 await p.locator(".filePick input:visible").first().check();
 await p.locator(".media-proof img:visible").first().click();
 await p.selectOption(".studioPhoto select","group");
 const [d]=await Promise.all([p.waitForEvent("download"),p.click(".getFiles")]);
 const bytes=await readFile(await d.path());
 assert.equal(bytes.readUInt16LE(bytes.length-12),2);
 await p.click(".studioPhoto button");
 await p.click("#close-modal");
 await p.evaluate(()=>go("portfolio"));
 await p.click("[data-act=designSite]");
 await p.setInputFiles("#folioFile",fileURLToPath(new URL("../dist/mark.webp",import.meta.url)));
 await p.waitForSelector("#resetFolio:visible");
 await p.waitForSelector(".folioHero img");
 await p.click("#folioEditor .primary");
 assert.ok(await p.evaluate(()=>!!websiteData().cover.image));
 await p.click("[data-act=designSite]");await p.click("#resetFolio");await p.click("#folioEditor .primary");
 assert.equal(await p.evaluate(()=>websiteData().cover),undefined);
 assert.deepEqual(errors,[]);
 console.log("Mobile group editing, sorting, cover persistence, group ZIP and custom portfolio covers passed.");
}finally{await browser.close()}
