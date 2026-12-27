import { createHash } from "node:crypto";
export const dynamic = "force-dynamic";
const digest = text => createHash("sha256").update(text).digest("hex");
const stamp = time => new Date(time).toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
const headers = {"cache-control":"private, no-store, max-age=0","x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer","x-content-type-options":"nosniff"};
const deny = (status=404) => new Response(null,{status,headers});

export async function GET(req) {
  const key=req.headers.get("x-appwrite-key");
  const query=new URL(req.url).searchParams;
  const owner=query.get("s"), token=query.get("key"), provider=query.get("app");
  if (!owner || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,35}$/.test(owner) ||
      !/^[0-9a-f]{64}$/.test(token||"") || !["google","apple"].includes(provider)) return deny();
  if(!key) return deny(503);
  try {
    const base=process.env.APPWRITE_SITE_API_ENDPOINT || "https://nyc.cloud.appwrite.io/v1";
    const r=await fetch(base+"/tablesdb/solvaframe/tables/workspaces/rows/"+owner,{
      headers:{"X-Appwrite-Project":"6b29038400219c60c0ce","X-Appwrite-Key":key},
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(9000)
    });
    if(!r.ok)return deny(r.status===404?404:503);
    const row=await r.json();
    if(row.$id!==owner || row.$permissions.length!==3 ||
       !["read","update","delete"].every(a=>row.$permissions.includes(a+'("user:'+owner+'")')))return deny();
    const db=JSON.parse(row.payload);
    if(db.activeStudio!=="studio" || db.calendarFeeds?.[provider]?.hash!==digest(token))return deny();
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//SolvaFrame//Studio Calendar//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:SolvaFrame sessions","X-WR-TIMEZONE:America/Grenada"];
    const modified=stamp(row.$updatedAt);
    for(const b of db.bookings){
      if(b?.studioId!=="studio" || b.status!=="Confirmed" || !b.id ||
         !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || ![b.start,b.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))continue;
      const [start,end]=[b.start,b.end].map(t=>Date.parse(b.date+"T"+t+":00-04:00"));
      if(!(end>start))continue;
      lines.push("BEGIN:VEVENT","UID:"+digest(owner+":"+b.id).slice(0,40)+"@solvaframe",
        "DTSTAMP:"+modified,"LAST-MODIFIED:"+modified,"DTSTART:"+stamp(start),"DTEND:"+stamp(end),
        "SUMMARY:SolvaFrame session","STATUS:CONFIRMED","TRANSP:OPAQUE","CLASS:PRIVATE","END:VEVENT");
    }
    lines.push("END:VCALENDAR","");
    return new Response(lines.join("\r\n"),{headers:{...headers,"content-type":"text/calendar; charset=utf-8","content-disposition":'inline; filename="SolvaFrame.ics"'}});
  } catch {return deny(503)}
}
