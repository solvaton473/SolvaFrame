import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
const origin="http://localhost:8183/";
try{
  const p=await browser.newPage({viewport:{width:1340,height:900}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(4000);
  await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
  await p.goto(origin);
  await p.waitForSelector("body:not(.opening)");
  await p.evaluate(()=>{
    state.studio.site={slug:"mixed"};
    state.portfolio=Array.from({length:9},(_,i)=>({id:"demo"+i,title:"Frame "+i,kind:i%2?"portrait":"event",published:true}));
    go("portfolio");
  });
  await p.click('[data-act=designSite]');
  assert.equal(await p.isVisible("#f-firstrow"),false);
  await p.click('[data-look=Lagoon]');
  await p.selectOption("#f-firstrow","Landscape pair");
  await p.selectOption("#f-frame","Black mat");
  await p.selectOption("#f-thirdrow","Square trio");
  assert.equal(await p.isVisible("#f-shape"),false);
  const spans=()=>p.locator(".folioWork article:not([hidden])").evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.span)));
  assert.deepEqual(await spans(),[3,3,6,2,2,2,3,3,6]);
  if(process.env.REVIEW)await p.screenshot({path:"/tmp/mixeditor.jpg"});
  await p.click("#folioEditor button.primary");
  await p.waitForSelector("#folioEditor",{state:"detached"});
  await p.reload();
  await p.waitForSelector("body:not(.opening)");
  const data=await p.evaluate(()=>websiteData());
  assert.equal(data.design.palette,"Ocean");
  assert.equal(data.design.frame,"Black mat");
  await p.route("**/showcases/rows/mixed",r=>r.fulfill({json:{payload:JSON.stringify(data)}}));
  await p.goto(origin+"?portfolio=mixed");
  await p.waitForSelector(".folioWork");
  assert.deepEqual(await spans(),[3,3,6,2,2,2,3,3,6]);
  const widths=await p.locator(".folioWork article").evaluateAll(nodes=>nodes.map(n=>n.offsetWidth));
  assert.ok(widths[2]>widths[0]&&widths[0]>widths[3]);
  await p.click('[data-category="portrait"]');
  assert.deepEqual(await spans(),[3,3,6,6]);
  await p.click('[data-category="All"]');
  for(const width of [390,320]){
    await p.setViewportSize({width,height:850});
    assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
  }
  assert.deepEqual(errors,[]);
  console.log("Mixed row editing, persistence, publication simulation, responsive widths and category reflow passed.");
}finally{await browser.close()}
