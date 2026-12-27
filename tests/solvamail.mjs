import {chromium} from "playwright-core";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
  const host="http://localhost:8183", origin="https://solvamail.appwrite.network";
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const errors=[],unexpected=[];
  context.on("page",page=>page.on("pageerror",err=>errors.push(err.message)));
  await context.route("**/*",route=>{
    const u=new URL(route.request().url());
    if(u.origin===host)return route.continue();
    if(u.origin===origin)return route.fulfill({contentType:"text/html",body:
      '<script>window.received=[];addEventListener("message",e=>{if(e.origin==="'+host+'"&&e.source===window.opener)received.push(e.data)});<\/script>'});
    if(u.pathname!=="/v1/account")unexpected.push(u.pathname);
    return route.fulfill({status:401,json:{}});
  });
  const p=await context.newPage();
  p.setDefaultTimeout(6500);
  await p.goto(host);await p.waitForSelector("#welcomeStudio");
  await p.evaluate(()=>{
    user={$id:"owner",email:"owner@example.org",emailVerification:true};
    revision="1";window.sessionRev="1";
    api=async path=>{
      if(path==="/account")return user;
      if(path===rows+"/owner")return {$updatedAt:sessionRev};
      throw Error("Unexpected API call");
    };
    state.clients=[{name:"Ada",email:"ada@example.org"}];
    state.bookings=[{id:"abc",client:"Ada",date:studioDate(Date.now()+DAY_MS),service:"Portrait",status:"Confirmed",start:"12:00",end:"13:00",studioId:activeStudio}];
    state.invoices=[{id:"money",client:"Ada",amount:60,number:"INV-001",status:"Unpaid"}];
    const link={recipient:"ada@example.org",active:true,registered:true,mode:"paid",amount:65,seed:"a".repeat(64),route:crypto.randomUUID(),code:"private-payment-code",locked:true,directoryKey:"never-copy-this"};
    state.galleries=[{id:"private",client:"Ada",title:"Private gallery",media:[],links:[
      link,{...link,route:crypto.randomUUID(),until:Date.now()+DAY_MS},{...link,team:true},{...link,until:1},{...link,cleanup:true},{...link,seed:null}
    ]}];
    go("outbox");
  });
  await p.click("[data-act=solvaMailDrafts]");
  const checks=p.locator("#mailTransfer input:enabled");
  assert.equal(await checks.count(),5);
  assert.equal(await p.isEnabled("#mailOpen"),false);
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  for(const check of await checks.all())await check.check();
  p.once("dialog",d=>d.accept());
  const [download]=await Promise.all([p.waitForEvent("download"),p.click("#mailExport")]);
  const exported=JSON.parse(await readFile(await download.path(),"utf8"));
  assert.deepEqual(exported.items.map(x=>x.trigger).sort(),["booking.confirmed","booking.reminder","gallery.expiring","gallery.ready","invoice.due"]);
  assert.doesNotMatch(JSON.stringify(exported),/private-payment-code|never-copy-this/);
  assert.ok(exported.items.every(i=>i.email==="ada@example.org"&&i.name==="Ada"));
  await p.click("#close-modal");
  await p.evaluate(()=>emailPanel(state.galleries[0],state.galleries[0].links[0]));
  await p.fill("#f-mailNote","Welcome to your collection.");
  await p.click("#galleryToSolvaMail");
  await checks.first().check();
  const [child]=await Promise.all([p.waitForEvent("popup"),p.click("#mailOpen")]);
  await child.waitForLoadState();
  assert.equal(child.url(),origin+"/?import=solvaframe");
  await p.evaluate(origin=>{
    dispatchEvent(new MessageEvent("message",{origin,source:window,data:{type:"solvamail.ready"}}));
    dispatchEvent(new MessageEvent("message",{origin:"https://invalid.example",source:window,data:{type:"solvamail.ready"}}));
  },origin);
  await child.waitForTimeout(150);
  assert.equal(await child.evaluate(()=>received.length),0);
  await child.evaluate(host=>{for(let i=0;i<2;i++)opener.postMessage({type:"solvamail.ready"},host)},host);
  await child.waitForFunction(()=>received.length>0);
  const results=await child.evaluate(()=>received);
  assert.equal(results.length,1);assert.equal(results[0].type,"solvaframe.drafts");
  assert.equal(results[0].items.length,1);
  assert.match(results[0].items[0].body,/Welcome to your collection/);
  assert.equal(results[0].items[0].id,exported.items.find(i=>i.trigger==="gallery.ready").id);
  await child.evaluate(host=>opener.postMessage({type:"solvamail.received"},host),host);
  await p.waitForSelector("#bridgeState:has-text('Nothing was sent')");
  assert.equal(await p.evaluate(()=>state.studio.handled?.length||0),0);
  await child.close();
  await p.evaluate(()=>{window.open=()=>null});
  await p.click("#mailOpen");assert.match(await p.innerText("#bridgeState"),/blocked/);
  await p.evaluate(()=>window.sessionRev="2");
  p.once("dialog",d=>d.accept());await p.click("#mailExport");
  await p.waitForSelector("#bridgeState:has-text('Reload your studio')");
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log("SolvaMail selection, five triggers, popup origin/source, receipts, private export, stale session and blocked popup passed.");
}finally{await browser.close()}
