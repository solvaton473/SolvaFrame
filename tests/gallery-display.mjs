import {chromium} from "playwright-core";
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
  await p.click('[data-act=galleryDisplay][data-id=trial]');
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
  assert.deepEqual(saved,{...picks,welcome:"Welcome <b>friends</b>"});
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
    await p.click('[data-act=galleryDisplay][data-id=trial]');
    await p.selectOption("#f-palette",apply?"Ivory":"Evergreen");
    if(apply) await p.check("input[name=updateLinks]");
    await p.click("#displayEditor .primary");
    await p.waitForSelector("#displayEditor",{state:"detached"});
    assert.deepEqual(await p.evaluate(()=>window.patches),apply?[[true,true,"Ivory"]]:[]);
  }
  const runs=await p.evaluate(async()=>{
    const g=galleryGet("trial"), output=[];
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
        [jsonBlob({index,studio:"Test",title:"Coast",count:5,mode:mode==="legacy"?"view":mode,cover:2,amount:10}),master,s.root]
      ]){
        const bytes=new Uint8Array(await (await seal(blob,k,i)).arrayBuffer());
        files[i]=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(""));
      }
      const data=await directoryData(mode==="legacy"?{}:g,s);
      output.push({mode,files,data,code,href:linkUrl(s)});
    }
    return output;
  });
  for(const {mode,files,data,code,href} of runs){
    assert.ok(!data.payload.includes("friends"));
    const c=await b.newPage({viewport:{width:390,height:844}});
    c.setDefaultTimeout(5000);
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
      await c.fill("#passcode",code);
      await c.click("#redeem button");
    }
    await c.waitForSelector("#sfGrid img");
    assert.equal(await c.inputValue("#sfLayout"),mode==="legacy"?"Grid":"Mosaic");
    assert.equal(await c.locator("#sfZip").count(),["view","legacy"].includes(mode)?0:1);
    if(mode!=="legacy") assert.equal(await c.textContent(".sf-welcome"),saved.welcome);
    await c.locator(".sf-heart").first().click();
    for(const width of [390,1280]){
      await c.setViewportSize({width,height:844});
      for(const layout of ["Grid","Journal","Mosaic"]){
        await c.selectOption("#sfLayout",layout);
        assert.equal(await c.evaluate(()=>document.body.scrollWidth),width);
        assert.equal(await c.locator('.sf-heart[aria-pressed=true]').count(),1);
      }
    }
    await c.click("#sfPicks");
    assert.equal(await c.locator("#sfGrid article:visible").count(),1);
    await c.locator(".sf-photo:visible").first().click();
    await c.waitForSelector("#slideArt img");
    await c.click("#slideClose");
    await c.close();
    console.log(mode,"OK");
  }
  assert.deepEqual(problems,[]);
}finally{await b.close()}
