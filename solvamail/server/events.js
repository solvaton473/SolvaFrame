// Anonymous routes. Only a verified Resend event or a private one-click token
// can create records. No recipient or workspace identifiers come from form fields.
import { Webhook } from "svix";
import { key, store } from "./store.js";

const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "x-frame-options": "DENY"
};
const htmlHeaders = {...headers, "content-type": "text/html; charset=utf-8"};
const signedTypes = new Set(["email.sent", "email.delivered", "email.bounced", "email.complained", "email.opened", "email.clicked", "email.failed"]);
const nonempty = v => typeof v === "string" && v.length > 0 && v.length <= 512;
const validRecipient = x => x && nonempty(x.owner) && nonempty(x.space) && nonempty(x.email);

function subscriptionPage(done) {
  const title = done ? "You’re unsubscribed" : "Unsubscribe from this list?";
  const content = done
    ? "<p>Your address is now on this sender’s suppression list. You can close this page.</p>"
    : '<p>Confirm below to stop future emails from this sender. Close the page to keep your current preferences.</p><form method="post"><button type="submit" name="confirm" value="unsubscribe">Unsubscribe</button></form>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · SolvaMail</title>'+
    '<style>body{margin:0;display:grid;min-height:100vh;place-items:center;color:#143433;background:#f1f6f3;font:16px/1.6 system-ui,sans-serif}main{max-width:26rem;margin:1rem;padding:clamp(1.5rem,6vw,3rem);border-radius:22px;background:white;border:1px solid #dae7e3}strong{color:#096655}h1{font-size:1.7rem;line-height:1.2;letter-spacing:-.03em}p{color:#506965}button{color:white;border:none;border-radius:10px;background:#086151;font:inherit;padding:.75rem 1.25rem;cursor:pointer}</style></head><body><main><strong>SolvaMail</strong><h1>'+title+'</h1>'+content+'</main></body></html>';
}

async function formAction(req) {
  const type=req.headers["content-type"] || "";
  const mime=type.split(";")[0].trim().toLowerCase();
  if(!["application/x-www-form-urlencoded","multipart/form-data"].includes(mime))return null;
  if(typeof req.bodyText!=="string" || Buffer.byteLength(req.bodyText)>8192)return null;
  // Browser submissions must use the local confirmation page. Email providers
  // submitting RFC 8058 requests server-to-server have no browser metadata.
  const site=req.headers["sec-fetch-site"];
  if(site && site!=="same-origin" && site!=="none")return null;
  const origin=req.headers.origin;
  if(origin && !(origin==="null"&&site==="same-origin") && origin!=="https://"+(req.host||req.headers.host))return null;
  try {
    const fields=await new Response(req.bodyText,{headers:{"content-type":type}}).formData();
    if([...fields.keys()].length!==1)return null;
    if(fields.get("List-Unsubscribe")==="One-Click")return "one-click";
    if(fields.get("confirm")==="unsubscribe")return "manual";
  } catch { /* Reject malformed forms without logging private content. */ }
  return null;
}

export async function handle({req,res},openStore=store) {
  const answer=(status,message,extra={})=>res.json({message},status,{...headers,...extra});
  const retry=()=>answer(503,"Temporarily unavailable",{"retry-after":"60"});
  const invalid=()=>answer(400,"Invalid request");
  try {
    if(req.path==="/webhook"){
      if(req.method!=="POST")return answer(405,"Method not allowed",{allow:"POST"});
      const secret=process.env.RESEND_WEBHOOK_SECRET;
      if(!secret)return retry();
      const raw=req.bodyText;
      if(typeof raw!=="string" || Buffer.byteLength(raw)>524288)return invalid();
      const signature={};
      for(const k of ["svix-id","svix-timestamp","svix-signature"]){
        if(!nonempty(req.headers[k]))return answer(401,"Invalid signature");
        signature[k]=req.headers[k];
      }
      // svix 2.x verifies the raw bytes, then the caller parses the JSON.
      try {new Webhook(secret).verify(raw,signature)} catch {return answer(401,"Invalid signature")}
      let event;
      try {event=JSON.parse(raw)} catch {return invalid()}
      if(!signedTypes.has(event?.type))return answer(200,"Ignored");
      const kind=event.type.slice(6),id=event.data?.email_id;
      if(!nonempty(id)||!/^[A-Za-z0-9_.-]{1,160}$/.test(id))return invalid();
      const db=openStore(req),item=await db.get(key("r",id));
      if(!validRecipient(item)||!nonempty(item.job))return retry();
      const {owner,space,email,job}=item;
      const when=typeof event.created_at==="string"?Date.parse(event.created_at):NaN;
      const at=new Date(Number.isFinite(when)?when:Date.now()).toISOString();
      if(kind==="bounced"||kind==="complained"){
        await db.once(key("s",owner,space,email),{at,reason:kind});
      }
      await db.once(key("e",owner,space,job,kind),{at});
      return answer(200,"Accepted");
    }
    const token=/^\/unsubscribe\/([a-f0-9]{64})$/i.exec(req.path)?.[1];
    if(!token)return answer(404,"Not found");
    // Link scanners and previews must not unsubscribe anyone.
    if(req.method==="GET")return res.text(subscriptionPage(false),200,htmlHeaders);
    if(req.method!=="POST")return answer(405,"Method not allowed",{allow:"GET, POST"});
    const action=await formAction(req);
    if(!action)return invalid();
    const db=openStore(req),item=await db.get(key("u",token.toLowerCase()));
    if(!validRecipient(item))return answer(404,"This link is unavailable");
    await db.once(key("s",item.owner,item.space,item.email),{at:new Date().toISOString(),reason:"unsubscribed"});
    return action==="one-click"?answer(200,"Unsubscribed"):res.text(subscriptionPage(true),200,htmlHeaders);
  }catch{return retry()}
}
export default async function events(context){return handle(context)}
