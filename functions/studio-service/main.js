import { createHash } from "node:crypto";
const digest = (s) => createHash("sha256").update(s).digest("hex");
const key = (type, s) => type + digest(s).slice(0, 32);
const plans = ["Starter", "Studio", "Pro"];
const check = (v, msg = "Access denied") => {
  if (!v) throw new Error(msg);
};
export default async function ({ req, res }) {
  const send = (data, status = 200) =>
    res.json(data, status, { "cache-control": "no-store" });
  try {
    const h = req.headers,
      base = process.env.APPWRITE_FUNCTION_API_ENDPOINT,
      project = process.env.APPWRITE_FUNCTION_PROJECT_ID;
    const root = "/tablesdb/solvaframe/tables/studio_service/rows";
    const call = async (path, method = "GET", data) => {
      const r = await fetch(base + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Appwrite-Project": project,
          ...(path === "/account"
            ? { "X-Appwrite-JWT": h["x-appwrite-user-jwt"] }
            : { "X-Appwrite-Key": h["x-appwrite-key"] }),
        },
        body: data && JSON.stringify(data),
      });
      if (r.status === 404 && method === "GET") return null;
      check(
        r.ok,
        r.status === 409
          ? "Already submitted. Refresh to see the current record."
          : "Studio service unavailable",
      );
      return r.status === 204 ? null : r.json();
    };
    const get = async (id) => {
      const v = await call(root + "/" + id);
      return v ? JSON.parse(v.payload) : null;
    };
    const write = async (id, val, update = false) => {
      const data = { payload: JSON.stringify(val) };
      await (update
        ? call(root + "/" + id, "PATCH", { data })
        : call(root, "POST", { rowId: id, data, permissions: [] }));
    };
    if (!h["x-appwrite-user-jwt"] || !h["x-appwrite-user-id"])
      return send({ error: "Sign in first" }, 401);
    const u = await call("/account"),
      uid = u?.$id,
      email = u?.email?.toLowerCase();
    check(
      uid === h["x-appwrite-user-id"] &&
        u.status &&
        email &&
        u.emailVerification,
      "Verify your email before continuing",
    );
    const admin =
      !!process.env.SF_ADMIN_EMAIL &&
      email === process.env.SF_ADMIN_EMAIL.trim().toLowerCase();
    const b = req.bodyJson || {},
      a = b.action,
      now = new Date().toISOString();
    check(typeof a === "string");
    // Only the owner can read the underlying row directly. A recipient gets
    // the encrypted directory, never the workspace, email or other links.
    if (["galleryDirectory","studioReview","clientReview","saveReview","clearReview","galleryDownload"].includes(a)) {
      check(typeof b.id === "string" && /^[a-f0-9-]{36}$/.test(b.id));
      const row = await call("/tablesdb/solvaframe/tables/gallery_links/rows/" + b.id);
      check(row && !row.$permissions.includes('read("any")'));
      const link = JSON.parse(row.payload);
      const owner = row.$permissions.find(p=>/^update\("user:[\w.-]+"\)$/.test(p));
      const studio = owner === 'update("user:'+uid+'")';
      const token = key("f", JSON.stringify([b.id,owner,link.reviewHash]));
      const logId = key("l", JSON.stringify([b.id,owner,link.reviewHash]));
      if (a==="studioReview" || a==="clearReview") {
        check(studio);
        const [thread,log]=await Promise.all([get(token),get(logId)]);
        if(a==="studioReview")return send({thread,log});
        if(thread)await call(root+"/"+token,"DELETE");
        if(log)await call(root+"/"+logId,"DELETE");
        return send({cleared:true});
      }
      check(link.recipient === email && typeof link.data === "string");
      if (link.until && link.until <= Date.now())
        return send({error:"This link has expired."},410);
      if (a==="galleryDirectory") {
        if(owner && link.reviewHash){
          // Log directory access separately from approved selections and comments.
          const log=await get(logId);
          await write(logId,{...log,times:[now,...(log?.times||[])].slice(0,30)},!!log);
        }
        const {locked,until,data} = link;
        return send({payload:JSON.stringify({locked,until,data})});
      }
      // Access to the unlocked file index is required even for paid galleries.
      check(owner && typeof b.proof==="string" && b.proof.length===64 && digest(b.proof)===link.reviewHash);
      if(a==="galleryDownload"){
        check(Number.isSafeInteger(b.count)&&b.count>0&&b.count<=link.count);
        const log=await get(logId);
        await write(logId,{times:[],...log,downloads:[{at:now,count:b.count},...(log?.downloads||[])].slice(0,100)},!!log);
        return send({saved:true});
      }
      const thread=await get(token);
      if(a==="clientReview")return send({thread});
      check(Array.isArray(b.picks) && b.picks.length<=10000 && b.picks.every(i=>Number.isInteger(i)&&i>=0&&i<link.count));
      check(["Save favourites","Approve selection","Request revisions","Comment"].includes(b.decision));
      check(typeof b.note==="string" && b.note.length<=1200);
      check(b.photo===null || (Number.isInteger(b.photo)&&b.photo>=0&&b.photo<link.count));
      check(b.decision!=="Approve selection" || b.picks.length);
      check(!["Comment","Request revisions"].includes(b.decision) || b.note.trim());
      const entry={at:now,text:b.note.trim(),photo:b.photo,action:b.decision};
      const next={picks:[...new Set(b.picks)],history:[entry,...(thread?.history||[])].slice(0,40),
        decision:b.decision==="Comment" ? thread?.decision || "In review" : b.decision,
        approved:b.decision==="Approve selection" ? b.picks : thread?.approved || []};
      await write(token,next,!!thread);
      return send({thread:next});
    }
    const requests = "/tablesdb/solvaframe/tables/booking_requests/rows";
    const pageOwner = async (slug) => {
      check(typeof slug === "string" && /^[a-z0-9-]{3,35}$/.test(slug));
      const page = await call(
        "/tablesdb/solvaframe/tables/showcases/rows/" + slug,
      );
      check(page?.$permissions?.includes('read("any")'));
      const owners = page.$permissions
        .map((x) => /^update\("user:([\w.-]{1,36})"\)$/.exec(x)?.[1])
        .filter(Boolean);
      check(owners.length === 1);
      return { page, studio: owners[0] };
    };
    const clean = (s, n) => typeof s === "string" && s.trim() && s.length <= n;
    // Studio, price, currency and buyer identity come from trusted records.
    const orders = "/tablesdb/solvaframe/tables/photo_orders/rows";
    if (a==="shopQuote" || a==="placeOrder") {
      const {page,studio}=await pageOwner(b.slug);
      const published=JSON.parse(page.payload);
      const workspace=await call("/tablesdb/solvaframe/tables/workspaces/rows/"+studio);
      check(workspace?.$permissions.includes('update("user:'+studio+'")'));
      const profile=JSON.parse(workspace.payload).workspaces.studio.studio;
      const shop=profile.shop;
      check(studio!==uid && profile.publishedURL===b.slug && shop?.open===true &&
        published.shop?.version===shop.version && b.version===shop.version && typeof b.version==="string",
        "Store changed or closed. Refresh the page.");
      check(Array.isArray(b.cart)&&b.cart.length>0&&b.cart.length<=24);
      const lines=b.cart.map(line=>{
        const product=shop.products.find(v=>v.id===line.id);
        check(product && clean(product.name,80) && ["Digital","Print","Album","Package"].includes(product.kind));
        check(Number.isSafeInteger(product.cents)&&product.cents>0&&product.cents<=10000000);
        check(Number.isSafeInteger(line.qty)&&line.qty>0&&line.qty<=50);
        return {name:product.name,kind:product.kind,id:product.id,qty:line.qty,cents:product.cents};
      });
      check(new Set(lines.map(l=>l.id)).size===lines.length);
      const subtotal=lines.reduce((sum,l)=>sum+l.qty*l.cents,0);
      let discount=0;
      if(b.coupon){
        check(typeof b.coupon==="string"&&b.coupon.length<=32);
        const deal=shop.discounts?.find(d=>d.code===b.coupon.trim().toUpperCase());
        check(deal&&Number.isInteger(deal.percent)&&deal.percent>=1&&deal.percent<=95&&
          (!deal.end||deal.end>=new Date(Date.now()-14400000).toISOString().slice(0,10)),"Code invalid or expired.");
        discount=Math.round(subtotal*deal.percent/100);
      }
      const quote={lines,subtotal,discount,total:subtotal-discount,currency:"XCD"};
      check(quote.total>0);
      if(a==="shopQuote")return send(quote);
      check(b.total===quote.total&&typeof b.ref==="string"&&/^[a-f0-9-]{36}$/.test(b.ref));
      check(clean(b.name,80)&&typeof b.note==="string"&&b.note.length<=500);
      const orderId=key("o",JSON.stringify([studio,uid,b.ref]));
      const previous=await call(orders+"/"+orderId);
      if(previous){check(previous.buyer===uid&&previous.studio===studio);return send({id:orderId})}
      const order={...quote,client:b.name.trim(),email,store:String(profile.name).slice(0,100),slug:b.slug,note:b.note.trim(),
        created:now,updated:now,status:"Requested"};
      const payload=JSON.stringify(order);
      check(payload.length<=6000);
      await call(orders,"POST",{rowId:orderId,permissions:[],data:{studio,buyer:uid,payload}});
      return send({id:orderId});
    }
    if(a==="shopOrders"||a==="myPurchases"){
      const field=a==="shopOrders"?"studio":"buyer";
      const qs=new URLSearchParams();
      for(const q of [{method:"equal",attribute:field,values:[uid]},{method:"orderDesc",attribute:"$createdAt"},
        {method:"limit",values:[40]},{method:"offset",values:[Number.isSafeInteger(b.offset)&&b.offset>=0?b.offset:0]}])
        qs.append("queries[]",JSON.stringify(q));
      const rows=await call(orders+"?"+qs);
      return send({list:rows.rows.filter(r=>r[field]===uid).map(r=>({...JSON.parse(r.payload),id:r.$id})),total:rows.total});
    }
    if(a==="updateOrder"){
      check(typeof b.id==="string"&&/^o[a-f0-9]{32}$/.test(b.id));
      const row=await call(orders+"/"+b.id);
      check(row&&row.studio===uid);
      const order=JSON.parse(row.payload);
      const next={Requested:["Accepted","Cancelled"],Accepted:["Paid","Cancelled"],Paid:["Fulfilled","Refunded"],Fulfilled:["Refunded"]};
      check(order.updated===b.updated&&next[order.status]?.includes(b.status),"Refresh orders before changing this status.");
      if(b.status==="Paid")order.paidAt=now;
      if(b.status==="Refunded")order.refundedAt=now;
      order.updated=now;order.status=b.status;
      await call(orders+"/"+b.id,"PATCH",{data:{payload:JSON.stringify(order)}});
      return send({saved:true});
    }
    if (a === "bookSession") {
      const { page, studio } = await pageOwner(b.slug);
      const site = JSON.parse(page.payload),
        offer = site.booking;
      const workspace = await call(
        "/tablesdb/solvaframe/tables/workspaces/rows/" + studio,
      );
      check(workspace?.$permissions.includes('update("user:' + studio + '")'));
      const studioData = JSON.parse(workspace.payload).workspaces.studio;
      const config = studioData.studio;
      const restricted =
        !!studioData.pilot ||
        !!config.booking?.inviteOnly ||
        !!offer?.inviteOnly;
      let inviteIndex = -1;
      if (restricted) {
        const passes = studioData.pilot?.passes;
        check(
          typeof b.pass === "string" &&
            /^[0-9a-f]{32}$/.test(b.pass) &&
            Array.isArray(passes),
        );
        inviteIndex = passes.indexOf(b.pass);
        if (inviteIndex < 0 || inviteIndex >= 5)
          return send(
            {
              error:
                "This invitation is unavailable. Ask the studio for a new link.",
            },
            403,
          );
      }
      check(
        config.publishedURL === b.slug &&
          config.booking?.open === true &&
          config.booking.version === offer?.version,
      );
      check(
        studio !== uid &&
          offer?.open === true &&
          offer.version === b.version &&
          clean(site.name, 120),
      );
      if (
        !clean(b.name, 90) ||
        !clean(b.service, 80) ||
        typeof b.notes !== "string" ||
        b.notes.length > 700 ||
        b.consent !== true
      )
        return send({ error: "Check your name, service and brief." }, 400);
      check(Array.isArray(offer.services) && offer.services.length <= 12);
      const pack = offer.services.find((x) => x.name === b.service);
      check(
        pack &&
          Number.isInteger(pack.minutes) &&
          pack.minutes >= 15 &&
          pack.minutes <= 720 &&
          Number.isSafeInteger(pack.cents) &&
          pack.cents >= 0 &&
          pack.cents <= 100000000 &&
          typeof offer.terms === "string" &&
          offer.terms.length <= 600,
      );
      check(
        typeof b.date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(b.date) &&
          typeof b.start === "string" &&
          /^([01]\d|2[0-3]):[0-5]\d$/.test(b.start),
      );
      const t = Date.parse(b.date + "T" + b.start + ":00-04:00");
      const local = (x) => new Date(x - 14400000).toISOString().slice(0, 16);
      if (
        !Number.isFinite(t) ||
        t <= Date.now() ||
        t > Date.now() + 366 * 86400000 ||
        local(t) !== b.date + "T" + b.start ||
        !local(t + pack.minutes * 60000).startsWith(b.date)
      )
        return send(
          {
            error:
              "Choose a future session within one year that finishes the same day in Grenada.",
          },
          400,
        );
      const id = key(
        "b",
        JSON.stringify(
          restricted ? [studio, "pilot", b.pass] : [studio, uid, b.date],
        ),
      );
      if (await call(requests + "/" + id))
        return send(
          {
            error: restricted
              ? "This invitation has already been used. Check My requests."
              : "You already requested this studio for that date. Check My requests.",
          },
          409,
        );
      const payload = {
        ...(restricted ? { invitation: inviteIndex + 1 } : {}),
        ...(config.booking.quoteRequired === true ? { quoteRequired: true } : {}),
        studioName: site.name,
        slug: b.slug,
        name: b.name.trim(),
        email,
        service: pack.name,
        amount: pack.cents / 100,
        terms: offer.terms,
        date: b.date,
        start: b.start,
        end: local(t + pack.minutes * 60000).slice(11),
        notes: b.notes.trim(),
        status: "Requested",
        submitted: now,
      };
      await call(requests, "POST", {
        rowId: id,
        data: { studio, requester: uid, payload: JSON.stringify(payload) },
        permissions: [],
      });
      return send({ id, status: payload.status });
    }
    // Store acceptance separately so a late client response cannot overwrite a revised quote.
    const acceptanceId = (id, version) => key("q", id + "/" + version);
    if (a === "acceptBookingQuote") {
      check(/^b[0-9a-f]{32}$/.test(b.id));
      const row = await call(requests + "/" + b.id);
      check(row && row.requester === uid);
      const record = JSON.parse(row.payload);
      check(record.status === "Reviewing" && record.quote &&
        record.quote.version === b.version, "Refresh and review the current quotation.");
      const id = acceptanceId(row.$id, b.version);
      if (!(await get(id))) await write(id, { requester: uid, acceptedAt: now });
      return send({ accepted: true });
    }
    if (["bookingInbox", "bookingSent"].includes(a)) {
      const attr = a === "bookingInbox" ? "studio" : "requester",
        qs = new URLSearchParams();
      const offset =
        Number.isSafeInteger(b.offset) && b.offset >= 0 ? b.offset : 0;
      for (const q of [
        { method: "equal", attribute: attr, values: [uid] },
        { method: "orderDesc", attribute: "$createdAt" },
        { method: "limit", values: [25] },
        { method: "offset", values: [offset] },
      ])
        qs.append("queries[]", JSON.stringify(q));
      const result = await call(requests + "?" + qs);
      return send({
        list: await Promise.all(result.rows
          .filter((x) => x[attr] === uid)
          .map(async (x) => {
            const item = { ...JSON.parse(x.payload), id: x.$id };
            if (item.quote && !item.quote.acceptedAt && item.status === "Reviewing") {
              const reply = await get(acceptanceId(x.$id, item.quote.version));
              if (reply?.requester === x.requester) item.quote.acceptedAt = reply.acceptedAt;
            }
            return item;
          })),
        total: result.total,
      });
    }
    if (a === "bookingDecision") {
      check(typeof b.id === "string" && /^b[0-9a-f]{32}$/.test(b.id));
      const row = await call(requests + "/" + b.id);
      check(row && row.studio === uid);
      const record = JSON.parse(row.payload);
      const transitions = {
        Requested: ["Reviewing", "Declined"],
        Reviewing: ["Confirmed", "Cancelled", "Completed", "Declined"],
        Confirmed: ["Cancelled", "Completed", "Reviewing"],
      };
      if (record.status !== b.status)
        check(transitions[record.status]?.includes(b.status));
      if (["Confirmed", "Completed", "Reviewing"].includes(b.status)) {
        const ws = await call(
          "/tablesdb/solvaframe/tables/workspaces/rows/" + uid,
        );
        check(ws?.$permissions.includes('update("user:' + uid + '")'));
        const workspace = JSON.parse(ws.payload);
        const booking = workspace.bookings.find(
          (x) => x.id === b.id,
        );
        check(
          booking &&
            booking.status ===
              (b.status === "Reviewing" ? "Pending" : b.status),
        );
        if (record.quoteRequired && b.status !== "Reviewing") {
          check(record.quote && booking.quoteId,
            "Share a quotation and obtain client approval before confirming.");
        }
        if ((record.invitation || record.quoteRequired) && (booking.quoteId || record.quote)) {
          const terms = booking.depositAgreement?.trim();
          const total = Math.round(booking.amount * 100);
          const deposit = Math.round(booking.depositDue * 100);
          check(typeof booking.quoteId === "string" && booking.quoteId.length <= 40 &&
            Number.isSafeInteger(total) && total > 0 && total <= 100000000 &&
            Number.isSafeInteger(deposit) && deposit >= 0 && deposit <= total &&
            terms && terms.length <= 400 && booking.service.length <= 150);
          const version = digest(JSON.stringify([booking.quoteId, booking.date,
            booking.start, booking.end, booking.service, total, deposit, terms]));
          const reply = await get(acceptanceId(row.$id, version));
          const acceptedAt = reply?.requester === row.requester ? reply.acceptedAt : null;
          const invoices = (workspace.workspaces.studio.documents || []).filter(d =>
            d.bookingId === b.id && d.type === "Invoice" && ["Issued","Paid"].includes(d.status));
          check(invoices.length <= 1);
          const invoice = invoices[0];
          if (invoice) check(acceptedAt && invoice.quoteId === booking.quoteId &&
            invoice.amount === booking.amount && invoice.client === booking.client);
          const paid = invoice ? (invoice.payments || []).reduce((sum,p) =>
            sum + Math.round(p.amount * 100), 0) : 0;
          check(Number.isSafeInteger(paid) && paid >= 0 && paid <= total);
          if (b.status !== "Reviewing") check(acceptedAt && paid >= deposit && (!record.quoteRequired || invoice),
            "Client acceptance and the agreed deposit are required.");
          for (const k of ["date","start","end","service","amount"]) record[k] = booking[k];
          record.quote = { offerId: booking.quoteId, version, terms, deposit, paid, acceptedAt, invoiced: !!invoice };
        }
        if (b.status !== "Reviewing") {
          if (record.invitation || record.quoteRequired)
            check(
              booking.amount > 0 &&
                !!booking.agreedAt &&
                !!booking.depositAgreement?.trim(),
            );
          check(
            typeof booking.service === "string" &&
              booking.service.length <= 150 &&
              Number.isFinite(booking.amount) &&
              booking.amount >= 0,
          );
          for (const k of ["date", "start", "end", "service", "amount"])
            record[k] = booking[k];
        }
      }
      record.status = b.status;
      record.updated = now;
      check(JSON.stringify(record).length <= 4096, "Shorten your quote terms and retry.");
      await call(requests + "/" + b.id, "PATCH", {
        data: { payload: JSON.stringify(record) },
      });
      return send({ status: b.status });
    }
    const pid = key("p", uid);
    if (a === "account" || a === "request") {
      const old = await get(pid),
        p = old || { email, plan: "Starter", requested: null };
      if (a === "request") {
        check(plans.includes(b.plan));
        p.requested = b.plan;
        p.email = email;
        p.time = now;
        await write(pid, p, !!old);
      }
      return send({ ...p, admin });
    }
    if (a === "admin" || a === "assign") {
      check(admin);
      if (a === "assign") {
        check(/^p[a-f0-9]{32}$/.test(b.id) && plans.includes(b.plan));
        const p = await get(b.id);
        check(p && p.requested === b.plan);
        await write(
          b.id,
          { ...p, plan: b.plan, requested: null, updated: now },
          true,
        );
      }
      const qs = new URLSearchParams();
      for (const q of [
        { method: "startsWith", attribute: "$id", values: ["p"] },
        { method: "limit", values: [100] },
      ])
        qs.append("queries[]", JSON.stringify(q));
      const r = await call(root + "?" + qs);
      const totals = {};
      await Promise.all(
        ["workspaces", "gallery_links", "client_portals", "showcases"].map(
          async (t) => {
            const limits = new URLSearchParams();
            for (const q of [
              { method: "limit", values: [1] },
              { method: "select", values: ["$id"] },
            ])
              limits.append("queries[]", JSON.stringify(q));
            try {
              totals[t] = (
                await call(
                  "/tablesdb/solvaframe/tables/" + t + "/rows?" + limits,
                )
              ).total;
            } catch {
              totals[t] = null;
            }
          },
        ),
      );
      return send({
        totals,
        list: r.rows
          .filter((x) => x.$id.startsWith("p"))
          .map((x) => ({ ...JSON.parse(x.payload), id: x.$id })),
      });
    }
    check(typeof b.id === "string" && /^[a-f0-9-]{36}$/.test(b.id));
    const id = key("i", b.id),
      p = await get(id);
    if (a === "publish") {
      check(!p || (!p.revoked && p.owner === uid && p.email === b.email));
      check(
        typeof b.email === "string" &&
          b.email.length <= 254 &&
          b.email === b.email.toLowerCase() &&
          /^[^@\s]+@[^@\s]+$/.test(b.email) &&
          typeof b.payload === "string" &&
          b.payload.length <= 810000,
      );
      check(
        Array.isArray(b.items) &&
          b.items.length <= 200 &&
          b.items.every(
            (x) =>
              /^[a-f0-9]{64}$/.test(x.hash) &&
              ["Contract", "Quote", "Proof", "Booking"].includes(x.kind) &&
              Number.isSafeInteger(x.count) &&
              x.count >= 0 &&
              x.count <= 10000 &&
              (x.kind === "Proof" || x.count === 0) &&
              (x.expires === undefined ||
                (Number.isSafeInteger(x.expires) && x.expires >= 0)),
          ),
      );
      const record = {
        owner: uid,
        email: b.email,
        items: b.items.map(({ hash, kind, count, expires = 0 }) => ({
          hash,
          kind,
          count,
          expires,
        })),
        payload: b.payload,
        time: now,
      };
      await write(id, record, !!p);
      return send({ saved: true });
    }
    check(p);
    if (a === "revoke" && uid === p.owner) {
      await write(id, { owner: uid, revoked: true }, true);
      return send({ revoked: true });
    }
    check(!p.revoked);
    if (a === "read") {
      check(email === p.email);
      return send({ payload: p.payload });
    }
    check(a === "responses" ? uid === p.owner : email === p.email);
    if (a === "responses" || a === "history") {
      check(
        Array.isArray(b.hashes) &&
          b.hashes.length <= 50 &&
          b.hashes.every((x) => p.items.some((y) => y.hash === x)),
      );
      if (!b.hashes.length) return send({ records: [] });
      const query = {
        method: "equal",
        attribute: "$id",
        values: b.hashes.map((x) => key("r", id + x)),
      };
      const qs = new URLSearchParams();
      for (const q of [query, { method: "limit", values: [50] }])
        qs.append("queries[]", JSON.stringify(q));
      const r = await call(root + "?" + qs);
      return send({ records: r.rows.map((x) => JSON.parse(x.payload)) });
    }
    check(a === "respond");
    const item = p.items.find((x) => x.hash === b.hash);
    check(
      item &&
        (!item.expires || item.expires > Date.now()) &&
        typeof b.name === "string" &&
        b.name.trim().length >= 2 &&
        b.name.length <= 100 &&
        b.consent === true,
    );
    const choices = {
      Proof: ["Approve", "Request changes"],
      Contract: ["Sign"],
      Quote: ["Accept", "Decline"],
      Booking: ["Confirm", "Request reschedule"],
    };
    check(choices[item.kind].includes(b.decision));
    check(
      typeof b.note === "undefined" ||
        (typeof b.note === "string" && b.note.length <= 1000),
    );
    const picks = b.picks || [];
    check(
      Array.isArray(picks) &&
        picks.length <= item.count &&
        picks.every((i) => Number.isInteger(i) && i >= 1 && i <= item.count),
    );
    const record = {
      hash: b.hash,
      kind: item.kind,
      decision: b.decision,
      picks: [...new Set(picks)],
      note: String(b.note || "").slice(0, 1000),
      name: b.name.trim(),
      email,
      uid,
      at: now,
      consent: true,
    };
    await write(key("r", id + b.hash), record);
    return send({ record });
  } catch (e) {
    return send(
      {
        error: [
          "Access denied",
          "Code invalid or expired.",
          "Store changed or closed. Refresh the page.",
          "Refresh orders before changing this status.",
          "Verify your email before continuing",
          "Already submitted. Refresh to see the current record.",
        ].includes(e.message)
          ? e.message
          : "Studio service unavailable",
      },
      403,
    );
  }
}
