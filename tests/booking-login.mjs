// Simulate provider redirects and verification locally. Never send mail in this suite.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox"]});
try {
  const p=await browser.newPage({viewport:{width:390,height:850}});
  p.setDefaultTimeout(5000);
  const url="http://localhost:8183/?portfolio=test-site";
  let verified=false, exchanges=0, requested=0;
  await p.route("**/v1/**",async route=>{
    const req=route.request(), path=new URL(req.url()).pathname;
    let json={},status=200;
    if(path.endsWith("/test-site")) json={payload:JSON.stringify({name:"Test",items:[],booking:{open:true,services:[{name:"Portrait",minutes:45,cents:0}]}})};
    else if(path.endsWith("/account")) {
      if(verified) json={name:"Client",email:"test@example.invalid",emailVerification:true};
      else status=401;
    } else if(path.endsWith("/tokens/email")) {
      requested++;json={userId:"tester"};
    } else if(path.endsWith("/sessions/token")) {
      exchanges++;
      if(req.postDataJSON().secret==="good") verified=true;
      else status=401;
    } else if(path.endsWith("/executions")) json={responseStatusCode:200,responseBody:'{"list":[],"total":0}'};
    else throw Error(path);
    await route.fulfill({status,json});
  });
  await p.goto(url+"&failed=1");
  await p.waitForSelector("#customerActions [role=alert]");
  assert.equal(p.url(),url);
  await p.click("#clientLogin");
  await p.fill("#email","test@example.invalid");
  await p.click("#signin button");
  await p.fill("#otp","expired");
  await p.click("#signin button.primary");
  await p.waitForSelector('#error:has-text("expired")');
  await p.click("#changeEmail");
  assert.equal(await p.inputValue("#email"),"test@example.invalid");
  await p.click("#signin button");
  await p.fill("#otp","good");
  await p.click("#signin button.primary");
  await p.waitForSelector("#enquire");
  assert.equal(requested,2);
  assert.equal(p.url(),url);
  verified=false;
  await p.evaluate(()=>sessionStorage.setItem("sf-nonce","expected"));
  await p.goto(url+"&sf=wrong&userId=tester&secret=good");
  await p.waitForSelector("#customerActions [role=alert]");
  assert.equal(exchanges,2);
  assert.equal(p.url(),url);
  await p.evaluate(()=>sessionStorage.setItem("sf-nonce","expected"));
  await p.goto(url+"&sf=expected&userId=tester&secret=good");
  await p.waitForSelector("#enquire");
  assert.equal(exchanges,3);
  assert.equal(p.url(),url);
  console.log("Email retry and Google callback simulations passed");
} finally {await browser.close()}
