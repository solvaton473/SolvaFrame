import { chromium } from "playwright-core";
import backend from "../functions/studio-service/main.js";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--no-sandbox"],
});
const accounts = Object.fromEntries(
  ["owner", "guest", "third", "admin"].map((id) => [
    id,
    {
      $id: id,
      name: id,
      status: true,
      email: id + "@example.org",
      emailVerification: true,
    },
  ]),
);
process.env.APPWRITE_FUNCTION_API_ENDPOINT = "https://local.test";
process.env.SF_ADMIN_EMAIL = accounts.admin.email;
let table = new Map(),
  ws = new Map(),
  rev = 0;
globalThis.fetch = async (url, opt) => {
  const u = new URL(url),
    id = u.pathname.split("/").at(-1),
    body = JSON.parse(opt.body || "{}");
  if (id === "account")
    return Response.json(accounts[opt.headers["X-Appwrite-JWT"]]);
  if (u.pathname.includes("/showcases/") || u.pathname.includes("/workspaces/"))
    return Response.json(ws.get(id) || {}, { status: ws.has(id) ? 200 : 404 });
  if (opt.method === "GET" && id === "rows") {
    const q = JSON.parse(u.searchParams.get("queries[]"));
    return Response.json({
      rows: [...table.values()].filter((x) =>
        q.method === "equal"
          ? q.values.includes(x[q.attribute])
          : x.$id.startsWith(q.values[0]),
      ),
    });
  }
  if (opt.method === "GET")
    return Response.json(table.get(id) || {}, {
      status: table.has(id) ? 200 : 404,
    });
  if (opt.method === "POST" && table.has(body.rowId))
    return Response.json({}, { status: 409 });
  let row = { ...table.get(id), ...body.data, $id: body.rowId || id };
  table.set(row.$id, row);
  return Response.json(row);
};
async function execute(account, bodyJson) {
  return backend({
    req: {
      headers: {
        "x-appwrite-user-jwt": account,
        "x-appwrite-user-id": account,
      },
      bodyJson,
    },
    res: {
      json: (obj, status) => ({
        responseBody: JSON.stringify(obj),
        responseStatusCode: status,
      }),
    },
  });
}
const url = "http://localhost:8183";
let errors = [];
async function open(who, path = "") {
  const p = await b.newPage({ viewport: { width: 390, height: 845 } });
  p.setDefaultTimeout(3600);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.stack.slice(0, 310));
  });
  p.on("dialog", (d) => d.accept());
  await p.route("**/v1/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      path = u.pathname,
      method = req.method(),
      body = req.postDataJSON() || {};
    let json,
      status = 200;
    if (path.endsWith("/account")) json = accounts[who];
    else if (path.endsWith("executions"))
      json = await execute(who, JSON.parse(body.body));
    else {
      const id = body.rowId || path.split("/").at(-1);
      if (method === "GET") {
        json = ws.get(id);
        if (!json) status = 404;
      } else if (method === "DELETE") {
        ws.delete(id);
        json = {};
      } else {
        json = {
          ...ws.get(id),
          ...body.data,
          $updatedAt: String(++rev),
          $id: id,
          $permissions: body.permissions || ws.get(id)?.$permissions,
        };
        ws.set(id, json);
      }
    }
    await r.fulfill({ json: json || {}, status });
  });
  await p.goto(url + path);
  await p.waitForSelector("body:not(.opening)");
  return p;
}
try {
  const p = await open("owner");
  const studio=await open("guest","/?studio=galleries");
  assert.equal(await studio.evaluate(()=>page),"galleries");
  assert.doesNotMatch(await studio.innerText('body'),/demo/i);
  await studio.click('[data-act=galleryDefaults]');
  await studio.check('#emailOnly');await studio.click('#record-form .primary');
  await studio.evaluate(()=>pending);
  await studio.reload();await studio.waitForSelector("[data-act=newGallery]");
  await studio.evaluate(async()=>{
    state.galleries.push({id:"private",title:"Portrait session",client:"Test",media:[],links:[]});
    await save();sharePanel("private");
  });
  await studio.check('[name=share_view]');
  assert.ok(await studio.isChecked("#emailOnly"));
  await studio.fill("#f-galleryRecipient","third@example.org");
  assert.equal(await studio.isChecked('[name=expiryMode][value=none]'),true);
  assert.ok(await studio.isDisabled('[name=expires]'));
  await studio.click("#extraLinks .primary");
  await studio.waitForSelector("[data-edit-access]");
  const info=()=>studio.evaluate(()=>{const l=state.galleries[0].links[0];return [l.route,l.locked,l.recipient,linkUrl(l)]});
  const [route,lock,recipient,href]=await info();
  assert.equal(lock,false);assert.equal(recipient,"third@example.org");
  assert.equal(JSON.parse(ws.get(route).payload).locked,false);
  for(const requirePass of [true,false]){
    await studio.click('[data-edit-access]');
    await studio.check(requirePass?'#requirePassword':'#emailOnly');
    if(requirePass)await studio.fill("#changedPassword","Sample phrase 2026");
    await studio.click('#editLinkAccess .primary');await studio.waitForSelector('[data-edit-access]');
    assert.deepEqual(await info(),[route,requirePass,recipient,href]);
    assert.equal(JSON.parse(ws.get(route).payload).locked,requirePass);
    assert.ok(!ws.get('guest').payload.includes("Sample phrase 2026"));
    if(requirePass){
      // The expiry function is remote. Exercise its contract without contacting it in this test.
      await studio.evaluate(()=>{gate=async(op,until,data)=>{if(op!=="seal"||until<=Date.now())throw Error();return data}});
      const key=await studio.evaluate(()=>state.galleries[0].links[0].directoryKey);
      for(const mode of ["date","none"]){
        await studio.click("[data-edit-access]");
        await studio.check('[name=expiryMode][value='+mode+']');
        if(mode==="date"){
          await studio.fill("[name=expires]","2020-01-01T09:00");
          await studio.click("#editLinkAccess .primary");
          assert.match(await studio.innerText("#linkMsg"),/future/);
          await studio.evaluate(()=>{document.querySelector("[name=expires]").value=localExpiry(Date.now()+7*86400000)});
        }
        await studio.click("#editLinkAccess .primary");
        await studio.waitForSelector("[data-edit-access]");
        assert.equal(!!JSON.parse(ws.get(route).payload).until,mode==="date");
        assert.equal(await studio.evaluate(()=>state.galleries[0].links[0].directoryKey),key);
        assert.deepEqual(await info(),[route,true,recipient,href]);
      }
    }
    const clientPage=await open("third","/?requests=mine");
    await clientPage.waitForSelector("#privateURL");
    await clientPage.evaluate(({payload,route,href})=>{
      const guest=document.createElement("section");document.body.prepend(guest);
      const seed=href.split("#recipient=")[1].split(".")[1];
      window.clientDirectory=resolveDirectory({payload},seed,route,guest);
    },{payload:ws.get(route).payload,route,href});
    if(requirePass){
      await clientPage.fill("#entryPassword","Sample phrase 2026");
      await clientPage.click("#passwordGate button");
    }else assert.equal(await clientPage.locator("#entryPassword").count(),0);
    assert.equal(await clientPage.evaluate(async()=>(await window.clientDirectory).ref.title),"Portrait session");
    await clientPage.close();
    await studio.reload();await studio.waitForSelector('[data-act=newGallery]');
    assert.deepEqual(await info(),[route,requirePass,recipient,href]);
    await studio.evaluate(()=>sharePanel("private"));
  }
  await studio.close();
  console.log("Commercial gallery entry, default and password changes on a persistent link passed");
  console.log(
    await p.evaluate(() => [
      membership,
      user?.name,
      document.querySelector("[role=note]").innerText,
    ]),
  );
  for (const n of await p.evaluate(() => navs.creator.map((i) => i[0])))
    await p.evaluate((n) => go(n), n);
  await p.evaluate(async () => {
    state.clients.push({
      id: "c1",
      name: "Client",
      email: "guest@example.org",
    });
    for (const type of ["Contract", "Quote", "Invoice"]) {
      const d = makeDoc(
        type,
        {
          client: "Client",
          date: today(),
          due: today(),
          notes: "Complete terms",
        },
        parseLines("Portrait | 1 | 125.30"),
      );
      state.documents.push(d);
      if (type === "Invoice") issueInvoice(d);
      else d.status = "Issued";
    }
    state.galleries.push({
      id: "g1",
      title: "Test",
      client: "Client",
      media: [],
      links: [
        {
          mode: "view",
          route: crypto.randomUUID(),
          seed: randomHex(32),
          mediaIds: ["a", "b"],
          active: true,
          registered: true,
        },
      ],
    });
    await save();
    acts.docPay(state.documents[2].id);
  });
  async function pay(amount, ref) {
    await p.fill("#f-amount", amount);
    await p.fill("#f-reference", ref);
    await p.click("#record-form button.primary");
    await p.evaluate(() => pending);
  }
  await pay("25.10", "receipt-a");
  assert.equal(await p.evaluate(() => balance(state.documents[2])), 100.2);
  await p.evaluate(() => acts.docPay(state.documents[2].id));
  await pay("25", "receipt-a");
  assert.equal(await p.evaluate(() => balance(state.documents[2])), 100.2);
  await pay("100.20", "receipt-b");
  assert.equal(await p.evaluate(() => state.documents[2].status), "Paid");
  console.log("Payments OK");
  await p.evaluate(() => portalPanel("c1"));
  await p
    .locator("#portalSelection input")
    .evaluateAll((all) => all.forEach((i) => (i.checked = true)));
  await p.click("#portalSelection button:first-of-type");
  await p.waitForSelector("#portalAddress");
  const { id, code } = await p.evaluate(() => state.clients[0].portal);
  assert.equal(
    (await execute("third", { action: "read", id })).responseStatusCode,
    403,
  );
  const client = await open("guest", "/?invite=" + id);
  await client.fill("#portalCode", code);
  await client.click("#passwordGate button");
  await client.waitForSelector("article form");
  console.log("Forms", await client.locator("article h3").allTextContents());
  for (let n = 0; n < 3; n++) {
    const f = client.locator("article form").first();
    await f.locator("[name=name]").fill("Client Name");
    await f
      .locator("input[type=checkbox]")
      .evaluateAll((all) => all.forEach((i) => (i.checked = true)));
    await f.locator("button.primary").click();
    await client.waitForFunction(
      (n) => document.querySelectorAll("article form").length === n,
      2 - n,
    );
  }
  await p.evaluate(async () => {
    close();
    go("replies");
    await acts.refreshReplies();
  });
  assert.equal(await p.locator("#responses article").count(), 3);
  await p
    .locator("#responses article")
    .first()
    .locator("button")
    .first()
    .click();
  await p.evaluate(() => pending);
  assert.equal(await p.evaluate(() => state.documents[0].status), "Signed");
  console.log("Verified portal OK");
  await p.evaluate(async () => {
    go("website");
    state.studio.site = { slug: "test-site", theme: "Ivory" };
    state.portfolio.push({ published: true, title: "Public" });
    await acts.publishSite();
  });
  const pub = await open("third", "/?portfolio=test-site");
  await pub.waitForSelector(".showcase h2");
  assert.equal(await pub.textContent("h2"), "Public");
  await p.evaluate(async () => {
    const w = db.workspaces[activeStudio];
    w.pilot = {
      passes: Array.from({ length: 5 }, () =>
        crypto.randomUUID().replaceAll("-", ""),
      ),
    };
    state.studio.booking = {
      open: true,
      inviteOnly: true,
      terms: "Pilot",
      services: [{ name: "Portrait", minutes: 60, cents: 0 }],
      version: crypto.randomUUID(),
    };
    await save();
    go("website");
    await acts.publishSite();
  });
  await p.waitForSelector("#pilotLinks button");
  assert.equal(await p.locator("#pilotLinks button").count(), 5);
  const token = await p.evaluate(
    () => db.workspaces[activeStudio].pilot.passes[0],
  );
  assert.ok(!ws.get("test-site").payload.includes(token));
  await pub.reload();
  await pub.waitForSelector("#intake h2");
  assert.equal(await pub.locator("#enquire").count(), 0);
  const guest = await open("third", "/?portfolio=test-site#pass=" + token);
  await guest.waitForSelector("#enquire");
  await p.evaluate(async () => {
    delete db.workspaces.studio.pilot;
    Object.assign(state.studio.booking, {inviteOnly:false, quoteRequired:true, version:crypto.randomUUID()});
    await save();
    go("website");
    await acts.publishSite();
  });
  await guest.goto(url + "/?portfolio=test-site");
  await guest.waitForSelector("#enquire");
  await guest.fill(
    "#f-date",
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  await guest.fill("#f-start", "11:00");
  await guest.check("#enquire input[type=checkbox]");
  await guest.click("#enquire button");
  await guest.waitForSelector("#sent .enquiry");
  await p.evaluate(() => go("website"));
  assert.equal(await p.locator("#pilotLinks").count(), 0);
  assert.equal((await p.evaluate(()=>service("bookingInbox"))).list[0].quoteRequired,true);
  await p.evaluate(()=>go("requests"));
  await p.getByText("Add to calendar as pending",{exact:true}).click();
  await p.waitForSelector('#incoming .enquiry:has-text("Reviewing")');
  await p.evaluate(() => go("requests"));
  const clickInbox = label => p.locator("#incoming").getByText(label,{exact:true}).first().click();
  const submit = async () => {
    await p.click("#record-form button.primary");
    await p.evaluate(()=>pending);
  };
  await clickInbox("Prepare quotation");
  await p.fill("#f-amount","250.50");
  await p.fill("#f-deposit","75.25");
  await p.fill("#f-terms","Test only. Deposit due before confirmation. No funds transferred.");
  await submit();
  await p.waitForSelector('#incoming :text("Awaiting client acceptance")');
  console.log("Quotation shared");
  await guest.goto(url + "/?requests=mine");
  const offer = (await p.evaluate(() => service("bookingInbox"))).list[0];
  const accept = {action:"acceptBookingQuote",id:offer.id,version:offer.quote.version};
  assert.equal((await execute("guest",accept)).responseStatusCode,403);
  assert.equal((await execute("third",{...accept,version:"outdated"})).responseStatusCode,403);
  await guest.click("[data-accept]");
  await guest.waitForSelector('#sent :text("Accepted ·")');
  console.log("Accepted by client");
  await p.evaluate(()=>loadInbox());
  await clickInbox("Issue invoice");
  await p.waitForSelector('#incoming :text("Balance EC$250.50")');
  await clickInbox("Review booking");
  await p.selectOption("#f-status","Confirmed");
  await p.check('#record-form [name=agreed]');
  await submit();
  assert.equal(await p.evaluate(()=>state.bookings.find(x=>x.quoteId).status),"Pending");
  await p.click('#record-form [data-act=close]');
  await clickInbox("Record deposit or payment");
  await p.fill("#f-amount","75.25");
  await p.selectOption("#f-method","Other");
  await p.fill("#f-reference","TEST-ONLY-NO-FUNDS");
  await submit();
  await p.waitForSelector('#incoming :text("Balance EC$175.25")');
  console.log("Partial payment recorded");
  await clickInbox("Review booking");
  await p.selectOption("#f-status","Confirmed");
  await p.check('#record-form [name=agreed]');
  await submit();
  await p.waitForSelector('#incoming .enquiry:has-text("Confirmed")');
  await guest.reload();
  await guest.waitForSelector('#sent .enquiry:has-text("Confirmed")');
  assert.ok((await guest.textContent("#sent")).includes("Balance EC$175.25"));
  assert.equal(await p.evaluate(()=>state.documents.filter(d=>d.bookingId && d.type==="Invoice").length),1);
  console.log("Client confirmation and invoice passed");
  console.log("Public booking, quotation and payment flow passed");

  await p.evaluate(async () => {
    go("storage");
    await acts.requestPlan("Pro");
  });
  assert.equal(
    (await execute("guest", { action: "admin" })).responseStatusCode,
    403,
  );
  const a = await open("admin");
  await a.evaluate(async () => {
    go("platform");
    await acts.loadPlans();
  });
  await a.click("#planRequests button");
  await a.waitForSelector('#planRequests td:text("Approved")');
  console.log("Website and plans OK");
  await p.evaluate(() => acts.backup());
  await p.fill("input[name=pass]", "test backup test example");
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#backupForm button"),
  ]);
  await p.evaluate(() => acts.checkBackup());
  await p.setInputFiles("input[name=copy]", await d.path());
  await p.fill("input[name=pass]", "test backup test example");
  await p.click("#backupForm button");
  await p.waitForSelector('#backupForm p:text("Verified backup")');
  console.log("Backup OK");
  await p.click("#close-modal");
  async function recover(page, expected) {
    await page.evaluate(() => {
      go("storage");
      acts.restoreBackup();
    });
    await page.setInputFiles("input[name=copy]", await d.path());
    await page.fill("input[name=pass]", "test backup test example");
    await page.click("#backupForm button");
    await page.waitForSelector('#backupForm p:text("' + expected + '")');
    await page.click("#close-modal");
  }
  await recover(p, "empty");
  await recover(a, "Could not verify");
  console.log("Recovery guards OK");
  await p.evaluate(() => {
    close();
    portalPanel("c1");
  });
  await p.click("#revokePortal");
  await p.waitForSelector("#portalAddress", { state: "detached" });
  assert.equal(
    (await execute("guest", { action: "read", id })).responseStatusCode,
    403,
  );
  assert.equal(errors.length, 0);
  console.log("Revoke OK");
  // Only the isolated in-memory fixture is reset.
  ws.delete("owner");
  const fresh = await open("owner");
  await fresh.evaluate(() => {
    go("storage");
    acts.restoreBackup();
  });
  await fresh.setInputFiles("input[name=copy]", await d.path());
  await fresh.fill("input[name=pass]", "test backup test example");
  await fresh.click("#backupForm button");
  await fresh.waitForSelector("#backupForm", { state: "hidden" });
  assert.equal(await fresh.evaluate(() => state.documents.length), 5);
  assert.equal(await fresh.evaluate(() => !!state.clients[0].portal), false);
  assert.equal(await fresh.evaluate(() => state.galleries[0].links.length), 0);
  assert.equal(errors.length, 0);
  console.log("Private recovery OK");
} finally {
  await b.close();
}
