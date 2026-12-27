// Limit decoding to one full-resolution source per upload, even on mobile.
const photoModes = {
  Original: [0,1,"Unchanged"],
  High: [4096,.94,"4,096 px · 94%"],
  Balanced: [2560,.87,"2,560 px · 87%"],
  Web: [1600,.80,"1,600 px · 80%"]
};
async function resizePhoto(file, edge, quality, mime="image/webp") {
  const image=await createImageBitmap(file,{imageOrientation:"from-image"});
  const canvas=document.createElement("canvas");
  try {
    const scale=Math.min(1,edge/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext("2d");
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
    if(!blob || !blob.size)throw Error("Cannot resize this photo. Try Original.");
    return blob;
  } finally { image.close();canvas.width=canvas.height=0; }
}
async function preparePhoto(file,mode) {
  if(mode==="Original"||file.type.startsWith("video/"))return file;
  await validateMedia(file);
  const [edge,q]=photoModes[mode];
  const blob=await resizePhoto(file,edge,q,file.type==="image/jpeg"?"image/jpeg":"image/webp");
  const extension={"image/jpeg":"jpg","image/webp":"webp","image/png":"png"}[blob.type];
  if(!extension)throw Error("Unsupported output. Try Original.");
  return new File([blob],file.name.replace(/\.[^.]+$/,"-"+mode.toLowerCase()+"."+extension),{type:blob.type});
}
function batchDialog(g,initial) {
  clearPreviews();
  modal("Upload media",`<section id="batchPanel">
    <div id="batchDrop"><strong>Drop files here or choose from your device</strong>
    <small>JPG, PNG, WebP, MP4 and WebM · 20 GB of source files per batch</small>
    <div class="actions"><button id="chooseFiles">Add files</button><button id="chooseFolder">Add folder</button></div>
    <input hidden type="file" multiple id="batchFiles" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm">
    <input hidden type="file" multiple webkitdirectory id="batchFolder"></div>
    <div id="batchStrip"></div>
    <fieldset><legend>Photo quality</legend><div class="qualityGrid">${Object.entries(photoModes).map(([name,[,,detail]])=>
      '<label><input type="radio" name="quality" value="'+name+'" '+(name==="Original"?"checked":"")+'>'+name+'<small>'+detail+'</small></label>').join("")}</div></fieldset>
    <p id="modeHint"></p><p id="budget" class="muted"></p><p id="capacityHint" role="status"></p>
    <div class="batchSummary"><strong id="selection"></strong><button id="clearBatch" class="small" hidden>Clear queue</button></div>
    <progress id="meter" max="1" value="0" aria-label="Batch progress"></progress>
    <p id="transfer" role="status"></p><div id="batchErrors"></div>
    <div class="actions"><button class="primary" id="startBatch" disabled>Upload</button><button id="pauseBatch" hidden>Pause</button><button id="returnBatch">Back to gallery</button></div>
    </section>`);
  const panel=$("#batchPanel"),input=$("#batchFiles"),folder=$("#batchFolder"),drop=$("#batchDrop"),
    label=$("#selection"),meter=$("#meter"),msg=$("#transfer"),start=$("#startBatch"),
    back=$("#returnBatch"),pause=$("#pauseBatch"),clear=$("#clearBatch"),cross=$("#close-modal"),
    settings=panel.querySelector("fieldset"),dialog=$("#modal"),strip=$("#batchStrip");
  let queue=[],busy=false,stop=false,paused=false,wake,done=0,sent=0,completedBytes=0,total=0,revision=0;
  const mode=()=>panel.querySelector(":checked").value;
  const budget=()=>$("#budget").textContent=user?
    byteLabel(Math.max(0,storageLimit()-shareUsage()))+" left in your studio plan. Cloud storage is shared.":
    "Demo only · Files stay in this browser.";
  const hint=()=>$("#modeHint").textContent=(mode()==="Original"?
    "Full resolution and metadata preserved.":
    "Only the resized copy is stored and available for download. Long edge capped, no upscaling. JPEG stays JPEG. PNG and WebP become still WebP where supported. Metadata is removed.")+" Videos stay unchanged.";
  // Source limits apply before encoding. Videos always count at their full size.
  function overBudget(){
    if(!user||!queue.length)return false;
    const bytes=queue.reduce((n,{file})=>n+(mode()==="Original"||file.type.startsWith("video/")?file.size:0),0);
    return bytes>Math.max(0,storageLimit()-shareUsage());
  }
  function checkSpace(){
    const blocked=overBudget();
    $("#capacityHint").textContent=blocked?
      (mode()==="Original"?"Original exceeds your remaining storage. Choose a smaller batch or resize photos with another quality setting.":"Videos alone exceed your remaining storage. Select fewer videos."):
      user&&queue.length&&mode()!=="Original"?"Stored size is checked after each photo is resized.":"";
    start.disabled=busy||!queue.length||total>BATCH_BYTES||blocked;
  }
  settings.onchange=()=>{hint();checkSpace()};hint();budget();
  $("#chooseFiles").onclick=()=>input.click();
  $("#chooseFolder").hidden=!("webkitdirectory" in folder);
  $("#chooseFolder").onclick=()=>folder.click();
  function lock(value){
    settings.disabled=input.disabled=folder.disabled=$("#chooseFiles").disabled=$("#chooseFolder").disabled=clear.disabled=value;
    drop.inert=value;
  }
  function refresh(){
    label.textContent=done+" saved · "+queue.length+" pending · "+byteLabel(total)+" selected";
    checkSpace();
    clear.hidden=!queue.length&&!done;
    meter.max=total||1;meter.value=completedBytes;
    start.textContent=done||queue.some(x=>x.error)?"Retry remaining":"Upload";
    const failures=queue.filter(x=>x.error);
    $("#batchErrors").innerHTML=failures.length?'<details open><summary>'+failures.length+' failed</summary>'+failures.map(x=>'<p>'+esc(x.file.name)+' — '+esc(x.error)+'</p>').join("")+'</details>':"";
  }
  async function thumbnails(){
    const token=++revision;
    strip.replaceChildren();
    for(const {file} of queue.filter(x=>x.file.type.startsWith("image/")).slice(0,5)){
      if(token!==revision||!strip.isConnected)return;
      try{
        await validateMedia(file);
        const blob=await resizePhoto(file,160,.8);
        if(token!==revision||!strip.isConnected)return;
        const img=new Image();img.alt=file.name;img.src=URL.createObjectURL(blob);
        img.onload=img.onerror=()=>URL.revokeObjectURL(img.src);
        strip.append(img);
      }catch{}
    }
  }
  function add(files){
    if(busy||done)return;
    const skipped=[];
    for(const file of files){
      if(!typesOk.includes(file.type)||!file.size||!/[.](jpe?g|png|webp|mp4|webm)$/i.test(file.name)){skipped.push(file.name);continue;}
      queue.push({file});total+=file.size;
    }
    msg.textContent=total>BATCH_BYTES?"Over 20 GB. Clear the queue and choose fewer files.":skipped.length?
      skipped.length+" unsupported or empty files skipped · "+skipped.slice(0,3).join(", "):"";
    refresh();thumbnails();
  }
  for(const picker of [input,folder])picker.onchange=()=>{add(picker.files);picker.value=""};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};
  drop.ondragleave=()=>drop.classList.remove("over");
  drop.ondrop=e=>{e.preventDefault();drop.ondragleave();add(e.dataTransfer.files)};
  clear.onclick=()=>{
    if(busy)return;
    queue=[];done=sent=completedBytes=total=0;msg.textContent="";lock(false);refresh();thumbnails();
  };
  const guard=e=>{if(busy)e.preventDefault()};
  pause.onclick=()=>{
    paused=!paused;
    pause.textContent=paused?"Resume":"Pause";
    if(paused)msg.textContent="Pausing after the current file…";
    else wake?.();
  };
  back.onclick=()=>{
    if(!busy)return galleryView(g.id);
    stop=true;paused=false;wake?.();back.disabled=pause.disabled=true;
    msg.textContent="Stopping after the current chunk…";
  };
  start.onclick=async()=>{
    if(busy||(!dirty&&!queue.length)||total>BATCH_BYTES||(!dirty&&overBudget()))return;
    panel.querySelector("#batchManage")?.remove();
    const quality=mode(),failed=[];
    const retrySave=dirty;
    busy=true;stop=paused=false;writing++;revision++;
    lock(true);start.disabled=cross.disabled=true;pause.hidden=pause.disabled=false;
    pause.textContent="Pause";back.textContent="Stop upload";
    dialog.addEventListener("cancel",guard);
    $("#batchErrors").replaceChildren();
    let cursor=0;
    try{
      if(retrySave){
        msg.textContent="Retrying studio sync…";
        await save();
        if(dirty)throw Error("Studio sync failed. Keep this tab open and retry saving.");
        if(overBudget())throw Error("Saved. Choose fewer files or adjust photo quality.");
      }
      const estimate=!user && navigator.storage?.estimate?await navigator.storage.estimate().catch(()=>null):null;
      let available=user?storageLimit()-shareUsage():estimate?.quota?estimate.quota-estimate.usage:Infinity;
      if(queue.length&&quality==="Original")checkBatch(queue.map(x=>x.file),0,available);
      while(cursor<queue.length&&!stop){
        if(paused){msg.textContent="Paused · Keep this tab open.";await new Promise(r=>wake=r);wake=null;}
        if(stop)break;
        const item=queue[cursor],source=item.file;
        msg.textContent="Preparing "+source.name;
        let file,record;
        try{
          file=await preparePhoto(source,quality);
          if(stop)break;
          checkBatch([file],0,available);
          record=await storeOriginal(file,n=>{
            meter.value=completedBytes+source.size*n/file.size;
            if(!stop&&!paused)msg.textContent=source.name+" · "+Math.floor(100*n/file.size)+"% · "+byteLabel(sent+n)+" transferred";
          },()=>stop);
        }catch(err){
          if(stop&&!err.cleanup)break;
          if(user&&!err.cleanup&&(err.code>=500||err.name==="TypeError"||err.name==="TimeoutError")&&(item.retries||0)<2){
            item.retries=(item.retries||0)+1;
            msg.textContent="Connection interrupted. Retrying "+source.name+"…";
            await new Promise(resolve=>setTimeout(resolve,1500*item.retries));
            continue;
          }
          item.error=err.message||"Upload failed";failed.push(item);cursor++;
          if(err.cleanup||[401,403,429,507].includes(err.code)||!navigator.onLine||failed.length>=10)break;
          continue;
        }
        if(file!==source)record.quality=quality;
        if(item.groupId)record.groupId=item.groupId;
        if(item.cover)g.coverId=record.id;
        galleryMedia(g).push(record);
        Object.assign(g,{count:g.media.length,approval:"Pending",status:"Review",feedback:""});
        cursor++;done++;sent+=file.size;available-=file.size;completedBytes+=source.size;
        if(!stop&&!paused)msg.textContent="Saving "+source.name+" to the gallery…";
        await save();
        if(dirty)throw Error("File transferred but gallery changes are unsaved. Keep this tab open and retry saving.");
        label.textContent=done+" saved · "+(queue.length-cursor+failed.length)+" remaining";
        budget();
      }
      if(stop||failed.length){
        msg.textContent=(stop?"Stopped. ":"Some files failed. ")+done+" saved. Retry here to finish before sharing.";
        return;
      }
      pause.hidden=back.disabled=true;
      const waiting=user&&linksOf(g).some(s=>s.route&&!s.active&&!s.cleanup&&!expiredLink(s));
      const notice=waiting?await publishWaiting(g,t=>msg.textContent=t):"";
      msg.textContent="Upload complete · "+byteLabel(sent)+" stored"+(notice?" · Check Manage links. "+notice:waiting?" · Gallery links ready.":"");
      if(!dirty)toast(notice?"Files saved. Check Manage links.":done+(done===1?" file saved.":" files saved.")+(waiting?" Gallery links ready.":""),notice?"warning":"success");
      if(initial&&g.links?.length){
        const manage=document.createElement("button");
        manage.id="batchManage";manage.textContent="Manage links";
        manage.onclick=()=>sharePanel(g.id,notice);
        back.after(manage);
      }
    }catch(err){msg.textContent=err.message;if(!dirty)toast(err.message,"error");}
    finally{
      queue=failed.concat(queue.slice(cursor));
      busy=false;writing--;cross.disabled=back.disabled=false;pause.hidden=true;
      back.textContent="Back to gallery";dialog.removeEventListener("cancel",guard);
      lock(false);if(done&&queue.length)input.disabled=folder.disabled=$("#chooseFiles").disabled=$("#chooseFolder").disabled=true;
      if(dirty){
        lock(true);label.textContent=done+" transferred · Studio sync pending";
        start.textContent="Retry saving";start.disabled=false;
      }else if(!queue.length){$("#capacityHint").textContent="";strip.replaceChildren();label.textContent=done+" files saved.";meter.value=total;start.disabled=true;clear.hidden=true;done=sent=completedBytes=total=0;}
      else refresh();
      budget();render();
    }
  };
  if(initial){
    queue=initial.files;
    initial.files=[];
    total=queue.reduce((n,item)=>n+item.file.size,0);
    panel.querySelector('input[value="'+initial.quality+'"]').checked=true;
    hint();refresh();
    if(!start.disabled)start.click();
  }
}

// Only the current studio reads originals. No private thumbnails enter a public portfolio.
async function previewSource(m){
  if(m.size>150000000)throw Error("Download to view this large file.");
  if(!m.parts)return readOriginalPart(m,m.id);
  const parts=[];
  for(const id of m.parts)parts.push(await readOriginalPart(m,id));
  return new Blob(parts,{type:m.type});
}
let photoJobs=Promise.resolve();
function queuePhoto(fn){
  photoJobs=photoJobs.then(fn).catch(()=>{});
  return photoJobs;
}
function autoPhotos(root,jobs){
  const pending=new Map(jobs);
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const box=entry.target,job=pending.get(box);
      observer.unobserve(box);
      queuePhoto(async()=>{
        if(!box.isConnected||!root.contains(box))return;
        try{
          let file=await previewSource(job.m);
          if(!box.isConnected)return;
          if(job.proof)file=await proofImage(file,"SOLVAFRAME • PROOF");
          const thumb=await resizePhoto(file,job.cover?680:1000,.85);
          if(!box.isConnected)return;
          const img=new Image();img.alt=job.cover?"":job.m.name;img.decoding="async";
          img.src=URL.createObjectURL(thumb);
          img.onload=img.onerror=()=>URL.revokeObjectURL(img.src);
          box.replaceChildren(img);
        }catch(e){
          if(!box.isConnected)return;
          const retry=document.createElement("button");
          retry.className="retryPhoto";retry.textContent="Retry preview";retry.onclick=()=>observer.observe(box);
          const menu=box.closest(".galleryTile")?.querySelector(".tileMenu");
          if(menu){
            retry.onclick=()=>{retry.remove();observer.observe(box)};
            menu.append(retry);
          }else box.replaceChildren(e.message||"Preview unavailable",retry);
        }
      });
    }
  },{rootMargin:"240px"});
  for(const box of pending.keys())observer.observe(box);
  return observer;
}
let cardObserver,mediaObserver;
function previewCards(){
  cardObserver?.disconnect();
  const jobs=[];
  for(const box of document.querySelectorAll("#content [data-gallery-cover]")){
    const g=galleryGet(box.dataset.galleryCover);
    const m=g&&coverPhoto(g);
    if(m)jobs.push([box,{m,cover:true,proof:role==="client"&&g.status!=="Ready"}]);
  }
  if(jobs.length)cardObserver=autoPhotos($("#content"),jobs);
}
async function portfolioImage(file){
  if(!file?.size||file.size<=1500000)return imageData(file);
  await validateMedia(file);
  if(!file.type.startsWith("image/"))throw Error("Select a photo.");
  for(const [size,q] of [[2400,.91],[1800,.86],[1200,.78]]){
    const blob=await resizePhoto(file,size,q);
    if(blob.size<=1500000)return imageData(new File([blob],blob.type==="image/webp"?"work.webp":"work.png",{type:blob.type}));
  }
  throw Error("Select a smaller photo.");
}
function bindPhotoInput(current){
  const picker=$("#record-form #f-image");
  if(!picker||picker.type!=="file")return;
  picker.accept="image/jpeg,image/png,image/webp";
  const preview=document.createElement("div");
  preview.className="pickedPhoto";picker.after(preview);
  const show=src=>{
    preview.replaceChildren();
    if(!src)return;
    const img=new Image();img.src=src;img.alt="Selected photo";preview.append(img);
  };
  show(current);
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return show(current);
    preview.textContent="Preparing preview…";
    try{
      await validateMedia(file);
      const blob=await resizePhoto(file,700,.84);
      if(!preview.isConnected||picker.files[0]!==file)return;
      const url=URL.createObjectURL(blob);show(url);
      preview.firstChild.onload=preview.firstChild.onerror=()=>URL.revokeObjectURL(url);
    }catch{if(picker.files[0]===file)preview.textContent="Unable to preview this file."}
  };
}
