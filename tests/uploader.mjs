import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:850}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 p.setDefaultTimeout(8000);
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto("http://localhost:8183/");
 await p.waitForSelector("body:not(.opening)");
 const sizes=await p.evaluate(async()=>{
   window.sample=await (await fetch("mark.webp")).blob();
   const c=document.createElement("canvas");c.width=4800;c.height=2400;
   c.getContext("2d").fillRect(0,0,1000,1000);
   const big=new File([await new Promise(r=>c.toBlob(r,"image/jpeg"))],"photo.jpg",{type:"image/jpeg"});
   const result=[];
   for(const name of Object.keys(photoModes)){
     const f=await preparePhoto(big,name);
     if(name==="Original"&&f!==big)throw Error("Modified original");
     const bitmap=await createImageBitmap(f);
     result.push([bitmap.width,bitmap.height]);bitmap.close();
   }
   const video=new File([],"test.mp4",{type:"video/mp4"});
   if(await preparePhoto(video,"Web")!==video)throw Error("Video changed");
   state.galleries.unshift({id:"trial",title:"Photo test",client:"Test",kind:"portrait",media:[],status:"Review"});
   go("galleries");
   batchDialog(galleryGet("trial"));
   window.addSamples=(count,target="#batchFiles")=>{
     const dt=new DataTransfer();
     for(let i=0;i<count;i++)dt.items.add(new File([sample],"photo"+i+".webp",{type:sample.type}));
     const input=document.querySelector(target);
     input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));
   };
   addSamples(100);
   return result;
 });
 assert.deepEqual(sizes,[[4800,2400],[4096,2048],[2560,1280],[1600,800]]);
 await p.waitForSelector("#batchStrip img");
 assert.equal(await p.evaluate(()=>$("#modal").scrollWidth<=$("#modal").clientWidth),true);
 if(process.env.REVIEW)await p.screenshot({path:"/tmp/upload.png"});
 await p.evaluate(()=>{
   const store=storeOriginal;
   let once=true;
   storeOriginal=async(...args)=>{
     if(args[0].name==="photo4.webp"&&once){once=false;throw Error("Test interruption")}
     return store(...args);
   };
   $("#startBatch").click();$("#pauseBatch").click();
 });
 await p.waitForFunction(()=>$("#transfer").textContent.includes("Paused"));
 await p.click("#pauseBatch");
 await p.waitForSelector("#batchErrors details");
 assert.equal(await p.evaluate(()=>galleryGet("trial").media.length),99);
 await p.click("#startBatch");
 await p.waitForFunction(()=>$("#transfer").textContent.includes("Upload complete"));
 assert.equal(await p.evaluate(()=>new Set(galleryGet("trial").media.map(x=>x.name)).size),100);
 await p.evaluate(()=>addSamples(2,"#batchFolder"));
 await p.check('[value="Balanced"]');
 await p.click("#startBatch");
 await p.waitForFunction(()=>$("#transfer").textContent.includes("Upload complete"));
 assert.equal(await p.evaluate(()=>galleryGet("trial").media.at(-1).quality),"Balanced");
 await p.evaluate(async()=>{
   const m=galleryGet("trial").media[0];
   m.parts=[m.id,"tail"];m.partSize=Math.ceil(m.size/2);
   await mediaWrite(m.id,sample.slice(0,m.partSize));await mediaWrite("tail",sample.slice(m.partSize));
 });
 await p.click("#returnBatch");
 await p.waitForFunction(()=>document.querySelector(".media-proof img")?.naturalWidth>0);
 await p.locator(".media-proof").last().scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>[...document.querySelectorAll(".media-proof")].at(-1).querySelector("img")?.naturalWidth>0);
 await p.click("#close-modal");
 await p.waitForSelector("[data-gallery-cover=trial] img");
 await p.evaluate(()=>go("portfolio"));
 await p.click("[data-act=newPortfolio]");
 await p.evaluate(()=>addSamples(1,"#f-image"));
 await p.waitForSelector(".pickedPhoto img");
 await p.fill("#f-title","Test preview");
 await p.click("#record-form button.primary");
 await p.waitForSelector(".media-card:has-text('Test preview') img");
 const cloud=await p.evaluate(async()=>{
   const originalApi=api,objects=new Map(),progress=[];
   user={$id:"upload-test"};
   try{
     api=async(path,method="GET",data,headers)=>{
       if(method==="GET")return new Blob(objects.get(path.split("/").at(-2)));
       if(method==="DELETE"){objects.delete(path.split("/").at(-1));return}
       const id=data.get("fileId"),part=data.get("file");
       if(data.getAll("permissions[]").join()!==acl().join())throw Error("Unexpected permissions");
       if(!objects.has(id))objects.set(id,[]);
       const parts=objects.get(id),range=headers["Content-Range"];
       if(parts.length&&headers["X-Appwrite-ID"]!==id)throw Error("Missing chunk ID");
       const size=range?Number(range.split("/")[1]):part.size;
       parts.push(part);
       return {$id:id,chunksUploaded:parts.length,chunksTotal:Math.ceil(size/(5*1024*1024)),sizeOriginal:size};
     };
     const file=new File([sample,new Uint8Array(34000000)],"large.webp",{type:"image/webp"});
     const m=await storeOriginal(file,n=>progress.push(n),()=>false);
     const restored=await previewSource(m);
     if(await partDigest(restored)!==await partDigest(file))throw Error("Mismatch");
     const thumb=await resizePhoto(restored,700,.85);
     if(!thumb.size)throw Error("Empty thumbnail");
     await removeOriginal(m);
     let cancelled=false;
     try{await storeOriginal(file,n=>cancelled=n>16000000,()=>cancelled);throw Error("Stop failed")}
     catch(e){if(e.message!=="Upload stopped.")throw e}
     return [m.parts.length,progress.length,progress.at(-1)===file.size,objects.size];
   }finally{user=undefined;api=originalApi}
 });
 assert.deepEqual(cloud,[3,9,true,0]);
 console.log("Simulated cloud multipart transfer, integrity, preview and cancellation cleanup passed.");
 assert.deepEqual(errors,[]);
 console.log("4 resolutions, unchanged video, 100 photos, pause, retry, folder input, multipart, auto previews and draft passed.");
}finally{await browser.close()}
