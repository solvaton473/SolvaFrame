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
