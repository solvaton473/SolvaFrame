import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try {
  const p=await b.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(5500);
  let verified=false, directoryCalls=0;
  const url="http://localhost:8183/?v=1.7.0#recipient="+"a".repeat(36)+"."+"1".repeat(64);
  await p.route("**/v1/**",async r=>{
    const path=new URL(r.request().url()).pathname;
    if(path.endsWith("/account"))return verified?r.fulfill({json:{emailVerification:true,email:"test@example.invalid"}}):r.fulfill({status:401,json:{}});
    if(path.endsWith("/tokens/email"))return r.fulfill({json:{userId:"test"}});
    if(path.endsWith("/sessions/token")){
      verified=r.request().postDataJSON().secret==="123456";
      return r.fulfill({status:verified?201:401,json:{}});
    }
    if(path.endsWith("/studio-service/executions")){
      directoryCalls++;
      assert.equal(verified,true);
      assert.deepEqual(JSON.parse(r.request().postDataJSON().body),{action:"galleryDirectory",id:"a".repeat(36)});
      const payload=JSON.stringify({locked:true,until:0,data:"fixture"});
      return r.fulfill({json:{responseStatusCode:200,responseBody:JSON.stringify({payload})}});
    }
    return r.abort();
  });
  await p.goto(url);
  await p.fill("#inviteEmail","test@example.invalid");
  await p.click("#recipientForm button");
  await p.fill("#inviteCode","000000");
  await p.click("#recipientForm .primary");
  await p.waitForSelector(".recipientGate [role=status]:has-text('Could not verify')");
  assert.equal(directoryCalls,0);
  await p.fill("#inviteCode","123456");await p.click("#recipientForm .primary");
  await p.waitForSelector("#entryPassword");
  assert.equal(directoryCalls,1);
  assert.equal(p.url(),url);
  assert.equal(await p.locator("#sfGrid").count(),0);
  assert.equal(await p.evaluate(()=>document.body.scrollWidth),390);
  console.log("Email-code retry, link preservation and password handoff passed.");
} finally {await b.close()}
