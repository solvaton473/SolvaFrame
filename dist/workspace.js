navs.creator.splice(1,0,["tasks","Studio tasks"],["shop","Photography store"],["insights","Insights"]);
Object.assign(icons,{tasks:icons.projects,shop:icons.marketplace,insights:icons.reports});
const legacyOverview=views.overview;
const taskList=()=>[...(state.studio.tasks||[])].sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date));
const taskRows=tasks=>tasks.map(t=>cardRow(t.title,[t.client,t.done?"Completed":t.date<today()?"Overdue":"Due",dateStr(t.date)].filter(Boolean).join(" · "),button(t.done?"Reopen":"Complete","toggleTask",t.id)+button("Edit","editTask",t.id)+button("Remove","dropTask",t.id,"ghost small"))).join("")||empty("No tasks here.");
views.tasks=()=>heading("Studio tasks","Track edits, client follow-ups and deliveries by due date.",button("New task","editTask","","primary"))+
 '<div class="filterRow"><input type="search" aria-label="Search tasks" placeholder="Search tasks or clients" id="findTasks"><select aria-label="Task status" id="taskStatus"><option>Open</option><option>Overdue</option><option>Completed</option><option>All</option></select></div><section id="taskList"></section>';
acts.editTask=id=>{
 const t=taskList().find(t=>t.id===id);
 form(t?"Edit task":"New task",field("title","Task","text",t?.title||"",req)+field("client","Client or project","text",t?.client||"")+field("date","Due date","date",t?.date||today(),req),v=>{
  if(!v.title.trim()||v.title.length>140||v.client.length>100)throw Error("Enter a task up to 140 characters and a client up to 100.");
  if(t)Object.assign(t,v);else (state.studio.tasks??=[]).push({...v,id:crypto.randomUUID(),done:false});
 });
};
acts.toggleTask=async id=>{const t=taskList().find(t=>t.id===id);if(t){t.done=!t.done;await save(t.done?"Task completed.":"Task reopened.");render()}};
acts.dropTask=async id=>{if(confirm("Delete this task?")){state.studio.tasks=taskList().filter(t=>t.id!==id);await save("Task deleted.");render()}};
acts.manageDelivery=()=>{close();go("galleries")};
views.overview=()=>{
 if(role!=="creator")return legacyOverview();
 const tasks=taskList().filter(t=>!t.done),upcoming=state.bookings.filter(b=>ownerBooking(b)&&b.status!=="Cancelled"&&b.date>=today()).sort((a,b)=>sessionTime(a)-sessionTime(b));
 const jobs=deliveryQueue().filter(j=>!state.studio.handled?.includes(j.key));
 const photo=state.portfolio.find(p=>p.published&&safePicture(p));
 return '<section class="studioHero">'+(photo?'<img src="'+esc(photo.image)+'" alt="">':'<div class="lensArt"></div>')+
 '<div><div class="eyebrow">'+esc(dateStr(today()))+' · '+(user?"Studio":"Demo")+'</div><h1>'+esc(state.studio.name)+'</h1><div class="actions">'+button("New booking","newBooking","","primary")+button("Client galleries","go","galleries")+button("View portfolio","go","portfolio")+'</div></div></section>'+
 '<div class="grid stats">'+metric("Upcoming sessions",upcoming.length,"From today","calendar")+metric("Open tasks",tasks.length,tasks.filter(t=>t.date<today()).length+" overdue","tasks")+metric("Email drafts",jobs.length,"Awaiting review","outbox")+metric("Invoice balance",ec(state.invoices.reduce((s,i)=>s+cents(balance(i)),0)),"Outstanding","finances")+'</div>'+
 '<div class="grid two"><section><div class="section-head"><h2>Next sessions</h2>'+button("Calendar","go","calendar")+'</div>'+
 (upcoming.slice(0,3).map(b=>cardRow(b.client,b.service+" · "+dateStr(b.date)+" "+(b.start||""),pill(b.status))).join("")||empty("No upcoming sessions."))+
 '</section><section><div class="section-head"><h2>Priority tasks</h2>'+button("New task","editTask")+'</div>'+taskRows(tasks.slice(0,3))+'</section></div>'+
 '<div class="shopBanner"><div><div class="eyebrow">Studio desk</div><h2>Sales & delivery</h2></div><div class="actions">'+button("Store","go","shop")+button("Insights","go","insights")+button("Delivery centre","go","outbox")+button("Install app","installStudio")+'</div></div>';
};
views.insights=()=>heading("Insights","Amounts in EC dollars · Grenada time",'<select id="period" aria-label="Reporting period"><option value="30">Last 30 days</option><option value="7">Last 7 days</option><option value="90">Last 90 days</option><option value="0">All dates</option></select>')+
 '<section id="cashReport" aria-live="polite">Loading…</section><div class="section-head"><h2>Gallery activity</h2>'+button("Load activity","loadActivity")+'</div><p>Includes the last 30 private link opens and 100 download events per tracked client link. Prepared files may not have been saved to the device.</p><div id="galleryStats"></div>';
function periodStart(){const n=Number($("#period").value);return n?studioDate(Date.now()-(n-1)*DAY_MS):""}
const recordDay=v=>v?.length===10?v:v&&Number.isFinite(Date.parse(v))?studioDate(Date.parse(v)):"";
function cashReport(orders,warning){
 const from=periodStart(),within=v=>v&&v>=from&&v<=today(),clients=new Map(),months=new Map();
 let sales=0,refunds=0,invoices=0,unknown=0;
 function client(name){
  const k=(name||"Unknown").trim().toLowerCase();
  if(!clients.has(k))clients.set(k,{name,count:0,paid:0,due:0});
  return clients.get(k);
 }
 function entry(date,n,name,kind){
  const d=recordDay(date);
  if(!d){unknown++;return}
  if(!within(d))return;
  if(kind==="invoice")invoices+=n;else if(n<0)refunds-=n;else sales+=n;
  const m=d.slice(0,7);months.set(m,(months.get(m)||0)+n);
  client(name).paid+=n;
 }
 for(const i of state.invoices){
  if(i.status==="Void")continue;
  if(balance(i))client(i.client).due+=cents(balance(i));
  if(i.payments?.length)for(const p of i.payments)entry(p.date,cents(p.amount),i.client,"invoice");
  else if(collected(i))entry(i.paidDate||i.date,cents(collected(i)),i.client,"invoice");
 }
 for(const o of orders){
  if(o.paidAt)entry(o.paidAt,o.total,o.client,"sale");
  if(o.refundedAt)entry(o.refundedAt,-o.total,o.client,"sale");
 }
 for(const b of state.bookings.filter(ownerBooking))if(b.status!=="Cancelled"&&within(b.date))client(b.client).count++;
 const max=Math.max(1,...Array.from(months.values(),Math.abs));
 $("#cashReport").innerHTML=(warning?'<p role="alert">'+esc(warning)+'</p>':"")+'<div class="grid stats">'+
 metric("Net receipts",ec(invoices+sales-refunds),"After refunds","finances")+metric("Invoices",ec(invoices),"Payments recorded","reports")+metric("Store sales",ec(sales),"Before refunds","shop")+metric("Store refunds",ec(refunds),"Returned","shop")+'</div>'+
 '<section class="card"><h2>Monthly net receipts</h2>'+([...months].sort().map(([m,v])=>'<div class="reportBar"><span>'+esc(m)+'</span><div><i style="width:'+Math.abs(v)/max*100+'%"></i></div><strong>'+ec(v)+'</strong></div>').join("")||empty("No dated receipts for this period."))+
 '<p>Older payments use the invoice date if available. Undated entries omitted · '+unknown+'. Keep store sales separate from invoice records to avoid counting them twice.</p></section>'+
 '<h2>Client activity</h2><p>Grouped by name. Sessions use the booking date. Invoice balances include all dates.</p>'+
 ([...clients.values()].sort((a,b)=>b.paid-a.paid).map(c=>cardRow(c.name,c.count+" sessions · "+ec(c.paid)+" net receipts · "+ec(c.due)+" outstanding",c.count>1?pill("Repeat"):"")).join("")||empty("No activity."));
}
acts.loadActivity=async()=>{
 const el=$("#galleryStats"),from=periodStart(),queue=eachDelivery().filter(({s})=>s.reviewHash&&!s.team);
 let failed=0,rows=[];
 el.textContent="Loading…";
 async function read(){
  while(queue.length&&el.isConnected){
   const {g,s}=queue.shift();
   try{
    const {log,thread}=await service("studioReview",{id:s.route});
    const opens=(log?.times||[]).filter(t=>recordDay(t)>=from).length;
    const files=(log?.downloads||[]).filter(x=>recordDay(x.at)>=from).reduce((n,x)=>n+x.count,0);
    rows.push(cardRow(g.title,s.recipient+" · "+opens+" opens · "+files+" files prepared · "+(thread?.picks?.length||0)+" current favourites",button("Activity","readReview",s.route)));
   }catch{failed++}
  }
 }
 await Promise.all([read(),read(),read()]);
 el.innerHTML=(failed?"Unavailable links · "+failed:"")+(rows.join("")||(failed?"":empty("No tracked links.")));
};
function mountWorkspace(){
 document.querySelector(".studioDock")?.remove();
 if(role!=="creator")return;
 if(page==="overview"&&user){
  $("#content").insertAdjacentHTML("beforeend",'<div class="actions"><button id="clientLink">Open a client gallery</button><a href="?requests=mine">Client galleries, bookings &amp; purchases →</a></div>');
  $("#clientLink").onclick=()=>{
   modal("Open a client gallery",'<section class="clientEntry" style="display:block;padding:8px"><p>Use the account your studio invited. Opening a gallery leaves the workspace.</p>'+invitationForm()+'</section>');
   bindInvitation();
  };
 }
 if(page==="shop"&&user)paintOrders($("#saleList"));
 if(page==="insights"){
  const el=$("#period");
  const show=(orders,warning)=>{
   if(!el.isConnected)return;
   el.onchange=()=>{ $("#galleryStats").replaceWith($("#galleryStats").cloneNode(false));cashReport(orders,warning)};
   cashReport(orders,warning);
  };
  if(user)orderRecords().then(o=>show(o,"")).catch(()=>show([],"Store unavailable. Only invoices are shown."));
  else show([],"Demo workspace · sample invoices only.");
 }
 if(page==="tasks"){
  const paint=()=>{const f=$("#taskStatus").value,q=$("#findTasks").value.toLowerCase();
   $("#taskList").innerHTML=taskRows(taskList().filter(t=>(t.title+" "+t.client).toLowerCase().includes(q)&&(f==="All"||(f==="Completed"?t.done:!t.done&&(f==="Open"||t.date<today())))))};
  $("#findTasks").oninput=$("#taskStatus").onchange=paint;paint();
 }
 $(".main").insertAdjacentHTML("beforeend",'<nav class="studioDock" aria-label="Quick links">'+[["overview","Home"],["galleries","Galleries"],["shop","Store"],["insights","Insights"]].map(([id,title])=>'<button data-act="go" data-id="'+id+'" class="'+(id===page?"current":"")+'">'+icon(id)+title+'</button>').join("")+'</nav>');
 $("#nav").insertAdjacentHTML("afterbegin",'<input type="search" aria-label="Find a studio tool" placeholder="Find a tool…" id="toolFilter">');
 $("#toolFilter").oninput=e=>{for(const b of document.querySelectorAll("#nav button"))b.hidden=!b.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())};
}
let installEvent;
window.addEventListener("beforeinstallprompt",e=>{if(!document.querySelector("#studioManifest"))return;e.preventDefault();installEvent=e});
acts.installStudio=async()=>{
 if(installEvent){await installEvent.prompt();installEvent=null;return}
 modal("Install SolvaFrame","<p>On Android, open the browser menu and select Install app or Add to Home screen. On iPhone, use Safari’s Share menu and Add to Home Screen. On desktop, use the install icon in your browser if available.</p><p>Sign-in, editing and client files require a connection.</p>");
};
if(!portfolioSlug&&!requestsOnly&&!location.hash&&!location.search){
 document.head.insertAdjacentHTML("beforeend",'<link rel="manifest" id="studioManifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-192.png">');
 navigator.serviceWorker?.register("./sw.js").catch(()=>{});
}

// Only the public entry screen accepts pasted links. Keep secrets in the fragment.
function galleryDestination(value){
  const url=new URL(value.trim());
  const trusted=url.origin===location.origin&&url.pathname===location.pathname||
    url.origin==="https://solvaframe.appwrite.network"&&url.pathname==="/"||
    url.origin==="https://solvaton473.github.io"&&url.pathname==="/SolvaFrame/";
  if(!trusted||url.username||url.password||!/^#(?:recipient|share|gallery)=[a-f0-9-]{36}\.[a-f0-9]{64}(?:\/[a-z0-9-]{1,48})?$/.test(url.hash))throw Error();
  return home+"?v=2.0.6"+url.hash;
}
function studioWelcome(){
  if(user||invite||$("#welcomeStudio"))return;
  const shell=$(".shell");
  shell.hidden=true;
  const welcome=document.createElement("main");welcome.id="welcomeStudio";
  shell.before(welcome);
  welcome.innerHTML=`
    <div class="welcomeBar"><div><img src="mark.webp" alt="" width="52" height="42">Solva<span>Frame</span></div>
    <a href="?studio=galleries" class="studioShortcut">Client galleries →</a></div>
    <section class="welcomeFeature"><div><div class="eyebrow">For photographers &amp; filmmakers</div>
    <h1>From first booking to final gallery.</h1>
    <p>Quote a session, review favourites with your clients and deliver the finished work through private galleries.</p>
    <button class="primary" id="enterStudio">Sign in or create a studio</button>
    <small>Use Google or an email code.</small></div>
    <img src="studio-session.webp" alt="A photographer framing a couple on a Caribbean beach" width="1672" height="941"></section>
    <section class="clientEntry"><div><div class="eyebrow">For clients</div><h2>Open your gallery</h2>
    <p>Follow the private link from your studio or paste it here. Use the email address your studio invited.</p>
    <a href="?requests=mine">Client galleries, bookings &amp; purchases →</a></div>
${invitationForm()}</section>`;
  $("#enterStudio").onclick=login;
  if(studioGalleries)$("#enterStudio").textContent="Sign in to manage galleries";
  if(studioCalendar)$("#enterStudio").textContent="Sign in to your calendar";
  bindInvitation();
}
function invitationForm(){
 return `    <form id="openInvitation" autocomplete="off"><label for="privateURL">Private gallery link</label>
    <div><input type="url" autocomplete="off" spellcheck="false" id="privateURL" placeholder="https://solvaframe.appwrite.network/…" required><button type="submit">Open gallery</button></div>
    <small role="alert"></small></form>`;
}
function bindInvitation(){
  $("#openInvitation").onsubmit=e=>{
    e.preventDefault();
    if(dirty||writing){$("#openInvitation [role=alert]").textContent="Wait for the studio to finish syncing.";return}
    try{
      const url=galleryDestination($("#privateURL").value);
      $("#privateURL").value="";
      if(location.href.split("#")[0]===url.split("#")[0]){history.replaceState(null,"",url);location.reload()}
      else location.assign(url);
    }catch{
      $("#openInvitation [role=alert]").textContent="Paste the complete SolvaFrame gallery link, including everything after the # symbol.";
    }
  };
}
