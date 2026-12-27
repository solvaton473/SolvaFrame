import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {createHash} from "node:crypto";
import {GET} from "../calendar/app/feed/route.js";

const key="b".repeat(64);
const item={id:"book1",studioId:"studio",status:"Confirmed",date:"2028-02-29",service:"Portrait",client:"Test client",start:"23:00",end:"23:30"};
const db={activeStudio:"studio",calendarFeeds:{apple:{hash:createHash("sha256").update(key).digest("hex")}},bookings:[item]};
const fetchOld=globalThis.fetch;
const row={$id:"sample",$updatedAt:"2027-01-01T00:00:00Z",$permissions:["read","update","delete"].map(x=>x+'("user:sample")')};
globalThis.fetch=async()=>Response.json({...row,payload:JSON.stringify(db)});
const feed=()=>GET(new Request("https://example.org/feed?s=sample&app=apple&key="+key,{headers:{"x-appwrite-key":"test"}}));
try{
 const initial=await (await feed()).text();
 assert.match(initial,/DTSTART:20280301T030000Z/);
 assert.doesNotMatch(initial,/Portrait|Test client|book1/);
 item.start="23:15";
 const revised=await (await feed()).text();
 assert.match(revised,/DTSTART:20280301T031500Z/);
 assert.equal(revised.match(/UID:.+/)[0],initial.match(/UID:.+/)[0]);
 for(const status of ["Pending","Cancelled","Completed"]){
   item.status=status;assert.doesNotMatch(await (await feed()).text(),/BEGIN:VEVENT/);
 }
 item.status="Confirmed";
 delete db.calendarFeeds.apple;
 assert.equal((await feed()).status,404);
}finally{globalThis.fetch=fetchOld}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try{
 const p=await browser.newPage({timezoneId:"Asia/Tokyo"});p.setDefaultTimeout(6000);
 await p.route("**/v1/**",r=>r.fulfill({status:401,json:{}}));
 await p.goto("http://localhost:8183/?studio=calendar");await p.waitForSelector("#email");
 await p.click("#close-modal");
 await p.evaluate(item=>{
   role="creator";state.bookings=[{...item,studioId:activeStudio}];go("calendar");
 },item);
 await p.fill("#calJump","2028-02-29");
 for(const width of [1280,390,320]){
   await p.setViewportSize({width,height:844});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await p.click('[data-id="agenda"]');
 await p.selectOption("#scheduleStatus","Pending");assert.equal(await p.locator(".calItem").count(),0);
 await p.selectOption("#scheduleStatus","Confirmed");await p.click(".calItem [data-act=saveSession]");
 const url=new URL(await p.getAttribute("#modal-content a","href"));
 assert.equal(url.searchParams.get("dates"),"20280301T031500Z/20280301T033000Z");
 assert.equal(url.searchParams.get("ctz"),"America/Grenada");
 const [file]=await Promise.all([p.waitForEvent("download"),p.click("#calFile")]);
 const stream=await file.createReadStream();let text="";for await(const part of stream)text+=part;
 assert.match(text,/DTSTART:20280301T031500Z/);assert.match(text,/TRIGGER:-PT1H/);assert.doesNotMatch(text,/Test client/);
 console.log("Calendar views, time zones, exports and feed lifecycle passed");
}finally{await browser.close()}
