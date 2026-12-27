// A flow is an ordered list. Each delay is relative to the previous step.
(() => {
  "use strict";
  const triggers = {
    "contact.added": "Contact added",
    "booking.confirmed": "Booking confirmed",
    "booking.reminder": "Booking reminder",
    "gallery.ready": "Gallery ready",
    "gallery.expiring": "Gallery expiring",
    "invoice.due": "Invoice due",
    "order.received": "Order received",
    custom: "Custom event"
  };
  // Starter suggestions use template names. Missing templates must be selected before saving.
  const recipes = [
    ["Welcome series", "Solvaton", "contact.added", "spark", [["Welcome", 0], ["Studio news", 72]]],
    ["Gallery follow-up", "SolvaFrame", "gallery.ready", "gallery", [["Gallery guide", 0], ["", 48]]],
    ["Booking confirmation", "Island Soul", "booking.confirmed", "calendar", [["", 0]]],
    ["Session reminder", "SpiceFrame Studios", "booking.reminder", "clock", [["", 0]]],
    ["Order thank-you", "SolvaHub", "order.received", "order", [["", 0], ["", 168]]],
    ["New member lessons", "VolleyKnowledge", "contact.added", "letter", [["Welcome", 0], ["", 24], ["", 48]]]
  ];
  const paths = {
    spark:"M12 2 9 9l-7 3 7 3 3 7 3-7 7-3-7-3zM20 1v5M17.5 3.5h5",
    clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
    gallery:"M3 4h18v16H3zM3 17l5-5 3 3 4-5 6 7M8 8h.01",
    calendar:"M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 15l2 2 5-4",
    order:"M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3",
    letter:"M3 5h18v14H3zM3 5l9 8 9-8",
    plus:"M5 12h14M12 5v14", arrow:"M4 12h16m-6-6 6 6-6 6",
    up:"M12 20V4m-6 6 6-6 6 6",down:"M12 4v16m-6-6 6 6 6-6",
    trash:"M3 6h18M6 6l1 15h10l1-15M10 10v7m4-7v7M9 6V3h6v3",
    drag:"M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1"
  };
  const glyph = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==="drag"?3.2:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
  const duration = n => !n ? "At trigger" : n%24===0 ? n/24+" day"+(n===24?"":"s") : n+" hour"+(n===1?"":"s");
  const count = n => n+" email"+(n===1?"":"s");
  function render(host,app){
    const ws=app.ws, esc=v=>app.esc(String(v??""));
    const flows=ws.flows ||= [];
    const tpl = id=>ws.templates.find(t=>t.id===id);
    const root=document.createElement("section");
    root.className="flowUI";host.replaceChildren(root);
    const $=s=>root.querySelector(s);
    let saving=false;
    function say(t,err=false){
      const target=$(".flowNote");
      if(target){target.textContent=t;target.classList.toggle("flowError",err)}
    }
    function button(action,label,cls="",idx="",icon=""){
      return '<button type="button" data-flow-act="'+action+'" data-i="'+idx+'" class="flowBtn '+cls+'">'+(icon?glyph(icon):"")+esc(label)+'</button>';
    }
    function options(list,selected){
      return list.map(([value,label])=>'<option value="'+esc(value)+'" '+(value===selected?"selected":"")+'>'+esc(label)+'</option>').join("");
    }
    function summary(){
      return '<div class="flowNote" role="status" aria-live="polite"></div>';
    }
    function review(){
      return '<div class="flowReview">'+glyph("letter")+'<span>New events prepare drafts for review. No email is sent automatically.</span></div>';
    }
    async function commit(change,message){
      if(saving)return;
      saving=true;
      const previous=flows.slice();
      const disabled=[...root.querySelectorAll("button:enabled,input:enabled,select:enabled")];
      disabled.forEach(n=>n.disabled=true);root.setAttribute("aria-busy","true");say("Saving…");
      try{
        change();
        if((await app.save())===false)throw Error("Save failed");
      }catch{
        flows.splice(0,flows.length,...previous);
        disabled.forEach(n=>n.disabled=false);
        say("Could not save the automation. Check your connection and try again.",true);
        return;
      }finally{saving=false;root.removeAttribute("aria-busy")}
      if(host.contains(root))overview();
      app.toast(message);
    }
    function overview(){
      const active=flows.filter(f=>f.active).length;
      root.innerHTML='<div class="flowBar"><div><h2>Workflows</h2><p>'+active+' active · '+(flows.length-active)+' paused</p></div>'+
        button("new","New workflow","flowPrimary","","plus")+'</div>'+summary()+review()+
        '<div class="flowList">'+(flows.length?flows.map((f,i)=>
          '<article class="flowRow"><div class="flowCopy"><h3>'+esc(f.name)+'</h3><p>'+esc(triggers[f.trigger])+' · '+count(f.steps.length)+(f.tag?' · '+esc(f.tag):'')+'</p></div>'+
          '<div class="flowTools"><button class="flowSwitch" type="button" data-flow-act="toggle" data-i="'+i+'" aria-pressed="'+!!f.active+'" aria-label="'+esc((f.active?"Pause ":"Activate ")+f.name)+'"><span></span>'+(f.active?'Active':'Paused')+'</button>'+
          button("edit","Edit","",i)+button("duplicate","Duplicate","",i)+
          '<button class="flowBtn flowDelete" type="button" data-flow-act="delete" data-i="'+i+'" aria-label="Delete '+esc(f.name)+'" title="Delete workflow">'+glyph("trash")+'</button></div></article>').join("") :
          '<div class="flowEmpty"><h3>Start with a trigger</h3><p>Choose a recipe below or build your own sequence. You can review each template before activating it.</p></div>')+'</div>'+
        '<h2 class="flowTitle">Starter recipes</h2><p>Adapt a sequence to this business. Select templates for any empty steps.</p>'+
        '<div class="flowCards">'+recipes.map(([name,brand,trigger,icon,steps],i)=>
          '<button type="button" class="flowCard" data-flow-act="recipe" data-i="'+i+'"><span class="flowBrand"><span class="flowGlyph">'+glyph(icon)+'</span>'+esc(brand)+'</span><strong>'+esc(name)+'</strong><span class="flowCaption">'+esc(triggers[trigger])+' · '+count(steps.length)+'</span><span class="flowLink">Use recipe '+glyph("arrow")+'</span></button>').join("")+'</div>';
      root.onclick=e=>{
        const b=e.target.closest("[data-flow-act]");if(!b||saving)return;
        const i=Number(b.dataset.i),f=flows[i];
        switch(b.dataset.flowAct){
          case "new":return edit();
          case "recipe":return edit(undefined,recipes[i]);
          case "edit":return edit(f);
          case "duplicate":return edit(f,null,true);
          case "toggle":
            if(!f.active&&(!f.steps.length||f.steps.some(s=>!tpl(s.templateId))))return say("Edit the workflow to replace missing templates before activating it.",true);
            return commit(()=>{flows[i]={...f,active:!f.active}},f.active?"Workflow paused.":"Workflow active for new events.");
          case "delete":
            if(confirm('Delete “'+f.name+'”? This stops future triggers.'))return commit(()=>flows.splice(i,1),"Workflow deleted.");
        }
      };
    }
    function edit(original,recipe,copy=false){
      const fresh=()=>({id:app.id(),templateId:"",delayHours:0});
      const draft=original?{...original,steps:original.steps.map(s=>({...s}))}:{
        id:app.id(),name:recipe?.[0]||"",active:false,trigger:recipe?.[2]||"contact.added",tag:"",
        steps:recipe?recipe[4].map(([name,delayHours])=>({...fresh(),templateId:ws.templates.find(t=>name&&t.name===name)?.id||"",delayHours})):[fresh()]
      };
      if(copy){draft.id=app.id();draft.name=(draft.name.slice(0,73)+" (copy)");draft.active=false;draft.steps.forEach(s=>s.id=app.id())}
      const tags=[...new Set((ws.contacts||[]).flatMap(c=>c.tags||[]))];
      root.innerHTML='<form class="flowEditor"><div class="flowBar"><h2>'+(original&&!copy?"Edit workflow":"New workflow")+'</h2>'+button("cancel","Back to workflows")+'</div>'+
        '<label class="flowName">Workflow name<input name="flowName" value="'+esc(draft.name)+'" required maxlength="80" placeholder="New client welcome"></label>'+
        '<div class="flowCanvas"><div class="flowNode flowStart"><div class="flowBar"><h3>'+glyph("spark")+' Start when</h3></div><div class="flowFields">'+
        '<label>Trigger<select name="trigger">'+options(Object.entries(triggers),draft.trigger)+'</select></label>'+
        '<label class="flowTag">Contact tag (optional)<input list="flowTags" name="tag" maxlength="50" value="'+esc(draft.tag)+'" placeholder="All tags"><datalist id="flowTags">'+options(tags.map(t=>[t,t]),null)+'</datalist></label></div>'+
        '<p class="flowHint"></p></div><div class="flowSteps"></div>'+
        '<div class="flowEnd">'+button("add","Add email","","","plus")+'</div></div>'+
        '<div class="flowFoot"><label><input type="checkbox" name="active" '+(draft.active?"checked":"")+'> Activate for new events</label><button type="submit" class="flowBtn flowPrimary">Save workflow</button></div>'+summary()+review()+'</form>';
      const form=$("form"),el=form.elements;
      function trigger(){
        const contact=el.trigger.value==="contact.added";
        $(".flowTag").hidden=!contact;
        $(".flowHint").textContent=contact?"Only new contacts with consent qualify. Leave the tag blank to include every eligible contact.":"Starts when a matching event reaches this workspace.";
      }
      function updateTimes(){
        let total=0;
        root.querySelectorAll(".flowStep").forEach((node,i)=>{
          const wait=node.querySelector('[name="wait"]'),hours=Number(wait.value)*Number(node.querySelector('[name="unit"]').value);
          draft.steps[i].delayHours=hours;
          total+=hours;
          node.querySelector(".flowDue").textContent=total?duration(total)+" after trigger":"At trigger";
        })
      }
      function paint(){
        $(".flowSteps").innerHTML=draft.steps.map((s,i)=>{
          const days=s.delayHours>=24&&s.delayHours%24===0;
          const ctl=(act,name,off)=>'<button type="button" class="flowBtn" data-flow-act="'+act+'" aria-label="'+name+' email '+(i+1)+'" title="'+name+'" '+(off?'disabled':'')+'>'+glyph(act)+'</button>';
          return '<div class="flowStep flowNode" data-pos="'+i+'"><div class="flowBar"><h3><span draggable="true" class="flowGrip" title="Drag to reorder">'+glyph("drag")+'</span>Email '+(i+1)+'</h3><div class="flowTools">'+ctl("up","Move up",i===0)+ctl("down","Move down",i===draft.steps.length-1)+ctl("trash","Remove",draft.steps.length===1)+'</div></div>'+
            '<div class="flowFields"><label>Message template<select name="template" required>'+options([["","Select template"],...ws.templates.map(t=>[t.id,t.name])],s.templateId)+'</select></label>'+
            '<label>Wait '+(i?"after previous email":"after trigger")+'<span class="flowDelay"><input type="number" name="wait" min="0" step="1" max="'+(days?365:8760)+'" required value="'+(days?s.delayHours/24:s.delayHours)+'"><select aria-label="Wait unit for email '+(i+1)+'" name="unit">'+options([["1","Hours"],["24","Days"]],days?"24":"1")+'</select></span></label></div>'+
            '<div class="flowMeta"><span class="flowSubject">'+esc(tpl(s.templateId)?.subject||"Choose an email")+'</span><span class="flowDue"></span></div></div>';
        }).join("");
        if(!ws.templates.length)$(".flowSteps").insertAdjacentHTML("beforeend",'<div class="flowNode"><p>Create a template before saving this workflow.</p>'+button("templates","Open templates")+'</div>');
        $('[data-flow-act="add"]').disabled=draft.steps.length>=10;
        updateTimes();
      }
      function move(from,to){
        if(saving||from===to||to<0||to>=draft.steps.length||!draft.steps[from])return;
        draft.steps.splice(to,0,draft.steps.splice(from,1)[0]);paint();
        $('.flowStep[data-pos="'+to+'"] select').focus();
      }
      let dragging=null;
      const zone=$(".flowSteps");
      zone.ondragstart=e=>{
        if(!e.target.closest(".flowGrip")||saving)return e.preventDefault();
        dragging=Number(e.target.closest(".flowStep").dataset.pos);e.dataTransfer.setData("text/plain",String(dragging));e.dataTransfer.effectAllowed="move";
      };
      const clear=()=>zone.querySelectorAll(".flowTarget").forEach(n=>n.classList.remove("flowTarget"));
      zone.ondragover=e=>{const node=e.target.closest(".flowStep");if(node&&dragging!==null){e.preventDefault();clear();node.classList.add("flowTarget")}};
      zone.ondragend=()=>{dragging=null;clear()};
      zone.ondrop=e=>{e.preventDefault();const node=e.target.closest(".flowStep");clear();if(dragging!==null&&node)move(dragging,Number(node.dataset.pos));dragging=null};
      form.oninput=e=>{
        const node=e.target.closest(".flowStep");
        if(!node)return;
        const s=draft.steps[Number(node.dataset.pos)];
        if(e.target.name==="template"){
          s.templateId=e.target.value;node.querySelector(".flowSubject").textContent=tpl(s.templateId)?.subject||"Choose an email";
        }
        if(e.target.name==="unit")node.querySelector("input").max=e.target.value==="24"?365:8760;
        updateTimes();
      };
      el.trigger.onchange=trigger;
      root.onclick=e=>{
        const b=e.target.closest("[data-flow-act]");if(!b||saving)return;
        const i=Number(b.closest(".flowStep")?.dataset.pos);
        switch(b.dataset.flowAct){
          case "cancel":return overview();
          case "templates":if(confirm("Leave this unsaved workflow and open templates?"))app.go("templates");return;
          case "add":if(draft.steps.length<10){draft.steps.push(fresh());paint();$(".flowStep:last-child select").focus()}return;
          case "trash":if(draft.steps.length>1){draft.steps.splice(i,1);paint()}return;
          case "up":return move(i,i-1);
          case "down":return move(i,i+1);
        }
      };
      form.onsubmit=e=>{
        e.preventDefault();
        if(saving)return;
        draft.name=el.flowName.value.trim();draft.trigger=el.trigger.value;
        draft.active=el.active.checked;draft.tag=draft.trigger==="contact.added"?el.tag.value.trim():"";
        updateTimes();
        if(!draft.name){el.flowName.focus();return say("Enter a workflow name.",true)}
        if(!draft.steps.length||draft.steps.some(s=>!tpl(s.templateId)||!Number.isInteger(s.delayHours)||s.delayHours<0||s.delayHours>8760))return say("Choose a template and a valid wait for each email.",true);
        commit(()=>{const index=flows.findIndex(f=>f.id===draft.id);if(index<0)flows.push(draft);else flows[index]=draft},draft.active?"Workflow saved and active.":"Workflow saved as paused.");
      };
      trigger();paint();el.flowName.focus();
    }
    overview();
  }
  window.Flows={render};
})();
