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
  workspaces: { studio: { studio: { publishedURL: "test", shop: config } } },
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
      payload: JSON.stringify({ name: "Studio", shop: config }),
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
  assert.equal(table, "photo_orders");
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
config.products=[{id:"a",name:"Photo",cents:1234,kind:"Print"}];
config.discounts=[{code:"TEN",percent:10},{code:"OLD",percent:20,end:"2000-01-01"}];
const args={slug:"test",version:"unit",cart:[{id:"a",qty:2,cents:1}],note:"",name:"Client",coupon:"ten",total:2221,ref:"0".repeat(36)};
for(const bad of [{coupon:"OLD"},{total:1},{cart:[...args.cart,...args.cart]},{version:"old"},{cart:[{id:"a",qty:-1}]}])assert.equal((await run("client","placeOrder",{...args,...bad})).code,403);
assert.equal((await run("owner","placeOrder",args)).code,403);
assert.equal((await run("client","shopQuote",args)).total,2221);
const {id}=await run("client","placeOrder",args);
assert.ok(id);assert.equal((await run("client","placeOrder",args)).id,id);
assert.equal((await run("other","shopOrders")).total,0);
assert.equal((await run("client","myPurchases")).total,1);
const change=async(who,status)=>run(who,"updateOrder",{id,status,updated:(await run("owner","shopOrders")).list[0].updated});
for(const who of ["client","other"])assert.equal((await change(who,"Accepted")).code,403);
assert.equal((await change("owner","Paid")).code,403);
for(const status of ["Accepted","Paid","Fulfilled","Refunded"])assert.equal((await change("owner",status)).saved,true);
assert.equal((await change("owner","Paid")).code,403);
config.open=false;assert.equal((await run("client","shopQuote",args)).code,403);
console.log("Order tests passed");
