// Only positions within a link's existing snapshot are sent to the client.
function albumInfo(g,s){
  if(!s.mediaIds?.length||(!g.groups?.length&&!g.coverId&&!g.albumSort&&!g.organized))return;
  const byId=new Map(g.media.map(m=>[m.id,m]));
  const media=s.mediaIds.map(id=>byId.get(id));
  const used=new Set(media.map(m=>m?.groupId));
  const groups=(g.groups||[]).filter(group=>used.has(group.id));
  const groupNumbers=new Map(groups.map((x,i)=>[x.id,i]));
  const assign=media.map(m=>groupNumbers.get(m?.groupId)??-1);
  const info={names:groups.map(x=>x.name),assign};
  if(groups.some(x=>x.caption))info.sections=groups.map(x=>x.caption||"");
  const wanted=s.cover||g.coverId;
  const cover=media.findIndex(m=>m&&(!wanted||m.id===wanted)&&m.type.startsWith("image/"));
  if(cover>=0)info.cover=cover;
  if(g.albumSort&&g.albumSort!=="Upload order")info.order=sortAlbum(media.map((_,i)=>i),g.albumSort,i=>media[i]?.name||"",i=>assign[i]);
  return info;
}
const albumSorts=["Upload order","Newest first","Name A–Z","Name Z–A","Group order"];
function sortAlbum(indices,mode,name,group){
  const a=indices.slice();
  if(mode==="Newest first")a.reverse();
  if(mode==="Name A–Z"||mode==="Name Z–A"){
    const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
    a.sort((i,j)=>collator.compare(name(i),name(j))*(mode==="Name A–Z"?1:-1));
  }
  if(mode==="Group order")a.sort((i,j)=>(group(i)<0?Infinity:group(i))-(group(j)<0?Infinity:group(j)));
  return a;
}
function albumOptions(values){
  return values.map(x=>'<option>'+esc(x)+'</option>').join("");
}
function albumFilter(names,includeLoose){
  return '<option value="all">All groups</option>'+names.map((name,i)=>'<option value="'+i+'">'+esc(name)+'</option>').join("")+
    (includeLoose?'<option value="-1">Ungrouped</option>':"");
}
function coverPhoto(g){
  return g.media.find(x=>x.id===g.coverId&&x.type.startsWith("image/"))||g.media.find(x=>x.type.startsWith("image/"));
}
acts.organizeGallery=id=>{
  const g=galleryGet(id);
  if(!g||role!=="creator")return;
  clearPreviews();
  const items=galleryMedia(g),groups=(g.groups||[]).map(x=>({...x})),assign=items.map(x=>x.groupId||""),selected=new Set();
  const links=user?linksOf(g).filter(x=>x.active&&x.registered&&x.route&&x.root&&x.mediaIds&&!x.cleanup&&!expiredLink(x)):[];
  let cover=items.find(m=>m.id===g.coverId)?.id||"",filter="all";
  modal("Cover & groups",`<section id="organizer">
    <p class="muted">Choose a cover, arrange groups and select files to move together. Removing a group keeps its files.</p>
    <div class="albumTools"><input id="groupName" maxlength="60" placeholder="New group name" aria-label="New group name"><button id="addGroup">Create group</button></div>
    <div id="groupList"></div>
    <div class="albumTools"><select id="groupFilter" aria-label="Filter files"></select><select id="groupSort" aria-label="Default sort">${albumOptions(albumSorts)}</select><button id="autoCover">Automatic cover</button></div>
    <div class="albumTools"><button id="selectVisible">Select visible</button><button id="clearSelection">Clear</button><select id="moveTo" aria-label="Destination group"></select><button id="moveFiles"></button></div>
    <div id="albumTiles"></div>
    ${links.length?'<label class="applyAlbum"><input type="checkbox" id="updateAlbum"> Update '+links.length+' existing link(s) on next open. Only previously shared files appear. Individual cover overrides take priority.</label>':""}
    <p id="albumMessage" role="status"></p><div class="actions"><button id="saveAlbum" class="primary">Save cover & groups</button><button id="cancelAlbum">Cancel</button></div>
    </section>`);
  const sort=$("#groupSort"),list=$("#groupList"),tiles=$("#albumTiles"),notice=$("#albumMessage"),filterBox=$("#groupFilter"),dest=$("#moveTo");
  sort.value=g.albumSort||"Upload order";
  const groupIndex=i=>groups.findIndex(x=>x.id===assign[i]);
  const visible=i=>filter==="all"||filter===assign[i];
  const cards=items.map((m,i)=>{
    const card=document.createElement("article");
    card.innerHTML='<label><input type="checkbox" aria-label="Select '+esc(m.name)+'"><span class="albumArt">'+(m.type.startsWith("image/")?"Loading…":"Video")+'</span><strong>'+esc(m.name)+'</strong></label><small></small>'+
      (m.type.startsWith("image/")?'<button class="small">Use as cover</button>':"");
    card.querySelector("input").onchange=e=>{if(e.target.checked)selected.add(i);else selected.delete(i);count()};
    const b=card.querySelector("button");
    if(b)b.onclick=()=>{cover=m.id;paint()};
    return card;
  });
  function count(){
    $("#moveFiles").textContent="Move selected ("+selected.size+")";
    $("#moveFiles").disabled=!selected.size;
    cards.forEach((card,i)=>card.querySelector("input").checked=selected.has(i));
  }
  function paint(){
    const order=sortAlbum(items.map((_,i)=>i),sort.value,i=>items[i].name,groupIndex);
    const active=cover||items.find(m=>m.type.startsWith("image/"))?.id;
    for(const i of order){
      const card=cards[i],b=card.querySelector("button");
      card.hidden=!visible(i);
      card.querySelector("small").textContent=groups[groupIndex(i)]?.name||"Ungrouped";
      if(b){const on=items[i].id===active;b.textContent=on?"✓ Cover":"Use as cover";b.setAttribute("aria-pressed",String(on))}
      tiles.append(card);
    }
    count();
  }
  let dragged;
  function renderGroups(){
    list.replaceChildren();
    const options=groups.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")+'<option value="">Ungrouped</option>';
    filterBox.innerHTML='<option value="all">All groups</option>'+options;
    filterBox.value=filter;
    dest.innerHTML=options;
    groups.forEach((group,n)=>{
      const row=document.createElement("div");row.className="albumTools";
      row.innerHTML='<input aria-label="Rename group '+(n+1)+'" maxlength="60"><small>'+assign.filter(a=>a===group.id).length+' files</small><button aria-label="Move group earlier">↑</button><button aria-label="Move group later">↓</button><button>Remove</button>';
      const input=row.querySelector("input");input.value=group.name;
      input.onchange=()=>{
        const name=input.value.trim();
        if(!valid(name,group)){input.value=group.name;return}
        group.name=name;renderGroups();
      };
      const [up,down,remove]=row.querySelectorAll("button");
      const shift=j=>{[groups[n],groups[j]]=[groups[j],groups[n]];renderGroups()};
      up.disabled=!n;down.disabled=n===groups.length-1;
      up.onclick=()=>shift(n-1);down.onclick=()=>shift(n+1);
      remove.onclick=()=>{
        groups.splice(n,1);assign.forEach((v,i)=>{if(v===group.id)assign[i]=""});
        if(filter===group.id)filter="all";renderGroups();
      };
      row.draggable=true;
      const grip=document.createElement("span");grip.draggable=true;grip.className="dragGrip";grip.textContent="⠿ Drag";row.prepend(grip);
      row.ondragstart=e=>{dragged=n;e.dataTransfer.setData("text/plain",String(n))};
      row.ondragover=e=>e.preventDefault();
      row.ondrop=e=>{
        e.preventDefault();if(dragged===undefined)return;
        groups.splice(n,0,groups.splice(dragged,1)[0]);dragged=undefined;
        sort.value="Group order";renderGroups();
      };
      row.ondragend=()=>dragged=undefined;
      const caption=document.createElement("input");
      caption.placeholder="Optional section introduction";caption.maxLength=120;
      caption.setAttribute("aria-label","Introduction for "+group.name);
      caption.value=group.caption||"";
      caption.oninput=()=>{group.caption=caption.value.trim();sort.value="Group order"};
      row.append(caption);list.append(row);
    });
    paint();
  }
  function valid(name,except){
    notice.textContent="";
    if(!name||groups.some(x=>x!==except&&x.name.toLowerCase()===name.toLowerCase())||["ungrouped","all groups"].includes(name.toLowerCase())){
      notice.textContent="Choose a unique group name.";return false;
    }
    return true;
  }
  $("#addGroup").onclick=()=>{
    const name=$("#groupName").value.trim();
    if(!valid(name))return;
    const id=uid();groups.push({id,name});$("#groupName").value="";renderGroups();dest.value=id;
  };
  $("#groupName").onkeydown=e=>{if(e.key==="Enter")$("#addGroup").click()};
  filterBox.onchange=()=>{filter=filterBox.value;paint()};
  sort.onchange=paint;
  $("#selectVisible").onclick=()=>{items.forEach((_,i)=>{if(visible(i))selected.add(i)});count()};
  $("#clearSelection").onclick=()=>{selected.clear();count()};
  $("#moveFiles").onclick=()=>{for(const i of selected)assign[i]=dest.value;selected.clear();renderGroups()};
  $("#autoCover").onclick=()=>{cover="";paint()};
  $("#cancelAlbum").onclick=()=>galleryView(id);
  $("#saveAlbum").onclick=async()=>{
    if(writing||dirty){notice.textContent="Finish saving the studio first.";return}
    const targets=$("#updateAlbum")?.checked?links:[];
    try{
      await lockGallery(async()=>{
        g.groups=groups;g.coverId=cover;g.albumSort=sort.value;g.organized=true;
        items.forEach((m,i)=>{if(assign[i])m.groupId=assign[i];else delete m.groupId});
        await linkSave();
        let failed=0;
        for(const link of targets){
          try{await api(linkRows+"/"+link.route,"PATCH",{data:await directoryData(g,link)})}
          catch{failed++}
        }
        if(failed)throw Error("Saved to studio. "+failed+" link updates failed. Retry to apply.");
      });
      render();galleryView(id);
    }catch(e){notice.textContent=e.message}
  };
  renderGroups();
  mediaObserver=autoPhotos(tiles,items.flatMap((m,i)=>m.type.startsWith("image/")?[[cards[i].querySelector(".albumArt"),{m,cover:true}]]:[]));
};

// The selection belongs to this viewing session, independently of proof favourites.
function downloadMenu(host,order,names,groupFor,selected,save){
  host.innerHTML='<button class="pickCurrent"></button><select aria-label="Download scope"></select><button class="primary getFiles">Download</button><small role="status"></small>';
  const pick=host.querySelector("button"),scope=host.querySelector("select"),get=host.querySelector(".getFiles");
  const counts=new Map();
  for(const i of order)counts.set(groupFor(i),(counts.get(groupFor(i))||0)+1);
  const groupKeys=names.map((_,i)=>i).filter(i=>counts.has(i));
  if(counts.has(-1)&&names.length)groupKeys.push(-1);
  let current,locked=false;
  function paint(i,busy=false){
    const changed=i!==current;current=i;locked=busy;
    const old=scope.value;
    const group=groupFor(i);
    const groupOptions=groupKeys.map(k=>'<option value="'+(k===group?"group":"album"+k)+'">Group · '+esc(names[k]||"Ungrouped")+' ('+counts.get(k)+')</option>').join("");
    scope.innerHTML='<option value="one">This file</option>'+
      groupOptions+
      '<option value="selected" '+(!selected.size?"disabled":"")+'>Selected ('+selected.size+')</option><option value="all">All files ('+order.length+')</option>';
    if(!changed&&old&&!(old==="selected"&&!selected.size))scope.value=old;
    pick.textContent=selected.has(i)?"✓ Selected":"Select";
    pick.setAttribute("aria-pressed",String(selected.has(i)));
    get.disabled=scope.disabled=pick.disabled=busy;
  }
  pick.onclick=()=>{if(locked)return;if(selected.has(current))selected.delete(current);else selected.add(current);paint(current);host.dispatchEvent(new Event("selectionchange"))};
  get.onclick=()=>{
    if(locked)return;
    const mode=scope.value,group=mode.startsWith("album")?Number(mode.slice(5)):groupFor(current),isGroup=mode==="group"||mode.startsWith("album");
    const indices=mode==="one"?[current]:isGroup?order.filter(j=>groupFor(j)===group):mode==="selected"?order.filter(j=>selected.has(j)):order;
    if(indices.length)save(indices,mode!=="one",isGroup?names[group]||"Ungrouped":mode);
  };
  return paint;
}
function studioCollection(g,items){
  if(!items.length)return;
  const grid=$("#modal-content .grid.two"),cards=[...grid.children],groups=g.groups||[],names=groups.map(x=>x.name);
  const group=i=>groups.findIndex(x=>x.id===items[i].groupId);
  const bar=document.createElement("div");bar.className="albumTools";
  bar.innerHTML='<select aria-label="Show group">'+albumFilter(names,items.some((m,i)=>group(i)<0))+'</select><select aria-label="Sort files">'+albumOptions(albumSorts)+'</select>';
  grid.before(bar);
  const [filter,sort]=bar.querySelectorAll("select");sort.value=g.albumSort||"Upload order";
  const selected=new Set();
  let order;
  function paint(){
    order=sortAlbum(items.map((_,i)=>i),sort.value,i=>items[i].name,group);
    for(const i of order){
      cards[i].hidden=filter.value!=="all"&&group(i)!==Number(filter.value);
      grid.append(cards[i]);
    }
  }
  filter.onchange=sort.onchange=paint;
  const allowed=role==="creator"||g.status==="Ready";
  const checks=[];
  const chosenCover=coverPhoto(g)?.id;
  cards.forEach((card,i)=>{
    const m=items[i],box=card.querySelector(".media-proof");
    const stamp=document.createElement("small");
    stamp.textContent=(chosenCover===m.id?"Cover · ":"")+(names[group(i)]||"Ungrouped");
    card.querySelector("p").before(stamp);
    if(!allowed)return;
    const check=document.createElement("input");check.type="checkbox";checks[i]=check;
    const label=document.createElement("label");label.className="filePick";label.append(check,"Select");card.querySelector(".actions").prepend(label);
    check.onchange=()=>check.checked?selected.add(i):selected.delete(i);
    const open=document.createElement("button");open.className="small";open.textContent="Open";
    card.querySelector(".actions").append(open);
    open.onclick=()=>{
      const d=document.createElement("dialog");d.className="studioPhoto";
      d.innerHTML='<div class="albumTools"><strong>'+esc(m.name)+'</strong><button>Close ×</button></div><div class="albumLarge"></div><div class="fileMenu"></div>';
      document.body.append(d);
      const area=d.querySelector(".albumLarge"),menu=d.querySelector(".fileMenu");
      const preview=box.querySelector("img");
      if(preview){
        const canvas=document.createElement("canvas");canvas.width=preview.naturalWidth;canvas.height=preview.naturalHeight;
        if(canvas.width&&canvas.height){canvas.getContext("2d").drawImage(preview,0,0);area.append(canvas)}
      }else area.textContent="Preview unavailable. You can still save the file.";
      d.querySelector("button").onclick=()=>d.close();d.onclose=()=>d.remove();
      menu.addEventListener("selectionchange",()=>checks[i].checked=selected.has(i));
      const update=downloadMenu(menu,order,names,group,selected,async(indices,zip,suffix)=>{
        const status=menu.querySelector("small");
        let sink;
        writing++;update(i,true);
        try{
          if(!zip){await downloadOriginal(m);return}
          const media=indices.map(n=>({...items[n],chunks:mediaParts(items[n])}));
          const parts=new Map(media.flatMap(item=>item.chunks.map(id=>[id,item])));
          const filename=zipName(g.title)+"-"+zipName(suffix)+".zip",buffers=[];
          if(window.showSaveFilePicker)sink=await(await window.showSaveFilePicker({suggestedName:filename})).createWritable();
          else if(media.reduce((n,m)=>n+m.size,0)>500000000)throw Error("Use desktop Chrome or Edge for large ZIP files.");
          await galleryZip(media,async key=>(await readOriginalPart(parts.get(key),key)).arrayBuffer(),
            bytes=>sink?sink.write(bytes):buffers.push(bytes),n=>status.textContent="Packing "+n+" of "+indices.length,n=>indices[n]+1);
          if(sink)await sink.close();else download(filename,new Blob(buffers,{type:"application/zip"}));
          status.textContent="Download prepared.";
        }catch(e){if(sink)await sink.abort().catch(()=>{});status.textContent=e.message}
        finally{writing--;update(i)}
      });
      update(i);d.showModal();
    };
    box.onclick=e=>{if(e.target.tagName==="IMG")open.click()};
  });
  paint();
}
