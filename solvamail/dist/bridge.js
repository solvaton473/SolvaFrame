// One foreground handoff from a verified SolvaFrame tab, or an explicit local import.
// Nothing here writes to browser storage, contacts a server or authorizes delivery.
(() => {
  "use strict";
  const sender="https://solvaframe.appwrite.network", receiver="https://solvamail.appwrite.network";
  const triggers=new Set(["booking.confirmed","booking.reminder","invoice.due","gallery.ready","gallery.expiring"]);
  const keys=["id","trigger","name","email","subject","body"];
  const opener=window.opener;
  let staged=[],listener,epoch=0,waiting=false;
  const exact=(obj,fields)=>obj&&typeof obj==="object"&&!Array.isArray(obj)&&
    Object.keys(obj).length===fields.length&&fields.every(k=>Object.hasOwn(obj,k));
  function validate(data){
    if(!exact(data,["type","items"])||data.type!=="solvaframe.drafts"||
       !Array.isArray(data.items)||!data.items.length||data.items.length>25)
      throw Error("Choose a SolvaFrame export with 1–25 drafts.");
    const ids=new Set(),result=[];
    for(const row of data.items){
      const error=()=>Error("Check draft "+(result.length+1)+" in SolvaFrame and export again.");
      if(!exact(row,keys)||keys.some(k=>typeof row[k]!=="string"))throw error();
      const {id,trigger,name,email,subject,body}=row;
      if(!/^[a-f0-9]{64}$/.test(id)||ids.has(id)||!triggers.has(trigger)||
         email.length>254||!(/^[a-zA-Z0-9_+.'%-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/).test(email)||email.includes("..")||
         name.length>100||subject.length>140||!subject.trim()||/[\x00-\x1f\x7f]/.test(name+subject+email)||
         body.length>8000||!body.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body))throw error();
      // Private invitations are full lines in the original plain-text draft.
      const links=body.split(/\r?\n/).filter(line=>line.includes("#recipient="));
      if(/#(?:share|gallery|portal)=/i.test(body)||
         links.length!==(trigger.startsWith("gallery.")?1:0)||
         links.some(line=>!/^https:\/\/solvaframe\.appwrite\.network\/(?:\?v=[0-9.]+)?#recipient=[a-f0-9-]{36}\.[a-f0-9]{64}(?:\/[a-z0-9-]{1,48})?$/.test(line)))throw error();
      ids.add(id);result.push({id,trigger,name,email,subject,body});
    }
    return result;
  }
  function detach(){
    waiting=false;window.removeEventListener("message",receive);
  }
  function clear(){
    epoch++;staged=[];detach();
  }
  function receive(event){
    if(!waiting||!event.isTrusted||event.source!==opener||event.origin!==sender||event.data?.type!=="solvaframe.drafts")return;
    let items;
    try { items=validate(event.data); } catch {return}
    detach();epoch++;staged=items;
    opener.postMessage({type:"solvamail.received"},sender);
    listener?.();
  }
  async function readFile(file){
    if(staged.length)throw Error("Finish reviewing or discard the pending drafts first.");
    if(!(file instanceof File)||file.size>1000000)throw Error("Choose a private SolvaFrame JSON file under 1 MB.");
    const start=epoch;
    let raw;
    try{raw=JSON.parse((await file.text()).replace(/^\uFEFF/,""))}
    catch{throw Error("Choose the original SolvaFrame JSON export.")}
    const items=validate(raw);
    if(start!==epoch)throw Error("The review changed. Check your pending drafts.");
    detach();epoch++;staged=items;
    listener?.();
  }
  window.FrameBridge=Object.freeze({
    onReady(fn){listener=fn;if(staged.length)listener?.()},
    pending(){return staged.map(item=>({...item}))},
    clear,readFile
  });
  window.addEventListener("pagehide",clear);
  if(opener&&window.top===window&&location.origin===receiver&&location.pathname==="/"&&
      location.search==="?import=solvaframe"&&!location.hash){
    waiting=true;
    window.addEventListener("message",receive);
    opener.postMessage({type:"solvamail.ready"},sender);
    setTimeout(detach,120000);
  }
})();
