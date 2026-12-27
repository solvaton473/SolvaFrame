"use strict";
const project="6b316f01251f8bd291e1",endpoint="https://nyc.cloud.appwrite.io/v1",sessionKey="solvamail-session";
const $=s=>document.querySelector(s),root=$("#root"),modal=$("#modal"),id=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>new Date(v).toLocaleString("en-GB",{timeZone:"America/Grenada",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})+" AST";
const logo='<div class="logo"><img src="logo.svg" alt="" width="39">SolvaMail</div>';
let user,db,rev="",admin=false,enabled=null,view="home",busy=false,noticeTimer,report=null;
const ws=()=>db.spaces.find(x=>x.id===db.current);
const app={get ws(){return ws()},save,go,toast,esc,id,icon};
const labels={home:"Overview",contacts:"Contacts",campaigns:"Campaigns",templates:"Templates",flows:"Automations",queue:"Review queue",analytics:"Analytics",integrations:"Integrations",settings:"Workspace",admin:"Admin"};
const paths={home:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",contacts:"M4 20v-1a6 6 0 0 1 12 0v1 M10 4a3.5 3.5 0 1 0 .01 0 M17 5a3 3 0 0 1 0 6 M18 14q4 1 3 6",campaigns:"M3 5h18v14H3z M3 5l9 8 9-8",templates:"M3 4h18v16H3z M3 9h18 M10 9v11",flows:"M9 3h6v5H9z M12 8v4 M5 16v-4h14v4 M2 16h6v5H2z M16 16h6v5h-6z",queue:"M3 14l3-10h12l3 10v6H3z M3 14h5l2 3h4l2-3h5",analytics:"M4 20v-7 M11 20V4 M18 20V9",integrations:"M7 4v5 M15 4v5 M4 9h14v3a7 7 0 0 1-14 0z M11 19v3",settings:"M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M9 16v4",admin:"M12 2L4 6v6q0 6 8 10 8-4 8-10V6z M8 12l3 3 5-6",plus:"M12 4v16 M4 12h16",arrow:"M4 12h16 M14 6l6 6-6 6",menu:"M3 6h18 M3 12h18 M3 18h18"};
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[k]||paths.campaigns)+'"/></svg>'}
function toast(text){const el=$("#notice");clearTimeout(noticeTimer);(modal.open?modal:document.body).append(el);el.textContent=text;el.hidden=false;noticeTimer=setTimeout(()=>el.hidden=true,5000)}
modal.addEventListener("close",()=>{if(modal.open)return;if(modal.contains($("#notice")))document.body.append($("#notice"));modal.replaceChildren()});
const btn=(label,act,ref="",cls="")=>'<button type="button" class="'+cls+'" data-do="'+act+'" data-ref="'+esc(ref)+'">'+label+'</button>';
const field=(label,name,val="",extra="required maxlength=100")=>'<label>'+label+'<input name="'+name+'" value="'+esc(val)+'" '+extra+'></label>';
const opt=(val,title,cur)=>'<option value="'+esc(val)+'" '+(val===cur?'selected':'')+'>'+esc(title)+'</option>';
const tag=(t,on=false)=>'<span class="badge '+(on?"good":"")+'">'+esc(t)+'</span>';
const link=(label,key)=>'<button data-go="'+key+'">'+label+'</button>';
const fail=msg=>{throw Error(msg)};
async function api(path,method="GET",data){
 const headers={"X-Appwrite-Project":project,"X-Appwrite-Response-Format":"1.8.0"};
 if(data)headers["Content-Type"]="application/json";
 const cookie=sessionStorage.getItem(sessionKey);
 if(cookie)headers["X-Fallback-Cookies"]=cookie;
 const r=await fetch(endpoint+path,{method,headers,body:data?JSON.stringify(data):undefined,credentials:"include",cache:"no-store",signal:AbortSignal.timeout(45000)});
 const fallback=r.headers.get("x-fallback-cookies");
 if(fallback&&fallback!=="[]")sessionStorage.setItem(sessionKey,fallback);
 const body=r.status===204?{}:await r.json();
 if(!r.ok)throw Object.assign(Error(body.message||"Request failed"),{status:r.status});
 return body;
}
async function service(action,args={}){
 const response=await api("/functions/mail-core/executions","POST",{body:JSON.stringify({action,...args}),method:"POST",async:false,headers:{"content-type":"application/json"}});
 const value=JSON.parse(response.responseBody||"{}");
 if(response.responseStatusCode!==200)fail(value.error||"The service did not respond. Please retry.");
 return value;
}
function progress(t){if($("#sync"))$("#sync").textContent=t}
async function save(){
 if(busy)fail("A save is already in progress.");
 busy=true;progress("Saving…");
 try{const r=await service("save",{data:db,rev});rev=r.rev;progress("Saved");return true}
 catch(e){progress("Save failed");throw e}
 finally{busy=false}
}
async function commit(change,note){
 if(busy)fail("Finish saving first.");
 const old=structuredClone(db);
 try{change();await save()}catch(e){db=old;throw e}
 if(modal.open)modal.close();
 go(view);if(note)setTimeout(()=>toast(note),20);
}
function dialog(title,body,submit,handler){
 if(modal.contains($("#notice")))document.body.append($("#notice"));
 modal.innerHTML='<div class="row"><h2>'+esc(title)+'</h2>'+btn("×","close","","close")+'</div><form>'+body+'<p role="alert"></p>'+(submit?'<button class="primary" type="submit">'+esc(submit)+'</button>':'')+'</form>';
 const f=modal.querySelector("form");f.onsubmit=async e=>{
   e.preventDefault();if(!handler||busy)return;
   const button=f.querySelector("[type=submit]");if(button.disabled)return;
   button.disabled=true;const alert=f.querySelector('[role=alert]');alert.textContent="Working…";
   try{await handler(Object.fromEntries(new FormData(f)),f);alert.textContent=""}
   catch(err){alert.textContent=err.message}finally{button.disabled=false}
 };
 if(!modal.open)modal.showModal();
 return f;
}
const pendingBridge=()=>FrameBridge.pending().length;
function welcome(){
 root.innerHTML='<main class="welcome"><header>'+logo+'<a href="https://solvaframe.appwrite.network/" rel="noreferrer">SolvaFrame ↗</a></header><div class="duo"><section class="intro"><div class="eyebrow"><i></i> EMAIL AUTOMATION</div><h1>Good mail.<br><em>Right on time.</em></h1><p>Design newsletters, plan follow-ups and review client emails for every business you run.</p><aside id="handoff"></aside><form id="login"><label>Work email<input type="email" autocomplete="email" name="email" required placeholder="you@yourbusiness.com" maxlength="254"></label><button class="primary">Continue with email '+icon("arrow")+'</button><p class="hint" role="status">We’ll email a sign-in code. New here? Your account is created when you continue.</p></form></section><section class="art"><div class="postLabel"><span>SOLVATON ENTERPRISES</span><span>01 / 03</span></div><img src="post.svg" alt="A tropical postcard inside an open envelope"><div class="row"><div><h2>Design your message</h2><p>Start with a template and make it your own.</p></div>'+btn(icon("arrow"),"slide","","round")+'</div></section></div><footer>SolvaMail &nbsp;·&nbsp; A Solvaton Enterprises product <span>v1.0.0</span></footer></main>';
 showImport();
 slide=0;$(".round").setAttribute("aria-label","Next feature");
 const f=$("#login"),email=f.elements.email;
 f.onsubmit=async e=>{
  e.preventDefault();const submit=f.querySelector("button"),status=f.querySelector("[role=status]");
  submit.disabled=true;status.textContent="Requesting a sign-in code…";
  try{
   const t=await api("/account/tokens/email","POST",{userId:"unique()",email:email.value.trim(),phrase:false});
   f.innerHTML='<label>Code sent to '+esc(email.value)+'<input name="code" autocomplete="one-time-code" inputmode="numeric" required maxlength="10"></label><button class="primary">Sign in</button><p role="status"></p>'+btn("Use another email","restart");
   f.elements.code.focus();
   f.onsubmit=async evt=>{evt.preventDefault();const b=f.querySelector(".primary");b.disabled=true;
    try{await api("/account/sessions/token","POST",{userId:t.userId,secret:f.elements.code.value.trim()});await boot()}
    catch{f.querySelector('[role=status]').textContent="Check your latest code and try again."}finally{b.disabled=false}};
  }catch{submit.disabled=false;status.textContent="We couldn’t send a code. Check the email or retry in a moment."}
 };
}
function space(name,color="#076356"){return {id:id(),name,color,contacts:[],campaigns:[],templates:Designer.defaults(),flows:[],jobs:[]}}
async function boot(){
 try{
   user=await api("/account");const data=await service("load");
   admin=data.admin;enabled=data.enabled;rev=data.state?.rev||"";db=data.state?.data||{spaces:[]};
   if(!db.spaces.length){
    root.innerHTML='<main class="setup">'+logo+'<h1>Your first workspace</h1><p>Keep each business’s contacts, automations and drafts together. You can add more workspaces later.</p><aside id="handoff"></aside><form id="setup"><label>Business name<input id="business" required maxlength="100" placeholder="SpiceFrame Studios"></label><button class="primary">Create workspace</button><p role="alert"></p></form>'+btn("Sign out","logout")+'</main>';showImport();
    $("#setup").onsubmit=async e=>{e.preventDefault();if(busy)return;const s=space($("#business").value.trim());if(!s.name)return;
     db={spaces:[s],current:s.id};try{await save();openSpace()}catch(err){db={spaces:[]};$("#setup [role=alert]").textContent=err.message}};
   }else openSpace();
 }catch(e){
  if(e.status===401&&!user){sessionStorage.removeItem(sessionKey);welcome()}
  else root.innerHTML='<main class="setup">'+logo+'<h2>Workspace unavailable</h2><p>'+esc(e.message)+'</p>'+btn("Retry","retry")+btn("Sign out","logout")+'</main>';
 }
}
async function openSpace(){
 report=null;go(pendingBridge()?"integrations":"home");await refresh();
}
async function refresh(){
 const space=ws().id;
 try{const r=await service("report",{space});if(ws().id!==space)return;report=r;
   if(!modal.open&&["analytics","queue","home","contacts"].includes(view)&&!$("#query")?.value)draw();progress("Connected")
 }catch{progress("Reports offline");toast("Delivery status unavailable. Refresh before approval.")}
}
const blocked=email=>!!report?.blocked.includes(email),status=j=>report?.deliveries[j.id];
const waiting=()=>ws().jobs.filter(j=>!j.discarded&&!status(j));
function go(key){
 if(!Object.hasOwn(labels,key)||key==="admin"&&!admin)return;
 view=key;
 root.innerHTML='<div class="layout"><aside id="rail">'+logo+'<div class="switch"><select aria-label="Business workspace" id="space">'+db.spaces.map(x=>opt(x.id,x.name,ws().id)).join("")+'</select></div><nav>'+Object.entries(labels).filter(([k])=>k!=="admin"||admin).map(([k,v])=>'<button data-go="'+k+'" class="'+(view===k?"chosen":"")+'">'+icon(k)+v+'</button>').join("")+'</nav><div class="account"><small>'+esc(user.email)+'</small>'+btn("Sign out","logout")+'</div></aside><section class="main"><header class="bar">'+btn(icon("menu"),"menu","","mobile")+'<strong>'+labels[key]+'</strong><div class="right"><small id="sync">'+(report?"Connected":"Checking…")+'</small>'+tag(enabled===ws().id?"Live sender":"Review only",enabled===ws().id)+'</div></header><main class="pad"><aside id="handoff"></aside><div id="host"></div></main></section></div>';
 $(".mobile").setAttribute("aria-label","Navigation");
 $("#space").onchange=async e=>{
   const old=db.current;db.current=e.target.value;try{await save();openSpace()}catch(err){db.current=old;go(view);toast(err.message)}
 };
 draw();showImport();window.scrollTo(0,0);
}
function showImport(){
 const host=$("#handoff");if(!host)return;
 host.innerHTML=pendingBridge()?'<div class="banner">'+pendingBridge()+' SolvaFrame draft(s) waiting. '+(db?.spaces?.length?btn("Review import","import"):"Sign in and choose a workspace to review.")+btn("Discard","clear")+'</div>':"";
}
function draw(){
 const el=$("#host");if(!el)return;
 if(view==="templates"||view==="flows"){el.innerHTML="";(view==="templates"?Designer:Flows).render(el,app);return}
 el.innerHTML=views[view]();
 if(view==="contacts")bindFilter();
 if(view==="admin")service("admin").then(r=>{if($("#adminStats"))$("#adminStats").textContent=r.accounts+" accounts with workspaces · "+(r.ready?"Sender configured":"Delivery disabled")}).catch(()=>toast("Admin report unavailable."));
}

const action=(text,key)=>btn(icon('plus')+text,key,'','primary');
const heading=(title,subtitle,buttons='')=>'<div class="heading"><div><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></div><div class="actions">'+buttons+'</div></div>';
const panel=(title,body,actions='')=>'<section class="panel"><div class="row"><h2>'+esc(title)+'</h2>'+actions+'</div>'+body+'</section>';
const metrics=data=>'<section class="metrics">'+Object.entries(data).map(([name,n])=>'<article><small>'+esc(name)+'</small><b>'+esc(n)+'</b></article>').join('')+'</section>';
const empty=(title,text,act='')=>'<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(text)+'</p>'+act+'</div>';
const table=(columns,rows)=>'<div class="table"><table><thead><tr>'+columns.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(c=>'<tr>'+c.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const checkbox=(name,label,checked=false)=>'<label class="check"><input name="'+name+'" type="checkbox" '+(checked?'checked':'')+'>'+esc(label)+'</label>';
const select=(label,name,options)=>'<label>'+label+'<select name="'+name+'">'+options+'</select></label>';
const tags=()=>Array.from(new Set(ws().contacts.flatMap(c=>c.tags))).sort().map(t=>opt(t,t)).join('');
const consented=c=>c?.consent===true&&!blocked(c.email);
const subscribed=()=>ws().contacts.filter(consented);
const findContact=email=>ws().contacts.find(c=>c.email===email);
const canQueue=j=>consented(findContact(j.email))&&(!j.flowId||ws().flows.some(f=>f.id===j.flowId&&f.active));
const eventCount=k=>report?Object.values(report.deliveries).filter(x=>x.events.includes(k)).length:'—';
const deliveryLabel=j=>status(j)?.status||(!report?'Checking':blocked(j.email)?'Suppressed':j.flowId&&!ws().flows.some(f=>f.id===j.flowId&&f.active)?'Paused':canQueue(j)||j.importId?'Review':'No consent');
function cards(jobs){
 return jobs.length?table(['Message','Recipient','Due in Grenada','Status',''],jobs.map(j=>[
  '<strong>'+esc(j.subject)+'</strong><br><small>'+esc(j.source)+'</small>',esc(j.email),date(j.dueAt),tag(deliveryLabel(j),status(j)?.status==='accepted'),btn('Review','review',j.id)
 ])):empty('Your queue is clear','Prepare a campaign, start an automation or import client drafts.',link('Open integrations','integrations'));
}
const views={
 home:()=>heading(ws().name,'Your email workspace in Grenada time.',action('New campaign','campaign'))+
 metrics({'Contacts':ws().contacts.length,'Active workflows':ws().flows.filter(f=>f.active).length,'Awaiting review':report?waiting().length:'—','Delivered':eventCount('delivered')})+
 panel('Next for review',cards(waiting().sort((a,b)=>a.dueAt.localeCompare(b.dueAt)).slice(0,4)),link('Full queue '+icon('arrow'),'queue'))+
 '<div class="columns">'+panel('Grow your audience','<p>Group contacts by interest and record permission before scheduling a message.</p>'+btn('Add contact','contact')+' '+link('Manage contacts','contacts'))+
 panel('SolvaFrame','<p>Review booking reminders and private gallery invitations in one place.</p>'+link('Import drafts '+icon('arrow'),'integrations'))+'</div>',
 contacts:()=>heading('Contacts',ws().contacts.length+' saved · '+(report?subscribed().length+' subscribed':'Checking permissions'),btn('Import CSV','csv')+btn('Export','export')+action('Add contact','contact'))+
 panel('Audience','<div class="actions"><input aria-label="Search contacts" type="search" id="query" placeholder="Search name or email"><select aria-label="Filter by tag" id="segment">'+opt('','All tags')+tags()+'</select></div><div id="results"></div>'),
 campaigns:()=>heading('Campaigns','Prepare a message for an audience, then review each recipient.',action('New campaign','campaign'))+
 (ws().campaigns.length?panel('Campaign history',table(['Campaign','Segment','Scheduled','Recipients',''],ws().campaigns.slice().reverse().map(c=>[esc(c.name),esc(c.tag||'All subscribers'),date(c.dueAt),c.count,btn('View','details',c.id)]))):
 empty('Plan your first campaign','Choose a design and a group of subscribers.',link('Browse templates','templates'))),
 queue:()=>heading('Review queue','Scheduled times use Atlantic Standard Time (UTC−4).',btn('Refresh','refresh')+btn('Record event','event'))+
 panel('Awaiting review',cards(waiting().sort((a,b)=>a.dueAt.localeCompare(b.dueAt))))+
 (report&&ws().jobs.some(status)?panel('Delivery history',cards(ws().jobs.filter(status).reverse())):''),
 analytics:()=>{
  const jobs=ws().jobs.filter(status);
  return heading('Email performance','Each message counts once per event. Opens and clicks depend on tracking settings.',btn('Refresh','refresh'))+
  metrics({'Delivered':eventCount('delivered'),'Opened':eventCount('opened'),'Clicked':eventCount('clicked'),'Bounced':eventCount('bounced')})+
  panel('Delivery events',jobs.length?table(['Recipient','Source','Last update','Status','Events'],jobs.reverse().map(j=>[esc(j.email),esc(j.source),date(status(j).at),tag(status(j).status),esc(status(j).events.join(', ')||'Pending')])):empty('No delivery data yet','Drafts and emails sent outside SolvaMail do not appear here.'))+
  panel('Suppressed addresses','<p>'+esc(report?.blocked.length??'—')+' addresses blocked from campaigns after an unsubscribe, complaint or bounce.</p>'+link('Check audience','contacts'));
 },
 integrations:()=>heading('Integrations','Prepare client messages from tools you already use.')+
 panel('SolvaFrame','<p>In your SolvaFrame studio, select client drafts and open them in SolvaMail. You can also load a private export here. Each invitation stays with its original recipient.</p><div class="actions"><a href="https://solvaframe.appwrite.network/" target="_blank" rel="noopener noreferrer">Open SolvaFrame ↗</a>'+btn('Load private JSON','file')+'<input hidden type=file id=privateFile accept=".json,application/json">'+'</div>')+
 panel('Workflow events','<p>New subscribers and imported drafts trigger matching active workflows. Record an order or another event manually for a subscribed contact.</p>'+btn('Record event','event')+' '+link('Manage workflows','flows'))+
 panel('Resend',enabled===ws().id?'<p>Sending is enabled for this workspace. Only approved messages enter delivery.</p>':'<p>Review only. The operator must configure a verified sender, signing secret and delivery schedule in Appwrite before you can approve live mail. Keep keys outside the browser.</p>'),
 settings:()=>heading('Workspace','Use a separate audience and sender identity for each business.',action('Add workspace','newspace'))+
 panel(ws().name,'<p>Sender accent &nbsp; <span style="color:'+esc(ws().color)+'">● '+esc(ws().color)+'</span></p><p>Changing your brand invalidates approvals awaiting delivery.</p>'+btn('Edit branding','brand'))+
 panel('Account','<p>'+esc(user.email)+'</p><p>Account ID &nbsp; '+esc(user.$id)+'<br>Workspace ID &nbsp; '+esc(ws().id)+'</p><p>'+db.spaces.length+' of 15 workspaces · '+ws().contacts.length+' of 500 contacts · '+ws().jobs.length+' of 1,000 drafts and deliveries</p>'+btn('Sign out','logout')),
 admin:()=>heading('Platform overview','Restricted to the verified Solvaton operator.')+panel('SolvaMail v1.0.0','<p id="adminStats">Loading platform totals…</p><p>Account contents stay private. Delivery can be enabled for one approved workspace at a time.</p>'+link('View integration settings','integrations'))
};
function bindFilter(){
 const render=()=>{
  const word=$("#query").value.toLowerCase(),t=$("#segment").value;
  const rows=ws().contacts.filter(c=>(c.name+' '+c.email).toLowerCase().includes(word)&&(!t||c.tags.includes(t)));
  $("#results").innerHTML=rows.length?table(['Contact','Tags','Email permission',''],rows.map(c=>[esc(c.name)+'<br><small>'+esc(c.email)+'</small>',esc(c.tags.join(', ')),tag(!report?'Checking':blocked(c.email)?'Suppressed':c.consent?'Subscribed':'No permission',!!report&&consented(c)),btn('Edit','contact',c.id)])):empty('No matching contacts','Add a contact or import a CSV file.');
 };
 $("#query").oninput=$("#segment").onchange=render;render();
}
function makeJob(c,t,dueAt,source,extras,subject=t.subject){
 const profile={business:ws().name,email:c.email,name:c.name||'there'};
 return {id:id(),email:c.email,name:c.name,subject:subject.replace(/\{\{\s*(name|email|business)\s*\}\}/g,(_,k)=>profile[k]).trim(),template:structuredClone(t),dueAt,source,...extras};
}
function trigger(kind,c,only){
 if(!consented(c))return 0;
 let count=0;
 for(const f of ws().flows.filter(f=>f.active&&f.trigger===kind&&(!only||f.id===only))){
  if(f.tag&&kind==='contact.added'&&!c.tags.some(t=>t.toLowerCase()===f.tag.toLowerCase()))continue;
  let due=Date.now();
  for(const step of f.steps){
   const t=ws().templates.find(v=>v.id===step.templateId);due+=step.delayHours*3600000;
   ws().jobs.push(makeJob(c,t,new Date(due).toISOString(),f.name,{flowId:f.id}));count++;
  }
 }
 return count;
}
function editContact(ref){
 const c=ws().contacts.find(x=>x.id===ref);
 dialog(c?'Edit contact':'Add contact',field('Name','name',c?.name,'maxlength="150" autocomplete="off"')+field('Email','email',c?.email,'type=email required maxlength=254 '+(c?'readonly':''))+
 field('Tags, separated by commas','tags',c?.tags.join(', '),'maxlength=1800')+
 checkbox('consent','I have permission to send email to this contact.',c?.consent)+
 (c?btn('Remove contact','remove',ref):'')+'<small>Unsubscribed addresses stay blocked. New subscribers can trigger workflows.</small>','Save contact',async v=>{
  const c=ws().contacts.find(x=>x.id===ref);
  const email=v.email.trim().toLowerCase();
  if(!c&&findContact(email))fail('That contact already exists.');
  const updated={id:c?.id||id(),email,name:v.name.trim(),tags:[...new Set(v.tags.split(/[,;]/).map(t=>t.trim()).filter(Boolean))],consent:!!v.consent};
  if(updated.tags.length>30||updated.tags.some(t=>t.length>50))fail('Use up to 30 tags of 50 characters each.');
  const added=updated.consent&&!c?.consent;
  await commit(()=>{if(c)Object.assign(c,updated);else ws().contacts.push(updated);if(added)trigger('contact.added',updated)},'Contact saved.');refresh();
 });
}
function loadCsv(){
 dialog('Import contacts','<p>Use columns name, email and tags. Separate tags with semicolons. Existing addresses are skipped.</p><label>CSV file<input name="file" type=file accept=".csv,text/csv" required></label>'+checkbox('consent','I have permission to email every new address in this file. This can trigger active workflows.')+'<small>Leave unchecked for contacts with mixed or unknown consent. CSV consent fields are ignored.</small>','Import contacts',async v=>{
  if(v.file.size>1000000)fail('Choose a CSV under 1 MB.');
  const rows=MailCSV.parse(await v.file.text()).filter(c=>!findContact(c.email));if(!rows.length)fail('All contacts already exist.');
  await commit(()=>{for(const row of rows){const c={...row,id:id(),consent:!!v.consent};ws().contacts.push(c);trigger('contact.added',c)}},rows.length+' new contacts imported.');refresh();
 });
}
function campaign(){
 const s=ws();if(!s.templates.length)return toast('Create a template first.');
 const f=dialog('New campaign',field('Campaign name','name')+select('Template','templateId',s.templates.map(t=>opt(t.id,t.name)).join(''))+
 field('Subject','subject',s.templates[0].subject,'required maxlength=180')+select('Audience','tag',opt('','All subscribers')+tags())+
 field('Schedule in Grenada time (optional)','time','','type=datetime-local')+'<small id="estimate"></small>','Prepare for review',async v=>{
  if(!report)fail('Wait for delivery status or refresh the queue.');
  const t=ws().templates.find(t=>t.id===v.templateId),recipients=audience();
  if(!recipients.length)fail('Add subscribed contacts to this audience first.');
  const dueAt=v.time?new Date(v.time+'-04:00').toISOString():now();
  if(v.time&&Date.parse(dueAt)<Date.now()-60000)fail('Choose a future time.');
  if(!v.name.trim()||!v.subject.trim())fail('Enter a campaign name and subject.');
  const c={id:id(),name:v.name.trim(),templateId:t.id,tag:v.tag,count:recipients.length,dueAt};
  await commit(()=>{ws().campaigns.push(c);for(const r of recipients)ws().jobs.push(makeJob(r,t,dueAt,c.name,{campaignId:c.id},v.subject))},recipients.length+' drafts prepared.');go('queue');
 });
 const el=f.elements,audience=()=>subscribed().filter(c=>!el.tag.value||c.tags.includes(el.tag.value));
 el.templateId.onchange=()=>el.subject.value=s.templates.find(t=>t.id===el.templateId.value).subject;
 el.tag.onchange=()=>$("#estimate").textContent=audience().length+' subscribers · Leave time blank to queue immediately. Approval is required before sending.';
 el.tag.onchange();
}


function chooseEvent(){
 const active=ws().flows.filter(f=>f.active);
 if(!active.length||!subscribed().length)return toast('You need an active workflow and a subscribed contact.');
 dialog('Record an event',select('Workflow','flow',active.map(f=>opt(f.id,f.name+' · '+f.trigger)).join(''))+
 select('Subscriber','contact',subscribed().map(c=>opt(c.id,c.email)).join(''))+'<p>Use this for a new event only. Each event prepares a separate sequence for review.</p>','Prepare sequence',async v=>{
  await commit(()=>{const f=ws().flows.find(f=>f.id===v.flow);if(!trigger(f.trigger,ws().contacts.find(c=>c.id===v.contact),f.id))fail('This contact does not match the workflow.')},'Event recorded.');go('queue');
 });
}
function importDrafts(){
 const s=ws(),items=FrameBridge.pending(),seen=x=>ws().jobs.some(j=>j.importId===x.id);
 if(!items.length)return;
 const form=dialog('Review SolvaFrame import','<p>Workspace <strong>'+esc(s.name)+'</strong>. Select messages to save here. Matching workflows may prepare additional drafts for existing subscribers. No contacts are added.</p>'+
 items.map(x=>'<div class="panel"><label class="check"><input type=checkbox name=draft value="'+x.id+'" '+(seen(x)?'disabled':'')+'>'+esc(x.subject)+'</label><p>'+esc(x.email)+' '+(seen(x)?tag('Already imported'):'')+'</p><details><summary>Read message</summary><pre class="copy">'+esc(x.body)+'</pre></details></div>').join('')+
 '<small>Unselected drafts will be cleared. Close this window to switch workspaces first.</small>','Add to review queue',async(_,f)=>{
  const selected=new Set(new FormData(f).getAll('draft')),chosen=items.filter(x=>selected.has(x.id)&&!seen(x));
  if(!chosen.length)fail('Select at least one new draft.');
  await commit(()=>{for(const item of chosen){
    const email=item.email.toLowerCase();
    ws().jobs.push({id:id(),source:'SolvaFrame',trigger:item.trigger,importId:item.id,originalEmail:email,email,name:item.name,subject:item.subject,body:item.body,dueAt:now()});
    trigger(item.trigger,findContact(email));
  }},chosen.length+' client drafts imported.');
  FrameBridge.clear();go('queue');refresh();
 });
 if(items.every(seen))form.querySelector('[type=submit]').disabled=true;
}
function review(ref){
 const j=ws().jobs.find(j=>j.id===ref);if(!j)return;
 const entry=status(j),allow=report&&enabled===ws().id&&!entry&&canQueue(j)&&!j.discarded;
 const body=j.importId?'<pre class="copy">'+esc(j.body)+'</pre>':'<iframe class="preview" title="Email preview" sandbox referrerpolicy="no-referrer" srcdoc="'+esc(Designer.html(j.template,{name:j.name,business:ws().name,email:j.email,color:ws().color}))+'"></iframe>';
 const manual=j.importId&&report&&!blocked(j.email)&&!entry;
 dialog(j.subject,'<p>To <strong>'+esc(j.email)+'</strong><br>'+date(j.dueAt)+' · '+esc(j.source)+'</p>'+tag(deliveryLabel(j))+
 body+(manual?'<p>This private draft belongs to the original client. Check their permission and avoid sending a duplicate.</p><div class="actions"><a target="_blank" rel="noopener noreferrer" href="mailto:'+encodeURIComponent(j.email).replace('%40','@')+'?subject='+encodeURIComponent(j.subject)+'&amp;body='+encodeURIComponent(j.body)+'">Open in email app ↗</a>'+btn('Copy message','copy',ref)+'</div>':'')+
 (entry?.status==='approved'?btn('Cancel delivery','cancel',ref):'')+
 (!entry&&!j.discarded&&report?btn('Discard draft','discard',ref):'')+
 (allow?'<p>Approval authorizes delivery to this recipient at or after the scheduled time. The sending address and unsubscribe link are added at delivery.</p>':!entry?'<p>'+esc(!report?'Refresh delivery status first.':!canQueue(j)?'Automatic delivery needs an active workflow, if applicable, and an unsuppressed subscribed contact.':'Live delivery is disabled in this workspace.')+'</p>':''),allow?'Approve delivery':'',async()=>delivery('approve',ref));
}
async function delivery(action,ref){
 const result=await service(action,{space:ws().id,ids:[ref],rev});
 modal.close();toast(result.count?(action==='approve'?'Delivery approved.':'Delivery cancelled.'):'No change. Check the current status.');await refresh();go('queue');
}
function branding(create){
 const s=ws();
 dialog(create?'Add workspace':'Edit branding',field('Business name','name',create?'':s.name)+field('Accent colour','color',create?'#076356':s.color,'type=color required'),create?'Create workspace':'Save changes',async v=>{
  const name=v.name.trim();if(!name)fail('Enter a business name.');
  await commit(()=>{if(create){const n=space(name,v.color);db.spaces.push(n);db.current=n.id;report=null}else Object.assign(ws(),{name,color:v.color})},create?'Workspace created.':'Branding saved.');
  if(create)openSpace();
 });
}
function download(filename,content,mime){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:mime}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
let slide=0;
function nextSlide(){
 const slides=[['Design your message','Start with a template and make it your own.'],['Plan your follow-ups','Choose when each message should be ready.'],['Review before delivery','Check the message and recipient together.']];
 slide=(slide+1)%slides.length;
 $('.postLabel span:last-child').textContent='0'+(slide+1)+' / 03';
 $('.art h2').textContent=slides[slide][0];$('.art p').textContent=slides[slide][1];
 $('.art img').style.filter='hue-rotate('+[0,30,-24][slide]+'deg)';
}
const actions={
 contact:editContact,csv:loadCsv,export:()=>download('contacts.csv',MailCSV.export(ws().contacts),'text/csv;charset=utf-8'),
 remove:ref=>{if(confirm('Remove this contact and stop future automated delivery to them? Existing draft records will remain.'))return commit(()=>{ws().contacts=ws().contacts.filter(c=>c.id!==ref)},'Contact removed.')},
 campaign,details:ref=>dialog(ws().campaigns.find(c=>c.id===ref).name,cards(ws().jobs.filter(j=>j.campaignId===ref&&!j.discarded))),
 event:chooseEvent,import:importDrafts,review,refresh,clear:()=>{FrameBridge.clear();showImport();toast('Pending import cleared.')},
 file:()=>$('#privateFile').click(),
 copy:async ref=>{await navigator.clipboard.writeText(ws().jobs.find(x=>x.id===ref).body);toast('Client message copied.')},
 discard:ref=>{if(confirm('Remove this draft from the review queue?'))return commit(()=>{ws().jobs=ws().jobs.filter(j=>j.id!==ref)},'Draft discarded.')},
 cancel:ref=>delivery('cancel',ref),
 newspace:()=>branding(true),brand:()=>branding(false),slide:nextSlide,
 retry:()=>location.reload(),close:()=>modal.close(),restart:welcome,
 menu:()=>$('.mobile').setAttribute('aria-expanded',String($('#rail').classList.toggle('open'))),
 logout:async()=>{
   try{await api('/account/sessions/current','DELETE')}catch(e){if(e.status!==401)fail('Sign out failed. Check your connection and retry.')}
   FrameBridge.clear();sessionStorage.removeItem(sessionKey);location.replace(location.pathname);
 }
};
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do],[data-go]');
 if(!b){if(!e.target.closest('#rail'))$('#rail')?.classList.remove('open');return}
 if(busy)return toast('Finish saving first.');
 if(b.dataset.go){if(modal.open)modal.close();return go(b.dataset.go)}
 const fn=actions[b.dataset.do];if(!fn)return;
 try{b.disabled=true;await fn(b.dataset.ref)}catch(e){toast(e.message)}finally{b.disabled=false}
});
document.addEventListener('change',async e=>{
 if(e.target.id!=='privateFile')return;
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{await FrameBridge.readFile(file);if(ws())importDrafts()}catch(err){toast(err.message)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#rail')?.classList.remove('open')});
FrameBridge.onReady(showImport);
boot();
