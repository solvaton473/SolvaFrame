// Studio release 1.1.0
const validAddress = (v) => {
  try {
    return !!oneAddress(v || "");
  } catch {
    return false;
  }
};
async function service(action, params = {}) {
  const execution = await api("/functions/studio-service/executions", "POST", {
    body: JSON.stringify({ action, ...params }),
    async: false,
    method: "POST",
    headers: { "content-type": "application/json" },
  });
  const obj = JSON.parse(execution.responseBody || "{}");
  if (execution.responseStatusCode !== 200 || obj.error)
    throw Error(
      obj.error || "Studio service unavailable. Retry after signing in.",
    );
  return obj;
}
function inviteGate() {
  $(".shell").hidden = true;
  document.body.classList.remove("opening");
  const card = document.createElement("main");
  card.className = "sf-guest";
  card.innerHTML =
    '<div class="card"><h1>Client sign-in</h1><p>Use the email address your studio invited. You’ll need the separate portal access code next.</p><button id="inviteLogin" class="primary">Sign in</button></div>';
  document.body.append(card);
  $("#inviteLogin").onclick = login;
  login();
}
const cents = (v) => Math.round(Number(v) * 100);
function collected(i) {
  return i.status === "Paid"
    ? +i.amount
    : (i.payments || []).reduce((n, x) => n + cents(x.amount), 0) / 100;
}
function balance(i) {
  return ["Paid", "Void"].includes(i.status)
    ? 0
    : Math.max(0, cents(i.amount) - cents(collected(i))) / 100;
}
function paymentSummary(d) {
  if (d.type !== "Invoice")
    return d.signatureHash
      ? "<p>Electronic signature · SHA-256<br>" + esc(d.signatureHash) + "</p>"
      : "";
  return (
    (d.payments || [])
      .map(
        (p) =>
          "<p>" +
          esc(p.date) +
          " · " +
          esc(p.method) +
          " · " +
          money(p.amount) +
          "</p>",
      )
      .join("") +
    "<strong>Balance due " +
    money(balance(d)) +
    "</strong>"
  );
}
acts.docPay = (id) => {
  const d = docGet(id),
    i = state.invoices.find((x) => x.id === id);
  if (
    role !== "creator" ||
    !i ||
    d?.status !== "Issued" ||
    d.type !== "Invoice"
  )
    return;
  const due = balance(d);
  form(
    "Record deposit or payment",
    "<p>Balance " +
      money(due) +
      ". Only record money already received outside SolvaFrame.</p>" +
      field("amount", "Amount received (XCD)", "number", due, req) +
      field("date", "Received on", "date", today(), req) +
      options("method", "Method", "Bank transfer", [
        "Bank transfer",
        "Cash",
        "Card",
        "Other",
      ]) +
      field("reference", "Reference or receipt number", "text", "", req),
    (v) => {
      const n = cents(v.amount),
        ref = v.reference.trim();
      if (
        !Number.isSafeInteger(n) ||
        n < 1 ||
        n > cents(balance(d)) ||
        !ref ||
        v.date > today() ||
        d.status !== "Issued"
      )
        throw Error("Check the amount, reference and date.");
      if (d.payments?.some((x) => matchName(x.reference, ref)))
        throw Error("Reference already recorded on this invoice.");
      d.payments = [
        ...(d.payments || []),
        { ...v, reference: ref, amount: n / 100 },
      ];
      i.payments = d.payments;
      if (!balance(d)) {
        Object.assign(d, {
          status: "Paid",
          paidDate: v.date,
          paymentMethod: v.method,
          paymentRef: ref,
        });
        i.status = "Paid";
      }
      const linked = state.bookings.find(b => b.id === d.bookingId && b.quoteId);
      if (linked) return () => publishBookingStatus(linked);
    },
  );
};
async function reviewItems(data) {
  const result = [];
  for (const [group, records] of Object.entries({
    bookings: data.bookings,
    documents: data.documents,
    galleries: data.galleries,
  })) {
    for (const x of records) {
      const kind =
        group === "bookings" && ["Confirmed", "Pending"].includes(x.status)
          ? "Booking"
          : group === "documents" &&
              x.status === "Issued" &&
              ["Contract", "Quote"].includes(x.type)
            ? x.type
            : group === "galleries" && x.count > 0
              ? "Proof"
              : null;
      if (!kind) continue;
      const hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", encodeText(JSON.stringify(x))),
        ),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
      result.push({
        hash,
        kind,
        count: x.count || 0,
        label: x.number || x.title || [x.service, x.date, x.start].join(" · "),
        x,
      });
    }
  }
  return result;
}
async function fetchReplies(id, items, action) {
  let out = [];
  for (let n = 0; n < items.length; n += 50) {
    const r = await service(action, {
      id,
      hashes: items.slice(n, n + 50).map((i) => i.hash),
    });
    out.push(...r.records);
  }
  return out;
}
const evidence = (r) =>
  "<p><b>" +
  esc(r.decision) +
  "</b> · " +
  esc(r.name) +
  " · " +
  esc(r.email) +
  "<br>" +
  esc(r.at) +
  "</p>" +
  (r.picks.length
    ? "<p>Selected proofs " + esc(r.picks.join(", ")) + "</p>"
    : "") +
  "<p>" +
  esc(r.note) +
  "</p><details><summary>Record fingerprint</summary>" +
  esc(r.hash) +
  "</details>";
async function clientActions(host, data, id) {
  const panel = document.createElement("section");
  panel.className = "v9-list";
  host.append(panel);
  panel.innerHTML =
    "<h2>Your responses</h2><p>Checking for saved responses…</p>";
  try {
    const items = await reviewItems(data),
      records = await fetchReplies(id, items, "history");
    panel.innerHTML =
      "<h2>Your responses</h2><p>Review the exact documents and galleries above before submitting. Each response is final for this version.</p>";
    for (const item of items) {
      const card = document.createElement("article");
      card.className = "card";
      panel.append(card);
      const r = records.find((x) => x.hash === item.hash);
      const choices = {
        Booking: ["Confirm", "Request reschedule"],
        Contract: ["Sign"],
        Quote: ["Accept", "Decline"],
        Proof: ["Approve", "Request changes"],
      }[item.kind];
      const title = "<h3>" + item.kind + " · " + esc(item.label) + "</h3>";
      card.innerHTML = title;
      if (r) {
        card.innerHTML += evidence(r);
        continue;
      }
      if (item.x.expires && item.x.expires < Date.now()) {
        card.innerHTML += "<p>Expired</p>";
        continue;
      }
      const f = document.createElement("form");
      card.append(f);
      f.innerHTML =
        (item.count
          ? '<fieldset><legend>Select proof numbers from the linked gallery</legend><div class="proofs">' +
            Array.from(
              { length: item.count },
              (_, n) =>
                '<label><input type="checkbox" name="proof" value="' +
                (n + 1) +
                '"> ' +
                (n + 1) +
                "</label>",
            ).join("") +
            "</div></fieldset>"
          : "") +
        '<label>Decision<select name="decision">' +
        choices.map((x) => "<option>" + x + "</option>").join("") +
        '</select></label><label>Notes or proposed dates<textarea name="note" maxlength="1000"></textarea></label><label>Full name<input name="name" required minlength="2" maxlength="100"></label><label><input type="checkbox" required> ' +
        (item.kind === "Contract"
          ? "I have read and agree to this contract. I intend my typed name to be my electronic signature."
          : "I confirm this response.") +
        ' My name, account, response and time will be recorded.</label><p role="status"></p><button class="primary">' +
        (item.kind === "Contract" ? "Sign contract" : "Submit response") +
        "</button>";
      if (item.count) {
        const importButton = document.createElement("button");
        importButton.type = "button";
        importButton.textContent = "Load favourites from this browser";
        f.querySelector("fieldset").append(importButton);
        importButton.onclick = () => {
          try {
            const route = new URL(item.x.href).hash
              .slice(1)
              .split("=")[1]
              .split(".")[0];
            const key = localStorage.getItem(
              "sf-proof-index-" + route + "-" + item.x.snapshot,
            );
            const saved = key?.startsWith("sf-favourites-" + route + "-")
              ? JSON.parse(localStorage.getItem(key) || "[]")
              : [];
            if (!saved.length) throw Error();
            f.querySelectorAll("[name=proof]").forEach(
              (box, i) => (box.checked = saved.includes(i)),
            );
            f.querySelector("p").textContent =
              "Review your selections before sending.";
          } catch {
            f.querySelector("p").textContent =
              "Choose favourites in the gallery on this device or select proof numbers manually.";
          }
        };
      }
      f.onsubmit = async (e) => {
        e.preventDefault();
        const values = new FormData(f);
        const b = f.querySelector("button");
        b.disabled = true;
        try {
          const { record } = await service("respond", {
            id,
            hash: item.hash,
            decision: values.get("decision"),
            name: values.get("name"),
            note: values.get("note"),
            consent: true,
            picks: values.getAll("proof").map(Number),
          });
          card.innerHTML = title + evidence(record);
        } catch (e) {
          f.querySelector("p").textContent = e.message;
          b.disabled = false;
        }
      };
    }
  } catch (e) {
    panel.textContent = e.message;
  }
}
const recipients = () => state.clients.filter((c) => c.portal?.verified);
views.replies = () =>
  heading(
    "Client responses",
    "Check invitations for signatures, approvals and appointment changes.",
    button("Refresh", "refreshReplies", "", "primary"),
  ) +
  '<div class="v9-list" id="responses">' +
  (user
    ? "Select Refresh to check verified portals."
    : "Sign in to receive verified responses.") +
  "</div>";
acts.refreshReplies = async () => {
  if (!user) return toast("Sign in first.");
  const box = $("#responses");
  box.textContent = "Checking invitations…";
  const cards = [];
  for (const c of recipients()) {
    try {
      const items = await reviewItems(
        JSON.parse(JSON.stringify(portalContent(c))),
      );
      const replies = await fetchReplies(c.portal.id, items, "responses");
      for (const r of replies) {
        const item = items.find((x) => x.hash === r.hash);
        if (!item) continue;
        const card = document.createElement("article");
        card.className = "card";
        const link =
          item.kind === "Proof"
            ? state.galleries
                .flatMap((g) => linksOf(g).map((s) => ({ g, s })))
                .find((o) => linkUrl(o.s) === item.x.href)
            : null;
        const names = link
          ? r.picks.map(
              (n) =>
                galleryMedia(link.g).find(
                  (m) => m.id === link.s.mediaIds?.[n - 1],
                )?.name || "Proof " + n,
            )
          : [];
        card.innerHTML =
          "<h3>" +
          esc(item.label) +
          "</h3>" +
          evidence(r) +
          "<p>" +
          esc(names.join(", ")) +
          "</p><button>Save response</button> <button>Export evidence</button>";
        card.lastChild.onclick = () =>
          download(
            "response-" + r.hash.slice(0, 10) + ".json",
            jsonBlob({
              record: r,
              snapshot:
                item.kind === "Proof"
                  ? { title: item.label, files: names }
                  : item.x,
            }),
          );
        card.querySelector("button").onclick = async () => {
          if (
            !c.portal?.verified ||
            !(await reviewItems(portalContent(c))).some(
              (x) => x.hash === r.hash,
            )
          )
            return toast("Refresh the responses first.");
          const d = state.documents.find((x) => x.id === item.x.id);
          if (item.kind === "Contract" && d?.status === "Issued")
            Object.assign(d, {
              status: "Signed",
              signedOn: r.at.slice(0, 10),
              signedBy: r.name,
              signatureHash: r.hash,
            });
          if (item.kind === "Quote" && d) d.response = r.decision;
          if (link) {
            link.g.approval =
              r.decision === "Approve" ? "Approved" : "Changes requested";
            link.g.selectedFiles = names;
            link.g.notes = r.note;
          }
          const w = db.workspaces[activeStudio];
          w.history ??= {};
          w.history[r.hash] = {
            record: r,
            label: item.label,
            names,
            original: item.kind === "Contract" ? item.x : undefined,
          };
          await save();
          render();
          if (!dirty)
            toast("Response saved. Review any schedule changes manually.");
        };
        cards.push(card);
      }
    } catch (e) {
      let err = document.createElement("p");
      err.textContent = c.name + " · " + e.message;
      cards.push(err);
    }
  }
  box.replaceChildren(...cards);
  if (!cards.length)
    box.textContent =
      "No new responses. Share records from Client portals first.";
};
const repliesView = views.replies;
views.replies = () =>
  repliesView() +
  "<h2>Saved history</h2>" +
  Object.values(db.workspaces[activeStudio].history || {})
    .map(
      (x) =>
        '<div class="card"><h3>' +
        esc(x.label) +
        "</h3>" +
        evidence(x.record) +
        esc(x.names.join(", ")) +
        button("Export evidence", "evidence", x.record.hash) +
        "</div>",
    )
    .join("");
acts.evidence = (hash) =>
  download(
    "evidence.json",
    jsonBlob(db.workspaces[activeStudio].history[hash]),
  );
const plans = { Starter: 500000000, Studio: 1000000000, Pro: MAX_BYTES };
function storageLimit() {
  return plans[membership.plan] || plans.Starter;
}
views.storage = () => {
  const used = shareUsage(),
    limit = storageLimit();
  return (
    heading(
      "Plans & storage",
      "Studio storage targets include originals and gallery links. Shared cloud capacity may be lower.",
    ) +
    '<div class="card"><h2>' +
    esc(membership.plan) +
    " · " +
    byteLabel(used) +
    " of " +
    byteLabel(limit) +
    '</h2><progress max="' +
    limit +
    '" value="' +
    used +
    '"></progress><p>' +
    esc(
      membership.error ||
        (membership.requested
          ? "Request pending · " + membership.requested
          : "Manual plan changes only. No automatic charges."),
    ) +
    "</p>" +
    button("Review galleries", "go", "galleries") +
    '</div><div class="grid three">' +
    Object.entries(plans)
      .map(
        ([name, n]) =>
          '<div class="card"><h3>' +
          name +
          "</h3><p>" +
          byteLabel(n) +
          " storage target</p>" +
          (membership.plan === name
            ? pill("Current plan")
            : button("Request " + name, "requestPlan", name)) +
          "</div>",
      )
      .join("") +
    "</div>" +
    '<div class="card"><h2>Backups</h2><p>Download an encrypted copy of workspace records, including private link codes. Keep the passphrase separately. Restore only your own trusted backup to an empty studio. Keep original media separately. Linked originals must still be available. Shared links are not restored.</p><div class="actions">' +
    button("Back up records", "backup") +
    button("Check backup", "checkBackup") +
    (user ? button("Restore records", "restoreBackup") : "") +
    button("Export original media", "originals") +
    '</div><p id="backupStatus" role="status"></p></div>' +
    '<div class="card"><h2>Proof watermark</h2><p>' +
    esc(state.studio.watermark || "SOLVAFRAME") +
    " • PROOF</p>" +
    button("Edit photo watermark", "watermark") +
    "</div>"
  );
};
acts.watermark = () =>
  form(
    "Photo watermark",
    field(
      "mark",
      "Label for new photo proofs (up to 24 characters)",
      "text",
      state.studio.watermark || "SOLVAFRAME",
      req,
    ),
    (v) => {
      if (!v.mark.trim() || v.mark.length > 24)
        throw Error("Choose a short name.");
      state.studio.watermark = v.mark.trim();
    },
  );
acts.requestPlan = async (plan) => {
  if (!user) return toast("Sign in to request a plan.");
  if (plans[plan] < shareUsage())
    return toast("Reduce storage before requesting this plan.");
  if (!confirm("Request " + plan + "? No payment will be taken.")) return;
  try {
    membership = await service("request", { plan });
    render();
  } catch (e) {
    toast(e.message);
  }
};
views.platform = () =>
  heading(
    "Administration",
    "Review studio plan requests. Changes do not process payments.",
    button("Load requests", "loadPlans", "", "primary"),
  ) +
  '<div class="card" id="planRequests">Verified administrator access only.</div>';
acts.loadPlans = async (id) => {
  if (!membership.admin) return;
  const box = $("#planRequests");
  box.textContent = "Loading…";
  try {
    const { list, totals } = await service(
      id ? "assign" : "admin",
      id ? { id: id.split("|")[0], plan: id.split("|")[1] } : {},
    );
    box.innerHTML =
      '<div class="grid stats">' +
      Object.entries(totals || {})
        .map(([key, n]) =>
          metric(
            key.replaceAll("_", " "),
            n ?? "—",
            "Stored records",
            "reports",
          ),
        )
        .join("") +
      "</div><h2>Plan requests</h2>" +
      table(
        ["Studio email", "Active plan", "Requested", "Action"],
        list.map((x) => [
          esc(x.email),
          esc(x.plan),
          esc(x.requested || "—"),
          x.requested
            ? button("Approve", "loadPlans", x.id + "|" + x.requested)
            : "Approved",
        ]),
      );
  } catch (e) {
    box.textContent = e.message;
  }
};
async function backupKey(pass, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encodeText(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
function emptyStudio(d) {
  const w = d.workspaces?.studio;
  return (
    d.activeStudio === "studio" &&
    Object.keys(d.workspaces).length === 1 &&
    w &&
    !d.calendarFeeds && !w.pilot &&
    !w.studio.booking &&
    !w.studio.site &&
    !w.studio.watermark &&
    !w.studio.deliveryPrefs &&
    w.studio.galleryEmailOnly!==true && !w.studio.shop && !w.studio.tasks?.length && !w.studio.publishedURL &&
    !Object.keys(w.history || {}).length &&
    [
      ...privateKeys.map((k) => w[k]),
      d.bookings,
      d.jobs,
      d.orders,
      d.products,
      d.cart,
      d.collaborations,
    ].every((a) => Array.isArray(a) && a.length === 0)
  );
}
async function recover(b, msg) {
  if (!user || !serviceReady || dirty || writing || !emptyStudio(db)) {
    msg.textContent =
      "Restore requires an empty, verified studio with no pending changes.";
    return;
  }
  const restored = b.workspace,
    w = restored.workspaces.studio;
  if (
    restored.activeStudio !== "studio" ||
    Object.keys(restored.workspaces).length !== 1 ||
    typeof w.studio.name !== "string" ||
    restored.creators.length !== 1 ||
    restored.creators[0].id !== "studio" ||
    ![
      ...privateKeys.map((k) => w[k]),
      restored.bookings,
      restored.jobs,
      restored.orders,
      restored.products,
    ].every(Array.isArray)
  )
    throw Error();
  // Never recreate a revoked portal, grant access, or republish from a recovery file.
  for (const c of w.clients) delete c.portal;
  delete w.studio.publishedURL;
  if(w.studio.shop){w.studio.shop.open=false;delete w.studio.shop.published}
  if (w.studio.booking) w.studio.booking.open = false;
  for (const g of w.galleries) {
    delete g.link;
    g.links = [];
    g.shared = false;
    for (const m of galleryMedia(g)) {
      for (const id of mediaParts(m)) {
        if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)) throw Error();
        const meta = await api(files + "/" + id);
        if (
          !acl().every((p) => meta.$permissions.includes(p)) ||
          meta.$permissions.length !== 3
        )
          throw Error();
        await readOriginalPart(m, id);
      }
    }
  }
  if (
    !confirm(
      "Restore " +
        w.clients.length +
        " clients, " +
        restored.bookings.length +
        " bookings and " +
        w.documents.length +
        " documents into this empty studio? Old links will not be republished.",
    )
  )
    return;
  const current = await api(rows + "/" + user.$id);
  if (
    current.$updatedAt !== revision ||
    dirty ||
    writing ||
    !emptyStudio(db) ||
    !emptyStudio(JSON.parse(current.payload))
  )
    throw Error();
  if (
    !confirm(
      "The recovery will replace the studio profile, including its name and contact details. Continue?",
    )
  )
    return;
  const before = db;
  delete restored.calendarFeeds;
  db = restored;
  await sync();
  if (dirty) {
    db = before;
    msg.textContent =
      "Restore could not be confirmed. Reload and check the studio before retrying.";
    return;
  }
  close();
  render();
  toast("Recovered private records. Review galleries before sharing.");
}
function backupForm(read, restore = false) {
  modal(
    restore
      ? "Restore private records"
      : read
        ? "Check backup"
        : "Back up workspace",
    '<form id="backupForm">' +
      (read
        ? '<input type="file" name="copy" required>'
        : "<p>Losing the passphrase makes this backup unreadable.</p>") +
      '<label>Backup passphrase<input type="password" name="pass" required minlength="14" autocomplete="off"></label><button class="primary">' +
      (restore ? "Review recovery" : read ? "Verify" : "Download") +
      '</button><p role="status"></p></form>',
  );
  $("#backupForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      v = new FormData(f),
      msg = f.querySelector("[role=status]");
    f.querySelector("button").disabled = true;
    try {
      if (read && (!v.get("copy")?.size || v.get("copy").size > 24000000))
        throw Error();
      const blob = v.get("copy"),
        salt = read
          ? new Uint8Array(await blob.slice(0, 16).arrayBuffer())
          : crypto.getRandomValues(new Uint8Array(16)),
        key = await backupKey(v.get("pass"), salt);
      if (read) {
        const b = JSON.parse(
          new TextDecoder().decode(
            await unseal(blob.slice(16), key, "SolvaFrame-1"),
          ),
        );
        if (!b.workspace?.workspaces || b.owner !== (user?.$id || "demo"))
          throw Error();
        if (restore) return await recover(b, msg);
        msg.textContent =
          "Verified backup from " +
          b.date +
          " · " +
          b.workspace.bookings.length +
          " bookings. No changes made.";
      } else {
        const body = jsonBlob({
          date: new Date().toISOString(),
          owner: user?.$id || "demo",
          workspace: {...db,calendarFeeds:undefined},
        });
        download(
          "SolvaFrame-" + today() + ".sfbackup",
          new Blob([salt, await seal(body, key, "SolvaFrame-1")]),
        );
        close();
      }
    } catch {
      msg.textContent =
        "Could not verify the backup, account, passphrase or linked originals. No recovery confirmed.";
    } finally {
      f.querySelector("button").disabled = false;
    }
  };
}
acts.backup = () => backupForm(false);
acts.checkBackup = () => backupForm(true);
acts.restoreBackup = () => backupForm(true, true);
acts.originals = async () => {
  const originals = new Map(
    state.galleries.flatMap((g) =>
      galleryMedia(g).flatMap((m) => mediaParts(m).map((id) => [id, m])),
    ),
  );
  const list = state.galleries.flatMap((g) =>
    galleryMedia(g).map((m) => ({
      name: g.title + "-" + m.name,
      size: m.size,
      chunks: mediaParts(m),
    })),
  );
  if (!list.length) return toast("No uploaded media yet.");
  const total = list.reduce((n, m) => n + m.size, 0),
    out = [],
    status = $("#backupStatus");
  if (!window.showSaveFilePicker && total > 150000000)
    return toast(
      "For this archive use desktop Chrome or export each file separately.",
    );
  if (
    !confirm("Export original media to an unencrypted ZIP? Store it privately.")
  )
    return;
  let sink;
  try {
    if (window.showSaveFilePicker)
      sink = await (
        await window.showSaveFilePicker({ suggestedName: "SolvaFrame.zip" })
      ).createWritable();
    await galleryZip(
      list,
      async (id) =>
        (await readOriginalPart(originals.get(id), id)).arrayBuffer(),
      (buf) => (sink ? sink.write(buf) : out.push(buf)),
      (i, n) =>
        (status.textContent = i + " / " + list.length + " · " + byteLabel(n)),
    );
    if (sink) await sink.close();
    else download("SolvaFrame.zip", new Blob(out, { type: "application/zip" }));
    status.textContent = "Archive ready.";
  } catch (e) {
    await sink?.abort().catch(() => {});
    status.textContent = e.message;
  }
};
const showcasePath = "/tablesdb/solvaframe/tables/showcases/rows";
const siteURL = (id) => brandedOrigin() + "?portfolio=" + encodeURIComponent(id);
const websiteData = (design=state.studio.site?.design) => ({
  shop:publicCatalogue(),
  identity:publicIdentity(),
  design: design ? folioStyle(design) : undefined,
  cover: design && state.studio.site?.coverImage ? {image:state.studio.site.coverImage} : undefined,
  name: state.studio.name,
  bio: state.studio.bio,
  location: state.studio.location,
  slug: state.studio.site?.slug,
  booking: state.studio.booking?.open ? state.studio.booking : undefined,
  tagline: state.studio.site?.tagline,
  theme: state.studio.site?.theme,
  contact: state.studio.site?.contact,
  items: state.portfolio
    .filter((p) => p.published)
    .map(({ id, title, description, image, kind }) => ({
      title, description, image,
      ...(design ? {kind,featured:!!id && id===design.featureId,logo:!!id && id===design.logoId} : {})
    })),
});
function showcase(data) {
  if (data.design || data.identity) return designedSite(data);
  const color = ["Amber", "Ivory", "Sage"].includes(data.theme)
    ? data.theme
    : "Amber";
  return (
    '<div class="showcase ' +
    color +
    '">' +
    (data.items?.[0]?.title === "Studio identity" &&
    /^data:image\/webp;base64,/.test(data.items?.[0]?.image)
      ? '<img class="pilotMark" src="' + esc(data.items[0].image) + '" alt="">'
      : "") +
    '<div class="eyebrow">' +
    esc(data.location) +
    "</div><h1>" +
    esc(data.name) +
    "</h1><p>" +
    esc(data.tagline || data.bio) +
    "</p>" +
    (validAddress(data.contact)
      ? '<a class="contact" href="mailto:' +
        esc(data.contact) +
        '?subject=Booking%20enquiry">Enquire about a session ↗</a>'
      : "") +
    (data.booking?.open
      ? '<section class="intake card" id="intake"></section>'
      : "") +
    '<div class="collection">' +
    data.items
      .filter(
        (item, i) =>
          !(
            i === 0 &&
            item.title === "Studio identity"
          ),
      )
      .map(
        (p) =>
          "<article>" +
          (/^data:image\/(?:jpeg|png|webp);base64,/i.test(p.image)
            ? '<img alt="" src="' + esc(p.image) + '">'
            : "") +
          "<h2>" +
          esc(p.title) +
          "</h2><p>" +
          esc(p.description) +
          "</p></article>",
      )
      .join("") +
    "</div><small>Portfolio by SolvaFrame</small></div>"
  );
}
async function publicSite(id) {
  const main = document.createElement("main");
  $(".shell").replaceWith(main);
  document.body.classList.remove("opening");
  try {
    if (!/^[a-zA-Z0-9_-]{3,35}$/.test(id)) throw Error();
    const r = await api(showcasePath + "/" + id);
    const data = JSON.parse(r.payload);
    document.title = data.name + " · Portfolio";
    main.innerHTML = showcase(data);
    arrangeRows(main.querySelector(".folio"));
    if (data.booking?.open) await visitorPanel($("#intake"), data, id);
    if(data.shop?.products?.length){main.insertAdjacentHTML("afterbegin",'<a class="storeJump" href="#printStore">Browse photography store ↓</a>'); await storefront(main,data,id);if(location.hash==="#printStore")$("#printStore").scrollIntoView()}
  } catch {
    main.textContent = "This portfolio is unavailable.";
  }
}
views.website = () =>
  heading(
    "Portfolio website",
    "Choose a page name in Page settings, mark work as Published in Portfolio and add services in Booking settings. Publish the page when you are ready.",
    button("Design portfolio","designSite","","primary") + button("Page settings", "customSite"),
  ) +
  '<div class="card"><div class="actions">' +
  button("Manage work", "go", "portfolio") +
  button("Publish page", "publishSite", "", "primary") +
  button("Unpublish", "removeSite") +
  "</div>" +
  (state.studio.publishedURL
    ? '<p><a target="_blank" rel="noopener" href="' +
      esc(siteURL(state.studio.publishedURL)) +
      '">' +
      esc(siteURL(state.studio.publishedURL)) +
      "</a></p>"
    : "") +
  '<p id="siteStatus" role="status"></p></div>' +
  requestSetup() +
  showcase({ ...websiteData(), booking: undefined });
acts.customSite = () => {
  const x = state.studio.site || {};
  form(
    "Portfolio website",
    field(
      "slug",
      "Page name (letters, numbers, hyphens)",
      "text",
      x.slug || "",
      req,
    ) +
      field(
        "tagline",
        "Introduction",
        "textarea",
        x.tagline || state.studio.bio,
      ) +
      field(
        "contact",
        "Public booking email (optional)",
        "email",
        x.contact || "",
      ) +
      (x.design ? '<p class="muted">Manage colours and layout in Design portfolio.</p>' : options("theme", "Colour palette", x.theme || "Amber", [
        "Amber",
        "Ivory",
        "Sage",
      ])),
    (v) => {
      if (!/^[a-z0-9-]{3,35}$/i.test(v.slug))
        throw Error("Use 3–35 letters, numbers or hyphens.");
      if (
        state.studio.publishedURL &&
        state.studio.publishedURL !== v.slug.toLowerCase()
      )
        throw Error("Unpublish before renaming your page.");
      state.studio.site = { ...x, ...v, slug: v.slug.toLowerCase() };
    },
  );
};
acts.publishSite = async () => {
  if (!user) return toast("Sign in to publish.");
  if (dirty || writing) return toast("Wait for the studio to finish saving.");
  const data = websiteData(),
    msg = $("#siteStatus");
  if (!data.slug || !data.items.length)
    return (msg.textContent =
      "Set a page name in Page settings and mark at least one work as Published first.");
  if (
    !confirm(
      "Publish the portfolio cover, these works, studio description, location, displayed contact information and any enabled store products, prices, terms and booking services on the public web? Confirm you have permission to share all images.",
    )
  )
    return;
  try {
    toast("Publishing portfolio…","busy");
    // Generate metadata-free public previews without changing private source images.
    for (const item of [...data.items,...(data.cover?[data.cover]:[])]) {
      if (!item.image) continue;
      if (!/^data:image\/(jpeg|png|webp);base64,/i.test(item.image))
        throw Error("Choose JPEG, PNG or WebP previews.");
      const img = new Image();
      img.src = item.image;
      await img.decode();
      const scale = Math.min(
        1,
        1920 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      item.image = canvas.toDataURL("image/webp", 0.9);
    }
    const record = { payload: JSON.stringify(data) };
    try {
      await api(showcasePath, "POST", {
        rowId: data.slug,
        data: record,
        permissions: ['read("any")', ...acl()],
      });
    } catch (e) {
      if (e.code !== 409) throw e;
      await api(showcasePath + "/" + data.slug, "PATCH", { data: record });
    }
    state.studio.publishedURL = data.slug;
    if(state.studio.shop)state.studio.shop.published=data.shop?.version||"";
    await save("Portfolio published.");
    render();
  } catch (e) {
    toast("Portfolio publication failed. Check the page settings.","error");
    msg.textContent =
      "Could not publish. Check your verified account, page name and image sizes. " +
      e.message;
  }
};
acts.removeSite = async () => {
  const id = state.studio.publishedURL;
  if (!user || !id) return toast("No published page in this workspace.");
  if (
    !confirm(
      "Remove your public page? Your portfolio items will stay in your studio.",
    )
  )
    return;
  try {
    await api(showcasePath + "/" + encodeURIComponent(id), "DELETE");
    delete state.studio.publishedURL;
    if(state.studio.shop)delete state.studio.shop.published;
    await save("Public portfolio removed. Your work remains in the studio.");
    render();
  } catch (e) {
    toast(e.message);
  }
};
navs.creator.splice(2, 0, ["website", "Portfolio website"]);
navs.creator.push(
  ["replies", "Client responses"],
  ["storage", "Plans & backups"],
);
icons.website = icons.portfolio;
icons.replies = icons.clients;
icons.storage = icons.settings;
icons.platform = icons.users;
function remind() {
  if (
    !user ||
    invite ||
    !db.workspaces[activeStudio] ||
    !$("#alerts") ||
    !("Notification" in window) ||
    Notification.permission !== "granted" ||
    localStorage.getItem("sf-alerts-" + user.$id) !== "yes"
  )
    return;
  for (const b of state.bookings.filter(ownerBooking)) {
    if (b.status !== "Confirmed") continue;
    const left = sessionTime(b) - Date.now(),
      slot = left > 3600000 ? "24h" : "1h",
      key = "sf-alarm-" + user.$id + b.id + b.date + b.start + slot;
    if (left > 0 && left <= 86400000 && !localStorage.getItem(key)) {
      try {
        new Notification("SolvaFrame appointment", {
          body: "Session on " + b.date + " at " + b.start + " AST",
          tag: key,
        });
        localStorage.setItem(key, "yes");
      } catch {}
    }
  }
}
const originalUpdates = views.updates;
views.updates = () =>
  '<div class="notice">Browser reminders run while this studio is open. Save appointments to your calendar for reminders when it is closed. ' +
  button(
    localStorage.getItem("sf-alerts-" + user.$id) === "yes"
      ? "Disable browser reminders"
      : "Enable browser reminders",
    "alertsOpt",
  ) +
  "</div>" +
  originalUpdates();
acts.alertsOpt = async () => {
  const k = "sf-alerts-" + user.$id;
  if (localStorage.getItem(k) === "yes") localStorage.removeItem(k);
  else if (
    "Notification" in window &&
    (await Notification.requestPermission()) === "granted"
  )
    localStorage.setItem(k, "yes");
  else return toast("Use calendar reminders on this device.");
  render();
  remind();
};
setInterval(remind, 60000);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("#sidebar")?.classList.remove("open");
});
if (requestsOnly) {
  const main = document.createElement("main");
  main.className = "intake card customer";
  $(".shell").replaceWith(main);
  document.body.classList.remove("opening");
  const clientAccess=document.createElement("section");
  clientAccess.className="clientEntry clientAccess";
  clientAccess.innerHTML='<h1>My galleries</h1><p>Paste the private invitation from your studio. Use the email address that received it.</p>'+invitationForm();
  main.before(clientAccess);
  bindInvitation();
  visitorPanel(main, {}, "").then(()=>{
    if(user?.emailVerification){main.insertAdjacentHTML("beforeend",'<h2>My purchases</h2><div id="myPurchases"></div>');paintOrders($("#myPurchases"),true)}
  });
} else if (portfolioSlug) publicSite(portfolioSlug);
else if (location.hash.startsWith("#portal="))
  openPortal(location.hash.slice(8));
else if (/^#(gallery|share|recipient)=/.test(location.hash)) openShared(location.hash);
else {
  $(".shell").hidden = true;
  $(".shell").inert = true;
  openStudio().finally(() => {
    if ($(".shell")) { $(".shell").inert = false; if(user)$(".shell").hidden=false }
    document.body.classList.remove("opening");
    remind();
  });
}
