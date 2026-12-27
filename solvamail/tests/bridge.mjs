import {chromium} from "playwright-core";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {existsSync} from "node:fs";
import assert from "node:assert/strict";
const localFrame=fileURLToPath(new URL("../../sf/dist/",import.meta.url));
const framePath=process.env.SOLVAFRAME_DIST||(existsSync(localFrame)?localFrame:fileURLToPath(new URL("../../dist/",import.meta.url)));
const bridge=fileURLToPath(new URL("../dist/bridge.js",import.meta.url));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try {
  const frame="https://solvaframe.appwrite.network",mail="https://solvamail.appwrite.network";
  const ctx=await browser.newContext({serviceWorkers:"block"});
  ctx.setDefaultTimeout(6000);
  const errors=[],unexpected=[];
  ctx.on("page",p=>p.on("pageerror",e=>errors.push(e.message)));
  await ctx.route("**/*",route=>{
    const u=new URL(route.request().url());
    if(u.origin==="https://unrelated.example")
      return route.fulfill({contentType:"text/html",body:"<title>Origin test</title>"});
    if(u.origin===frame&&/^\/[\w.-]*$/.test(u.pathname))
      return route.fulfill({path:join(framePath,u.pathname.slice(1)||"index.html")});
    if(u.origin===mail&&u.pathname==="/bridge.js")return route.fulfill({path:bridge});
    if(u.origin===mail&&u.pathname==="/")
      return route.fulfill({contentType:"text/html",body:'<script src="/bridge.js"></script>'});
    if(u.pathname!=="/v1/account")unexpected.push(u.pathname);
    return route.fulfill({status:401,json:{}});
  });
  const p=await ctx.newPage();
  await p.goto(frame);await p.waitForSelector("#welcomeStudio");
  await p.evaluate(()=>{
    user={$id:"owner",email:"owner@example.org",emailVerification:true};
    revision="1";
    api=async path=>{
      if(path==="/account")return user;
      if(path===rows+"/owner")return {$updatedAt:"1"};
      throw Error("Unexpected API call");
    };
    state.clients=[{name:"Ada",email:"ada@example.org"}];
    state.bookings=[{id:"abc",client:"Ada",date:studioDate(Date.now()+DAY_MS),service:"Portrait",
      status:"Confirmed",start:"12:00",end:"13:00",studioId:activeStudio}];
    state.invoices=[{id:"money",client:"Ada",amount:60,number:"INV-001",status:"Unpaid"}];
    const link={recipient:"ada@example.org",active:true,registered:true,mode:"paid",amount:65,
      seed:"a".repeat(64),route:crypto.randomUUID(),code:"private-payment-code",locked:true,directoryKey:"secret-key"};
    state.galleries=[{id:"private",client:"Ada",title:"Private gallery",media:[],links:[
      link,{...link,route:crypto.randomUUID(),until:Date.now()+DAY_MS,alias:"album-2"}
    ]}];
    const openTab=window.open.bind(window);window.open=(...args)=>window.testChild=openTab(...args);
    go("outbox");
  });
  await p.click("[data-act=solvaMailDrafts]");
  assert.equal(await p.isEnabled("#mailOpen"),false);
  const checks=p.locator("#mailTransfer input:enabled");
  assert.equal(await checks.count(),5);
  for(const c of await checks.all())await c.check();
  p.once("dialog",d=>d.accept());
  const [d]=await Promise.all([p.waitForEvent("download"),p.click("#mailExport")]);
  const exported=JSON.parse(await readFile(await d.path(),"utf8"));
  assert.equal(exported.items.length,5);
  assert.doesNotMatch(JSON.stringify(exported),/private-payment-code|secret-key/);
  const [popup]=await Promise.all([p.waitForEvent("popup"),p.click("#mailOpen")]);
  await p.waitForSelector("#bridgeState:has-text('Nothing was sent')");
  assert.equal(popup.url(),mail+"/?import=solvaframe");
  const pending=await popup.evaluate(()=>{
    window.reviews=0;
    FrameBridge.onReady(()=>reviews++);
    const copy=FrameBridge.pending();copy[0].body="modified";
    return [FrameBridge.pending(),reviews,localStorage.length,sessionStorage.length];
  });
  assert.deepEqual(pending,[exported.items,1,0,0]);
  await popup.evaluate(()=>FrameBridge.clear());
  await popup.evaluate(async data=>{
    const file=v=>new File([JSON.stringify(v)],"review.json",{type:"application/json"});
    async function rejects(payload){
      try{await FrameBridge.readFile(file(payload))}catch{return}
      throw Error("Malformed draft accepted");
    }
    const first=data.items[0];
    await rejects({...data,items:[]});
    await rejects({...data,items:new Array(26).fill(first)});
    await rejects({...data,items:[first,first]});
    for(const fields of [{subject:"Bad\nCc: test"},{email:"a,b@example.org"},{trigger:"custom"},{code:"paid"},{body:"x".repeat(8001)}])
      await rejects({...data,items:[{...first,...fields}]});
    const gallery=data.items.find(i=>i.trigger==="gallery.ready");
    await rejects({...data,items:[{...gallery,body:gallery.body.replace("solvaframe.appwrite.network","invalid.example")}]});
    if(reviews!==1||FrameBridge.pending().length)throw Error("Unexpected pending draft");
    await FrameBridge.readFile(file(data));
    await rejects(data);
  },exported);
  assert.deepEqual(await popup.evaluate(()=>[FrameBridge.pending(),reviews]),[exported.items,2]);
  await popup.evaluate(()=>FrameBridge.clear());
  // A second real origin-matched payload cannot replace a discarded handoff.
  await p.evaluate(([mail,data])=>window.testChild.postMessage(data,mail),[mail,exported]);
  await popup.waitForTimeout(80);assert.deepEqual(await popup.evaluate(()=>FrameBridge.pending()),[]);
  await popup.reload();await popup.waitForFunction(()=>!!window.FrameBridge);
  assert.deepEqual(await popup.evaluate(()=>FrameBridge.pending()),[]);
  // A synthetic message, even with the intended origin, cannot stage drafts.
  await popup.evaluate(([frame,data])=>{
    dispatchEvent(new MessageEvent("message",{origin:frame,source:window,data}));
  },[frame,exported]);
  assert.deepEqual(await popup.evaluate(()=>FrameBridge.pending()),[]);
  // Even a real opener is rejected if it belongs to another origin.
  const unrelated=await ctx.newPage();
  await unrelated.goto("https://unrelated.example/");
  const [bad]=await Promise.all([unrelated.waitForEvent("popup"),
    unrelated.evaluate(mail=>{window.testChild=window.open(mail+"/?import=solvaframe")},mail)]);
  await bad.waitForFunction(()=>!!window.FrameBridge);
  await unrelated.evaluate(([mail,data])=>testChild.postMessage(data,mail),[mail,exported]);
  await bad.waitForTimeout(80);
  assert.deepEqual(await bad.evaluate(()=>FrameBridge.pending()),[]);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log("SolvaFrame and SolvaMail real scripts passed offline. Popup and JSON drafts match. No storage, network deliveries or credentials.");
} finally {await browser.close()}
