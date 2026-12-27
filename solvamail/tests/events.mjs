import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {randomBytes} from "node:crypto";
import {handle} from "../server/events.js";
import {key} from "../server/store.js";
const {Webhook}=createRequire(new URL("../server/events.js",import.meta.url))("svix");
const secret="whsec_"+randomBytes(32).toString("base64");
const saved=process.env.RESEND_WEBHOOK_SECRET;
const rows=new Map();
const db={
  get:async id=>rows.get(id)||null,
  once:async(id,payload)=>{
    if(rows.has(id))return false;
    rows.set(id,payload);return true;
  }
};
const reply=(x,status,headers)=>({body:typeof x==="string"?x:JSON.stringify(x),status,headers});
const token=randomBytes(32).toString("hex"),path="/unsubscribe/"+token;
const item={owner:"owner",space:"one",job:"job1",email:"test@example.invalid"};
const at="2026-12-27T12:00:00.000Z";
async function send(method,path,bodyText="",headers={},status=200,store=db){
  const response=await handle({req:{method,path,bodyText,headers},res:{json:reply,text:reply}},()=>store);
  assert.equal(response.status,status,response.body);
  assert.ok(response.headers["cache-control"].includes("no-store"));
  assert.equal(response.headers["referrer-policy"],"no-referrer");
  assert.ok(!response.body.includes(item.email)&&!response.body.includes(token));
  return response;
}
function signed(type="email.opened",id="mail-1",timestamp=new Date()){
  const body=JSON.stringify({type,data:{email_id:id,to:["ignored@example.invalid"]},created_at:at});
  const signature=new Webhook(secret).sign("msg_test",timestamp,body);
  return [body,{"svix-id":"msg_test","svix-signature":signature,"svix-timestamp":String(Math.floor(timestamp.getTime()/1000))}];
}
try{
  delete process.env.RESEND_WEBHOOK_SECRET;
  await send("POST","/webhook",...signed(),503);
  process.env.RESEND_WEBHOOK_SECRET=secret;
  const [body,h]=signed();
  await send("POST","/webhook",body+" ",h,401);
  await send("POST","/webhook",body,{},401);
  await send("POST","/webhook",...signed("email.opened","mail-1",new Date(0)),401);
  await send("GET","/webhook","",{},405);
  await send("POST","/webhook",...signed("email.unrelated"));
  await send("POST","/webhook",...signed("email.opened","../escape"),400);
  await send("POST","/webhook",body,h,503);
  assert.equal(rows.size,0);
  rows.set(key("r","mail-1"),item);
  const kinds=["sent","opened","clicked","failed","delivered","bounced","complained"];
  for(const kind of kinds){
    const args=signed("email."+kind);
    await send("POST","/webhook",...args);
    await send("POST","/webhook",...args);
    assert.deepEqual(rows.get(key("e",item.owner,item.space,item.job,kind)),{at});
  }
  assert.equal(rows.size,9);
  assert.deepEqual(rows.get(key("s",item.owner,item.space,item.email)),{at,reason:"bounced"});
  rows.clear();
  rows.set(key("r","mail-1"),item);
  await send("POST","/webhook",...signed("email.complained"),503,{...db,once:async()=>{throw Error("storage")}}); 
  await send("POST","/webhook",...signed("email.complained"));
  assert.equal(rows.get(key("s",item.owner,item.space,item.email)).reason,"complained");

  rows.clear();
  const form={"content-type":"application/x-www-form-urlencoded"};
  const one="List-Unsubscribe=One-Click";
  const manual="confirm=unsubscribe";
  const page=await send("GET",path);
  assert.match(page.body,/<form method="post">/);
  assert.match(page.headers["content-type"],/text\/html/);
  await send("GET","/unsubscribe/abcd","",{},404);
  await send("DELETE",path,"",{},405);
  await send("POST",path,one,form,404);
  rows.set(key("u",token),item);
  await send("GET",path);
  await send("POST",path,"",form,400);
  await send("POST",path,one,{"content-type":"application/json"},400);
  await send("POST",path,manual,{...form,"sec-fetch-site":"cross-site"},400);
  await send("POST",path,one+"&email=other",form,400);
  assert.equal(rows.size,1);
  const result=await send("POST",path,manual,{...form,origin:"https://example.org",host:"example.org"});
  assert.match(result.body,/You’re unsubscribed/);
  const suppression=key("s",item.owner,item.space,item.email);
  assert.equal(rows.get(suppression).reason,"unsubscribed");
  await send("POST",path,one,form);
  assert.equal(rows.size,2);
  rows.delete(suppression);
  await send("POST",path,'--xyz\r\nContent-Disposition: form-data; name="List-Unsubscribe"\r\n\r\nOne-Click\r\n--xyz--\r\n',{"content-type":"multipart/form-data; boundary=xyz"});
  assert.equal(rows.get(suppression).reason,"unsubscribed");
  assert.ok(!rows.has(key("s",item.owner,"other",item.email)));
  console.log("Verified webhook authenticity, replay handling, event flags, suppression, retries, link scans, confirmation, RFC 8058 and isolation.");
}finally{
  if(saved===undefined)delete process.env.RESEND_WEBHOOK_SECRET;
  else process.env.RESEND_WEBHOOK_SECRET=saved;
}
