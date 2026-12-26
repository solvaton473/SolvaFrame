// A workspace preview never creates a share link or changes the public site.
function openCollectionPreview(id,portfolio,menu){
  const item=portfolio?(role==="creator"&&state.portfolio.find(p=>p.id===id)):galleryGet(id);
  if(!item)return;
  const dialog=document.createElement("dialog");
  dialog.className="collectionPreview";
  dialog.setAttribute("aria-label",item.title+" preview");
  dialog.innerHTML=`<header class="previewTop"><div><strong>${portfolio?"Portfolio":"Gallery"} · ${esc(item.title)}</strong>
    ${portfolio?'<button class="previewScope">Published only</button>':""}
    <button class="previewOptions" aria-expanded="false">Options</button>
    <button class="previewClose" aria-label="Close preview">Close ×</button></div>
    <div class="previewActions" hidden></div></header><div class="previewBody"></div>`;
  const body=dialog.querySelector(".previewBody"),actions=dialog.querySelector(".previewActions"),
    options=dialog.querySelector(".previewOptions");
  for(const button of menu.querySelectorAll("button")){
    const clone=button.cloneNode(true);
    if(!clone.dataset.act)clone.onclick=()=>button.click();
    actions.append(clone);
  }
  actions.addEventListener("click",e=>{if(e.target.closest("button"))dialog.close()});
  options.onclick=()=>{
    actions.hidden=!actions.hidden;
    options.setAttribute("aria-expanded",String(!actions.hidden));
  };
  dialog.querySelector(".previewClose").onclick=()=>dialog.close();
  document.body.append(dialog);
  dialog.showModal();
  let observer;
  dialog.onclose=()=>{observer?.disconnect();dialog.remove()};
  if(portfolio){
    const scope=dialog.querySelector(".previewScope");
    let published=false;
    function renderPortfolio(){
      const data=websiteData();
      data.booking=undefined;data.contact="";
      if(published){
        body.innerHTML=showcase(data);
      }else{
        // Build this list independently, so draft images never enter websiteData.
        data.items=state.portfolio.map(p=>({title:p.title,kind:p.kind,description:p.description,image:p.image,featured:p===item}));
        data.cover=undefined;
        data.name=item.title;data.location=state.studio.name;
        data.tagline=item.description||"";data.bio="";
        data.design={...folioStyle(data.design),banner:item.image?"Split":"Title only"};
        body.innerHTML='<div class="draftNote">Private preview · Includes drafts</div>'+designedSite(data);
        body.querySelectorAll(".folioWork article")[state.portfolio.indexOf(item)]?.classList.add("previewFocus");
      }
      arrangeRows(body.querySelector(".folio"));
      dialog.scrollTop=0;
      scope.textContent=published?"Include drafts":"Published only";
    }
    scope.onclick=()=>{published=!published;renderPortfolio()};
    renderPortfolio();return;
  }
  const items=galleryMedia(item),style=galleryStyle(item.display),proof=role==="client"&&item.status!=="Ready";
  const album=albumInfo(item,{mediaIds:items.map(m=>m.id)})||{names:[],assign:[]};
  const group=i=>album.assign[i]??-1;
  const order=album.order||items.map((_,i)=>i);
  const guest=document.createElement("section");guest.className="sf-guest";body.append(guest);
  guest.innerHTML=`<div class="sf-cover"><div id="heroArt"></div><div class="sf-caption">
    <small>${esc(state.studio.name)} · ${items.length} files</small><h1>${esc(item.title)}</h1>
    ${items.length?'<button id="sfPlay">View photos &amp; videos</button>':""}</div></div>
    <p class="sf-welcome"></p><div class="sf-tools">
    ${album.names.length?'<select aria-label="Filter by group">'+albumFilter(album.names,order.some(i=>group(i)<0))+'</select>':""}</div>
    <div id="sfGrid"></div>${items.length?"":empty("No files in this gallery yet.")}`;
  paintGallery(guest,style);
  body.style.setProperty("--preview-bg",getComputedStyle(guest).backgroundColor);
  const hero=guest.querySelector("#heroArt"),grid=guest.querySelector("#sfGrid");
  const cover=coverPhoto(item),jobs=[];
  if(style.banner!=="Title only"){
    if(item.image&&!item.coverId){
      const img=new Image();img.alt="";img.src=item.image;hero.append(img);
    }else if(cover)jobs.push([hero,{m:cover,proof}]);
  }
  let visible=order;
  const cards=[];
  for(const i of order){
    const m=items[i],video=m.type.startsWith("video/");
    const card=document.createElement("article");
    card.innerHTML='<button class="sf-photo" aria-label="Open '+esc(m.name)+'"><span>'+(video?"▶ Video":"Loading…")+'</span></button>'+
      '<div class="sf-meta"><span>'+esc(m.name)+'</span><small>'+esc(album.names[group(i)]||"")+'</small></div>';
    const button=card.querySelector("button");
    if(!video)jobs.push([button.firstChild,{m,proof}]);
    button.onclick=e=>{if(!e.target.closest(".retryPhoto"))openMediaPreview(items,visible,i,proof)};
    card.dataset.file=i;cards[i]=card;grid.append(card);
  }
  drawSections(guest,album,group);
  arrangeRows(guest);
  observer=autoPhotos(guest,jobs);
  const filter=guest.querySelector("select");
  if(filter)filter.onchange=()=>{
    visible=order.filter(i=>filter.value==="all"||group(i)===Number(filter.value));
    const included=new Set(visible);
    guest.querySelector("#sfPlay")?.toggleAttribute("disabled",!visible.length);
    order.forEach(i=>cards[i].hidden=!included.has(i));
    drawSections(guest,album,group);
  arrangeRows(guest);
  };
  if(items.length)guest.querySelector("#sfPlay").onclick=()=>openMediaPreview(items,visible,visible[0],proof);
}
function openMediaPreview(items,indices,first,proof){
  if(!indices.length)return;
  const viewer=document.createElement("dialog");
  viewer.className="folioLight";
  viewer.setAttribute("aria-label","Gallery viewer");
  viewer.innerHTML='<div><span></span><button aria-label="Close viewer">Close ×</button></div><section class="previewFrame"></section><div><button aria-label="Previous file">←</button><strong></strong><button aria-label="Next file">→</button></div>';
  const [exit,prev,next]=viewer.querySelectorAll("button"),frame=viewer.querySelector(".previewFrame");
  let index=indices.indexOf(first),version=0,url;
  function reset(){
    frame.querySelector("video")?.pause();
    if(url)URL.revokeObjectURL(url);
    url=undefined;frame.replaceChildren();
  }
  async function show(delta){
    reset();
    const ticket=++version;
    index=(index+indices.length+delta)%indices.length;
    const m=items[indices[index]],video=m.type.startsWith("video/");
    viewer.querySelector("strong").textContent=m.name;
    viewer.querySelector("span").textContent=(index+1)+" / "+indices.length;
    frame.textContent="Loading…";
    try{
      let blob=proof&&video?await videoProof(m):await previewSource(m);
      if(proof&&!video)blob=await proofImage(blob,"SOLVAFRAME • PROOF");
      if(ticket!==version||!viewer.open)return;
      const media=document.createElement(video?"video":"img");
      if(video){media.controls=true;media.playsInline=true}else media.alt=m.name;
      media.onerror=()=>{if(ticket===version)frame.textContent="This browser cannot preview this file."};
      url=URL.createObjectURL(blob);media.src=url;frame.replaceChildren(media);
    }catch(e){if(ticket===version)frame.textContent=e.message}
  }
  exit.onclick=()=>viewer.close();
  prev.disabled=next.disabled=indices.length<2;
  prev.onclick=()=>show(-1);next.onclick=()=>show(1);
  viewer.onkeydown=e=>{
    if(e.target.tagName==="VIDEO")return;
    if(e.key==="ArrowRight")show(1);
    if(e.key==="ArrowLeft")show(-1);
  };
  viewer.onclose=()=>{version++;reset();viewer.remove()};
  document.body.append(viewer);viewer.showModal();show(0);
}
