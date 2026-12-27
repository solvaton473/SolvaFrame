import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await b.newPage({viewport:{width:360,height:810},reducedMotion:"reduce"}),errors=[];
 p.setDefaultTimeout(5500);p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto(process.env.SF_PUBLIC||"http://localhost:8183/");await p.waitForSelector("#welcomeStudio");
 // Use in-memory test data only. Never send a test mutation to the public project.
 await p.evaluate(()=>{
   user={$id:"test",email:"studio@example.invalid"};
   state.studio.tasks=[];revision="0";window.rejectSave=true;
   let record={$updatedAt:revision,$permissions:acl(),payload:JSON.stringify(db)};
   api=async(path,method,data)=>{
     if(path!==rows+"/test")throw Error("Unexpected request");
     if(method==="PATCH"){
       await new Promise(r=>setTimeout(r,450));
       if(rejectSave)throw Error("Test connection interrupted.");
       record={...record,...data.data,$updatedAt:String(Number(record.$updatedAt)+1)};
     }
     return record;
   };
   updatePortals=async()=>{};refreshAlerts=()=>{};
   go("tasks");
 });
 await p.click('[data-act=editTask]');await p.fill('#f-title','    ');await p.click('#record-form .primary');
 await p.waitForSelector('dialog[open] #toast[role=alert]');
 assert.match(await p.innerText('#toast'),/Enter a task/);
 assert.ok(await p.isEnabled('#record-form .primary'));
 await p.fill('#f-title','Edit photos');await p.click('#record-form .primary');
 await p.waitForSelector('#toast[data-kind=busy]');await p.waitForSelector('#toast[data-kind=error]');
 assert.match(await p.innerText('#toast'),/not confirmed/);
 assert.ok(await p.evaluate(()=>dirty&&state.studio.tasks.length===1));
 assert.ok(await p.evaluate(()=>{const r=document.querySelector('#toast').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}));
 await p.evaluate(()=>window.rejectSave=false);await p.click('#toast button:has-text("Retry")');
 await p.waitForSelector('#toast[data-kind=success]');assert.ok(await p.evaluate(()=>!dirty&&state.studio.tasks.length===1));
 await p.click('[data-act=toggleTask]');await p.waitForSelector('#toast:has-text("Task completed.")');
 await p.click('#toast [aria-label="Dismiss notification"]');assert.ok(!await p.isVisible('#toast'));
 await p.evaluate(async()=>{portalErrors.set("test","failed");await save()});
 assert.equal(await p.getAttribute('#toast','data-kind'),'warning');
 assert.deepEqual(errors,[]);console.log("Dialog, busy, failure, retry, duplicate prevention, success, dismissal and portal warning passed");
}finally{await b.close()}
