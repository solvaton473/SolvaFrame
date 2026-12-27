// Studio delivery, brand and account controls. No messages are sent on a timer.
const linkMusic=new WeakMap();
const DAY_MS=86400000;
function deliveryPrefs(){return state.studio.deliveryPrefs || {}}
function studioExpiry(){
  const days=Number(deliveryPrefs().days);
  if(!days)return "";
  const d=new Date(Date.now()+DAY_MS*days);
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function expiryDefaults(){
  const days=deliveryPrefs().days;
  return options("days","Default expiry for new links (days)",days?String(days):"No expiration",["No expiration","1","3","7","14","30","60","90"]);
}
function cardRow(title,detail,actions=""){
  return '<div class="card v9-row"><div><strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p></div><div class="actions">'+actions+'</div></div>';
}
function eachDelivery(){
  return state.galleries.flatMap(g=>linksOf(g).filter(s=>s.registered&&!s.cleanup&&s.recipient).map(s=>({g,s})));
}
navs.creator.push(["brandkit","Studio branding"],["outbox","Delivery centre"],["security","Security centre"]);
icons.brandkit=icons.portfolio;icons.outbox=icons.clients;icons.security=icons.settings;
views.brandkit=()=>{
  const prefs=deliveryPrefs();
  return heading("Studio branding","Customize your client-facing galleries, proofs and emails.",button("Edit branding","editBrand","","primary"))+
  '<div class="card brandSample">'+(safePicture(prefs)?'<img alt="" src="'+esc(prefs.image)+'">':"")+'<div><small>STUDIO IDENTITY</small><h2>'+esc(state.studio.name)+'</h2><p>'+esc(prefs.signature||"Thank you, "+state.studio.name)+'</p></div></div>'+
  cardRow("Photo proofs",(state.studio.watermark||"SOLVAFRAME")+" · "+(prefs.place||"Tiled")+" · "+(prefs.opacity||80)+"% opacity")+
  cardRow("Private delivery",(prefs.days?"New links expire after "+prefs.days+" days by default.":"New links have no expiration by default.")+" You can change this when sharing.")+
  cardRow("Custom domain",brandedOrigin()!==home?"Connected · "+brandedOrigin():prefs.domain?"Pending setup · "+prefs.domain+" · The current address stays active until DNS, HTTPS and sign-in are configured.":"Save your preferred hostname for setup. Only verified domains can be used in links.")+
  '<p class="muted">New snapshots use the saved brand. Republish the portfolio for public changes. Existing deliveries keep their original files.</p>';
};
acts.editBrand=()=>{
  const d=deliveryPrefs();
  modal("Studio branding",'<form id="brandEdit"><div class="field"><label>Studio logo · JPEG, PNG or WebP<input type="file" accept="image/jpeg,image/png,image/webp" id="studioLogo"></label></div>'+
  '<label><input type="checkbox" name="clearLogo"> Remove existing logo</label>'+
  field("domain","Preferred hostname","text",d.domain||"")+
  field("signature","Email sign-off","textarea",d.signature||"Thank you,\n"+state.studio.name)+
  field("intro","Gallery invitation greeting","textarea",d.intro||"")+
  '<div class="form-grid">'+field("mark","Watermark text","text",state.studio.watermark||state.studio.name.slice(0,24),req)+
  options("place","Placement",d.place||"Tiled",["Tiled","Centre","Lower right","Lower left"])+
  options("opacity","Opacity (%)",String(d.opacity||80),["35","50","65","80","100"])+
  options("scale","Size",d.scale||"Medium",["Small","Medium","Large"])+
  expiryDefaults()+
  options("lead","Booking reminder (days before)",String(d.lead||2),["1","2","3","7"])+'</div>'+
  '<label><input type="checkbox" name="white" '+(d.white?"checked":"")+'> Use studio branding instead of SolvaFrame on delivered galleries and published portfolio</label>'+
  '<p role="status"></p><button class="primary">Save branding</button></form>');
  const form=$("#brandEdit");form.elements.mark.maxLength=24;
  form.onsubmit=async e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(form)),file=$("#studioLogo").files[0];
    const btn=form.querySelector("button");btn.disabled=true;
    try{
      const domain=v.domain.trim().toLowerCase();
      if(domain&&!/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain))throw Error("Enter a hostname without a path or protocol.");
      if(!v.mark.trim()||v.mark.length>24)throw Error("Use a watermark of 1–24 characters.");
      let image=v.clearLogo?"":d.image;
      if(file){
        if(file.size>8000000||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Choose a supported logo under 8 MB.");
        const bitmap=await createImageBitmap(file),c=document.createElement("canvas"),scale=Math.min(1,360/Math.max(bitmap.width,bitmap.height));
        c.width=Math.max(1,bitmap.width*scale);c.height=Math.max(1,bitmap.height*scale);
        c.getContext("2d").drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
        image=c.toDataURL("image/webp",.88);
      }
      state.studio.watermark=v.mark.trim();
      state.studio.deliveryPrefs={domain,image,white:!!v.white,place:v.place,opacity:+v.opacity,scale:v.scale,days:Number(v.days)||0,lead:+v.lead,signature:v.signature.trim().slice(0,500),intro:v.intro.trim().slice(0,500)};
      await save("Branding saved.");close();render();
    }catch(err){form.querySelector("[role=status]").textContent=err.message}
    finally{btn.disabled=false}
  };
};
function publicIdentity(){
  const d=deliveryPrefs();
  return d.white||safePicture(d)?{white:!!d.white,image:safePicture(d)}:undefined;
}
// Only deployment-approved origins may receive a private URL fragment.
function brandedOrigin(){
  const domain=deliveryPrefs().domain;
  return domain && user && studioHosts[domain]?.owner===user.$id?"https://"+domain+"/":home;
}
function studioSignature(){return deliveryPrefs().signature||"Thank you,\n"+state.studio.name}
function deliveryQueue(){
  const now=Date.now(),out=[];
  for(const b of state.bookings.filter(ownerBooking)){
    const left=sessionTime(b)-now;
    if(b.status!=="Confirmed"||!b.start||!(left>=0))continue;
    if(b.end)out.push({key:"confirmed-"+b.id+"-"+b.date+b.start+b.end,title:"Booking confirmed · "+b.service,client:b.client,
      body:"Your "+b.service+" booking is confirmed for "+b.date+" from "+b.start+" to "+b.end+" (Grenada time). Please reply if you need to reschedule.",to:b.email||b.clientEmail});
    if(left<=(deliveryPrefs().lead||2)*DAY_MS)
      out.push({key:"booking-"+b.id+"-"+b.date+b.start,title:"Appointment reminder",client:b.client,body:"Your "+b.service+" session is confirmed for "+b.date+" at "+b.start+" AST.",to:b.email||b.clientEmail});
  }
  for(const i of state.invoices){
    const due=state.documents.find(x=>x.id===i.id)?.due;
    if(balance(i)>0&&(!due||due<=studioDate(now+3*DAY_MS)))
      out.push({key:"invoice-"+i.id+"-"+balance(i),title:"Payment reminder · "+i.number,client:i.client,body:"The outstanding balance on invoice "+i.number+" is "+money(balance(i))+(due?" with a due date of "+due:"")+". Please contact the studio if you’ve already paid."});
  }
  for(const {s,g} of eachDelivery()){
    if(!s.active||s.team||expiredLink(s))continue;
    const expiry=s.until&&s.until-now<=3*DAY_MS;
    out.push({key:(expiry?"expiry-":"ready-")+s.route,title:(expiry?"Expiring soon · ":"Gallery ready · ")+g.title,client:g.client,to:s.recipient,g,s,body:expiry?"Please open your gallery before "+new Date(s.until).toUTCString()+".":""});
  }
  return out;
}
views.outbox=()=>{
  const done=state.studio.handled||[],jobs=deliveryQueue(),pending=jobs.filter(j=>!done.includes(j.key));
  return heading("Delivery centre","Review each draft before sending. Nothing is sent automatically.",button("Refresh","go","outbox"))+
    (user?.emailVerification?cardRow("SolvaMail","Choose private drafts to review in SolvaMail. Sending stays manual.",button("Choose drafts","solvaMailDrafts","","primary")):"")+
    '<h2>Ready for review · '+pending.length+'</h2>'+pending.map(j=>cardRow(j.title,j.client+" · "+(j.to||clientFor(j.client)?.email||"Add address during review"),button("Review email","openDraft",j.key,"primary")+button("Mark handled","handleDraft",j.key))).join("")+
    (pending.length?"":empty("No reminders due."))+
    '<details><summary>Handled drafts</summary>'+jobs.filter(j=>done.includes(j.key)).map(j=>cardRow(j.title,j.client,button("Reopen","handleDraft",j.key))).join("")+'</details>'+
    '<h2>Gallery responses</h2>'+eachDelivery().filter(({s})=>s.reviewHash).map(({g,s})=>cardRow(g.title,(s.team?"Photographer · ":"")+s.recipient+" · "+shareLabels[s.mode],button("Review activity","readReview",s.route))).join("");
};
acts.openDraft=key=>{
  const j=deliveryQueue().find(x=>x.key===key);if(!j)return;
  if(!user)return toast("Sign in to review client mail.");
  if(j.s){emailPanel(j.g,j.s);if(j.body){$("#f-mailNote").value=j.body;$("#emailGallery").oninput()}return}
  studioMail(j.client,j.title,j.body,j.to?{email:j.to}:clientFor(j.client));
};
acts.handleDraft=async key=>{
  const done=new Set(state.studio.handled||[]);
  if(done.has(key))done.delete(key);else done.add(key);
  state.studio.handled=[...done].slice(-500);await save();render();
};
views.security=()=>heading("Security centre","Review sign-ins, devices and private gallery access.",button("Refresh","go","security"))+
  '<section id="devicePanel" class="card"><h2>Signed-in devices</h2><p>'+(user?"Loading sessions…":"Sign in to review account activity.")+'</p></section>'+
  '<h2>Delivery access</h2>'+eachDelivery().map(({g,s})=>cardRow(g.title,s.recipient+" · "+(expiredLink(s)?"Expired":s.until?new Date(s.until).toLocaleString():"No expiry"),(s.reviewHash?button("Activity","readReview",s.route):"")+button("Manage","linkPanel",g.id))).join("");
async function devicePanel(){
  const el=$("#devicePanel");if(!el||!user)return;
  try{
    const result=await api("/account/sessions");
    el.innerHTML="<h2>Signed-in devices</h2>"+result.sessions.map(d=>cardRow([d.clientName,d.osName,d.deviceName].filter(Boolean).join(" · ")||"Browser", (d.current?"Current session · ":"")+new Date(d.$createdAt).toLocaleString(),d.current?"":button("Sign out","endSession",d.$id))).join("");
    const history=rememberSignins(result.sessions);
    el.insertAdjacentHTML("beforeend","<h2>Recent sign-ins</h2><p>Session start times observed in this browser, newest first.</p>"+history.map(time=>"<p>"+esc(new Date(time).toLocaleString())+"</p>").join(""));
  }catch(e){el.insertAdjacentHTML("beforeend","<p>Could not load all activity. Refresh to retry.</p>")}
}
acts.endSession=async id=>{
  if(!user||!confirm("Sign this device out of SolvaFrame?"))return;
  try{await api("/account/sessions/"+encodeURIComponent(id),"DELETE");await devicePanel();toast("Session ended.","success")}catch{toast("Could not end session. Refresh and retry.")}
};
function rememberSignins(sessions){
  const key="sf-signins-"+user.$id;
  const times=sessions.map(x=>x.$createdAt).filter(Boolean);
  try{
    const history=[...new Set([...times,...JSON.parse(localStorage.getItem(key)||"[]")])].sort().reverse().slice(0,20);
    localStorage.setItem(key,JSON.stringify(history));return history;
  }catch{return times}
}
async function loginNotice(){
  if(!user)return;
  try{
    const key="sf-last-session-"+user.$id,seen=localStorage.getItem(key);
    const list=await api("/account/sessions");
    rememberSignins(list.sessions);
    const newest=list.sessions.map(x=>x.$createdAt).sort().pop();
    if(!newest||newest<=seen||!$("#content"))return;
    $(".sessionNotice")?.remove();
    const item=document.createElement("button");item.className="sessionNotice";
    item.textContent="New sign-in · "+new Date(newest).toLocaleString()+" · Review devices";
    item.onclick=()=>{localStorage.setItem(key,newest);item.remove();go("security")};
    $("#content").before(item);
  }catch{}
}
setInterval(()=>{if(user&&serviceReady&&!invite&&!document.hidden&&$("#devicePanel, #content"))loginNotice()},120000);
function reviewText(t,names){
  if(!t)return '<p>No responses yet.</p>';
  const files=ids=>ids.map(i=>esc(names[i]||"File "+(i+1))).join(", ")||"None";
  return '<h3>'+esc(t.decision)+'</h3><p>Submitted favourites · '+files(t.picks)+'</p><p>Last approved · '+files(t.approved)+'</p>'+
    t.history.map(x=>'<div class="reviewLine"><strong>'+esc(x.action)+(x.photo===null?"":" · "+files([x.photo]))+'</strong><p>'+esc(x.text)+'</p><small>'+esc(new Date(x.at).toLocaleString())+'</small></div>').join("");
}
acts.readReview=async id=>{
  const target=eachDelivery().find(x=>x.s.route===id);if(!target)return;
  const {s,g}=target;
  modal("Gallery activity",'<section id="reviewLog">Loading…</section>');
  const area=$("#reviewLog");
  try{
    const {thread,log}=await service("studioReview",{id});
    const names=s.mediaIds.map(mid=>g.media.find(m=>m.id===mid)?.name);
    area.innerHTML="<h2>"+esc(g.title)+"</h2><p>"+esc(s.recipient)+"</p>"+reviewText(thread,names)+
      "<h3>Verified link requests</h3><p>Before password or payment checks. Most recent 30 requests.</p>"+
      (log?.times.map(x=>'<p>'+esc(new Date(x).toLocaleString())+'</p>').join("")||"No requests yet.");
  }catch{area.textContent="Activity unavailable. Check your connection and try again."}
};
function clientFeedback(guest,id,proof,list,picks,refresh){
  const details=document.createElement("details");details.className="clientFeedback";
  details.innerHTML='<summary>Comments &amp; selection approval</summary><form><label>Regarding<select name="photo"><option value="">Entire gallery</option></select></label><label>Message<textarea rows="3" name="note" maxlength="1200"></textarea></label><div class="actions">'+
    ["Comment","Save favourites","Approve selection","Request revisions"].map(x=>'<button type="submit" value="'+x+'">'+x+'</button>').join("")+
    '</div><p role="status">Sharing a response sends your current favourites and message to the studio.</p></form><div class="reviewHistory"></div>';
  guest.querySelector("#sfGrid").before(details);
  const form=details.querySelector("form"),status=form.querySelector("[role=status]"),history=details.querySelector(".reviewHistory");
  const names=list.map((m,i)=>String(i+1).padStart(3,"0")+" · "+m.name);
  names.forEach((name,i)=>form.elements.photo.add(new Option(name,String(i))));
  let revision=0;
  function paint(t){
    history.innerHTML=reviewText(t,names);
    if(t){
      const restore=document.createElement("button");restore.textContent="Load submitted favourites";
      restore.onclick=()=>{
        picks.clear();t.picks.filter(i=>list[i]).forEach(i=>picks.add(i));refresh();
        status.textContent="Loaded the submitted selection.";
      };
      history.prepend(restore);
    }
  }
  details.ontoggle=async()=>{
    if(!details.open||history.childNodes.length)return;
    const seq=revision;
    try{const r=await service("clientReview",{id,proof});if(seq===revision)paint(r.thread)}
    catch{status.textContent="History unavailable. Close and reopen to retry."}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const decision=e.submitter?.value||"Comment",note=form.elements.note.value.trim();
    if(!note&&["Comment","Request revisions"].includes(decision)){status.textContent="Add a message first.";return}
    if(decision==="Approve selection"&&(!picks.size||!confirm("Approve "+picks.size+" favourite(s) for the studio?"))){
      status.textContent="Select your favourites and confirm approval.";return
    }
    revision++;
    const controls=form.querySelectorAll("button");controls.forEach(b=>b.disabled=true);
    try{
      const photo=form.elements.photo.value;
      const r=await service("saveReview",{id,proof,decision,note,picks:[...picks],photo:photo===""?null:Number(photo)});
      paint(r.thread);form.reset();status.textContent="Sent to the studio.";toast(status.textContent,"success");
    }catch{status.textContent="Could not save. Check access and retry."}
    finally{controls.forEach(b=>b.disabled=false)}
  };
}
function bindRows(editor,preview){
  const rows=["firstrow","secondrow","thirdrow"].map(k=>editor.elements[k]);
  if(rows.some(x=>!x))return;
  let source;
  function move(i,j){
    const copy=rows.map(x=>x.value);
    copy.splice(j,0,copy.splice(i,1)[0]);
    if(copy[0]==="Skip")return;
    rows.forEach((el,k)=>el.value=copy[k]);preview();
  }
  rows.forEach((el,i)=>{
    const wrap=el.closest(".field");wrap.classList.add("moveRow");
    const grip=document.createElement("span");grip.draggable=true;grip.className="dragGrip";
    grip.textContent="⠿ Drag";wrap.prepend(grip);
    wrap.ondragstart=e=>{source=i;e.dataTransfer.setData("text/plain",String(i))};
    wrap.ondragover=e=>e.preventDefault();
    wrap.ondrop=e=>{e.preventDefault();if(source!==undefined)move(source,i)};
    wrap.ondragend=()=>source=undefined;
    const b=document.createElement("button");b.type="button";b.textContent=i?"↑ Earlier":"↓ Later";
    b.className="small";b.onclick=()=>move(i,i?i-1:1);wrap.append(b);
  });
}
function drawSections(host,album,groupFor){
  const grid=host.querySelector("#sfGrid");if(!grid||!album.sections)return;
  grid.querySelectorAll(".chapter").forEach(x=>x.remove());
  const seen=new Set();
  for(const card of grid.querySelectorAll("article:not([hidden])")){
    const n=groupFor(Number(card.dataset.file));
    if(n<0||seen.has(n))continue;
    seen.add(n);
    const entry=album.sections[n];
    if(!entry)continue;
    const header=document.createElement("header");header.className="chapter";
    header.innerHTML="<h2>"+esc(album.names[n])+"</h2><p>"+esc(entry)+"</p>";
    card.before(header);
  }
}
function setupSound(light,readTrack){
  const sound=new Audio();sound.loop=true;sound.volume=.35;
  const b=document.createElement("button");sound.onpause=()=>b.textContent="Music off";b.textContent="Music off";b.type="button";
  light.querySelector(".sf-strip").append(b);
  b.onclick=async()=>{
    if(!sound.paused){sound.pause();b.textContent="Music off";return}
    b.disabled=true;
    try{
      if(!sound.src)sound.src=URL.createObjectURL(new Blob([await readTrack()],{type:"audio/mpeg"}));
      if(light.open){await sound.play();b.textContent="Music on"}
    }catch{b.textContent="Retry music"}
    finally{b.disabled=false}
  };
  light.addEventListener("close",()=>{sound.pause();b.textContent="Music off"});
  return sound;
}

// Local photo checks never send a file or remove it from a collection.
async function checkPhotos(entries,trigger,notice){
  if(trigger.disabled)return;
  trigger.disabled=true;
  const known=new Map();let flagged=0,scanned=0;
  try{
    for(const {file,card} of [...entries]){
      if(!trigger.isConnected)return;
      if(!file.type.startsWith("image/")||!card.isConnected)continue;
      notice.textContent="Checking "+file.name;
      card.querySelector(".qualityFlag")?.remove();
      let warning="";
      try{
        const thumb=await resizePhoto(file,256,.9);
        const signature=await partDigest(thumb);
        if(known.has(signature))warning="Possible duplicate of "+known.get(signature);
        else{
          known.set(signature,file.name);
          const image=await createImageBitmap(thumb),c=document.createElement("canvas");
          c.width=image.width;c.height=image.height;
          const ctx=c.getContext("2d");ctx.drawImage(image,0,0);image.close();
          const pixels=ctx.getImageData(0,0,c.width,c.height).data;
          const y=i=>.299*pixels[i*4]+.587*pixels[i*4+1]+.114*pixels[i*4+2];
          let energy=0;
          for(let j=1;j<c.height-1;j++)for(let x=1;x<c.width-1;x++){
            const i=j*c.width+x;
            energy+=(4*y(i)-y(i-1)-y(i+1)-y(i-c.width)-y(i+c.width))**2;
          }
          if(energy/(c.width*c.height)<45)warning="Check sharpness · low detail";
        }
        scanned++;
      }catch{warning="Could not check this photo"}
      if(warning){
        const tag=document.createElement("small");tag.className="qualityFlag";tag.textContent=warning;
        card.append(tag);flagged++;
      }
    }
    notice.textContent=scanned+" photos checked · "+flagged+" to review. No files removed.";
  }finally{trigger.disabled=false}
}
function setupComparison(guest,list,load){
  const choices=list.map((m,i)=>({m,i})).filter(({m})=>m.type.startsWith("image/"));
  if(choices.length<2)return;
  const start=document.createElement("button");start.textContent="Compare photos";
  guest.querySelector(".sf-tools").append(start);
  start.onclick=()=>{
    const dialog=document.createElement("dialog");dialog.className="photoCompare";
    dialog.innerHTML='<div class="actions"><select aria-label="Before photo"></select><select aria-label="After photo"></select><button>Close</button></div><div><img alt="Before"><img alt="After"></div><input type="range" aria-label="Reveal after photo" min="0" max="100" value="50"><p role="status"></p>';
    document.body.append(dialog);dialog.showModal();
    const slider=dialog.querySelector("input"),images=dialog.querySelectorAll("img"),urls=[],versions=[0,0];
    (slider.oninput=()=>images[1].style.clipPath="inset(0 "+(100-slider.value)+"% 0 0)")();
    dialog.querySelectorAll("select").forEach((select,n)=>{
      for(const {i,m} of choices)select.add(new Option(m.name,String(i)));
      select.selectedIndex=n;
      (select.onchange=async()=>{
        const rev=++versions[n];images[n].removeAttribute("src");
        dialog.querySelector("p").textContent="";
        try{
          const photo=await load(list[Number(select.value)],true);
          if(!dialog.open||versions[n]!==rev)return;
          if(urls[n])URL.revokeObjectURL(urls[n]);
          images[n].src=urls[n]=URL.createObjectURL(photo);
        }catch{dialog.querySelector("p").textContent="This preview is unavailable."}
      })();
    });
    dialog.querySelector("button").onclick=()=>dialog.close();
    dialog.onclose=()=>{urls.forEach(u=>URL.revokeObjectURL(u));dialog.remove()};
  };
}
function archiveEligible(g){
  return !!g.archived||(!g.restored&&linksOf(g).length>0&&linksOf(g).every(s=>expiredLink(s)));
}
acts.archiveGallery=async id=>{
  const g=galleryGet(id);if(!g||role!=="creator")return;
  g.archived=!archiveEligible(g);g.restored=!g.archived;
  await save();render();
  if(!dirty)toast(g.archived?"Archived. Existing links keep their access settings.":"Restored to galleries. Expired links stay closed.","success");
};
acts.showArchive=()=>{
  modal("Archived galleries",'<p>Galleries whose links have all expired appear here automatically. Files stay in studio storage. Restoring does not reactivate a link.</p>'+
    (state.galleries.filter(archiveEligible).map(g=>cardRow(g.title,g.client,button("Restore","restoreGallery",g.id))).join("")||empty("No archived galleries.")));
};
acts.restoreGallery=id=>{close();acts.archiveGallery(id)};

// Only prepare a home-screen shortcut after the recipient requests one.
// The private fragment stays on the device. No gallery files are cached.
function offerGalleryShortcut(guest,id,title){
  const action=document.createElement("button");action.textContent="Save to phone";
  guest.querySelector(".sf-tools").append(action);
  action.onclick=async()=>{
    const tip=document.createElement("p");tip.setAttribute("role","status");
    action.replaceWith(tip);
    tip.textContent="On your personal device, choose Add to Home Screen from the browser menu or Share menu. The shortcut includes your private link. Internet access is required.";
    const manifest={name:String(title).slice(0,50),short_name:String(title).slice(0,20),start_url:location.href,id:home+"?galleryId="+id,display:"standalone",scope:home,theme_color:"#19191c",background_color:"#19191c"};
    try{
      const logo=new Image();logo.src="mark.webp";await logo.decode();
      manifest.icons=[192,512].map(size=>{
        const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
        const ctx=canvas.getContext("2d");ctx.fillStyle="#19191c";ctx.fillRect(0,0,size,size);ctx.drawImage(logo,0,size*.136,size,size*.728);
        return {src:canvas.toDataURL("image/png"),type:"image/png",sizes:size+"x"+size};
      });
      const node=document.createElement("link");node.rel="manifest";
      node.href=URL.createObjectURL(new Blob([JSON.stringify(manifest)],{type:"application/manifest+json"}));document.head.append(node);
    }catch{}
  };
}
