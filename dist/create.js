// Files stay on the device until the studio submits this form.
function createCollection(portfolio,fields=""){
  if(role!=="creator")return;
  clearPreviews();
  const defaults=portfolio?state.studio.site?.design||looks.Coast:galleryStyle();
  const choices=portfolio?folioChoices:displayChoices;
  const controls=Object.entries(choices).map(([k,[title,...values]])=>
    options(k,title,defaults[k]||values[0],values)).join("");
  const details=portfolio?field("title","Project title","text","",req)+
    options("kind","Category","portrait",kinds)+field("description","Description","textarea"):fields;
  const galleryFields=portfolio?field("client","Client name","text",user?"":"Demo Client",req)+
    (user?field("deliveryEmail","Client email (optional)","email"):"")+field("notes","Delivery instructions","textarea"):"";
  modal(portfolio?"Create portfolio work":"Create gallery",`
  <form id="${portfolio?"record-form":"createGallery"}" class="newCollection">
    <div class="createColumns">
      <section>
        <h3>${portfolio?"Portfolio details":"Gallery details"}</h3>
        <div class="form-grid">${details}</div>
        ${portfolio?'<label class="filePick"><input type="checkbox" id="withGallery"> Also create a private client gallery</label><p class="muted">Each photo becomes a separate draft. Videos go to the gallery only. Nothing is published automatically.</p>':""}
        <div id="sourceDrop">
          <strong>Drop media here</strong>
          <small id="fileGuide"></small>
          <div class="actions">
            <button type="button" id="pickSource">Add files</button>
            <button type="button" id="pickFolder">Add folder</button>
          </div>
          <input hidden multiple type="file" id="f-image">
          <input hidden multiple type="file" webkitdirectory id="sourceFolder">
        </div>
        <p id="sourceSummary"></p><p role="status" id="sourceWarning"></p>
        <div id="sourceTiles" class="pickedPhoto"></div>
        <div class="actions"><button type="button" id="checkSource">Check duplicates &amp; sharpness</button><button hidden type="button" id="clearSource">Clear files</button></div>
      </section>
      <section>
        <fieldset id="setupGallery">
          <legend>Gallery setup</legend>
          <div class="form-grid">${galleryFields}
          ${options("quality","Photo quality","Original",Object.keys(photoModes))}
          ${options("albumSort","Sort files by","Upload order",albumSorts)}</div>
          <p class="muted" id="setupHint"></p>
          <div class="albumTools"><input id="newGroup" aria-label="Group name" placeholder="Group name" maxlength="60"><button type="button" id="makeGroup">Add group</button></div>
          <div class="albumTools"><select id="defaultGroup" aria-label="Group for new files"></select><button type="button" id="assignAll">Apply to all</button></div>
          <small>New files join the chosen group. Change individual groups on their thumbnails.</small>
          ${field("welcome","Welcome message (optional)","textarea")}
        </fieldset>
        <div class="setupDesign">
          <h3>${portfolio?"Portfolio design":"Gallery design"}</h3>
          ${portfolio?'<label class="filePick"><input id="applySite" type="checkbox"> Update my portfolio design and cover</label><small>Existing page settings stay unchanged unless selected. Publish the page separately to go live.</small>':""}
          <fieldset id="setupLook">
            ${presetButtons()}
            <div class="sf-sample"><div class="sampleBanner"><small>PREVIEW</small><h2></h2></div><p class="sf-welcome"></p><div class="sampleGrid">${sampleFrames()}</div></div>
            <div class="form-grid">${controls}</div>
          </fieldset>
        </div>
        ${portfolio?'<p id="sameLook" class="muted">The companion gallery uses this layout. Design changes to your portfolio are optional.</p>':user?'<details class="startSharing"><summary>Access, password, expiry &amp; pricing <span id="accessSummary"></span></summary>'+linkPicker({media:[]})+'</details>':'<p class="muted">Demo files stay on this device.</p>'}
      </section>
    </div>
    <footer><p role="status" id="createStatus"></p><div class="actions">
      <button class="primary" type="submit" id="createNow"></button><button type="button" data-act="close">Cancel</button>
    </div></footer>
  </form>`);
  const editor=$(".newCollection"),drop=$("#sourceDrop"),picker=$("#f-image"),folder=$("#sourceFolder"),
    tiles=$("#sourceTiles"),status=$("#createStatus"),group=$("#defaultGroup"),quality=$("#f-quality"),
    gallery=$("#setupGallery"),look=$("#setupLook"),sample=editor.querySelector(".sf-sample"),
    title=$("#f-title"),welcome=$("#f-welcome"),toggle=$("#withGallery"),site=$("#applySite"),
    submit=$("#createNow"),warning=$("#sourceWarning");
  // Keep validation visible even when the creator has collapsed the sharing panel.
  for(const id of ["title","client"]){
    const label=editor.querySelector('label[for="f-'+id+'"]');
    if(label)label.textContent+=" (required)";
  }
  editor.addEventListener("invalid",e=>{
    const input=e.target;
    for(let el=input.parentElement;el&&el!==editor;el=el.parentElement)
      if(el.tagName==="DETAILS")el.open=true;
    if(editor.querySelector("input:invalid,select:invalid,textarea:invalid")!==input)return;
    const label=input.labels?.[0]?.textContent.trim()||"Gallery details";
    status.textContent=label+" — "+input.validationMessage;
    input.addEventListener("input",()=>{status.textContent=""},{once:true});
  },true);
  const groups=[],entries=[];
  const wantsGallery=()=>!portfolio||toggle.checked;
  const photo=item=>item.file.type.startsWith("image/");
  let cover,active=false,work=Promise.resolve();
  if(user&&!portfolio){
    bindPicker();
    // The creation tiles provide the cover for all requested links.
    $("#coverId").closest(".field").hidden=true;
    $("#coverId").closest("details").hidden=true;
    editor.addEventListener("invalid",e=>{const section=e.target.closest(".startSharing");if(section)section.open=true},true);
  }
  if(site)site.checked=!state.studio.site?.design&&!state.studio.publishedURL;
  folder.accept=picker.accept=typesOk.join(",");
  $("#pickFolder").hidden=!("webkitdirectory" in folder);
  welcome.maxLength=180;
  function preview(){
    const values=Object.fromEntries(new FormData(editor));
    paintGallery(sample,galleryStyle(values));
    sample.querySelector("h2").textContent=title.value||"Your collection";
    const banner=sample.querySelector(".sampleBanner");
    banner.querySelector("img")?.remove();
    if(cover?.thumb)banner.prepend(cover.thumb.cloneNode());
    const photos=entries.filter(x=>x.thumb).slice(0,9);
    sample.querySelectorAll(".sampleFrame").forEach((node,i)=>{
      node.replaceChildren();if(photos[i])node.append(photos[i].thumb.cloneNode());
    });
  }
  function update(){
    const show=wantsGallery();
    gallery.hidden=gallery.disabled=!show;
    look.hidden=look.disabled=portfolio&&!site.checked&&!show;
    if(portfolio)$("#sameLook").hidden=!show;
    const bytes=entries.reduce((n,x)=>n+x.file.size,0);
    const videos=entries.filter(x=>!photo(x));
    const mode=quality.value;
    const fixed=mode==="Original"?bytes:videos.reduce((n,x)=>n+x.file.size,0);
    $("#fileGuide").textContent=show?"JPG, PNG, WebP, MP4 or WebM · 20 GB per batch":"JPG, PNG or WebP · Large photos are resized for the portfolio";
    $("#sourceSummary").textContent=entries.length?entries.length+" files · "+byteLabel(bytes)+" · "+(show?"Choose a cover and groups below.":site?.checked?"Choose a cover below.":"Photos will be saved as drafts."):"Media is optional. You can add it later.";
    $("#clearSource").hidden=!entries.length;
    $("#setupHint").textContent=(mode==="Original"?"Original files keep their resolution and metadata.":"Photos are stored as resized copies up to "+photoModes[mode][0]+" px. Videos stay unchanged.")+
      (user?" "+byteLabel(Math.max(0,storageLimit()-shareUsage()))+" remaining.":"");
    const reason=!show&&videos.length?"Enable a client gallery for videos or remove them.":
      show&&bytes>BATCH_BYTES?"Select up to 20 GB of source files.":
      show&&user&&fixed>storageLimit()-shareUsage()?"This selection exceeds your space. Reduce the batch or choose a smaller photo size.":"";
    status.textContent=reason;
    submit.disabled=active||!!reason;
    submit.textContent=portfolio?(show?"Save drafts & create gallery":"Save drafts"):entries.length?"Create & upload":"Create gallery";
    group.parentElement.hidden=!groups.length;
    for(const item of entries){
      item.select.hidden=!show||!groups.length;
      const b=item.button;
      if(b){
        b.hidden=!show&&!site?.checked;
        b.textContent=item===cover?"✓ Cover":"Use as cover";
        b.setAttribute("aria-pressed",String(item===cover));
      }
    }
    preview();
  }
  function groupOptions(){
    return '<option value="">Ungrouped</option>'+groups.map(g=>'<option value="'+g.id+'">'+esc(g.name)+'</option>').join("");
  }
  group.innerHTML=groupOptions();
  $("#makeGroup").onclick=()=>{
    if(active)return;
    const input=$("#newGroup"),name=input.value.trim();
    if(!name||["all groups","ungrouped",...groups.map(g=>g.name.toLowerCase())].includes(name.toLowerCase())){
      status.textContent="Enter a unique group name.";return;
    }
    const id=uid();groups.push({id,name});input.value="";
    group.innerHTML=groupOptions();group.value=id;
    for(const item of entries){item.select.innerHTML=groupOptions();item.select.value=item.groupId}
    update();
  };
  $("#newGroup").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("#makeGroup").click()}};
  $("#assignAll").onclick=()=>{for(const x of entries)x.groupId=x.select.value=group.value};
  function remove(item){
    item.card.remove();entries.splice(entries.indexOf(item),1);
    if(cover===item){cover=entries.find(photo);scheduleThumb(cover)}
    update();
  }
  // The cover and sample grid must also work below the mobile fold.
  function scheduleThumb(x){
    if(!x||x.queued||x.thumb)return;
    x.queued=true;
    observer.unobserve(x.card);
    work=work.then(async()=>{
        if(active||!x.card.isConnected){x.queued=false;return}
        try{
          await validateMedia(x.file);
          const blob=await resizePhoto(x.file,400,.82);
          const data=await imageData(new File([blob],blob.type==="image/webp"?"tile.webp":"tile.png",{type:blob.type}));
          if(active||!x.card.isConnected){x.queued=false;return}
          const img=new Image();img.alt=x.file.name;img.src=data;x.thumb=img;
          x.card.querySelector(".sourceArt").replaceChildren(img);
          if(x===cover||entries.filter(photo).indexOf(x)<9)preview();
        }catch{x.card.querySelector(".sourceArt").textContent="No preview"}
    });
  }
  const observer=new IntersectionObserver(rows=>{
    for(const row of rows)if(row.isIntersecting)scheduleThumb(entries.find(item=>item.card===row.target));
  },{rootMargin:"180px"});
  function add(files){
    if(active)return;
    let skipped=0;
    for(const file of files){
      if(!file.size||!typesOk.includes(file.type)||!/[.](jpe?g|png|webp|mp4|webm)$/i.test(file.name)){skipped++;continue}
      const card=document.createElement("article");
      const item={file,card,groupId:group.value};
      const isPhoto=photo(item);
      card.innerHTML='<div class="sourceArt">'+(isPhoto?"Preview":"Video")+'</div><strong>'+esc(file.name)+'</strong><select aria-label="Group for '+esc(file.name)+'">'+groupOptions()+'</select>'+
        (isPhoto?'<button type="button" class="chooseCover"></button>':"")+'<button type="button" class="discard">Remove</button>';
      item.select=card.querySelector("select");item.select.value=item.groupId;
      item.select.onchange=()=>item.groupId=item.select.value;
      if(isPhoto){
        cover??=item;item.button=card.querySelector(".chooseCover");
        item.button.onclick=()=>{cover=item;scheduleThumb(item);update()};
        observer.observe(card);
      }
      card.querySelector(".discard").onclick=()=>{observer.unobserve(card);remove(item)};
      entries.push(item);tiles.append(card);
    }
    entries.filter(photo).slice(0,3).forEach(scheduleThumb);
    warning.textContent=skipped?skipped+" unsupported or empty files skipped.":"";
    update();
  }
  $("#checkSource").onclick=()=>checkPhotos(entries,$("#checkSource"),warning);
  $("#clearSource").onclick=()=>{observer.disconnect();entries.length=0;cover=undefined;tiles.replaceChildren();warning.textContent="";update()};
  $("#pickSource").onclick=()=>picker.click();$("#pickFolder").onclick=()=>folder.click();
  for(const input of [picker,folder])input.onchange=()=>{add(input.files);input.value=""};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};
  drop.ondragleave=()=>drop.classList.remove("over");
  drop.ondrop=e=>{e.preventDefault();drop.ondragleave();add(e.dataTransfer.files)};
  wirePresets(editor,preview);
  if(toggle)toggle.onchange=site.onchange=update;
  quality.onchange=update;editor.oninput=preview;
  update();
  editor.onsubmit=async e=>{
    e.preventDefault();
    if(active||submit.disabled)return;
    const d=Object.fromEntries(new FormData(editor)),withMedia=wantsGallery(),apply=site?.checked;
    if(!d.title.trim()||(withMedia&&!d.client.trim())){
      status.textContent="Enter a title and a client name for the gallery.";return;
    }
    if(writing||dirty){status.textContent="Wait for your workspace to finish saving.";return}
    const batch=entries.map(item=>({file:item.file,groupId:item.groupId,cover:item===cover}));
    const photos=entries.filter(photo);
    const drafts=[];
    let galleryRecord,committed=false,notice="";
    active=true;
    try{
      await lockGallery(async()=>{
        status.textContent="Preparing your collection…";
        if(d.galleryMusic?.size&&!batch.length)throw Error("Include photos before adding music.");
        const links=user&&!portfolio?await protectLinks(d):[];
        if(portfolio){
          const addDraft=(image,n)=>drafts.push({id:uid(),title:d.title.trim()+(photos.length>1?" · "+String(n+1).padStart(2,"0"):""),
            description:d.description,kind:d.kind,published:false,image});
          if(!photos.length)addDraft("",0);
          for(const [i,item] of photos.entries()){
            status.textContent="Preparing draft "+(i+1)+" of "+photos.length+"…";
            try{
              await validateMedia(item.file);
              let file=item.file;
              if(photos.length>1){
                const thumb=await resizePhoto(file,1600,.84);
                file=new File([thumb],thumb.type==="image/webp"?"preview.webp":"preview.png",{type:thumb.type});
              }
              addDraft(await portfolioImage(file),i);
            }catch(err){throw Error(item.file.name+" — "+err.message)}
          }
        }
        if(withMedia){
          galleryRecord={
            id:uid(),title:d.title.trim(),client:d.client.trim(),deliveryEmail:d.deliveryEmail?.trim()||"",
            kind:d.kind,notes:d.notes||"",count:0,status:"Review",shared:false,approval:"Pending",media:[],links,
            groups,albumSort:d.albumSort,display:galleryStyle(d)
          };
        }
        const previous=state.studio.site;
        if(portfolio&&apply){
          const design={...previous?.design,...folioStyle(d)};
          const featured=drafts[photos.indexOf(cover)];
          if(featured)design.featureId=featured.id;
          state.studio.site={...previous,design,...(featured?{coverImage:""}:{})};
        }
        if(galleryRecord)state.galleries.push(galleryRecord);
        if(drafts.length)state.portfolio.push(...drafts);
        if(await save()===false){
          if(galleryRecord)state.galleries.pop();
          if(drafts.length)state.portfolio.splice(-drafts.length);
          state.studio.site=previous;
          throw Error("Browser storage is full. Choose fewer files.");
        }
        committed=true;
        if(dirty)throw Error("Studio save failed. Retry saving before uploading files.");
        if(links.length&&!batch.length)notice=await publishWaiting(galleryRecord,t=>status.textContent=t);
      });
      observer.disconnect();
      render();
      if(galleryRecord&&batch.length){
        batchDialog(galleryRecord,{files:batch,quality:d.quality});
      }else if(galleryRecord?.links.length){sharePanel(galleryRecord.id,notice);if(!notice)toast("Gallery created. Upload media to activate the links.","success")}
      else if(galleryRecord){galleryView(galleryRecord.id);toast("Gallery created. Only your studio can see it.","success")}
      else{close();toast("Saved as drafts. Choose what to publish in Portfolio.","success")}
    }catch(err){
      active=false;status.textContent=err.message;
      if(!committed)for(const x of entries.filter(photo)){
        if(!x.queued)observer.observe(x.card);
        if(x===cover)scheduleThumb(x);
      }
      if(committed){
        active=true;
        drop.inert=true;
        submit.textContent="Retry saving";
        editor.querySelectorAll("input,select,textarea,button:not([data-act=close])").forEach(x=>x.disabled=x!==submit);
        editor.onsubmit=async event=>{
          event.preventDefault();
          if(writing)return;
          try{
            await lockGallery(linkSave);
            observer.disconnect();render();
            if(galleryRecord&&batch.length)batchDialog(galleryRecord,{files:batch,quality:d.quality});
            else if(galleryRecord?.links.length)sharePanel(galleryRecord.id);
            else if(galleryRecord){galleryView(galleryRecord.id);toast("Gallery created. Only your studio can see it.","success")}
            else close();
          }catch(error){status.textContent=error.message}
        };
      }
    }
  };
}
