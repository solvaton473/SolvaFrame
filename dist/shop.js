// Only publish catalogue fields. Discount codes and order records stay private.
const shopTypes=["Digital","Print","Album","Package"];
function shopData(){return state.studio.shop||{products:[],discounts:[],open:false}}
function publicCatalogue(){
  const s=shopData();
  if(!s.open||!s.products.length)return;
  return {version:s.version,terms:s.terms,products:s.products.map(({id,name,kind,cents,description})=>({id,name,kind,cents,description}))};
}
const ec=n=>"EC$"+(n/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const saleNext={Requested:["Accepted","Cancelled"],Accepted:["Paid","Cancelled"],Paid:["Fulfilled","Refunded"],Fulfilled:["Refunded"]};
function recordShopChange(shop){
  shop.version=crypto.randomUUID();
  if(!shop.products.length)shop.open=false;
  state.studio.shop=shop;
}
views.shop=()=>{
  const s=shopData(),dirtyCatalogue=s.open&&s.version!==s.published;
  return heading("Photography store","Manage prices, discount codes and orders in Eastern Caribbean dollars.",button("Add product","addProduct","","primary")+button("Store settings","shopSettings"))+
    '<div class="shopBanner"><div><div class="eyebrow">'+(dirtyCatalogue?"Publish required":s.open?"Store open":"Store closed")+'</div><h2>'+esc(state.studio.name)+'</h2><p>'+
    (dirtyCatalogue?"Publish your portfolio to start taking orders at these prices. Previous prices are paused.":s.open?"Orders require studio acceptance. Record payments after receiving them.":"Add products, open the store in settings and publish your portfolio.")+
    '</p></div>'+button("Portfolio website","go","website")+'</div><div class="shopGrid">'+
    s.products.map(x=>'<article class="card"><div class="eyebrow">'+esc(x.kind)+'</div><h3>'+esc(x.name)+'</h3><strong>'+ec(x.cents)+'</strong><p>'+esc(x.description)+'</p><div class="actions">'+button("Edit","addProduct",x.id)+button("Remove","removeProduct",x.id,"small")+'</div></article>').join("")+
    '</div><div class="actions"><h2>Discount codes</h2>'+button("Add code","addDiscount")+'</div>'+
    s.discounts.map(x=>cardRow(x.code,x.percent+"% off · "+(x.end?"Through "+x.end:"No end date"),button("Remove","removeDiscount",x.code))).join("")+
    '<div class="actions"><h2>Orders</h2>'+button("Refresh","go","shop")+'</div><div id="saleList">'+(user?"Loading orders…":"Sign in to receive orders.")+'</div>';
};
acts.addProduct=id=>{
  const s=shopData(),p=s.products.find(x=>x.id===id);
  if(!p&&s.products.length>=24)return toast("This catalogue already has 24 products.");
  form(p?"Edit product":"New product",options("kind","Product type",p?.kind||shopTypes[0],shopTypes)+field("name","Product name","text",p?.name||"",req)+field("amount","Price in EC dollars","number",p?p.cents/100:"",req)+field("description","What’s included","textarea",p?.description||""),v=>{
    const n=cents(v.amount);
    if(!v.name.trim()||v.name.length>80||!Number.isSafeInteger(n)||n<1||n>10000000||v.description.length>400)throw Error("Enter a name up to 80 characters, description up to 400 and price from EC$0.01 to EC$100,000.");
    const item={id:p?.id||crypto.randomUUID(),kind:v.kind,name:v.name.trim(),cents:n,description:v.description.trim()};
    if(p)Object.assign(p,item);else s.products.push(item);
    recordShopChange(s);
  });
};
acts.shopSettings=()=>{
  const s=shopData();
  form("Store settings",options("status","Accept orders",s.open?"Open":"Closed",["Closed","Open"])+
    field("terms","Payment, turnaround and collection instructions","textarea",s.terms||"")+
    '<p>Payment is arranged directly with the studio. Closing stops new orders as soon as your changes sync. Republish to update the public page.</p>',v=>{
    if(v.status==="Open"&&(!s.products.length||!v.terms.trim()))throw Error("Add a product and delivery instructions first.");
    if(v.terms.length>800)throw Error("Keep instructions under 800 characters.");
    s.open=v.status==="Open";s.terms=v.terms.trim();recordShopChange(s);
  });
};
acts.addDiscount=()=>{
  const s=shopData();
  form("New discount",field("code","Code","text","",req)+field("percent","Percentage off","number","",req)+field("end","Last valid day in Grenada (optional)","date"),v=>{
    const code=v.code.trim().toUpperCase(),percent=Number(v.percent);
    if(!/^[A-Z0-9-]{3,32}$/.test(code)||s.discounts.some(d=>d.code===code))throw Error("Use a unique code with 3–32 letters, digits or hyphens.");
    if(!Number.isInteger(percent)||percent<1||percent>95||(v.end&&v.end<today()))throw Error("Choose 1–95% and a current or future date.");
    s.discounts.push({code,percent,end:v.end});state.studio.shop=s;
  });
};
acts.removeProduct=async id=>{
  if(!confirm("Remove this product? Active checkout pauses until you republish."))return;
  const s=shopData();s.products=s.products.filter(x=>x.id!==id);recordShopChange(s);await save("Product removed from the studio catalogue.");render();
};
acts.removeDiscount=async code=>{
  if(!confirm("Disable this discount code?"))return;
  const s=shopData();s.discounts=s.discounts.filter(x=>x.code!==code);await save("Discount removed.");render();
};
async function orderRecords(buyer=false){
  const rows=[];
  for(let offset=0;;offset+=40){
    const result=await service(buyer?"myPurchases":"shopOrders",{offset});
    rows.push(...result.list);
    if(result.list.length<40||offset+40>=result.total)return rows;
  }
}
function orderLines(lines){
  return lines.map(l=>'<div class="lineTotal"><span>'+esc(l.name)+' × '+l.qty+'</span><strong>'+ec(l.cents*l.qty)+'</strong></div>').join("");
}
async function paintOrders(host,buyer=false,slug=""){
  if(!host)return; if(!user?.emailVerification){host.textContent="Verify your email to view orders.";return}
  host.textContent="Loading orders…";
  try{
    const list=(await orderRecords(buyer)).filter(x=>!slug||x.slug===slug);
    if(!host.isConnected)return;
    host.innerHTML=list.map((o,i)=>'<article class="card orderCard"><div class="lineTotal"><strong>'+esc(buyer?o.store:o.client)+'</strong>'+pill(o.status)+'</div><p>'+esc(o.id.slice(-8).toUpperCase())+' · '+esc(dateStr(o.created.slice(0,10)))+' · '+esc(o.email)+'</p>'+
      orderLines(o.lines)+(o.discount?'<p>Discount · '+ec(o.discount)+'</p>':"")+'<h3>Total · '+ec(o.total)+'</h3><p>'+esc(o.note)+'</p><div class="actions">'+
      (buyer?"":(saleNext[o.status]||[]).map(status=>'<button data-order="'+i+'" data-next="'+status+'">'+({Accepted:"Accept",Paid:"Record payment",Fulfilled:"Mark fulfilled",Cancelled:"Cancel order",Refunded:"Record refund"})[status]+'</button>').join("")+'<button data-mailorder="'+i+'">Review email</button>')+
      (!buyer&&o.status==="Paid"&&o.lines.some(l=>["Digital","Package"].includes(l.kind))?'<button data-deliver="'+i+'">Prepare download</button>':"")+
      (o.paidAt?'<button data-receipt="'+i+'">Receipt</button>':"")+'</div><p role="status"></p></article>').join("")||empty("No orders yet.");
    for(const btn of host.querySelectorAll("[data-deliver]"))btn.onclick=()=>{
      const o=list[btn.dataset.deliver];
      modal("Prepare a private download",'<p>Choose a dedicated gallery for '+esc(o.email)+'. Every file in the gallery will be included. Review the contents before sharing.</p>'+state.galleries.map((g,i)=>'<button data-delivery-index="'+i+'">'+esc(g.title)+' · '+g.media.length+' files</button>').join("")+button("Manage galleries","manageDelivery"));
      for(const el of document.querySelectorAll("[data-delivery-index]"))el.onclick=()=>{
        sharePanel(state.galleries[el.dataset.deliveryIndex].id,"Check that only the purchased files are included. Send the link manually.");
        const pick=$("#extraLinks [name=share_download]");
        if(!pick||pick.disabled){$("#linkMsg").textContent="Download unavailable. Review existing links or add the purchased files first.";return}
        for(const box of document.querySelectorAll('#extraLinks [name^="share_"][type=checkbox]'))box.checked=false;
        pick.click();
        $("#f-galleryRecipient").value=o.email;$("#f-galleryRecipient").readOnly=true;
      };
    };
    for(const btn of host.querySelectorAll("[data-order]"))btn.onclick=async()=>{
      const o=list[btn.dataset.order],status=btn.dataset.next;
      if(!confirm(({Paid:"Confirm that you received "+ec(o.total)+" outside SolvaFrame.",Refunded:"Confirm that you returned "+ec(o.total)+" outside SolvaFrame.",Fulfilled:"Confirm that you delivered this order."})[status]||"Change order status to "+status+"?"))return;
      btn.disabled=true;
      try{await service("updateOrder",{id:o.id,status,updated:o.updated});await paintOrders(host)}
      catch(e){btn.closest("article").querySelector("[role=status]").textContent=e.message;btn.disabled=false}
    };
    for(const btn of host.querySelectorAll("[data-mailorder]"))btn.onclick=()=>{
      const o=list[btn.dataset.mailorder];
      studioMail(o.client,"Photography order "+o.id.slice(-8).toUpperCase(),o.lines.map(l=>l.name+" × "+l.qty).join("\n")+"\nTotal · "+ec(o.total)+"\nStatus · "+o.status+"\n"+(shopData().terms||""),{email:o.email});
    };
    for(const btn of host.querySelectorAll("[data-receipt]"))btn.onclick=()=>{
      const o=list[btn.dataset.receipt];
      download("receipt-"+o.id+".txt",new Blob([[o.store,"Order "+o.id,o.client,o.email,...o.lines.map(l=>l.name+" × "+l.qty+" · "+ec(l.cents*l.qty)),"Discount "+ec(o.discount),"Total "+ec(o.total),"Payment recorded "+o.paidAt,o.refundedAt?"Refund recorded "+o.refundedAt:""].join("\n")],{type:"text/plain"}));
    };
  }catch{host.textContent="Orders could not be loaded. Refresh to retry."}
}
async function storefront(main,data,slug){
  const shop=data.shop;
  if(!shop?.products?.length)return;
  const host=document.createElement("section");host.id="printStore";host.className="photoStore";
  main.append(host);
  const key="sf-basket-"+slug+"-"+shop.version;
  let saved={};
  try{saved=JSON.parse(sessionStorage.getItem(key)||"{}")||{}}catch{}
  host.innerHTML='<div class="eyebrow">Photography store</div><h2>Order from '+esc(data.name)+'</h2><p>'+esc(shop.terms)+'</p><form><div class="shopGrid">'+
    shop.products.map((x,i)=>'<article class="card"><div class="eyebrow">'+esc(x.kind)+'</div><h3>'+esc(x.name)+'</h3><p>'+esc(x.description)+'</p><strong>'+ec(x.cents)+'</strong><label>Quantity<input type="number" min="0" max="50" step="1" value="0" data-qty="'+i+'"></label></article>').join("")+
    '</div><div class="checkoutBox"><h3 id="shopSum"></h3><p>All prices are in EC dollars. No online charge. The studio confirms availability, payment and delivery.</p><div id="orderAuth"></div><div id="quoteBox" role="status"></div></div></form><details><summary>My orders</summary><div class="mySales"></div></details>';
  const form=host.querySelector("form"),inputs=[...form.querySelectorAll("[data-qty]")],auth=host.querySelector("#orderAuth"),notice=host.querySelector("#quoteBox");
  for(const input of inputs)input.value=Number(saved[input.dataset.qty])||0;
  const cart=()=>inputs.map((el,i)=>({id:shop.products[i].id,qty:Number(el.value)})).filter(l=>l.qty>0);
  let quote,ref=crypto.randomUUID(),seq=0;
  function recalculate(){
    quote=null;seq++;notice.textContent="";
    const sub=inputs.reduce((s,el,i)=>s+Number(el.value)*shop.products[i].cents,0);
    host.querySelector("#shopSum").textContent="Subtotal · "+ec(sub);
    try{sessionStorage.setItem(key,JSON.stringify(inputs.map(el=>el.value)))}catch{}
  }
  form.oninput=recalculate;recalculate();
  try{
    if(!user&&params.has("secret")&&sessionStorage.getItem("sf-nonce")){
      const nonce=sessionStorage.getItem("sf-nonce");sessionStorage.removeItem("sf-nonce");
      if(nonce&&params.get("sf")===nonce)await api("/account/sessions/token","POST",{userId:params.get("userId"),secret:params.get("secret")});
    }
    if(!user)user=await api("/account");
    if(!user.emailVerification){auth.innerHTML='<p>Verify your email before ordering, or sign out and use a verified account.</p><button type="button">Sign out</button>';auth.querySelector("button").onclick=signout;host.querySelector("details").hidden=true;return}
  }catch{
    auth.innerHTML='<button type="button" class="primary">Sign in to order</button><p>Use your verified email or Google account.</p>';
    auth.querySelector("button").onclick=login;host.querySelector("details").hidden=true;return;
  }
  const orders=host.querySelector(".mySales");
  host.querySelector("details").ontoggle=e=>{if(e.target.open)paintOrders(orders,true,slug)};
  auth.innerHTML=field("orderName","Name","text",user.name||"",req)+field("note","Photo numbers, gallery name and order details","textarea","")+
    field("coupon","Discount code (optional)","text","")+'<div class="actions"><button class="primary">Review total</button><button type="button" id="shopExit">Sign out</button></div>';
  $("#shopExit").onclick=signout;
  form.elements.note.maxLength=500;form.elements.orderName.maxLength=80;
  const args=()=>({slug,version:shop.version,cart:cart(),coupon:form.elements.coupon.value.trim()});
  form.onsubmit=async e=>{
    e.preventDefault();
    const ticket=++seq;
    if(!cart().length){notice.textContent="Choose a quantity first.";return}
    notice.textContent="Checking prices…";
    try{
      const result=await service("shopQuote",args());if(ticket!==seq)return;
      quote=result;
      notice.innerHTML=orderLines(quote.lines)+'<p>Discount · '+ec(quote.discount)+'</p><h3>Total · '+ec(quote.total)+'</h3><button type="button" id="placeOrder" class="primary">Submit order request</button>';
      $("#placeOrder").onclick=async()=>{
        if(!quote||ticket!==seq||$("#placeOrder").disabled)return;
        const values={...args(),total:quote.total,ref,name:form.elements.orderName.value,note:form.elements.note.value};
        const controls=[...form.elements];controls.forEach(el=>el.disabled=true);
        try{
          const order=await service("placeOrder",values);
          ref=crypto.randomUUID();inputs.forEach(el=>el.value=0);form.elements.note.value=form.elements.coupon.value="";recalculate();
          notice.textContent="Order "+order.id.slice(-8).toUpperCase()+" received. Await studio confirmation.";
          if(host.querySelector("details").open)await paintOrders(orders,true,slug);else host.querySelector("details").open=true;
        }catch(err){notice.textContent=err.message+" Review the total to retry."}
        finally{controls.forEach(el=>el.disabled=false)}
      };
    }catch(err){if(ticket===seq)notice.textContent=err.message}
  };
}
