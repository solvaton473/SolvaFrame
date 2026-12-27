// Only explicitly selected drafts cross origins. The full workspace never leaves SolvaFrame.
const SOLVAMAIL_ORIGIN = "https://solvamail.appwrite.network";
function eligibleSolvaMailGallery(s) {
  return !!(s?.active && s.registered && s.recipient && s.route && s.seed &&
    !s.team && !s.cleanup && !expiredLink(s));
}
function openSolvaMailGallery(g,s,draft) {
  if (!eligibleSolvaMailGallery(s)) throw Error("Check that this gallery link is active.");
  const expiring=s.until&&s.until-Date.now()<=3*DAY_MS;
  reviewSolvaMail([{key:(expiring?"expiry-":"ready-")+s.route,client:g.client,
    title:draft.subject,to:s.recipient,body:draft.body,s,g,composed:true}]);
}
acts.solvaMailDrafts=()=>{
  const handled=new Set(state.studio.handled||[]);
  reviewSolvaMail(deliveryQueue().filter(j=>!handled.has(j.key)&&(!j.s||eligibleSolvaMailGallery(j.s))));
};
function solvaMailPreview(job) {
  const trigger=({confirmed:"booking.confirmed",booking:"booking.reminder",invoice:"invoice.due",
    ready:"gallery.ready",expiry:"gallery.expiring"})[job.key.split("-")[0]];
  const email=oneAddress(job.to||clientFor(job.client)?.email||"");
  const name=String(job.client||"").trim().slice(0,100);
  const subject=String(job.title).replace(/[\x00-\x1f\x7f]/g," ").trim().slice(0,140);
  const body=job.composed?job.body:job.s?emailText(job.g,job.s,job.body):
    ["Hello "+name+",",job.body,studioSignature()].join("\n\n");
  if (!trigger||!subject||!body||body.length>8000) throw Error("Review the subject and message length.");
  if (job.s?.code && (subject+"\n"+body).toLowerCase().includes(job.s.code.toLowerCase()))
    throw Error("Remove the payment unlock code from the message.");
  return {trigger,email,name,subject,body};
}
function reviewSolvaMail(jobs) {
  if (!user?.emailVerification || role!=="creator") return toast("Sign in as a verified creator.");
  if (dirty||writing) return toast("Finish saving your studio first.");
  const owner=user.$id, snapshot=revision;
  const rowsOfMail=jobs.map((job,index)=>{
    try { return {job,index,item:solvaMailPreview(job)} }
    catch(err) { return {job,index,error:err.message} }
  });
  modal("Review SolvaMail drafts",
    '<section id="mailTransfer"><p>Choose up to 25 drafts. Each includes the recipient and message shown below. Gallery drafts contain private links. Keep passwords and unlock codes separate.</p>'+
    '<div class="mailChoices">'+(rowsOfMail.length?rowsOfMail.map(({job,item,index,error})=>
      '<section><label><input type="checkbox" value="'+index+'" '+(error?'disabled':'')+'><span><strong>'+esc(job.title)+'</strong><small>'+
      esc(job.client+" · "+(item?.email||error))+'</small></span></label>'+
      (item?'<details><summary>Preview message</summary><p>'+esc(item.body)+'</p></details>':'<small>Update the client or draft in SolvaFrame first.</small>')+'</section>').join(""):
      '<p>No eligible drafts. Check upcoming sessions, invoices and active private invitations.</p>')+'</div>'+
    '<p role="status" id="bridgeState"></p><div class="actions"><button class="primary" id="mailOpen">Open in SolvaMail</button>'+
    '<button id="mailExport">Download private JSON</button><button id="mailCancel" hidden>Cancel transfer</button></div>'+
    '<p class="muted">If the new tab is blocked, import a private JSON file in SolvaMail. Keep the file secure and delete it after import. Nothing is sent or marked handled here.</p></section>');
  const panel=$("#mailTransfer"),dialog=$("#modal"),status=$("#bridgeState");
  const launch=$("#mailOpen"),file=$("#mailExport"),cancel=$("#mailCancel");
  const checks=[...panel.querySelectorAll("input:not(:disabled)")];
  const selected=()=>checks.filter(c=>c.checked).map(c=>rowsOfMail[Number(c.value)]);
  let stop;
  function refresh(message) {
    const n=selected().length;
    launch.disabled=file.disabled=!!stop||!n||n>25;
    checks.forEach(c=>c.disabled=!!stop);
    cancel.hidden=!stop;
    status.textContent=message||n+" selected"+(n>25?" · Select at most 25 drafts.":"");
  }
  refresh();
  panel.onchange=()=>refresh();
  cancel.onclick=()=>stop?.("Transfer stopped. Check SolvaMail before trying again.");
  function start(asFile) {
    if (stop||!panel.isConnected||!dialog.open) return;
    const picked=selected();
    if (!picked.length||picked.length>25) return;
    if (asFile&&!confirm("Save these private client drafts to this device? Only import them into your own SolvaMail workspace.")) return;
    const child=asFile?null:window.open(SOLVAMAIL_ORIGIN+"/?import=solvaframe","_blank");
    if (!asFile&&!child) return refresh("New tab blocked. Allow pop-ups or download a private file.");
    let posted=false,checking=false;
    const current=()=>stop===finish&&panel.isConnected&&dialog.open;
    function finish(message) {
      if (stop!==finish)return;
      stop=null;
      clearInterval(timer);window.removeEventListener("message",receive);
      window.removeEventListener("pagehide",cancelled);dialog.removeEventListener("close",cancelled);
      refresh(message);
    }
    function cancelled(){finish("Transfer cancelled.")}
    const expires=Date.now()+120000;
    const timer=setInterval(()=>{
      if (!current()) return cancelled();
      if (child?.closed||Date.now()>=expires) finish(posted?
        "No receipt. Check SolvaMail before trying again.":"Connection ended. Try again or download the private file.");
    },500);
    stop=finish;
    dialog.addEventListener("close",cancelled);
    window.addEventListener("pagehide",cancelled);
    function receive(event) {
      if (!current()||event.origin!==SOLVAMAIL_ORIGIN||event.source!==child) return;
      if (event.data?.type==="solvamail.ready"&&!checking&&!posted) transfer();
      if (event.data?.type==="solvamail.received"&&posted)
        finish("Drafts opened for review in SolvaMail. Nothing was sent.");
    }
    async function transfer(){
      checking=true;
      refresh("Checking this studio session…");
      try {
        const [account,record]=await Promise.all([api("/account"),api(rows+"/"+owner)]);
        if (account.$id!==owner||!account.emailVerification||record.$updatedAt!==snapshot)
          throw Error("Reload your studio and review the latest drafts.");
        const items=await Promise.all(picked.map(async ({job,item})=>{
          const id=await partDigest(new Blob([JSON.stringify([owner,job.key,item.email])]));
          return {id,...item};
        }));
        if(!current())return;
        if (user?.$id!==owner||role!=="creator"||dirty||writing||revision!==snapshot||
          picked.some(({job})=>job.s&&(!eligibleSolvaMailGallery(job.s)||!linksOf(job.g).includes(job.s))))
          throw Error("Your studio changed. Review the drafts again.");
        const payload={type:"solvaframe.drafts",items};
        if(asFile){
          download("SolvaFrame-private-drafts.json",new Blob([JSON.stringify(payload)],{type:"application/json"}));
          finish("Private file prepared. Nothing was sent.");
        }else{
          child.postMessage(payload,SOLVAMAIL_ORIGIN);
          posted=true;refresh("Waiting for SolvaMail to confirm receipt…");
        }
      }catch(err){finish("Transfer paused. "+err.message)}
    }
    if(asFile)transfer();
    else {
      refresh("Waiting for SolvaMail. Keep this window open while signing in.");
      window.addEventListener("message",receive);
    }
  }
  launch.onclick=()=>start(false);
  file.onclick=()=>start(true);
}
