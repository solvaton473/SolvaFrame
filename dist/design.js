// Shared visual settings. Gallery links never carry portfolio files or vice versa.
const looks = {
  Editorial:{palette:"Sand",font:"Classic",banner:"Split",layout:"Mixed",spacing:"Airy",align:"Left",shape:"Auto",crop:"Fill",frame:"Fine line",corners:"Sharp"},
  Lagoon:{palette:"Ocean",font:"Modern",banner:"Full",layout:"Mixed",spacing:"Close",align:"Centre",shape:"Auto",crop:"Fill",firstrow:"Square trio",secondrow:"Panorama",thirdrow:"Landscape pair",corners:"Soft"},
  Bloom:{palette:"Rose",font:"Classic",banner:"Compact",layout:"Mixed",spacing:"Standard",align:"Centre",shape:"Auto",crop:"Fill",firstrow:"Portrait pair",secondrow:"Single photo",thirdrow:"Skip",corners:"Rounded",frame:"White mat"},
  Coast: {palette:"Ivory",font:"Classic",banner:"Split",layout:"Grid",spacing:"Airy",align:"Left",shape:"Portrait",crop:"Fill"},
  Noir: {palette:"Midnight",font:"Modern",banner:"Full",layout:"Mosaic",spacing:"Close",align:"Centre",shape:"Square",crop:"Fill"},
  Grove: {palette:"Evergreen",font:"Classic",banner:"Compact",layout:"Journal",spacing:"Standard",align:"Centre",shape:"Landscape",crop:"Full image"},
};
function sampleFrames(){
  return '<div class="sampleFrame"></div>'.repeat(9);
}
// Compute the pattern in visible order so filters never leave holes.
function arrangeRows(host){
  if(!host||host.dataset.layout!=="Mixed")return;
  const {firstrow,secondrow,thirdrow}=host.dataset;
  const pattern=[firstrow,secondrow,thirdrow].filter(x=>rowStyles.includes(x));
  if(!pattern.length)return;
  const cards=host.querySelectorAll(":is(.folioWork,#sfGrid,.sampleGrid) > :not([hidden]):not(.chapter)");
  let i=0,row=0;
  while(i<cards.length){
    const style=pattern[row++%pattern.length];
    const width=style==="Square trio"?3:style.endsWith("pair")?2:1;
    let count=1;
    while(count<width && i+count<cards.length && !cards[i+count].previousElementSibling?.classList.contains("chapter"))count++;
    for(let col=0;col<count;col++){
      const card=cards[i++];
      if(card.dataset.row!==style)card.dataset.row=style;
      const span=String(6/count);
      if(card.dataset.span!==span)card.dataset.span=span;
      card.toggleAttribute("data-last-trio",col===2);
    }
  }
}
function presetButtons(){
  return '<div class="looks" aria-label="Design presets">'+Object.keys(looks).map(name=>
    '<button type="button" data-look="'+name+'"><i></i>'+name+'</button>').join("")+'</div>';
}
function wirePresets(editor,preview){
  bindRows(editor,preview);
  for(const btn of editor.querySelectorAll("[data-look]")) btn.onclick=()=>{
    for(const [key,value] of Object.entries({firstrow:"Panorama",secondrow:"Portrait pair",thirdrow:"Square trio",frame:"None",corners:"Default",...looks[btn.dataset.look]})) editor.elements[key].value=value;
    preview();
  };
}
const folioChoices = {
  ...displayChoices,
  captions:["Captions","Title and description","Title only","Images only"],
  categories:["Category filters","Show","Hide"],
};
delete folioChoices.tempo;
delete folioChoices.motion;
const folioStyle = source => Object.fromEntries(Object.entries(folioChoices).map(([key,[,first,...more]])=>
  [key,more.includes(source?.[key])?source[key]:first]));
const safePicture = item => /^data:image\/(jpeg|png|webp);base64,/i.test(item?.image||"") ? item.image : "";
function designedSite(data) {
  const design=folioStyle(data.design);
  const tags=Object.entries(design).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join("");
  const logo=data.items.find(i=>i.logo && safePicture(i));
  const stamp=safePicture(logo)||safePicture(data.identity);
  const work=data.items.filter(i=>i!==logo);
  const image=safePicture(data.cover)||safePicture(work.find(i=>i.featured)) || safePicture(work.find(safePicture));
  const categories=[...new Set(work.map(i=>i.kind).filter(Boolean))];
  const canBook=data.booking?.open;
  const email=validAddress(data.contact)?'<a href="mailto:'+esc(data.contact)+'">Enquire</a>':"";
  const filters=categories.length>1 && design.categories==="Show"?
    '<nav class="folioFilters" aria-label="Filter work">'+["All",...categories].map(k=>
    '<button type="button" data-category="'+esc(k)+'" aria-pressed="'+(k==="All")+'">'+esc(k)+'</button>').join("")+'</nav>':"";
  return '<section class="folio"'+tags+'><header class="folioBar"><strong>'+
    (stamp?'<img src="'+esc(stamp)+'" alt="">':"")+esc(data.name)+'</strong><div>'+email+
    (canBook?'<button type="button" data-jump>Book a session ↘</button>':"")+'</div></header>'+
    '<div class="folioHero'+(image?'':' noImage')+'">'+
    (image && design.banner!=="Title only"?'<img src="'+esc(image)+'" alt="">':"")+
    '<div><small>'+esc(data.location)+'</small><h1>'+esc(data.name)+'</h1><p>'+esc(data.tagline||data.bio)+'</p></div></div>'+
    (work.length?'<div class="folioHeading"><strong>Selected work</strong>'+filters+'</div>':"")+
    '<div class="folioWork">'+work.map((item,i)=>{
      const src=safePicture(item);
      return '<article data-kind="'+esc(item.kind)+'">'+
        (src?'<button class="folioPhoto" type="button" aria-label="Open '+esc(item.title)+'"><img loading="lazy" src="'+esc(src)+'" alt="'+esc(item.title)+'"></button>':
         '<div class="folioText">'+String(i+1).padStart(2,"0")+'</div>')+
        '<div class="folioCopy"><h2>'+esc(item.title)+'</h2><p>'+esc(item.description)+'</p></div></article>';
    }).join("")+'</div>'+
    (canBook?'<section class="intake card" id="intake"></section>':"")+
    '<footer>'+(data.identity?.white?esc(data.name):'Portfolio by SolvaFrame')+'</footer></section>';
}
document.addEventListener("click",e=>{
  const host=e.target.closest(".folio");
  if(!host)return;
  const filter=e.target.closest("[data-category]");
  if(filter){
    for(const btn of host.querySelectorAll("[data-category]"))btn.setAttribute("aria-pressed",String(btn===filter));
    for(const item of host.querySelectorAll("[data-kind]"))item.hidden=filter.dataset.category!=="All" && item.dataset.kind!==filter.dataset.category;
  }
  if(filter)arrangeRows(host);
  if(e.target.closest("[data-jump]"))host.querySelector("#intake")?.scrollIntoView({block:"start"});
  const trigger=e.target.closest(".folioPhoto");
  if(!trigger)return;
  const pictures=[...host.querySelectorAll("article:not([hidden]) .folioPhoto")];
  let index=pictures.indexOf(trigger);
  const viewer=document.createElement("dialog");
  viewer.className="folioLight";
  viewer.setAttribute("aria-label","Portfolio viewer");
  viewer.innerHTML='<div><span></span><button aria-label="Close viewer">Close ×</button></div><img alt=""><div><button aria-label="Previous photo">←</button><strong></strong><button aria-label="Next photo">→</button></div>';
  document.body.append(viewer);
  const [exit,prev,next]=viewer.querySelectorAll("button");
  function show(step){
    index=(index+step+pictures.length)%pictures.length;
    const img=pictures[index].querySelector("img");
    viewer.querySelector("img").src=img.src;
    viewer.querySelector("img").alt=img.alt;
    viewer.querySelector("strong").textContent=host.dataset.captions==="Images only"?"":img.alt;
    viewer.querySelector("span").textContent=(index+1)+" / "+pictures.length;
  }
  exit.onclick=()=>viewer.close();
  viewer.onclose=()=>{viewer.remove();trigger.focus({preventScroll:true})};
  prev.disabled=next.disabled=pictures.length<2;
  prev.onclick=()=>show(-1); next.onclick=()=>show(1);
  viewer.onkeydown=ev=>{if(ev.key==="ArrowRight")show(1);if(ev.key==="ArrowLeft")show(-1)};
  show(0); viewer.showModal();
});
acts.designSite=()=>{
  if(role!=="creator")return;
  const site=state.studio.site||{}, selected=site.design||looks.Coast;
  const images=state.portfolio.filter(x=>x.published && safePicture(x));
  const pick=(key,label,first,active)=>'<div class="field"><label for="f-'+key+'">'+label+'</label><select id="f-'+key+'" name="'+key+'"><option value="">'+first+'</option>'+
    images.map(item=>'<option value="'+esc(item.id)+'" '+(item.id===active?'selected':'')+'>'+esc(item.title)+'</option>').join("")+'</select></div>';
  const defaults=folioStyle(selected);
  const settings=Object.entries(folioChoices).map(([k,[title,...values]])=>options(k,title,defaults[k],values)).join("");
  modal("Portfolio design",'<form class="studioDesign" id="folioEditor"><section><div class="previewBar"><strong>Live preview</strong><button type="button" id="compactPreview" aria-pressed="false">Phone size</button></div><div id="folioPreview"></div></section><aside>'+
    presetButtons()+'<p class="muted">Select a preset or adjust each detail. Only work marked Published appears here.</p>'+
    '<div class="coverUpload"><label for="folioFile">Portfolio cover</label><input type="file" id="folioFile" accept="image/jpeg,image/webp,image/png"><p class="muted" id="coverNotice" role="status"></p><button type="button" class="small" id="resetFolio">Use portfolio work instead</button></div>'+
    '<div class="form-grid">'+pick("featureId","Cover image","First photo",selected.featureId)+
    pick("logoId","Studio logo","Text only",selected.logoId??images.find(x=>x.title==="Studio identity")?.id)+settings+
    '</div><p class="muted">The logo comes from your published images. Save your design, then publish the page to make it live.</p><div class="actions"><button class="primary">Save design</button><button type="button" data-act="close">Cancel</button></div></aside></form>');
  const editor=$("#folioEditor"), preview=$("#folioPreview");
  let cover=site.coverImage||"",processing=false;
  const file=$("#folioFile"),note=$("#coverNotice"),reset=$("#resetFolio");
  const values=()=>({...Object.fromEntries(new FormData(editor)),featureId:cover?"":$("#f-featureId").value});
  const paint=()=>{
    const data=websiteData(values());
    data.cover=cover?{image:cover}:undefined;
    $("#f-featureId").disabled=!!cover;
    reset.hidden=!cover;
    note.textContent=cover?"This image appears only as the cover when you publish.":"Upload a separate cover or choose a published image below.";
    preview.innerHTML=designedSite({...data,booking:undefined});
    arrangeRows(preview.querySelector(".folio"));
  };
  wirePresets(editor,paint);editor.oninput=paint;paint();
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    processing=true;file.disabled=reset.disabled=editor.querySelector(".primary").disabled=true;
    note.textContent="Preparing cover…";
    try{cover=await portfolioImage(f);paint()}
    catch(e){note.textContent=e.message;file.value=""}
    finally{processing=false;file.disabled=reset.disabled=editor.querySelector(".primary").disabled=false}
  };
  reset.onclick=()=>{cover="";file.value="";paint()};
  $("#compactPreview").onclick=e=>{
    const small=preview.classList.toggle("phoneSize");
    e.currentTarget.setAttribute("aria-pressed",String(small));
    e.currentTarget.textContent=small?"Full width":"Phone size";
  };
  editor.onsubmit=async e=>{
    e.preventDefault();
    if(processing)return;
    const v=values();
    if(v.logoId && v.logoId===v.featureId)return toast("Choose a different photo for the cover.");
    state.studio.site={...site,design:v,coverImage:cover};
    await save();close();render();
    toast(dirty?"Design unsaved. Check studio sync.":"Design saved. Publish the page when ready.");
  };
};
acts.editWork=id=>{
  const item=state.portfolio.find(x=>x.id===id);
  if(!item||role!=="creator")return;
  form("Edit portfolio work",field("title","Title","text",item.title,req)+
    options("kind","Category",item.kind,kinds)+field("description","Description","textarea",item.description)+
    field("image","Replace photo (large images automatically resized)","file"),async v=>{
      const image=v.image?.size?await portfolioImage(v.image):item.image;
      Object.assign(item,{title:v.title,kind:v.kind,description:v.description,image});
    });
  bindPhotoInput(item.image);
};
for(const [name,step] of [["earlierWork",-1],["laterWork",1]]) acts[name]=id=>{
  if(role!=="creator")return;
  const a=state.portfolio,i=a.findIndex(x=>x.id===id),j=i+step;
  if(i<0||!a[j])return;
  [a[i],a[j]]=[a[j],a[i]];save();render();
};
