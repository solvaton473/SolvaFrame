// Standalone integration harness. No HTTP request is allowed to leave this process.
import assert from "node:assert/strict";
import {key,store} from "../server/store.js";
const env={
  APPWRITE_FUNCTION_API_ENDPOINT:"https://storage.example.invalid/v1",
  APPWRITE_FUNCTION_PROJECT_ID:"local",
  MAIL_ENABLED:"yes",MAIL_EVENTS_READY:"yes",MAIL_FROM:"team@example.invalid",
  MAIL_OWNER:"qa-owner",MAIL_SPACE:"studio",MAIL_ADDRESS:"Example Studio",
  RESEND_API_KEY:"local-test-only"
};
const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
const realFetch=globalThis.fetch;
const rows={accounts:new Map(),delivery:new Map()};
const owner=env.MAIL_OWNER,space=env.MAIL_SPACE;
const user={$id:owner,email:"owner@example.invalid",status:true,emailVerification:true};
const headers={"x-appwrite-user-id":owner,"x-appwrite-user-jwt":"local-user","x-appwrite-key":"local-key"};
const mail=[],unexpected=[];
const send=(data,status=200)=>Response.json(data,{status});
const provider="https://api.resend.com/emails";
const fakeFetch=async(url,options={})=>{
  const method=options.method||"GET";
  if(url===provider){
    const data=JSON.parse(options.body);
    mail.push({method,data,headers:options.headers});
    if(data.subject==="Failure")return send({error:"provider rejected this request"},422);
    if(data.subject==="Uncertain")throw Error("connection lost");
    return send({id:"mail-"+mail.length});
  }
  if(url===env.APPWRITE_FUNCTION_API_ENDPOINT+"/account"&&options.headers["X-Appwrite-JWT"]==="local-user")return send(user);
  const match=/^https:\/\/storage\.example\.invalid\/v1\/tablesdb\/mail\/tables\/(accounts|delivery)\/rows(?:\/([\w.-]+))?(?:\?.*)?$/.exec(url);
  if(!match||options.headers["X-Appwrite-Key"]!=="local-key"){
    unexpected.push(url);
    throw Error("Unexpected request");
  }
  const table=rows[match[1]],id=match[2],body=options.body&&JSON.parse(options.body);
  if(method==="GET"&&id)return table.has(id)?send(table.get(id)):send({},404);
  if(method==="GET"){
    const filters=new URL(url).searchParams.getAll("queries[]").map(x=>JSON.parse(x));
    const ids=filters.find(x=>x.method==="equal")?.values;
    const all=[...table.values()].filter(x=>!ids||ids.includes(x.$id));
    return send({total:all.length,rows:all});
  }
  if(method==="POST"){
    if(table.has(body.rowId))return send({},409);
    table.set(body.rowId,{$id:body.rowId,...body.data});return send(table.get(body.rowId),201);
  }
  if(method==="PATCH"&&table.has(id)){
    table.set(id,{...table.get(id),...body.data});return send(table.get(id));
  }
  if(method==="DELETE"){table.delete(id);return new Response(null,{status:204})}
  unexpected.push(method+" "+url);
  return send({},400);
};
Object.assign(process.env,env);
globalThis.fetch=fakeFetch;
try{
  const {default:main,run}=await import("../server/main.js");
  const db=store({headers});
  const call=async(bodyJson,status=200,h=headers)=>{
    const response=await main({req:{headers:h,bodyJson},res:{json:(body,status)=>({body,status})}});
    assert.equal(response.status,status,JSON.stringify(response.body));
    return response.body;
  };
  const id=j=>key("j",owner,space,j);
  const state=j=>db.get(id(j)).then(r=>r?.status);
  const tmpl={id:"template",name:"Hello",subject:"Welcome",blocks:[{type:"text",text:"Hello {{name}}, welcome to {{business}}."}]};
  const flow={id:"follow",active:true,steps:[{templateId:tmpl.id,delayHours:0}]};
  const ws={id:space,name:"Example Studio",color:"#005533",contacts:[],campaigns:[],jobs:[],templates:[tmpl],flows:[flow]};
  const data={spaces:[ws],current:space};
  const due=new Date(Date.now()-3600000).toISOString(),future=new Date(Date.now()+86400000).toISOString();
  function add(id,options={}){
    const email=id.toLowerCase()+"@example.invalid";
    ws.contacts.push({id,name:"<Jordan>",email,tags:[],consent:true});
    ws.jobs.push({id,name:"<Jordan>",email,subject:id,dueAt:due,template:tmpl,...options});
  }
  for(const name of ["Welcome","Withdrawn","Discarded","Changed","Suppressed","Cancelled","Unreviewed","Failure","Uncertain"])add(name);
  add("Workflow",{flowId:flow.id});
  add("Future",{dueAt:future});
  await call({action:"load"},401,{});
  await call({action:"admin",admin:true},403,{...headers,"x-appwrite-user-id":"another-owner"});
  user.emailVerification=false;
  await call({action:"load"},403);
  user.emailVerification=true;
  let rev=(await call({action:"save",data,rev:""})).rev;
  assert.equal((await call({action:"load",admin:true,email:"solvaton473@gmail.com"})).admin,false);
  const reject=await main({req:{headers,bodyJson:{action:"admin",admin:true,email:"solvaton473@gmail.com"}},res:{json:(body,status)=>({body,status})}});
  assert.ok([400,403].includes(reject.status)&&!Object.hasOwn(reject.body,"accounts"));
  const approve=ids=>({action:"approve",space,rev,ids});
  await call({...approve(["Welcome"]),rev:"stale"},409);
  process.env.MAIL_ENABLED="no";
  await call(approve(["Welcome"]),403);
  process.env.MAIL_ENABLED="yes";
  const ids=ws.jobs.map(j=>j.id).filter(id=>id!=="Unreviewed");
  assert.equal((await call(approve(ids))).count,ids.length);
  assert.equal((await call(approve(ids))).count,0);
  assert.equal((await call({action:"cancel",ids:["Cancelled"],space,rev})).count,1);
  assert.equal(await state("Cancelled"),"cancelled");
  ws.contacts.find(c=>c.id==="Withdrawn").consent=false;
  ws.jobs.find(j=>j.id==="Discarded").discarded=true;
  ws.jobs.find(j=>j.id==="Changed").subject="Edited after approval";
  flow.active=false;
  await db.once(key("s",owner,space,"suppressed@example.invalid"),{reason:"unsubscribed",at:due});
  rev=(await call({action:"save",data,rev})).rev;
  process.env.MAIL_EVENTS_READY="no";
  await run(db);assert.equal(mail.length,0);
  process.env.MAIL_EVENTS_READY="yes";
  await Promise.all([run(db),run(db)]);
  await run(db);
  assert.equal(mail.length,3);
  assert.deepEqual(mail.map(r=>r.data.subject).sort(),["Failure","Uncertain","Welcome"]);
  assert.equal(await state("Welcome"),"accepted");
  assert.equal(await state("Failure"),"failed");
  assert.equal(await state("Uncertain"),"check provider");
  assert.equal(await state("Future"),"approved");
  assert.equal(await state("Unreviewed"),undefined);
  for(const j of ["Withdrawn","Workflow","Suppressed","Discarded","Changed","Cancelled"])assert.equal(await state(j),"cancelled",j);
  const sent=mail.find(m=>m.data.subject==="Welcome");
  assert.equal(sent.method,"POST");
  assert.equal(sent.headers["Idempotency-Key"],id("Welcome"));
  assert.deepEqual(sent.data.to,["welcome@example.invalid"]);
  assert.match(sent.data.html,/&lt;Jordan&gt;/);
  assert.equal(sent.data.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");
  const token=sent.data.headers["List-Unsubscribe"].match(/\/unsubscribe\/([a-f0-9]{64})>/)[1];
  const meta=await db.get(key("u",token));
  assert.deepEqual(meta,{owner,space,email:"welcome@example.invalid",job:"Welcome"});
  const delivery=await db.get(id("Welcome"));
  assert.deepEqual(await db.get(key("r",delivery.providerId)),meta);
  await db.once(key("e",owner,space,"Welcome","delivered"),{at:due});
  const report=await call({action:"report",space});
  assert.deepEqual(report.deliveries.Welcome.events,["delivered"]);
  assert.deepEqual(report.blocked,["suppressed@example.invalid"]);
  assert.deepEqual(unexpected,[]);
  console.log("Core tests passed · access checks, approvals, replay, scheduler, suppression, consent, flow pause, failed and uncertain delivery, receipts and reporting.");
}finally{
  globalThis.fetch=realFetch;
  for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v}
}
