// Local service tests. No production data, network calls or live payment processing.
import assert from "node:assert/strict";
import service from "../functions/studio-service/main.js";
process.env.APPWRITE_FUNCTION_API_ENDPOINT = "https://test.invalid";
const profiles = { owner: "studio", other: "two", client: "buyer" };
const config = {
  open: true,
  version: "unit",
  terms: "Test only",
  services: [{ name: "Session", minutes: 60, cents: 15000 }],
};
const pending = {
  activeStudio: "studio",
  workspaces: { studio: { studio: { publishedURL: "test", booking: config } } },
  bookings: [],
};
const rows = new Map();
globalThis.fetch = async (url, options) => {
  const uri = new URL(url),
    table = uri.pathname.split("/")[4],
    id = uri.pathname.split("/").at(-1);
  const who = options.headers["X-Appwrite-JWT"];
  if (uri.pathname === "/account")
    return Response.json({
      $id: who,
      status: true,
      email: profiles[who] + "@example.invalid",
      emailVerification: true,
    });
  const acl = ['read("any")', 'update("user:owner")'];
  if (table === "showcases")
    return Response.json({
      $permissions: acl,
      payload: JSON.stringify({ name: "Studio", booking: config }),
    });
  if (table === "workspaces")
    return Response.json({
      $permissions: acl,
      payload: JSON.stringify(pending),
    });
  if (table === "gallery_links")
    return Response.json({$permissions:['read("user:owner")'],payload:JSON.stringify({
      recipient:"buyer@example.invalid",locked:true,until:id.startsWith("1")?1:0,data:"sealed"
    })});
  assert.equal(table, "booking_requests");
  const b = JSON.parse(options.body || "{}");
  if (options.method === "POST") {
    assert.deepEqual(b.permissions, []);
    rows.set(b.rowId, { ...b.data, $id: b.rowId });
    return Response.json({});
  }
  if (options.method === "PATCH") {
    Object.assign(rows.get(id), b.data);
    return Response.json({});
  }
  if (id === "rows") {
    const q = JSON.parse(uri.searchParams.get("queries[]"));
    const data = [...rows.values()].filter(
      (r) => r[q.attribute] === q.values[0],
    );
    return Response.json({ rows: data, total: data.length });
  }
  return rows.has(id)
    ? Response.json(rows.get(id))
    : Response.json({}, { status: 404 });
};
const run = (who, action, args = {}) =>
  service({
    req: {
      headers: { "x-appwrite-user-jwt": who, "x-appwrite-user-id": who },
      bodyJson: { action, ...args },
    },
    res: { json: (data, status) => ({ ...data, code: status }) },
  });
const linkId="0".repeat(36);
const directory=await run("client","galleryDirectory",{id:linkId});
assert.deepEqual(JSON.parse(directory.payload),{locked:true,until:0,data:"sealed"});
assert.equal((await run("other","galleryDirectory",{id:linkId,email:"buyer@example.invalid"})).code,403);
assert.equal((await run("client","galleryDirectory",{id:"1".repeat(36)})).code,410);
const request = {
  slug: "test",
  version: "unit",
  name: "Test",
  service: "Session",
  date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  start: "10:00",
  notes: "",
  consent: true,
};
config.open = false;
assert.equal((await run("client", "bookSession", request)).code, 403);
config.open = true;
assert.equal(
  (await run("client", "bookSession", { ...request, start: "23:30" })).code,
  400,
);
const created = await run("client", "bookSession", request);
assert.equal(created.code, 200);
assert.equal((await run("client", "bookSession", request)).code, 409);
assert.equal((await run("other", "bookingInbox")).total, 0);
const inbox = await run("owner", "bookingInbox");
assert.equal(inbox.list[0].amount, 150);
assert.equal(inbox.list[0].end, "11:00");
const id = created.id;
pending.bookings.push({ ...inbox.list[0], id, status: "Pending" });
assert.equal(
  (await run("owner", "bookingDecision", { id, status: "Reviewing" })).code,
  200,
);
pending.bookings[0].status = "Confirmed";
assert.equal(
  (await run("owner", "bookingDecision", { id, status: "Confirmed" })).code,
  200,
);
assert.equal((await run("client", "bookingSent")).list[0].status, "Confirmed");
console.log("Booking lifecycle passed");
config.inviteOnly = true;
pending.workspaces.studio.pilot = {
  passes: Array.from({ length: 5 }, (_, i) => String(i + 1).repeat(32)),
};
assert.equal((await run("client", "bookSession", request)).code, 403);
for (const pass of pending.workspaces.studio.pilot.passes) {
  const accepted = await run("client", "bookSession", { ...request, pass });
  assert.equal(accepted.code, 200);
  assert.equal(
    (await run("other", "bookSession", { ...request, pass })).code,
    409,
  );
  assert.ok(!JSON.stringify(rows.get(accepted.id)).includes(pass));
}
assert.equal(
  (await run("other", "bookSession", { ...request, pass: "6".repeat(32) }))
    .code,
  403,
);
console.log("Five single-use invitations passed");

delete pending.workspaces.studio.pilot;
Object.assign(config, {inviteOnly:false, quoteRequired:true, version:"public"});
let publicId;
for(let i=0;i<8;i++){
  const user = "client"+i;
  profiles[user] = user;
  const r = await run(user,"bookSession",{...request, version:"public",quoteRequired:false});
  assert.equal(r.code,200);
  assert.equal(JSON.parse(rows.get(r.id).payload).quoteRequired,true);
  publicId = r.id;
}
pending.bookings.push({id:publicId,status:"Pending",amount:150,service:"Session",agreedAt:"today",depositAgreement:"manual"});
const decide = status => run("owner","bookingDecision",{id:publicId,status});
assert.equal((await decide("Reviewing")).code,200);
for(const status of ["Confirmed","Completed"]){
  pending.bookings.at(-1).status=status;
  assert.equal((await decide(status)).code,403);
}
console.log("Eight public clients and required approval passed");
