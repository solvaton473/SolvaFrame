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
acts.toggleTask=async id=>{const t=taskList().find(t=>t.id===id);if(t){t.done=!t.done;await save();render()}};
acts.dropTask=async id=>{if(confirm("Delete this task?")){state.studio.tasks=taskList().filter(t=>t.id!==id);await save();render()}};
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
 if(page==="shop"&&user)paintOrders($("#saleList"));
 if(page==="insights"){
  const el=$("#period");
  const show=(orders,warning)=>{
   if(!el.isConnected)return;
   el.onchange=()=>{ $("#galleryStats").replaceWith($("#galleryStats").cloneNode(false));cashReport(orders,warning)};
   el.onchange();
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
