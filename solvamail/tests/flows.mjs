import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const resolve = name=>fileURLToPath(new URL("../dist/"+name,import.meta.url));
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
  const p=await b.newPage({viewport:{width:1150,height:830}});
  p.on("dialog",d=>d.accept());p.setDefaultTimeout(4500);
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.setContent('<style>body{margin:16px;font:16px system-ui;background:#f8faf9}</style><main></main>');
  await p.addStyleTag({path:resolve("flows.css")});
  await p.addScriptTag({path:resolve("flows.js")});
  await p.evaluate(()=>{
    let serial=0;
    const ws={name:"SolvaFrame",contacts:[{tags:["VIP"]}],templates:["Welcome","Studio news","Other","Booking follow-up"].map((name,i)=>({name,id:"t"+i,subject:"Subject "+name})),flows:[]};
    window.app={id:()=>String(++serial),ws,save:async()=>{if(window.fail)throw Error();return true;},toast:t=>window.message=t,esc:s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"','&quot;')};
    Flows.render(document.querySelector("main"),app);
  });
  const act=name=>p.locator('[data-flow-act="'+name+'"]');
  const model=()=>p.evaluate(()=>app.ws.flows);
  for(const width of [1080,390,320]){
    await p.setViewportSize({width,height:830});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  // Booking follow-up includes a SolvaFrame URL and must not silently cross into Island Soul.
  await act("recipe").filter({hasText:"Island Soul"}).click();
  assert.equal(await p.inputValue('[name="trigger"]'),"booking.confirmed");
  assert.equal(await p.inputValue('[name="template"]'),"");
  await p.click('button[type="submit"]');
  assert.equal((await model()).length,0);
  await act("cancel").click();
  await act("recipe").first().click();
  assert.equal(await p.locator(".flowStep").count(),2);
  assert.equal(await p.locator(".flowDue").last().textContent(),"3 days after trigger");
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.fill('[name="tag"]',"VIP");
  await p.check('[name="active"]');
  await act("add").click();
  await p.locator('[name="template"]').last().selectOption("t2");
  await p.locator('[name="wait"]').last().fill("6");
  await act("up").last().click();
  await p.click('button[type="submit"]');
  const [first]=await model();
  assert.equal(first.active,true);
  assert.equal(first.tag,"VIP");
  assert.deepEqual(first.steps.map(s=>[s.templateId,s.delayHours]),[["t0",0],["t2",6],["t1",72]]);
  await act("toggle").click();assert.equal((await model())[0].active,false);
  await act("edit").click();await p.selectOption('[name="trigger"]',"gallery.ready");
  assert.equal(await p.isVisible('[name="tag"]'),false);
  await act("trash").first().click();
  await p.fill('[name="flowName"]','Gallery <script> & "more"');
  await p.click('button[type="submit"]');
  assert.equal((await model())[0].tag,"");
  assert.equal(await p.innerText(".flowRow h3"),'Gallery <script> & "more"');
  await act("duplicate").click();await p.click('button[type="submit"]');
  const rows=await model();
  assert.equal(rows.length,2);assert.notEqual(rows[0].steps[0].id,rows[1].steps[0].id);
  await act("delete").last().click();
  await p.evaluate(()=>{window.fail=true});
  await act("toggle").click();assert.equal((await model())[0].active,false);
  assert.match(await p.innerText(".flowNote"),/Could not save/);
  assert.deepEqual(errors,[]);
  console.log("Flows passed. Recipes, timing, reordering, tags, mobile, activation, duplication, deletion, failure rollback.");
}finally{await b.close()}
