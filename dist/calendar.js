// All studio times are in Grenada. Conversion to UTC happens only at export.
let scheduleView="month", scheduleFilter="All";
const timedSession=b=>b?.status==="Confirmed" && b.start && b.end && sessionTime(b,"end")>sessionTime(b);
function saveSession(b){
  if(!timedSession(b))return toast("Confirm the date and both times before adding this session.");
  const iso=ms=>new Date(ms).toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
  const google=new URL("https://calendar.google.com/calendar/render");
  google.search=new URLSearchParams({action:"TEMPLATE",text:b.service,dates:iso(sessionTime(b))+"/"+iso(sessionTime(b,"end")),ctz:"America/Grenada"});
  modal("Add to calendar",'<h3>'+esc(b.service)+'</h3><p>'+esc(dateStr(b.date)+" · "+b.start+"–"+b.end)+' · Grenada (UTC−4)</p>'+
    '<div class="actions"><a class="calLink" target="_blank" rel="noreferrer" href="'+esc(google.href)+'">Google Calendar ↗</a><button id="calFile">Apple Calendar / .ics</button></div>'+
    '<p class="muted">This saves a one-time copy with the service name and time. If the booking changes, update your copy. Skip this step if you already subscribe.</p>');
  $("#calFile").onclick=()=>{downloadSession(b);toast("Calendar file prepared. Open it to add the event.","success")};
}
views.calendar=()=>{
  const [y,m]=calMonth.split("-").map(Number),last=new Date(y,m,0).getDate();
  const month=new Date(y,m-1,1),monthName=month.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  const list=visibleBookings().filter(b=>b.status!=="Cancelled" && b.date?.startsWith(calMonth+"-"))
    .sort((a,b)=>(a.date+(a.start||"")).localeCompare(b.date+(b.start||"")));
  const rows=list.filter(b=>scheduleFilter==="All"||b.status===scheduleFilter);
  const appointments=bs=>bs.map(b=>'<article class="calItem"><div><strong>'+esc(b.start?b.start+" – "+b.end:"Time needed")+'</strong><small>'+esc(b.status)+'</small></div><div><b>'+esc(b.service)+'</b><small>'+esc(b.client)+'</small></div><div class="actions">'+
    (timedSession(b)?button("Add to calendar","saveSession",b.id,"small"):"")+button("Edit","editBooking",b.id,"small")+'</div></article>').join("");
  const day=date=>rows.filter(b=>b.date===date);
  const headingRow=heading("Calendar","Grenada time · AST (UTC−4)",(user?button("Link calendars","calendarLinks"):"")+button("＋ New booking","calendarNew","","primary"));
  const controls='<div class="calBar"><div class="actions"><button aria-label="Previous month" data-act="calPrev">‹</button><h2>'+esc(monthName)+'</h2><button aria-label="Next month" data-act="calNext">›</button>'+button("Today","calToday")+'</div><label class="calJump">Go to date <input id="calJump" type="date" min="1900-01-01" max="9999-12-31" value="'+calDay+'"></label>'+
    '<div class="actions">'+["month","agenda"].map(v=>'<button data-act="scheduleMode" data-id="'+v+'" aria-pressed="'+(v===scheduleView)+'">'+(v==="month"?"Month":"Agenda")+'</button>').join("")+
    '<select id="scheduleStatus" aria-label="Booking status">'+["All","Confirmed","Pending","Completed"].map(x=>'<option value="'+x+'" '+(x===scheduleFilter?"selected":"")+'>'+x+' · '+(x==="All"?list:list.filter(b=>b.status===x)).length+'</option>').join("")+'</select></div></div>';
  let body="";
  if(scheduleView==="month"){
    let cells=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(x=>'<div class="calLabel">'+x+'</div>').join("")+"<div></div>".repeat(month.getDay());
    for(let n=1;n<=last;n++){
      const date=calendarDate(y,m-1,n),bs=day(date);
      cells+='<button class="calDay" data-act="calendarDay" data-id="'+date+'" aria-pressed="'+(date===calDay)+'" '+(date===today()?'aria-current="date"':'')+' aria-label="'+esc(dateStr(date)+", "+bs.length+" sessions")+'"><b>'+n+'</b>'+
      bs.slice(0,2).map(b=>'<span class="calMark '+(b.status==="Confirmed"?"booked":b.status==="Pending"?"tentative":"")+'"><i></i><span>'+esc((b.start||"")+" "+b.service)+'</span></span>').join("")+(bs.length>2?'<small>+'+(bs.length-2)+'</small>':"")+'</button>';
    }
    body='<div class="calGrid">'+cells+'</div><div class="calLegend"><span class="booked">● Confirmed</span><span class="tentative">● Pending</span><span>● Completed</span></div><h3>'+dateStr(calDay)+'</h3>'+(appointments(day(calDay))||'<p class="muted">No matching sessions for this day.</p>');
  }else{
    body=[...new Set(rows.map(b=>b.date))].map(date=>'<h3>'+dateStr(date)+'</h3>'+appointments(day(date))).join("")||'<p class="muted">No matching sessions this month.</p>';
  }
  return headingRow+'<section class="card schedule">'+controls+body+'</section>';
};
acts.scheduleMode=id=>{scheduleView=id;render()};
document.addEventListener("change",e=>{if(e.target.id==="calJump"&&e.target.value&&e.target.validity.valid){scheduleView="month";calMonth=e.target.value.slice(0,7);acts.calendarDay(e.target.value)}
  if(e.target.id==="scheduleStatus"){scheduleFilter=e.target.value;render()}});
const scheduleProviders={google:"Google Calendar",apple:"Apple Calendar"};
acts.calendarLinks=()=>{
  if(!user||role!=="creator")return;
  modal("Link calendars",'<p>Follow confirmed sessions with start and end times. Changes appear when your calendar refreshes. Changes made outside SolvaFrame stay there.</p>'+
    '<p class="notice">Anyone with a private link can see busy times labelled “SolvaFrame session”. Names, services, prices and notes stay private. Create links only for your own calendars.</p>'+
    Object.entries(scheduleProviders).map(([key,name])=>{
      const active=!!db.calendarFeeds?.[key]?.hash;
      return '<section class="calProvider"><h3>'+name+'</h3><p>'+(active?"Private link issued · Replace it if you need a new copy.":"No link issued.")+'</p><div class="actions">'+
      button(active?"Replace link":"Create private link","issueCalendar",key,"primary")+
      (active?button("Disconnect","disconnectCalendar",key):"")+'</div></section>';
    }).join("")+'<p id="calNotice" role="status"></p><small>Disconnecting stops future updates. Remove the subscription in your calendar to clear saved events.</small>');
};
async function setCalendarLink(provider,remove){
  if(!user||role!=="creator"||!Object.hasOwn(scheduleProviders,provider)||activeStudio!=="studio")return;
  const msg=$("#calNotice"),name=scheduleProviders[provider];
  if(!msg)return;
  if(dirty||writing){msg.textContent="Finish saving your studio first.";return}
  if(db.calendarFeeds?.[provider]&&!confirm((remove?"Disconnect ":"Replace the link for ")+name+"? The previous link will stop working."))return;
  const before=db.calendarFeeds,buttons=[...$("#modal").querySelectorAll("button")],block=e=>e.preventDefault();
  buttons.forEach(b=>b.disabled=true);$("#modal").addEventListener("cancel",block);
  msg.textContent="Saving calendar settings…";
  const secret=randomHex(32);
  try{
    const hash=await partDigest(new Blob([secret]));
    const next={...before};
    if(remove)delete next[provider];else next[provider]={hash};
    if(Object.keys(next).length)db.calendarFeeds=next;else delete db.calendarFeeds;
    await save(null);
    if(dirty)throw Error();
  }catch{
    if(before)db.calendarFeeds=before;else delete db.calendarFeeds;
    msg.textContent="Could not confirm the change. Reload to check your link before retrying.";return;
  }finally{
    buttons.forEach(b=>b.disabled=false);$("#modal").removeEventListener("cancel",block);
  }
  if(remove){acts.calendarLinks();$("#calNotice").textContent=name+" disconnected.";toast(name+" disconnected.","success");render();return}
  const url=new URL("https://solvaframe-calendar.appwrite.network/feed");
  url.search=new URLSearchParams({s:user.$id,app:provider,key:secret});
  const apple=provider==="apple";
  modal(name,'<p>'+(apple?'Open Apple Calendar and confirm Subscribe. You can also paste the link into Add Calendar → Add Subscription Calendar.':'Copy the link. On a computer, open Google Calendar and choose Other calendars → + → From URL. Paste the link and select Add calendar.')+'</p>'+
    '<label for="feedAddress">Private subscription link · shown once</label><input id="feedAddress" readonly autocomplete="off"><div class="actions"><button id="copyFeed">Copy link</button>'+
    '<a class="calLink" id="launchCalendar" target="_blank" rel="noreferrer">Open '+name+' ↗</a></div><p id="copyResult" role="status"></p><small>Keep this link private. SolvaFrame cannot check whether you finished subscribing.</small>');
  const input=$("#feedAddress");input.value=url.href;
  $("#launchCalendar").href=apple?url.href.replace(/^https:/,"webcal:"):"https://calendar.google.com/calendar/u/0/r/settings/addbyurl";
  $("#copyFeed").onclick=async()=>{
    try{await navigator.clipboard.writeText(input.value);$("#copyResult").textContent="Copied.";toast("Private calendar link copied.","success")}
    catch{input.select();$("#copyResult").textContent="Select Copy on your device."}
  };
}
acts.issueCalendar=key=>setCalendarLink(key,false);
acts.disconnectCalendar=key=>setCalendarLink(key,true);
