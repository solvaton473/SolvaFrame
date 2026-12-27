// Shared rendering is intentionally independent of the document and browser storage.
(function (root) {
  "use strict";
  const types = ["heading", "text", "button", "image", "divider"];
  const labels = {heading:"Heading",text:"Paragraph",button:"Button",image:"Image",divider:"Divider"};
  const color = value => typeof value==="string" && /^#[a-f\d]{6}$/i.test(value) ? value : "#075f55";
  const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const replace = (s,p) => String(s??"").replace(/\{\{\s*(name|email|business)\s*\}\}/g,(_,k)=>String(p[k] || (k==="name"?"there":"")));
  function url(s) {
    if(typeof s!=="string" || !/^https:\/\//i.test(s) || s.length>2000 || /[\s\u0000-\u001f\u007f\\<>"{}]/.test(s))return "";
    try {
      const u=new URL(s);
      return u.protocol==="https:" && u.hostname && !u.username && !u.password ? u.href : "";
    } catch { return ""; }
  }
  function validate(blocks) {
    if(!Array.isArray(blocks)||!blocks.length||blocks.length>40)throw Error("Use between 1 and 40 blocks.");
    for(const b of blocks) {
      if(!b||!types.includes(b.type))throw Error("Unsupported block.");
      if(b.type==="divider")continue;
      if(typeof b.text!=="string" || !b.text.trim() || b.text.length>4000)throw Error("Add text to each block, including image descriptions.");
      if((b.type==="button"||b.type==="image")&&!url(b.url))throw Error("Use a valid HTTPS link for each button and image.");
    }
    if(!blocks.some(b=>b.type!=="divider"))throw Error("Add some content before saving.");
  }
  function foreground(hex){
    const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722>0.179?"#000000":"#ffffff";
  }
  function renderBlock(b,p,mode="send"){
    const accent=color(p.color),t=esc(replace(b.text,p)),text=t.replace(/\r\n?|\n/g,"<br>");
    const link=url(b.url);
    if(b.type==="heading")return '<h2 style="font-size:26px;line-height:1.25;letter-spacing:-0.6px;margin:0;color:#152e30">'+text+'</h2>';
    if(b.type==="text")return '<p style="margin:0;font-size:16px;line-height:1.6;color:#425355">'+text+'</p>';
    if(b.type==="divider")return '<hr style="border:none;border-top:1px solid #dde6e4;margin:0">';
    if(b.type==="button"){
      const style='display:inline-block;border-radius:8px;padding:13px 21px;font-size:15px;font-weight:600;line-height:1.35;text-decoration:none;background:'+accent+';color:'+foreground(accent);
      return mode==="send"?'<a style="'+style+'" href="'+esc(link)+'">'+text+'</a>':'<span style="'+style+'">'+text+'</span>';
    }
    if(b.type==="image"){
      if(!link || mode==="placeholder")return '<div class="ed-placeholder">'+icon("image")+'<span>'+t+'</span></div>';
      return '<img referrerpolicy="no-referrer" width="536" style="display:block;max-width:100%;width:100%;height:auto;border-radius:8px" alt="'+t+'" src="'+esc(link)+'">';
    }
    throw Error("Unsupported block.");
  }
  function header(p){
    return '<div style="font-size:16px;line-height:1.35;font-weight:700;color:#142e2e"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:'+color(p.color)+'"></span>&nbsp; '+esc(p.business)+'</div>';
  }
  function html(template,p={}){
    validate(template.blocks);
    return '<table role="presentation" cellspacing="0" cellpadding="0" width="100%" align="center" style="max-width:600px;background:#ffffff;font-family:Arial,sans-serif;overflow-wrap:anywhere;word-break:break-word"><tbody><tr><td style="padding:30px 32px 18px">'+header(p)+'</td></tr>'+
      template.blocks.map(b=>'<tr><td style="padding:10px 32px">'+renderBlock(b,p)+'</td></tr>').join("")+
      '<tr><td height="22"></td></tr></tbody></table>';
  }
  function defaults(){
    const starter=(name,subject,blocks)=>({name,subject,blocks,id:crypto.randomUUID(),updatedAt:new Date().toISOString()});
    const h=text=>({type:"heading",text}),t=text=>({type:"text",text}),line=()=>({type:"divider"});
    return [
      starter("Welcome","Welcome to {{business}}, {{name}}",[
        h("Thank you for joining us"),t("Hi {{name}},\n\nWe’re glad you’re here. We’ll send you occasional updates about our work and what’s coming up at {{business}}."),
        line(),t("What would you like to hear about first? Reply to this email and let us know.")]),
      starter("Studio news","A note from {{business}}",[
        h("Behind the scenes"),t("Hi {{name}},\n\nWe’re planning our next season and would love to hear what you have in mind."),
        line(),h("What’s next"),t("Reply with the dates you’re considering. We’ll be in touch to discuss your ideas.")]),
      starter("Gallery guide","How to open your private gallery",[
        h("Find your favourite frames"),t("Hi {{name}},\n\nOpen the private invitation from {{business}} and sign in with {{email}}. If your gallery asks for a password, use the one we shared separately."),
        line(),t("Tap the heart on a photo to select it. Send us your favourites from the gallery when you’re ready.")]),
      starter("Booking follow-up","Your session with {{business}}",[
        h("Let’s plan your session"),t("Hi {{name}},\n\nThanks for your enquiry. Sign in to SolvaFrame using {{email}} to review your request and any available quotation."),
        {type:"button",text:"View my request",url:"https://solvaframe.appwrite.network/?requests=mine"},t("If your plans change, just reply to this email.")])
    ];
  }
  const paths={
    plus:"M5 12h14M12 5v14", heading:"M5 4v16M19 4v16M5 12h14",text:"M4 5h16M4 10h12M4 15h16M4 20h10",
    image:"M3 4h18v16H3zM4 17l5-5 4 4 3-3 5 5M15 8h1v1h-1z",button:"M3 6h18v12H3zM8 12h8",divider:"M2 12h20",
    up:"M5 15l7-7 7 7",down:"M5 9l7 7 7-7",copy:"M8 8h12v13H8zM4 16V3h12",remove:"M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7M14 10v7",
    back:"M20 12H4m7-7-7 7 7 7",edit:"M14 6l4 4m-15 11 5-1L21 7l-4-4L4 16z",
    grip:"M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1",
    desktop:"M2 3h20v14H2zM12 17v4M7 21h10",mobile:"M6 2h12v20H6zM11 18h2",
    close:"M5 5l14 14M19 5 5 19"
  };
  function icon(name){
    return '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==="grip"?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
  }
  function action(cmd,label,glyph,style="",hide=false){
    return '<button type="button" class="ed-btn '+style+'" data-ed="'+cmd+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+(glyph?icon(glyph):"")+(hide?"":esc(label))+'</button>';
  }
  function profile(ws){return {business:ws.name,name:"Jordan",email:"jordan@example.com",color:ws.color}}
  const copyBlock=b=>({type:b.type,...(b.type!=="divider"?{text:String(b.text||"")} : {}),...(["image","button"].includes(b.type)?{url:String(b.url||"")}:{})});
  function used(ws,id){
    return (ws.campaigns||[]).some(c=>c.templateId===id)||(ws.flows||[]).some(f=>f.steps?.some(step=>step.templateId===id));
  }
  async function persist(app,next){
    const ws=app.ws,original=ws.templates;
    ws.templates=next;
    try{
      if(await app.save()===false)throw Error("Save failed");
    }catch(e){
      if(ws.templates===next)ws.templates=original;
      throw e;
    }
  }
  function render(host,app){
    const ws=app.ws,templates=ws.templates||[],p=profile(ws);
    host.innerHTML='<div class="ed-wrap"><div class="ed-row"><p>Build reusable emails for campaigns and automations.</p>'+action("new","New template","plus","ed-primary")+'</div><div class="ed-grid"></div></div>';
    const panel=host.firstElementChild,grid=panel.querySelector(".ed-grid");
    function draw(){
      grid.innerHTML=templates.map((item,index)=>{
        const content=item.blocks.filter(b=>["heading","button","text"].includes(b.type)).slice(0,4);
        const date=new Date(item.updatedAt);
        return '<article class="ed-card" data-index="'+index+'"><button type="button" class="ed-mini" data-ed="edit" aria-label="Edit '+esc(item.name)+'"><span class="ed-page" aria-hidden="true">'+header(p)+
          content.map(b=>'<span class="ed-sample ed-'+b.type+'">'+esc(replace(b.text,p))+'</span>').join("")+'</span></button>'+
          '<div class="ed-info"><h3>'+esc(item.name)+'</h3><p>'+esc(item.subject)+'</p><small>'+(used(ws,item.id)?"In use · ":"")+(Number.isNaN(date.getTime())?"Template":"Updated "+date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}))+'</small></div>'+
          '<div class="ed-actions">'+action("edit","Edit","edit")+action("copy","Duplicate","copy")+action("delete","Delete template","remove","ed-danger",true)+'</div></article>';
      }).join("") || '<div class="ed-empty">Add a template to design your first email.</div>';
    }
    draw();
    let busy=false;
    panel.onclick=async e=>{
      const btn=e.target.closest("[data-ed]");
      if(!btn||busy)return;
      const cmd=btn.dataset.ed,item=templates[Number(btn.closest("article")?.dataset.index)];
      if(cmd==="new"||cmd==="edit")return edit(host,app,item?.id);
      if(!item)return;
      if(cmd==="delete"){
        if(used(ws,item.id))return app.toast("Choose a different template in linked campaigns and automations before deleting.");
        if(!confirm("Delete “"+item.name+"”? This cannot be undone."))return;
      }
      const next=cmd==="copy"?[...templates,{id:app.id(),name:item.name.slice(0,93)+" (copy)",subject:item.subject,blocks:item.blocks.map(copyBlock),updatedAt:new Date().toISOString()}]:templates.filter(t=>t!==item);
      busy=true;btn.disabled=true;
      try{
        await persist(app,next);
        if(panel.isConnected&&app.ws===ws)render(host,app);
        app.toast(cmd==="copy"?"Template duplicated.":"Template deleted.");
      }catch{app.toast("Unable to save templates. Try again.")}
      finally{busy=false;btn.disabled=false}
    };
  }
  function edit(host,app,templateId){
    const ws=app.ws,p=profile(ws),source=ws.templates?.find(t=>t.id===templateId);
    if(templateId && !source){app.toast("Template not found.");return render(host,app)}
    const blocks=source?source.blocks.map(copyBlock):[{type:"heading",text:"Hello {{name}},"},{type:"text",text:"Here’s the latest from {{business}}."}];
    let selected=0,images=false,preview=false,mobile=false,busy=false,drag=null;
    host.innerHTML='<section class="ed-wrap"><div class="ed-row">'+action("back","All templates","back","ed-quiet")+
      '<div class="ed-group">'+action("preview","Preview",null)+action("save","Save template",null,"ed-primary")+'</div></div>'+
      '<div class="ed-fields"><label>Template name<input data-field="name" required maxlength="100" placeholder="Monthly newsletter" value="'+esc(source?.name)+'"></label>'+
      '<label>Email subject<input data-field="subject" required maxlength="180" placeholder="Your subject line" value="'+esc(source?.subject)+'"></label></div>'+
      '<div class="ed-stage"><aside class="ed-side"><h3>Add a block</h3><div class="ed-tools">'+types.map(t=>'<button type="button" class="ed-btn" draggable="true" data-add="'+t+'">'+icon(t)+labels[t]+'</button>').join("")+
      '</div><small>Drag a block into the email or tap to insert after the selection.</small><div class="ed-inspector"></div></aside>'+
      '<div class="ed-board"><div class="ed-toolbar"><div class="ed-group">'+action("desktop","Desktop preview","desktop","",true)+action("mobile","Mobile preview","mobile","",true)+'</div>'+
      '<small class="ed-count"></small></div><div class="ed-content"><div class="ed-prehead"></div><div class="ed-paper">'+header(p)+'<div class="ed-stack"></div></div></div>'+
      '<div class="ed-load"></div></div></div><p class="ed-status" role="status"></p></section>';
    const shell=host.firstElementChild,$=s=>shell.querySelector(s),sidebar=$(".ed-side"),stack=$(".ed-stack"),inspector=$(".ed-inspector"),name=$('[data-field=name]'),subject=$('[data-field=subject]'),status=$(".ed-status");
    const snapshot=()=>JSON.stringify([name.value,subject.value,blocks]);
    const initial=snapshot();
    const say=text=>{status.textContent=text;app.toast(text)};
    const isCurrent=()=>shell.isConnected&&app.ws===ws;
    function paint(){
      sidebar.hidden=preview;
      $(".ed-stage").classList.toggle("ed-preview",preview);
      $(".ed-content").classList.toggle("ed-narrow",mobile);
      for(const type of ["desktop","mobile"])$('[data-ed='+type+']').setAttribute("aria-pressed",String(mobile===(type==="mobile")));
      const previewBtn=$('[data-ed=preview]');
      const toggle=preview?"Resume editing":"Preview";
      previewBtn.textContent=toggle;previewBtn.title=toggle;previewBtn.setAttribute("aria-label",toggle);
      $(".ed-prehead").textContent=replace(subject.value,p)||"Your subject line";
      $(".ed-count").textContent=preview?"Sample recipient · Jordan":blocks.length+" / 40 blocks";
      $(".ed-load").innerHTML=blocks.some(b=>b.type==="image"&&url(b.url))?action("load",images?"Hide remote images":"Load remote images",null,"ed-quiet"):"";
      stack.innerHTML=blocks.map((b,i)=>{
        const fragment=renderBlock(b,p,images?"preview":"placeholder");
        if(preview)return '<section class="ed-static">'+fragment+'</section>';
        return '<div class="ed-block'+(selected===i?" ed-current":"")+'" data-position="'+i+'" role="button" tabindex="0" aria-label="Edit '+labels[b.type]+' block '+(i+1)+'" aria-pressed="'+(selected===i)+'" draggable="true"><span class="ed-grip">'+icon("grip")+'</span>'+fragment+'</div>';
      }).join("")||'<div class="ed-empty">Add a block to start writing</div>';
    }
    function properties(){
      const item=blocks[selected];
      if(!item){inspector.innerHTML="";return}
      const linked=item.type==="button"||item.type==="image";
      const label=item.type==="button"?"Button label":item.type==="image"?"Image description":labels[item.type];
      inspector.innerHTML='<div class="ed-row"><strong>Block '+(selected+1)+'</strong><div class="ed-group">'+
        action("up","Move up","up","",true)+action("down","Move down","down","",true)+action("copy","Duplicate block","copy","",true)+action("remove","Remove block","remove","ed-danger",true)+'</div></div>'+
        (item.type==="divider"?"":'<label>'+label+'<textarea rows="'+(item.type==="text"?6:2)+'" maxlength="4000" required>'+esc(item.text)+'</textarea></label>')+
        (linked?'<label>'+(item.type==="image"?"Image URL":"Destination URL")+'<input type="url" required maxlength="2000" placeholder="https://" value="'+esc(item.url)+'"></label>':"")+
        '<small>Personalise the subject or copy</small><div class="ed-tokens">'+["name","business","email"].map(k=>'<button type="button" data-token="'+k+'">{{'+k+'}}</button>').join("")+'</div>';
      $('[data-ed=up]').disabled=selected===0;
      $('[data-ed=down]').disabled=selected===blocks.length-1;
      if(item.type!=="divider")$("textarea").oninput=e=>{item.text=e.target.value;paint()};
      if(linked)inspector.querySelector("input").oninput=e=>{item.url=e.target.value;images=false;paint()};
    }
    function select(i,focus){
      selected=i;
      paint();properties();
      const block=$('[data-position="'+i+'"]');
      if(focus==="block")block?.focus();
      if(focus==="field"){
        const target=inspector.querySelector("textarea")||inspector.querySelector("button:not(:disabled)");
        target?.focus({preventScroll:true});
        if(matchMedia("(max-width:820px)").matches)inspector.scrollIntoView({block:"nearest"});
      }
    }
    subject.oninput=paint;
    let last=null;
    shell.addEventListener("focusin",e=>{if(e.target===subject||e.target.tagName==="TEXTAREA")last=e.target});
    function insert(item,index,focus=true){
      if(blocks.length>=40)return say("A template can have up to 40 blocks.");
      blocks.splice(index,0,item);select(index,focus?"field":"block");
    }
    function add(type,at){
      const b={type};
      if(type!=="divider")b.text={heading:"New heading",text:"Write your message.",button:"Learn more",image:"Describe this image"}[type];
      if(["button","image"].includes(type))b.url="";
      insert(b,at);
      if(type!=="divider")$("textarea").select();
    }
    function move(from,to,focus="block"){
      if(to<0||to>=blocks.length||to===from)return;
      blocks.splice(to,0,...blocks.splice(from,1));
      select(to,focus);status.textContent="Moved to position "+(to+1)+".";
    }
    async function save(){
      const title=name.value.trim(),line=subject.value.trim();
      if(!title||title.length>100){name.focus();return say("Give this template a name.")}
      if(!line||line.length>180||/[\r\n]/.test(line)){subject.focus();return say("Add a subject of up to 180 characters.")}
      if((ws.templates||[]).some(t=>t.id!==source?.id&&t.name.toLowerCase()===title.toLowerCase())){name.focus();return say("Give this template a distinct name.")}
      try{validate(blocks)}catch(e){
        const index=blocks.findIndex(b=>b.type!=="divider"&&(!b.text?.trim()||b.text.length>4000||(["button","image"].includes(b.type)&&!url(b.url))));
        preview=false;select(Math.max(0,index),"field");
        if(index!==-1&&/HTTPS/.test(e.message))inspector.querySelector("input")?.focus();
        say(e.message);return;
      }
      if(!isCurrent())return;
      if(source&&used(ws,source.id)&&!confirm("Save this template for linked campaigns and automations?"))return;
      const next=[...ws.templates||[]],record={id:source?.id||app.id(),name:title,subject:line,blocks:blocks.map(copyBlock),updatedAt:new Date().toISOString()};
      if(source){
        const i=next.indexOf(source);
        if(i<0)return say("This template has changed. Reopen it before saving.");
        next[i]=record;
      }else next.push(record);
      busy=true;shell.inert=true;status.textContent="Saving template…";
      try{
        await persist(app,next);
        if(isCurrent())render(host,app);
        app.toast("Template saved.");
      }catch{say("Template save failed. Your edits are still here.")}
      finally{busy=false;shell.inert=false}
    }
    shell.onclick=e=>{
      if(busy)return;
      const el=e.target.closest("[data-ed],[data-add],[data-position],[data-token]");
      if(!el)return;
      const {ed,add:type,position,token}=el.dataset;
      if(position!==undefined)return select(Number(position),"field");
      if(type)return add(type,Math.min(blocks.length,selected+1));
      if(token){
        const input=last?.isConnected?last:inspector.querySelector("textarea")||subject;
        const text="{{"+token+"}}";
        if(input.value.length-(input.selectionEnd-input.selectionStart)+text.length>input.maxLength)return say("No room left in this field.");
        input.setRangeText(text,input.selectionStart,input.selectionEnd,"end");
        input.dispatchEvent(new Event("input"));input.focus();return;
      }
      if(ed==="back"){
        if(initial===snapshot()||confirm("Discard unsaved edits?"))render(host,app);
      }else if(ed==="save")save();
      else if(ed==="preview"){preview=!preview;paint()}
      else if(ed==="mobile"||ed==="desktop"){mobile=ed==="mobile";paint()}
      else if(ed==="load"){images=!images;paint()}
      else if(ed==="remove"){
        blocks.splice(selected,1);
        select(Math.min(selected,blocks.length-1),"block");
      }else if(ed==="up"||ed==="down")move(selected,selected+(ed==="up"?-1:1));
      else if(ed==="copy")insert(copyBlock(blocks[selected]),selected+1,false);
    };
    stack.onkeydown=e=>{
      if(e.target.dataset.position===undefined)return;
      const i=Number(e.target.dataset.position);
      if(["Enter"," "].includes(e.key)){e.preventDefault();select(i,"field")}
      if(e.altKey&&["ArrowUp","ArrowDown"].includes(e.key)){
        e.preventDefault();move(i,i+(e.key==="ArrowUp"?-1:1));
      }
    };
    shell.ondragstart=e=>{
      const source=e.target.closest("[data-add],[data-position]");
      if(preview||!source||busy){e.preventDefault();return}
      drag=source.dataset.add?{type:source.dataset.add}:{index:Number(source.dataset.position)};
      e.dataTransfer.effectAllowed=drag.type?"copy":"move";
      e.dataTransfer.setData("text/plain","SolvaMail block");
    };
    const spot=e=>{
      const i=[...stack.children].findIndex(el=>e.clientY<el.getBoundingClientRect().top+el.offsetHeight/2);
      return i<0?blocks.length:i;
    };
    function clear(){
      stack.querySelector(".ed-before")?.classList.remove("ed-before");stack.classList.remove("ed-end");
    }
    const paper=$(".ed-paper");
    paper.ondragover=e=>{
      if(!drag)return;
      e.preventDefault();clear();
      const i=spot(e);
      if(i===blocks.length)stack.classList.add("ed-end");else stack.children[i]?.classList.add("ed-before");
    };
    paper.ondrop=e=>{
      e.preventDefault();
      if(!drag||busy)return;
      const at=spot(e);clear();
      if(drag.type)add(drag.type,at);
      else move(drag.index,at>drag.index?at-1:at);
      drag=null;
    };
    paper.ondragleave=e=>{if(!paper.contains(e.relatedTarget))clear()};
    shell.ondragend=()=>{drag=null;clear()};
    paint();properties();
  }
  root.Designer={render,edit,defaults,html};
})(window);
