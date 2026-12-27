import {store,key} from "./store.js";
import {randomBytes, randomUUID} from 'node:crypto';
globalThis.window={};
await import("../dist/designer.js");
const render=window.Designer.html;
const env=process.env, now=()=>new Date().toISOString();
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^<>\s,;@]+@[^<>\s,;@]+\.[^<>\s,;@]+$/.test(s)&&s===s.toLowerCase();
const error=(message,status=400)=>{throw Object.assign(Error(message),{safe:true,status})};
const check=(yes,msg="Invalid request",status)=>{if(!yes)error(msg,status)};
const ready=()=>!!(env.MAIL_ENABLED==="yes"&&env.RESEND_API_KEY&&env.MAIL_FROM&&env.MAIL_OWNER&&env.MAIL_SPACE&&env.MAIL_ADDRESS&&env.MAIL_EVENTS_READY==="yes");
const live=(owner,space)=>ready()&&env.MAIL_OWNER===owner&&env.MAIL_SPACE===space;
const ids=items=>Array.isArray(items)&&items.every(x=>typeof x?.id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x.id))&&new Set(items.map(x=>x.id)).size===items.length;
export function validate(data){
  check(data&&ids(data.spaces)&&data.spaces.length<=15&&data.spaces.some(s=>s.id===data.current),'Choose an existing workspace.');
  check(Buffer.byteLength(JSON.stringify(data))<=850000,'Workspace storage limit reached. Remove unused drafts.');
  for(const s of data.spaces){
    check(typeof s.name==='string'&&s.name.trim()&&s.name.length<=100&&/^#[0-9a-f]{6}$/i.test(s.color),'Invalid workspace identity.');
    for(const field of ['contacts','templates','campaigns','jobs','flows'])check(ids(s[field]),'Invalid '+field);
    check(s.contacts.length<=500&&s.jobs.length<=1000,'Limit of 500 contacts and 1,000 review items per workspace.');
    check(new Set(s.contacts.map(c=>c.email)).size===s.contacts.length,'Duplicate email.');
    for(const c of s.contacts)check(validEmail(c.email)&&typeof c.name==='string'&&Array.isArray(c.tags)&&c.tags.every(t=>typeof t==='string')&&typeof c.consent==='boolean','Check contact details.');
    for(const t of s.templates){check(typeof t.subject==='string'&&t.subject.length<=180,'Invalid subject');render(t,{})}
    for(const j of s.jobs)check(validEmail(j.email)&&typeof j.subject==='string'&&j.subject.trim()&&j.subject.length<=240&&!/[\r\n]/.test(j.subject)&&Number.isFinite(Date.parse(j.dueAt)),'Check recipient, subject or schedule.');
    for(const f of s.flows)check(Array.isArray(f.steps)&&f.steps.length<=10&&f.steps.every(x=>s.templates.some(t=>t.id===x.templateId)&&Number.isInteger(x.delayHours)&&x.delayHours>=0&&x.delayHours<=8760),'Review the automation steps.');
  }
}
const record=(owner,s,j)=>key("j",owner,s.id,j.id);
const suppression=(owner,s,email)=>key("s",owner,s.id,email);
const kinds=['sent','delivered','opened','clicked','bounced','complained','failed'];
async function report(db,owner,s){
  const deliveries={},blocked=[];
  const addresses=[...new Set([...s.contacts,...s.jobs].map(c=>c.email))];
  const base=await db.many([...addresses.map(e=>suppression(owner,s,e)),...s.jobs.map(j=>record(owner,s,j))]);
  for(const email of addresses)if(base[suppression(owner,s,email)])blocked.push(email);
  const known=s.jobs.filter(j=>base[record(owner,s,j)]);
  const events=await db.many(known.flatMap(j=>kinds.map(k=>key('e',owner,s.id,j.id,k))));
  for(const j of known){
    const item=base[record(owner,s,j)];
    deliveries[j.id]={status:item.status,at:item.at,events:kinds.filter(k=>events[key('e',owner,s.id,j.id,k)])};
  }
  return {deliveries,blocked};
}
const eligible=(s,j)=>j&&!j.discarded&&(!j.flowId||s.flows.some(f=>f.id===j.flowId&&f.active))&&
 (!j.importId||j.email===j.originalEmail)&&s.contacts.some(c=>c.email===j.email&&c.consent===true);
const fingerprint=(s,j)=>key('v',j,s.name,s.color);
async function dispatch(db,owner,s,j){
  const id=record(owner,s,j),row=await db.get(id);
  if(!row||row.status!=='approved'||Date.parse(j.dueAt)>Date.now())return;
  if(row.digest!==fingerprint(s,j)||!eligible(s,j)||await db.get(suppression(owner,s,j.email))){
    await db.patch(id,{status:'cancelled',at:now()});return;
  }
  const email=j.email,token=randomBytes(32).toString('hex'),url='https://solvamail-events.nyc.appwrite.run/unsubscribe/'+token;
  const meta={owner,space:s.id,job:j.id,email};
  const text=typeof j.body==='string'?j.body:'';
  const safeText=text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]).replace(/\n/g,'<br>');
  const html=j.importId?'<p style="line-height:1.55">'+safeText+'</p>':render(j.template,{email,business:s.name,name:j.name,color:s.color});
  const footer='<p style="text-align:center;font:12px Arial;color:#516261">'+env.MAIL_ADDRESS.replace(/[<>&]/g,'')+' · <a href="'+url+'">Unsubscribe</a></p>';
  if(!await db.once(key("l",id),{at:now()}))return;
  await db.once(key('u',token),meta);
  const latest=(await db.get(owner,'accounts'))?.data.spaces.find(x=>x.id===s.id);
  const current=latest?.jobs.find(x=>x.id===j.id);
  if(!current||!eligible(latest,current)||fingerprint(latest,current)!==row.digest||await db.get(suppression(owner,s,email)))return db.patch(id,{status:'cancelled',at:now()});
  await db.patch(id,{status:'processing',at:now()});
  try{
    const r=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':id},
      body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:j.subject,html:html+footer,...(j.importId?{text:text+'\n\nUnsubscribe '+url}:{}),headers:{'List-Unsubscribe':'<'+url+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}})});
    if(!r.ok)return db.patch(id,{status:'failed',at:now()});
    const result=await r.json();if(!result.id)throw Error();
    await db.once(key("r",result.id),meta);
    await db.patch(id,{status:'accepted',at:now(),providerId:result.id});
  }catch{await db.patch(id,{status:'check provider',at:now()})}
}
export async function run(db){
  if(!ready())return;
  const owner=env.MAIL_OWNER,s=(await db.get(owner,'accounts'))?.data.spaces.find(x=>x.id===env.MAIL_SPACE);
  if(!s)return;
  const due=s.jobs.filter(j=>Date.parse(j.dueAt)<=Date.now()).sort((a,b)=>a.dueAt.localeCompare(b.dueAt));
  const records=await db.many(due.map(j=>record(owner,s,j)));
  const start=Date.now();
  for(const j of due.filter(j=>records[record(owner,s,j)]?.status==="approved").slice(0,10)){
    if(Date.now()-start>15000)break;
    await dispatch(db,owner,s,j);
  }
}
export default async function main({req,res}){
  const db=store(req),reply=(data,status=200)=>res.json(data,status,{'cache-control':'no-store'});
  try{
    if(req.headers['x-appwrite-trigger']==='schedule'){await run(db);return reply({ok:true})}
    const uid=req.headers['x-appwrite-user-id'];
    check(uid&&req.headers['x-appwrite-user-jwt'],'Sign in first.',401);
    const me=await db.me();
    check(me?.$id===uid&&me.status&&me.emailVerification,'Verify your email to continue.',403);
    const b=req.bodyJson||{},admin=me.email.toLowerCase()==='solvaton473@gmail.com';
    let state=await db.get(uid,'accounts');
    if(b.action==='save'){
      validate(b.data);
      const lock=key("a",uid);
      check(await db.once(lock,{at:now()}),'Another save is in progress. Retry shortly.',409);
      try{
        const old=await db.get(uid,'accounts');
        check((old?.rev||'')===b.rev,'This account changed elsewhere. Reload before saving.',409);
        const next={rev:randomUUID(),data:b.data};
        if(old)await db.patch(uid,next,'accounts');else check(await db.once(uid,next,'accounts'),'Reload your account.',409);
        return reply({rev:next.rev});
      }finally{await db.drop(lock)}
    }
    const s=state?.data.spaces.find(x=>x.id===(b.space||state.data.current));
    if(b.action==='load')return reply({state,admin,enabled:ready()&&uid===env.MAIL_OWNER?env.MAIL_SPACE:null});
    if(b.action==='admin'&&admin)return reply({accounts:await db.count('accounts'),ready:ready()});
    check(s,'Choose a workspace.');
    if(b.action==='report')return reply(await report(db,uid,s));
    if(b.action==='approve'||b.action==='cancel'){
      check(live(uid,s.id),'Live sending is not enabled for this workspace.',403);
      check(b.rev===state.rev,'Reload before reviewing.',409);
      check(Array.isArray(b.ids)&&b.ids.length>=1&&b.ids.length<=100,'Select up to 100 deliveries.');
      const jobs=b.ids.map(id=>s.jobs.find(x=>x.id===id));
      check(jobs.every(Boolean));
      if(b.action==='approve')for(const j of jobs){
        if(j.importId)check(typeof j.body==='string'&&j.body.length<=8000&&j.body.trim(),'Check the private draft.');
        else render(j.template,{});
      }
      let count=0;
      for(const j of jobs){
        const id=record(uid,s,j);
        if(b.action==='cancel'){
          if((await db.get(id))?.status==='approved'&&await db.once(key("l",id),{at:now()})){
            await db.patch(id,{status:'cancelled',at:now()});count++;
          }
        }else if(eligible(s,j)&&!await db.get(suppression(uid,s,j.email))){
          if(await db.once(id,{digest:fingerprint(s,j),status:'approved',at:now()}))count++;
        }
      }
      return reply({count});
    }
    return reply({error:"Unknown action"},400);
  }catch(e){return reply({error:e.safe?e.message:"Could not complete this action. Check your data and try again."},e.safe?e.status:500)}
}
