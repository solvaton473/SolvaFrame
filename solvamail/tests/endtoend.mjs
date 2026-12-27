// Local UI integration. Only loopback app assets are fetched. All provider requests are mocked.
import {chromium} from "playwright-core";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {validate} from "../server/main.js";

const types={html:"text/html",js:"text/javascript",css:"text/css",svg:"image/svg+xml"};
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";
  try {
    if(!/^[a-z0-9_-]+\.(html|js|svg|css)$/i.test(path))throw Error();
    const data=await readFile(new URL("../dist/"+path,import.meta.url));
    res.writeHead(200,{"content-type":types[path.split(".").at(-1)]+";charset=utf-8","cache-control":"no-store"});
    res.end(data);
  }catch{res.writeHead(404);res.end()}
});
await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port;
let browser,state=null,admin=true,signedIn=false,failNextSave=false;
const errors=[],unexpected=[],actions=[];
const account={$id:"studio-qa",name:"SolvaMail QA",email:"owner@example.invalid",emailVerification:true,status:true};
function mock({action,rev,data}){
  actions.push(action);
  if(action==="load")return {state,admin,enabled:null};
  if(action==="save"){
    assert.equal(rev,state?.rev||"","Stale workspace revision");
    validate(data);
    state={data,rev:randomUUID()};return {rev:state.rev};
  }
  if(action==="report")return {deliveries:{},blocked:[]};
  if(action==="admin"&&admin)return {accounts:1,ready:false};
  throw Error("Unexpected function action "+action);
}
const current=()=>state?.data.spaces.find(s=>s.id===state.data.current);
async function until(ok,why){
  for(let i=0;i<100;i++){
    if(ok())return;
    if(errors.length)break;
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  assert.fail(why+" "+JSON.stringify(errors));
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:1380,height:950},serviceWorkers:"block",timezoneId:"America/Grenada"});
  context.setDefaultTimeout(5200);
  context.on("page",page=>page.on("pageerror",err=>errors.push(err.message)));
  await context.route("**/*",async route=>{
    const r=route.request(),u=new URL(r.url());
    if(u.origin===origin)return route.continue();
    const headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true",
      "access-control-allow-methods":"GET,POST,DELETE,OPTIONS","access-control-allow-headers":r.headers()["access-control-request-headers"]||"content-type"};
    if(u.origin==="https://nyc.cloud.appwrite.io"){
      if(r.method()==="OPTIONS")return route.fulfill({status:204,headers});
      if(u.pathname==="/v1/account"&&r.method()==="GET")return signedIn?
        route.fulfill({headers,json:account}):route.fulfill({headers,status:401,json:{message:"Sign in"}});
      if(u.pathname==="/v1/account/tokens/email"&&r.method()==="POST"&&r.postDataJSON().email===account.email)
        return route.fulfill({headers,json:{userId:account.$id}});
      if(u.pathname==="/v1/account/sessions/token"&&r.method()==="POST"&&r.postDataJSON().userId===account.$id){
        signedIn=r.postDataJSON().secret==="012345";
        return route.fulfill({headers,status:signedIn?201:401,json:signedIn?{userId:account.$id}:{message:"Invalid code"}});
      }
      if(signedIn&&u.pathname==="/v1/functions/mail-core/executions"&&r.method()==="POST"){
        try{
          const body=JSON.parse(r.postDataJSON().body);
          if(body.action==="save"&&failNextSave){
            failNextSave=false;
            return route.fulfill({headers,json:{responseStatusCode:503,responseBody:JSON.stringify({error:"Please retry this save."})}});
          }
          const result=mock(body);
          return route.fulfill({headers,json:{responseStatusCode:200,responseBody:JSON.stringify(result)}});
        }catch(e){
          errors.push(e.message);
          return route.fulfill({headers,json:{responseStatusCode:400,responseBody:JSON.stringify({error:e.message})}});
        }
      }
    }
    unexpected.push(r.method()+" "+u.origin+u.pathname);return route.abort();
  });
  const p=await context.newPage();
  p.on("dialog",d=>d.accept());
  const fits=async label=>{
    const [total,width]=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(total<=width+1,label+" overflowed "+width+"px by "+(total-width)+"px");
  };
  const nav=async page=>{
    await p.locator('#rail button[data-go="'+page+'"]').click();
    await p.locator('#rail button.chosen[data-go="'+page+'"]').waitFor();
  };
  const mobile=async label=>{
    await p.setViewportSize({width:390,height:844});
    await fits(label);
    await p.setViewportSize({width:1380,height:950});
  };
  const submit=async()=>{
    await p.locator('#modal [type=submit]').click();
    await p.locator("#modal").waitFor({state:"hidden"});
  };
  const failSave=async()=>{
    const rev=state.rev;
    failNextSave=true;
    await p.click('#modal [type=submit]');
    await p.locator('#modal [role=alert]').filter({hasText:"Please retry this save."}).waitFor();
    assert.equal(state.rev,rev);
  };
  const draft={id:"a".repeat(64),trigger:"booking.confirmed",name:"Maya",email:"maya@example.invalid",
    subject:"Portrait session confirmation",body:"Hello Maya,\nYour booking has been confirmed."};
  const sample={name:"solvaframe.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({type:"solvaframe.drafts",items:[draft]}))};
  try{
    await p.goto(origin);
    await p.fill("#login [name=email]",account.email);
    await mobile("Sign in");
    await p.click("#login .primary");
    await p.fill("#login [name=code]","000000");
    await p.click("#login .primary");
    await p.locator("#login [role=status]").filter({hasText:"try again"}).waitFor();
    assert.equal(state,null);
    await p.fill("#login [name=code]","012345");
    await p.click("#login .primary");
    await p.fill("#business","Horizon Studio");
    await mobile("Setup");
    await p.click("#setup .primary");
    await until(()=>current()?.name==="Horizon Studio","Initial workspace did not save.");
    const firstID=current().id;
    await nav("templates");
    await p.click("[data-ed=new]");
    await p.fill("[data-field=name]","Photo session check-in");
    await p.fill("[data-field=subject]","Thank you, {{name}}");
    await mobile("Template editor");
    await p.click("[data-ed=save]");
    await until(()=>current().templates.some(t=>t.name==="Photo session check-in"),"Template save failed.");
    await nav("flows");
    await p.locator('[data-flow-act=recipe]').first().click();
    await p.fill('[name=tag]',"welcome");
    await p.check('[name=active]');
    await mobile("Flow editor");
    await p.click(".flowUI button[type=submit]");
    await until(()=>current().flows.some(f=>f.active&&f.trigger==="contact.added"),"Welcome series did not save.");
    await nav("contacts");
    const contact=async(name,email,consent)=>{
      await p.click('[data-do=contact]');
      await p.fill('#modal [name=email]',email);
      await p.fill('#modal [name=name]',name);
      await p.fill('#modal [name=tags]',"welcome");
      await p.setChecked('#modal [name=consent]',consent);
      await submit();
      assert.ok(current().contacts.some(c=>c.email===email&&c.consent===consent));
    };
    await contact("Lee","lee@example.invalid",false);
    assert.equal(current().jobs.length,0,"Contact without consent triggered a welcome series");
    await p.click('[data-do=contact][data-ref="'+current().contacts[0].id+'"]');
    await p.fill('#modal [name=name]',"Lee Smith");
    await failSave();
    assert.equal(current().contacts[0].name,"Lee");
    await submit();
    assert.equal(current().contacts[0].name,"Lee Smith","Contact edit lost when retrying a failed save");
    await contact("Maya",draft.email,true);
    const series=[...current().jobs].sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt));
    assert.equal(series.length,2);
    assert.equal(series[0].subject,"Welcome to Horizon Studio, Maya");
    assert.equal(Date.parse(series[1].dueAt)-Date.parse(series[0].dueAt),72*60*60*1000);
    assert.ok(series.every(item=>item.email===draft.email));
    await p.click('[data-do=contact][data-ref=""]');
    await p.fill('#modal [name=email]',draft.email.toUpperCase());
    await p.click('#modal [type=submit]');
    await p.locator('#modal [role=alert]').filter({hasText:"already exists"}).waitFor();
    await p.keyboard.press("Escape");
    assert.equal(current().contacts.length,2);
    await p.fill("#query","Maya");
    await p.getByText(draft.email,{exact:false}).first().waitFor();
    assert.equal(await p.getByText("lee@example.invalid",{exact:false}).count(),0);
    await nav("campaigns");
    await p.click('[data-do=campaign]');
    await p.fill('#modal [name=name]',"Winter sessions");
    const tpl=current().templates.find(t=>t.name==="Photo session check-in");
    await p.selectOption('#modal [name=templateId]',tpl.id);
    await p.fill('#modal [name=subject]',tpl.subject);
    await p.selectOption('#modal [name=tag]',"welcome");
    await p.fill('#modal [name=time]',"2000-12-25T09:35");
    await p.click('#modal [type=submit]');
    await p.locator('#modal [role=alert]').filter({hasText:"future time"}).waitFor();
    assert.equal(current().campaigns.length,0);
    await p.fill('#modal [name=time]',"2099-12-25T09:35");
    await mobile("Campaign form");
    await submit();
    assert.equal(current().campaigns.length,1);
    assert.equal(current().jobs.length,3,"Expected a single opted-in campaign recipient");
    const job=current().jobs.find(item=>item.subject==="Thank you, Maya");
    assert.equal(job?.email,draft.email);
    assert.equal(job.dueAt,"2099-12-25T13:35:00.000Z");
    await nav("queue");
    await p.click('[data-do=review][data-ref="'+job.id+'"]');
    await p.locator("#modal").filter({hasText:"Thank you, Maya"}).waitFor();
    await p.frameLocator("#modal iframe").getByText("Hello Maya,").waitFor();
    assert.equal(await p.locator('#modal [data-do=approve]').count(),0);
    await mobile("Queue preview");
    await p.click("#modal [data-do=close]");
    await nav("integrations");
    const picker=p.waitForEvent("filechooser");
    await p.click('[data-do=file]');
    await (await picker).setFiles(sample);
    await p.locator("#modal").filter({hasText:draft.subject}).or(p.locator("#handoff [data-do=import]")).first().waitFor();
    if(!await p.isVisible("#modal"))await p.click("#handoff [data-do=import]");
    await p.locator("#modal").filter({hasText:draft.subject}).waitFor();
    assert.equal(current().jobs.length,3,"Import persisted before manual review");
    await p.check("#modal [name=draft]");
    await mobile("Import review");
    await failSave();
    assert.equal(current().jobs.length,3);
    assert.equal(await p.evaluate(()=>FrameBridge.pending().length),1);
    await submit();
    assert.equal(current().jobs.length,4);
    const imported=current().jobs.find(item=>item.importId===draft.id);
    assert.equal(imported?.body,draft.body);
    assert.equal(imported?.email,draft.email);
    assert.equal(imported?.originalEmail,draft.email);
    assert.equal(await p.evaluate(()=>FrameBridge.pending().length),0);
    await nav("settings");
    await p.click("[data-do=newspace]");
    await p.fill('#modal [name=name]',"Other business");
    await submit();
    assert.equal(state.data.spaces.length,2);
    assert.equal(current().name,"Other business");
    assert.equal(current().contacts.length+current().jobs.length+current().campaigns.length+current().flows.length,0);
    await p.selectOption("#space",firstID);
    await until(()=>current().id===firstID,"Could not return to first workspace.");
    assert.equal(current().contacts.length,2);
    await p.locator("#sync").filter({hasText:"Connected"}).waitFor();
    for(const page of ["home","contacts","campaigns","templates","flows","queue","analytics","integrations","settings","admin"]){
      await nav(page);
      await fits(page);
      await mobile(page);
    }
    await p.locator('#adminStats').filter({hasText:"Delivery disabled"}).waitFor();
    admin=false;
    await p.reload();
    await p.waitForSelector("#space");
    assert.equal(await p.locator("#space").inputValue(),firstID);
    assert.equal(await p.locator('[data-go=admin]').count(),0,"Standard member saw the admin menu");
    await p.setViewportSize({width:390,height:844});
    await p.click('[data-do=menu]');
    await p.click('#rail button[data-go=contacts]');
    await p.waitForSelector("#query");
    await fits("Mobile navigation");
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    assert.ok(!actions.includes("approve"),"A draft was approved automatically.");
    console.log("SolvaMail browser smoke test passed with mock account and no delivery calls.");
  }catch(error){
    console.error("UI diagnostics",errors,unexpected,actions, (await p.innerText("body")).slice(-800));
    throw error;
  }
}finally{
  await browser?.close();
  server.closeAllConnections();server.close();
}
