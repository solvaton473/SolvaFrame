import {chromium} from "playwright-core";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
const url="http://localhost:8183/";
try {
  const p=await b.newPage({viewport:{width:390,height:844}});
  const problems=[];
  p.on("pageerror",e=>problems.push(e.message));
  p.setDefaultTimeout(5000);
  await p.route("**/v1/**",route=>route.fulfill({status:401,json:{}}));
  await p.goto(url);
  await p.waitForSelector("body:not(.opening)");
  await p.evaluate(()=>{
    state.galleries.push({id:"trial",title:"Coast",client:"Test",kind:"portrait",media:[],status:"Review"});
    go("galleries");
  });
  await p.locator("#galleryMenu-trial").locator("..").hover();
  await p.click('[data-act=galleryDisplay][data-id=trial]');
  await p.click("[data-look=Coast]");
  await p.waitForSelector(".sf-sample[data-banner=Split][data-spacing=Airy]");
  await p.click("#displayReset");
  const picks={palette:"Ivory",font:"Modern",layout:"Mosaic",crop:"Full image",banner:"Compact",tempo:"3 seconds"};
  for(const [name,value] of Object.entries(picks)) await p.selectOption("#f-"+name,value);
  await p.fill("#f-welcome","Welcome <b>friends</b>");
  await p.waitForSelector('.sf-sample[data-layout=Mosaic]');
  assert.equal(await p.locator(".sf-welcome b").count(),0);
  await p.click("#displayEditor .primary");
  await p.waitForSelector("#displayEditor",{state:"detached"});
  await p.reload();
  await p.waitForSelector("body:not(.opening)");
  const saved=await p.evaluate(()=>galleryGet("trial").display);
  assert.deepEqual(saved,{...picks,motion:"Fade",firstrow:"Panorama",secondrow:"Portrait pair",thirdrow:"Square trio",corners:"Default",frame:"None",align:"Left",spacing:"Standard",shape:"Auto",welcome:"Welcome <b>friends</b>"});
  // Simulate an active link, changing only the encrypted directory.
  await p.evaluate(async()=>{
    const g=galleryGet("trial"),seed=randomHex(32);
    const link={route:crypto.randomUUID(),root:crypto.randomUUID(),seed,key:randomHex(32),
      directoryKey:seed,active:true,registered:true,mode:"view",ids:[]};
    g.links=[link];
    window.patches=[];
    window.testAccount=()=>{user={$id:"studio"};};
    window.testAccount();
    save=async()=>{};
    api=async(path,method,data)=>{
      if(method==="PATCH" && path===linkRows+"/"+link.route) {
        const result=await resolveDirectory(data.data,link.seed,link.route,null);
        window.patches.push([result.ref.root===link.root,result.ref.mediaKey===link.key,result.ref.display.palette]);
      }
    };
    go("galleries");
  });
  for(const apply of [false,true]){
    await p.locator("#galleryMenu-trial").locator("..").hover();
    await p.click('[data-act=galleryDisplay][data-id=trial]');
    await p.selectOption("#f-palette",apply?"Ivory":"Evergreen");
    if(apply){
      await p.selectOption("#f-layout","Mixed");
      await p.selectOption("#f-secondrow","Landscape pair");
      await p.selectOption("#f-frame","Fine line");
    }
    if(apply) await p.check("input[name=updateLinks]");
    await p.click("#displayEditor .primary");
    await p.waitForSelector("#displayEditor",{state:"detached"});
    assert.deepEqual(await p.evaluate(()=>window.patches),apply?[[true,true,"Ivory"]]:[]);
  }
  const runs=await p.evaluate(async()=>{
    const g=galleryGet("trial"), output=[];
    g.media=Array.from({length:6},(_,i)=>({id:"photo"+i,name:"Test "+i,type:"image/webp",groupId:i===5?"private":i<3?"a":"b"}));
    g.groups=[{id:"a",name:"Ceremony"},{id:"b",name:"Reception"},{id:"private",name:"Unshared group"}];
    g.coverId="photo2";
    const pic=await (await fetch("/mark.webp")).blob();
    for(const mode of ["view","download","paid","legacy"]){
      const id=()=>crypto.randomUUID(), seed=randomHex(32);
      const s={route:id(),root:id(),seed,key:randomHex(32),directoryKey:seed};
      const master=await keyFor(s.key), code=randomHex(16);
      const key=mode==="paid"?await keyFor(code):master;
      const index=id(), media=id(), files={};
      for(const [blob,k,i] of [
        [pic,key,media],
        [jsonBlob(Array.from({length:5},(_,n)=>({name:"Photo "+n,size:pic.size,type:"image/webp",chunks:[media]}))),key,index],
        [jsonBlob({index,studio:"Test",title:"Coast",count:5,mode:mode==="legacy"?"view":mode,cover:mode==="legacy"?2:0,amount:10}),master,s.root]
      ]){
        const bytes=new Uint8Array(await (await seal(blob,k,i)).arrayBuffer());
        files[i]=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(""));
      }
      if(mode!=="legacy")s.mediaIds=g.media.slice(0,5).map(m=>m.id);
      if(mode!=="legacy"&&JSON.stringify(albumInfo(g,s)).includes("Unshared"))throw Error("Private group");
      const data=await directoryData(mode==="legacy"?{}:g,s);
      output.push({mode,files,data,code,href:linkUrl(s)});
    }
    return output;
  });
  for(const {mode,files,data,code,href} of runs){
    assert.ok(!data.payload.includes("friends"));
    const c=await b.newPage({viewport:{width:390,height:844}});
    c.setDefaultTimeout(5000);
    await c.addInitScript(()=>Object.defineProperty(window,"showSaveFilePicker",{value:undefined}));
    c.on("pageerror",e=>problems.push(e.message));
    await c.route("**/v1/**",route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.includes("gallery_links")) return route.fulfill({json:data});
      return route.fulfill({body:Buffer.from(files[path.split("/").at(-2)],"base64")});
    });
    await c.goto(href);
    if(mode==="paid"){
      await c.waitForSelector("#redeem");
      assert.equal(await c.locator("#sfGrid").count(),0);
      await c.fill("#passcode","0".repeat(32));
      await c.click("#redeem button");
      await c.waitForSelector('#unlockError:has-text("Could not unlock")');
      assert.equal(await c.locator("#sfGrid").count(),0);
      await c.fill("#passcode",code);
      await c.click("#redeem button");
    }
    await c.waitForSelector("#sfGrid img");
    assert.equal(await c.inputValue("#sfLayout"),mode==="legacy"?"Grid":"Mixed");
    assert.equal(await c.locator(".getFiles:visible,.sf-get,#sfZip").count(),0);
    await c.click("button:has-text('Compare photos')");
    await c.waitForFunction(()=>document.querySelectorAll(".photoCompare img[src]").length===2);
    await c.click(".photoCompare button");
    if(mode!=="legacy"){
      await c.selectOption("#sfGroup","1");
      assert.equal(await c.locator("#sfGrid article:visible").first().getAttribute("data-row"),"Panorama");
      assert.equal(await c.getAttribute("#sfAll","aria-pressed"),"false");
      assert.equal(await c.locator("#sfGrid article:visible").count(),2);
      await c.selectOption("#sfGroup","all");
      await c.selectOption("#sfSort","Newest first");
      assert.match(await c.locator("#sfGrid article").first().textContent(),/Photo 4/);
      await c.selectOption("#sfSort","Studio order");
    }
    if(mode!=="legacy") assert.equal(await c.textContent(".sf-welcome"),saved.welcome);
    await c.locator(".sf-heart").first().click();
    for(const width of [390,1280]){
      await c.setViewportSize({width,height:844});
      for(const layout of ["Grid","Journal","Mosaic","Mixed"]){
        await c.selectOption("#sfLayout",layout);
        assert.equal(await c.evaluate(()=>document.body.scrollWidth),width);
        assert.equal(await c.locator('.sf-heart[aria-pressed=true]').count(),1);
      }
    }
    await c.click("#sfPicks");
    assert.equal(await c.locator("#sfGrid article:visible").count(),1);
    if (mode==="paid" || mode==="download") {
      await c.locator(".filePick input:visible").first().check();
      await c.locator(".sf-photo:visible").first().click();
      await c.waitForSelector("#slideArt img");
      await c.selectOption("#slideDownloads select","selected");
      const [download]=await Promise.all([c.waitForEvent("download"),c.click(".getFiles")]);
      const archive=await readFile(await download.path());
      assert.equal(archive.readUInt32LE(0),0x04034b50);
      const length=archive.readUInt16LE(26);
      // The third photo is the cover. Preserve its displayed number in the ZIP.
      assert.equal(archive.subarray(30,30+length).toString(),"003-Photo 2");
      const start=30+length+archive.readUInt16LE(28);
      const original=await readFile(new URL("../dist/mark.webp",import.meta.url));
      assert.deepEqual(archive.subarray(start,start+original.length),original);
      for(const [scope,n] of [["group",3],["album1",2],["all",5],["one",1]]){
        await c.selectOption("#slideDownloads select",scope);
        const [result]=await Promise.all([c.waitForEvent("download"),c.click(".getFiles")]);
        const bytes=await readFile(await result.path());
        if(scope==="one")assert.deepEqual(bytes,original);
        else assert.equal(bytes.readUInt16LE(bytes.length-12),n);
      }
      await c.click("#slideClose");
      assert.equal(await c.locator(".getFiles:visible").count(),0);
    }
    await c.locator(".sf-photo:visible").first().click();
    await c.waitForSelector("#slideArt img");
    if(["view","legacy"].includes(mode))assert.equal(await c.locator(".getFiles").count(),0);
    await c.click("#slideClose");
    await c.locator(".sf-heart:visible").first().click();
    assert.ok(await c.isDisabled("#sfPlay"));
    assert.ok(await c.isDisabled("#sfShare"));
    await c.click("#sfAll");
    assert.ok(await c.isEnabled("#sfPlay"));
    await c.close();
    console.log(mode,"OK");
  }
  assert.deepEqual(problems,[]);
}finally{await b.close()}
