// SolvaFrame private creator workspace
const project = "6b29038400219c60c0ce",
  endpoint = "https://nyc.cloud.appwrite.io/v1";
const rows = "/tablesdb/solvaframe/tables/workspaces/rows",
  files = "/storage/buckets/media/files";
const sessionKey = "sf-session-" + project;
let revision,
  pending = Promise.resolve(),
  dirty = false,
  writing = 0;
const note = document.querySelector("[role=note]");
const home = location.origin + location.pathname;
const invite = new URLSearchParams(location.search).get("invite");
// Add a hostname only after DNS, certificate and Appwrite platform verification.
const studioHosts = Object.freeze({});
const portfolioSlug = new URLSearchParams(location.search).get("portfolio") ||
  (!location.hash&&!location.search?studioHosts[location.hostname]?.slug:null);
const requestsOnly =
  !portfolioSlug &&
  new URLSearchParams(location.search).get("requests") === "mine";
const setupBookings =
  !invite &&
  !portfolioSlug &&
  !requestsOnly &&
  new URLSearchParams(location.search).get("setup") === "bookings";
const studioGalleries=!invite&&!portfolioSlug&&!requestsOnly&&!setupBookings&&new URLSearchParams(location.search).get("studio")==="galleries";
const studioCalendar=!invite&&!portfolioSlug&&!requestsOnly&&!setupBookings&&new URLSearchParams(location.search).get("studio")==="calendar";
const entry =
  home +
  (studioCalendar ? "?studio=calendar" : studioGalleries ? "?studio=galleries" : setupBookings
    ? "?setup=bookings"
    : requestsOnly
      ? "?requests=mine"
      : portfolioSlug
        ? "?portfolio=" + encodeURIComponent(portfolioSlug)
        : invite
          ? "?invite=" + encodeURIComponent(invite)
          : "");
const callback =
  entry +
  (invite || portfolioSlug || requestsOnly || setupBookings || studioCalendar || studioGalleries ? "&" : "?");
let membership = { plan: "Starter" },
  serviceReady = false;
const params = new URLSearchParams(location.search);
addEventListener("pageshow", (e) => {
  if (e.persisted && (user || location.hash.startsWith("#recipient="))) location.reload();
});
addEventListener("storage", (e) => {
  if (e.key === "sf-signout" && e.newValue && (user || location.hash.startsWith("#recipient=")) && !dirty && !writing) {
    sessionStorage.removeItem(sessionKey);
    location.replace(home);
  }
});
if (params.has("failed")) sessionStorage.removeItem("sf-nonce");
if (params.has("secret") || params.has("failed"))
  history.replaceState(null, "", entry);
async function api(path, method = "GET", data, extra = {}, binary = false) {
  const headers = {
    "X-Appwrite-Project": project,
    "X-Appwrite-Response-Format": "1.8.0",
    ...extra,
  };
  const cookie = sessionStorage.getItem(sessionKey);
  if (cookie) headers["X-Fallback-Cookies"] = cookie;
  let body = data;
  if (data && !(data instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }
  const res = await fetch(endpoint + path, {
    headers,
    body,
    method,
    credentials: "include",
    signal: AbortSignal.timeout(method === "GET" && !binary ? 30000 : 180000),
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  const fallback = res.headers.get("X-Fallback-Cookies");
  if (fallback && fallback !== "[]")
    sessionStorage.setItem(sessionKey, fallback);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Object.assign(Error(err.message || "Cloud request failed"), {
      code: res.status,
      type: err.type,
    });
  }
  if (res.status === 204) return;
  return binary ? res.blob() : res.json();
}
function acl() {
  return ["read", "update", "delete"].map(
    (x) => x + '("user:' + user.$id + '")',
  );
}
function statusLine(msg, retry = false) {
  note.textContent = user.email + " · " + msg + " ";
  if (retry) {
    let b = document.createElement("button");
    b.textContent = "Retry";
    b.onclick = () => sync();
    note.append(b);
  }
}
let saveSequence=0;
function sync(receipt="Changes saved.") {
  const seq=++saveSequence;
  const notify=!!receipt&&!writing;
  if(notify)toast("Saving changes…","busy");
  else if($("#toast").dataset.kind==="busy")dismissFeedback();
  dirty = true;
  const payload = JSON.stringify(db);
  statusLine("Saving…");
  pending = pending
    .then(async () => {
      const path = rows + "/" + user.$id;
      const current = await api(path);
      if (
        !acl().every((p) => current.$permissions.includes(p)) ||
        current.$permissions.length !== acl().length
      )
        throw Error("Private permissions changed. Reload the studio.");
      if (current.$updatedAt !== revision && current.payload !== payload)
        throw Error(
          "Workspace changed elsewhere. Copy your changes before reloading.",
        );
      // A lost response can leave the exact pending payload already committed.
      const saved = current.payload === payload ? current : await api(path, "PATCH", { data: { payload } });
      revision = saved.$updatedAt;
      if (payload === JSON.stringify(db)) {
        await updatePortals();
        refreshAlerts();
        if (payload === JSON.stringify(db)) {
          dirty = false;
          if(seq===saveSequence){
            if(portalErrors.size)toast("Studio saved. Some client portals did not update.","warning",()=>sync());
            else if(notify)toast(receipt,"success");
          }
          statusLine(
            portalErrors.size
              ? "Studio saved · portal publication failed. Check Client portals."
              : "Saved privately",
            !!portalErrors.size,
          );
        }
      }
    })
    .catch((e) => {
      if(seq!==saveSequence)return;
      const message="Changes not confirmed. "+e.message;
      statusLine("Unsaved changes. " + e.message, true);
      toast(message,"error",()=>sync());
    });
  return pending;
}
addEventListener("beforeunload", (e) => {
  if (dirty || writing) {
    e.preventDefault();
    e.returnValue = "";
  }
});
// Gallery batches use decimal GB. Keep the storage budget aligned with the Appwrite plan.
const BATCH_BYTES = 20_000_000_000,
  MAX_BYTES = 2_000_000_000,
  PART_BYTES = 50_000_000, // Legacy objects remain readable.
  ORIGINAL_BYTES = 16_000_000;
async function partDigest(blob) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
  );
  return Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
}
async function readOriginalPart(m, id) {
  const i = mediaParts(m).indexOf(id);
  if (i < 0) throw Error("Missing part");
  const part = await mediaRead(id),
    unit = m.partSize || PART_BYTES;
  const size = m.parts ? Math.min(unit, m.size - i * unit) : m.size;
  if (
    !part ||
    part.size !== size ||
    (m.digests && (await partDigest(part)) !== m.digests[i])
  )
    throw Error(
      "Original did not pass verification. Retry or use your backup.",
    );
  return part;
}
async function validateMedia(f) {
  const bytes = new Uint8Array(await f.slice(0, 16).arrayBuffer());
  const at = (n, ...v) => v.every((x, i) => bytes[n + i] === x);
  const ok = {
    "image/jpeg": /\.jpe?g$/i.test(f.name) && at(0, 255, 216, 255),
    "image/png":
      /\.png$/i.test(f.name) && at(0, 137, 80, 78, 71, 13, 10, 26, 10),
    "image/webp":
      /\.webp$/i.test(f.name) && at(0, 82, 73, 70, 70) && at(8, 87, 69, 66, 80),
    "video/webm": /\.webm$/i.test(f.name) && at(0, 26, 69, 223, 163),
    "video/mp4": /\.mp4$/i.test(f.name) && at(4, 102, 116, 121, 112),
  };
  if (!Object.hasOwn(ok, f.type) || !ok[f.type])
    throw Error("The file header, type and extension must match.");
}
const byteLabel = (n) =>
  n >= 1e9
    ? (n / 1e9).toFixed(2) + " GB"
    : n >= 1e6
      ? (n / 1e6).toFixed(2) + " MB"
      : n.toLocaleString() + " B";
const mediaParts = (m) => m.parts || [m.id];
async function removeOriginal(m) {
  for (const id of mediaParts(m)) await mediaRemove(id);
}
function checkBatch(list, used, capacity) {
  const total = list.reduce((n, f) => n + f.size, 0);
  if (!list.length) throw Error("Choose photos or videos first.");
  if (total > BATCH_BYTES) throw Error("Choose up to 20 GB at once.");
  const invalid = list.find(
    (f) =>
      !typesOk.includes(f.type) ||
      !f.size ||
      !/[.](jpe?g|png|webp|mp4|webm)$/i.test(f.name),
  );
  if (invalid) throw Error("Unsupported or empty file: " + invalid.name);
  if (total + used > capacity)
    throw Error(
      "This selection exceeds the available storage budget. Choose fewer files or increase storage.",
    );
  return total;
}
async function storeOriginal(f, report, stopped) {
  await validateMedia(f);
  const parts = [],
    digests = [],
    id = crypto.randomUUID();
  try {
    if (!user) {
      await mediaWrite(id, f);
      parts.push(id);
      report(f.size);
    } else
      for (let pos = 0; pos < f.size; pos += ORIGINAL_BYTES) {
        if (stopped()) throw Error("Upload stopped.");
        const key = pos === 0 ? id : crypto.randomUUID();
        // Only the first segment has a media header. Subsequent segments
        // are binary storage parts. The original name and type stay on the record.
        const piece = new File([f.slice(pos, pos + ORIGINAL_BYTES)],
          pos ? "segment.sfshare" : f.name,
          { type: pos ? "application/octet-stream" : f.type });
        digests.push(await partDigest(piece));
        await upload(key, piece, (n) => report(pos + n), stopped);
        parts.push(key);
      }
    if (stopped()) throw Error("Upload stopped.");
    return {
      id,
      name: f.name,
      type: f.type,
      size: f.size,
      favorite: false,
      ...(user ? { digests, partSize: ORIGINAL_BYTES } : {}),
      ...(parts.length > 1 ? { parts } : {}),
    };
  } catch (err) {
    let failed = err.cleanup;
    for (const key of parts)
      try {
        await mediaRemove(key);
      } catch {
        failed = true;
      }
    if (failed)
      throw Object.assign(Error("Interrupted. Some partial files may remain in cloud storage."),{cleanup:true});
    throw err;
  }
}
async function downloadOriginal(m) {
  if (!m.parts) {
    const b = await readOriginalPart(m, m.id);
    if (!b) throw Error("Original unavailable");
    return download(m.name, b);
  }
  const streaming =
    m.size > 150000000 && typeof window.showSaveFilePicker === "function";
  if (!streaming && m.size > 500_000_000)
    throw Error(
      "Open in desktop Chrome or Edge to save large files directly to disk.",
    );
  let target,
    bytes = 0;
  const blobs = [];
  writing++;
  try {
    if (streaming)
      target = await (
        await window.showSaveFilePicker({ suggestedName: m.name })
      ).createWritable();
    for (const key of m.parts) {
      const data = await readOriginalPart(m, key);
      if (data.size !== Math.min(m.partSize || PART_BYTES, m.size - bytes))
        throw Error("Incomplete download. Please retry.");
      if (target) await target.write(data);
      else blobs.push(data);
      bytes += data.size;
      toast("Downloading " + byteLabel(bytes) + " of " + byteLabel(m.size),"busy");
    }
    if (bytes !== m.size) throw Error("Missing file parts.");
    if (target) await target.close();
    else download(m.name, new Blob(blobs, { type: m.type }));
    toast(target?"Download complete.":"File prepared for download.","success");
  } catch (err) {
    if (target) await target.abort().catch(() => {});
    if (err.name !== "AbortError") throw err;
  } finally {
    writing--;
  }
}
async function upload(
  id,
  file,
  progress = () => {},
  stopped = () => false,
  permissions = acl(),
) {
  writing++;
  const size = 5 * 1024 * 1024;
  let part;
  try {
    for (let offset = 0; offset < file.size; offset += size) {
      if (stopped()) throw Error("Upload stopped.");
      const end = Math.min(offset + size, file.size),
        form = new FormData(),
        headers = {};
      form.append("fileId", id);
      permissions.forEach((p) => form.append("permissions[]", p));
      form.append("file", file.slice(offset, end, file.type), file.name);
      if (file.size > size)
        headers["Content-Range"] =
          "bytes " + offset + "-" + (end - 1) + "/" + file.size;
      if (part) headers["X-Appwrite-ID"] = part.$id;
      part = await api(files, "POST", form, headers);
      if (part.$id !== id)
        throw Error("Storage returned an unexpected file ID.");
      progress(end);
    }
    if (
      part.chunksUploaded !== part.chunksTotal ||
      part.sizeOriginal !== file.size
    )
      throw Error("Incomplete upload. Please retry.");
  } catch (e) {
    if (part || (!e.code && file.size))
      await mediaRemove(id).catch(() => {
        e.cleanup = true;
      });
    throw e;
  } finally {
    writing--;
  }
}
async function signout() {
  await pending;
  if (dirty || writing) return toast("Finish syncing before signing out.");
  try {
    await api("/account/sessions/current", "DELETE");
  } catch (e) {
    if (e.code !== 401) return toast("Sign out failed. Please retry.");
  }
  sessionStorage.removeItem(sessionKey);
  try {
    localStorage.setItem("sf-signout", crypto.randomUUID());
  } catch {}
  location.replace(portfolioSlug || requestsOnly ? entry : home);
}
function login() {
  modal(
    portfolioSlug || requestsOnly
      ? "Sign in for bookings and orders"
      : invite
        ? "Sign in with the invited email"
        : "Your private studio",
    '<button id="google" class="primary" style="width:100%;margin-top:12px">Continue with Google</button><p class="muted" style="text-align:center">or use an email code</p><form id="signin"><div class="field"><label for="email">Email address</label><input id="email" type="email" autocomplete="email" required></div><button class="primary">Send sign-in code</button></form><p id="error" role="status"></p>',
  );
  $("#google").onclick = () => {
    const nonce = crypto.randomUUID();
    sessionStorage.setItem("sf-nonce", nonce);
    location.assign(
      endpoint +
        "/account/tokens/oauth2/google?" +
        new URLSearchParams({
          project,
          success: callback + "sf=" + nonce,
          failure: callback + "failed=1",
        }),
    );
  };
  let id;
  const form = $("#signin");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button");
    if (btn.disabled) return;
    btn.disabled = true;
    const retry = form.querySelector("#changeEmail");
    if (retry) retry.disabled = true;
    $("#error").textContent = "Please wait…";
    try {
      if (!id) {
        const email = form.querySelector("#email").value.trim();
        const token = await api("/account/tokens/email", "POST", {
          userId: "unique()",
          email,
        });
        if (!form.isConnected) return;
        id = token.userId;
        form.innerHTML =
          '<div class="field"><label for="otp">Code from your email</label><input id="otp" inputmode="numeric" autocomplete="one-time-code" required></div><button class="primary">Continue</button><button type="button" id="changeEmail" class="ghost">Change email or request a new code</button>';
        $("#changeEmail").onclick = () => {
          login();
          $("#email").value = email;
          $("#email").select();
        };
        $("#error").textContent = "Enter the latest code sent to " + email + ".";
        $("#otp").focus();
      } else {
        await api("/account/sessions/token", "POST", {
          userId: id,
          secret: $("#otp").value.trim(),
        });
        location.replace(entry);
      }
    } catch (e) {
      if (form.isConnected) $("#error").textContent = id && (e.code === 401 || e.code === 400)
        ? "That code was invalid or expired. Try the latest code or request a new one."
        : e.message;
    } finally {
      if (retry) retry.disabled = false;
      btn.disabled = false;
    }
  };
}
async function openStudio() {
  let account;
  try {
    if (params.has("secret")) {
      if (
        !params.get("sf") ||
        params.get("sf") !== sessionStorage.getItem("sf-nonce")
      )
        throw Error("Restart sign-in from this browser.");
      sessionStorage.removeItem("sf-nonce");
      await api("/account/sessions/token", "POST", {
        userId: params.get("userId"),
        secret: params.get("secret"),
      });
    }
    account = await api("/account");
  } catch (e) {
    if (e.code === 401) sessionStorage.removeItem(sessionKey);
    if (invite) {
      inviteGate();
      return;
    }
    $("#access").textContent = "Sign in";
    $("#access").disabled = false;
    $("#access").onclick = login;
    studioWelcome();
    if (setupBookings || studioCalendar || studioGalleries) login();
    if (params.has("failed") || params.has("secret")) {
      login();
      $("#error").textContent =
        "Google sign-in did not finish. Please retry or use an email code.";
    } else if (e.code !== 401) toast("Could not reach Appwrite. Please retry.");
    return;
  }
  if (!account.emailVerification) {
    user = account;
    statusLine(
      "Verify your email before opening private data. Sign out and use an email code.",
    );
    $("#access").disabled = false;
    $("#access").textContent = "Sign out";
    $("#access").onclick = signout;
    document
      .querySelectorAll("#content,#workspace,#nav,#reset,.role,#alerts")
      .forEach((el) => el.remove());
    return;
  }
  user = account;
  if (invite) {
    await openPortal(invite, true);
    return;
  }
  try {
    membership = await service("account");
    serviceReady = true;
  } catch (e) {
    membership.error = e.message;
  }
  $("#access").textContent = "Sign out";
  $("#access").disabled = false;
  $("#access").onclick = signout;
  statusLine("Opening studio…");
  try {
    let row;
    try {
      row = await api(rows + "/" + user.$id);
    } catch (e) {
      if (e.code !== 404) throw e;
      const c = {
        id: "studio",
        name: user.name || "My studio",
        email: user.email,
        status: "Active",
        location: "Grenada",
        specialty: "Photography",
      };
      const fresh = {
        activeStudio: c.id,
        workspaces: { studio: makeWorkspace(c) },
        cart: [],
        collaborations: [],
        creators: [c],
        jobs: [],
        orders: [],
        products: [],
        bookings: [],
      };
      row = await api(rows, "POST", {
        rowId: user.$id,
        data: { payload: JSON.stringify(fresh) },
        permissions: acl(),
      });
    }
    if (
      !acl().every((p) => row.$permissions.includes(p)) ||
      row.$permissions.some((p) => !acl().includes(p))
    )
      throw Error("Check workspace permissions.");
    db = JSON.parse(row.payload);
    revision = row.$updatedAt;
    activeStudio = db.activeStudio;
    role = "creator";
    navs.creator = navs.creator.filter(
      ([id]) =>
        !["marketplace", "jobs", "orders", "collaborations", "ai"].includes(id),
    );
    $("#reset").remove();
    $(".role").removeAttribute("style");
    $(".role").hidden = true;
    $("#role").disabled = true;
    studioSetup();
    loginNotice();
    if (membership.admin) navs.creator.push(["platform", "Administration"]);
    document.body.classList.add("private");
    document
      .querySelectorAll(".demo-tag")
      .forEach((el) => (el.textContent = "PRIVATE STUDIO"));
    statusLine(
      membership.error ||
        "Private studio · Shared items are managed in Client portals and Galleries",
    );
    go(studioCalendar ? "calendar" : studioGalleries ? "galleries" : setupBookings ? "website" : "overview");
  } catch (e) {
    statusLine("Unable to open workspace. " + e.message);
    document
      .querySelectorAll("#content,#workspace,#nav,#reset,.role,#alerts")
      .forEach((el) => el.remove());
  }
}

// Encrypted gallery snapshots. Only the creator's private row holds the paid release code.
const shareLabels = {
  view: "View only",
  download: "Download gallery files",
  paid: "Paid access",
};
const randomHex = (n) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const keyFor = (hex) =>
  crypto.subtle.importKey(
    "raw",
    Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
const encodeText = (s) => new TextEncoder().encode(s);
const jsonBlob = (o) => new Blob([JSON.stringify(o)]);
async function seal(blob, key, id) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encodeText(id) },
    key,
    await blob.arrayBuffer(),
  );
  return new Blob([iv, encrypted]);
}
async function unseal(blob, key, id) {
  const data = new Uint8Array(await blob.arrayBuffer());
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.slice(0, 12), additionalData: encodeText(id) },
    key,
    data.slice(12),
  );
}
const linkUrl = (s) =>
  (s.recipient?brandedOrigin():home) +
  (s.recipient ? "?v=1.7.0" : "?v=0.8.0") +
  (s.recipient ? "#recipient=" + s.route : s.route ? "#share=" + s.route : "#gallery=" + s.root) +
  "." +
  (s.seed || s.key) + (s.alias?"/"+s.alias:"");
const shareUsage = () =>
  state.galleries.reduce(
    (n, g) =>
      n + linkBytes(g) + galleryMedia(g).reduce((v, m) => v + m.size, 0),
    0,
  );
async function putCopy(blob, key, s) {
  const id = crypto.randomUUID(),
    cipher = await seal(blob, key, id);
  if (
    cipher.size > PART_BYTES ||
    shareUsage() + s.bytes + cipher.size > storageLimit()
  )
    throw Error(
      "Insufficient storage for a separate encrypted copy. Try a smaller gallery.",
    );
  await upload(
    id,
    new File([cipher], "gallery.sfshare", { type: "application/octet-stream" }),
    () => {},
    () => false,
    ['read("any")', ...acl().filter((x) => !x.startsWith("read"))],
  );
  s.ids.push(id);
  s.bytes += cipher.size;
  return id;
}
async function eraseCopies(s) {
  const left = [];
  for (const id of [...s.ids].reverse())
    try {
      await mediaRemove(id);
    } catch {
      left.unshift(id);
    }
  s.ids = left;
  return left.length === 0;
}
async function videoProof(m) {
  if (m.size > 500000000 || !window.MediaRecorder)
    throw Error(
      "Video proofs require a supported browser and videos up to 500 MB. No original was shared.",
    );
  const pieces = [];
  for (const id of mediaParts(m)) pieces.push(await readOriginalPart(m, id));
  const video = document.createElement("video"),
    url = URL.createObjectURL(new Blob(pieces, { type: m.type }));
  video.muted = true;
  video.playsInline = true;
  let stream, rec, timer;
  try {
    await new Promise((ok, fail) => {
      video.onloadeddata = ok;
      video.onerror = () => fail(Error("Unable to decode video."));
      video.src = url;
    });
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(2, 2 * Math.floor((video.videoWidth * scale) / 2));
    canvas.height = Math.max(
      2,
      2 * Math.floor((video.videoHeight * scale) / 2),
    );
    const ctx = canvas.getContext("2d"),
      chunks = [];
    stream = canvas.captureStream(24);
    rec = new MediaRecorder(stream, {
      mimeType: "video/webm",
      videoBitsPerSecond: 1200000,
    });
    const finish = new Promise((ok, fail) => {
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = ok;
      rec.onerror = () => fail(Error("Cannot make a preview on this device."));
    });
    function paint() {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(0,0,0,.5)";
      ctx.fillRect(0, canvas.height * 0.43, canvas.width, canvas.height * 0.14);
      ctx.font = "bold " + Math.max(11, canvas.width * 0.044) + "px sans-serif";
      ctx.fillStyle = "white";
      ctx.textAlign = "center";
      ctx.fillText(
        (state.studio.watermark||"SOLVAFRAME")+" • PROOF",
        canvas.width / 2,
        canvas.height * 0.52,
      );
    }
    await video.play();
    paint();
    rec.start();
    const end = () => {
      if (rec.state === "recording") rec.stop();
    };
    video.onended = end;
    timer = setInterval(() => {
      paint();
      if (video.currentTime >= 20) end();
    }, 42);
    const guard = setTimeout(end, 26000);
    await finish;
    clearTimeout(guard);
    if (!chunks.length) throw Error("Video preview failed.");
    return new Blob(chunks, { type: "video/webm" });
  } finally {
    clearInterval(timer);
    video.pause();
    stream?.getTracks().forEach((t) => t.stop());
    URL.revokeObjectURL(url);
  }
}
async function buildLink(g, mode, amount, instructions, tick, entry) {
  const s = {
    mode,
    amount,
    key: entry?.key || randomHex(32),
    ids: [],
    bytes: 0,
    created: Date.now(),
    count: g.media.length,
  };
  if (mode === "paid") s.code = randomHex(16);
  const master = await keyFor(s.key),
    content = s.code ? await keyFor(s.code) : master;
  const listing = [];
  try {
    for (const m of g.media) {
      tick(
        "Preparing " +
          (listing.length + 1) +
          " of " +
          g.media.length +
          " · " +
          m.name,
      );
      const chunks = [];
      const thumbParts=[];
      let type = m.type,
        size = 0;
      if (mode === "view") {
        let proof;
        if (m.type.startsWith("video/")) proof = await videoProof(m);
        else {
          const parts = [];
          for (const id of mediaParts(m))
            parts.push(await readOriginalPart(m, id));
          proof = await proofImage(
            new Blob(parts, { type: m.type }),
            (state.studio.watermark || "SOLVAFRAME") + " • PROOF",
          );
        }
        chunks.push(await putCopy(proof, content, s));
        size = proof.size;
        type = proof.type;
      } else {
        for (const id of mediaParts(m)) {
          const blob = await readOriginalPart(m, id);
          size += blob.size;
          if(m.type.startsWith("image/") && m.size<=150000000)thumbParts.push(blob);
          for (let i = 0; i < blob.size; i += 25000000)
            chunks.push(await putCopy(blob.slice(i, i + 25000000), content, s));
        }
        if (size !== m.size)
          throw Error("Original is incomplete. Please check your gallery.");
      }
      let thumb;
      if (
        mode !== "view" &&
        m.type.startsWith("image/") &&
        m.size > 2000000 &&
        thumbParts.length &&
        typeof createImageBitmap === "function"
      ) {
        let bitmap;
        try {
          bitmap = await createImageBitmap(new Blob(thumbParts,{type:m.type}));
          const ratio = Math.min(
            1,
            1440 / Math.max(bitmap.width, bitmap.height),
          );
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(bitmap.width * ratio));
          c.height = Math.max(1, Math.round(bitmap.height * ratio));
          c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
          const art = await new Promise((resolve) =>
            c.toBlob(resolve, "image/jpeg", 0.8),
          );
          if (art) thumb = await putCopy(art, content, s);
        } catch {
        } finally {
          bitmap?.close();
        }
      }
      listing.push({
        type,
        size,
        chunks,
        thumb,
        name: mode === "view" ? "Proof " + (listing.length + 1) : m.name,
      });
    }
    s.mediaIds = g.media.map((m) => m.id);
    if(entry?.recipient){
      const proof=randomHex(32);
      listing[0].reviewProof=proof;
      s.reviewHash=await partDigest(new Blob([proof]));
      const music=linkMusic.get(entry);
      if(music)listing[0].music=await putCopy(music,content,s);
    }
    const index = await putCopy(jsonBlob(listing), content, s);
    s.root = await putCopy(
      jsonBlob({
        mode,
        title: g.title,
        studio: state.studio.name,
        shopSlug:state.studio.shop?.open?state.studio.publishedURL:undefined,
        identity: publicIdentity(),
        count: s.count,
        amount,
        instructions,
        index,
        cover: Math.max(
          0,
          g.media.findIndex((m) =>
            entry?.cover ? m.id === entry.cover : m.id === coverPhoto(g)?.id,
          ),
        ),
      }),
      master,
      s,
    );
    return s;
  } catch (e) {
    if (!(await eraseCopies(s))) {
      Object.assign(entry || g, { ids: s.ids, bytes: s.bytes, cleanup: true });
      await save();
      throw Error(
        "Incomplete upload. Choose Remove remaining copies to finish cleanup.",
      );
    }
    throw e;
  }
}
// Each encrypted directory entry remains at the same URL from creation to first publication.
const linkRows = "/tablesdb/solvaframe/tables/gallery_links/rows";
const linksOf = (g) => g.links ?? (g.link ? [g.link] : []);
const hasLinks = (g) => !!g && linksOf(g).length > 0;
const linkBytes = (g) => linksOf(g).reduce((sum, s) => sum + (s.bytes || 0), 0);

// Separate the URL secret from the key that encrypts the gallery files.
async function deriveDirectoryKey(seed, password, route) {
  const material = await crypto.subtle.importKey(
    "raw",
    encodeText(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bytes = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600000,
      salt: encodeText("sf8:" + route + ":" + seed),
    },
    material,
    256,
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
async function protectLinks(data) {
  const choices = pickLinks(data);
  if (!choices.length) return choices;
  const recipient = oneAddress(data.galleryRecipient || data.deliveryEmail || "").toLowerCase();
  const music=data.galleryMusic;
  if(music?.size && (music.size>12000000||music.type!=="audio/mpeg"))throw Error("Choose an MP3 up to 12 MB.");
  const emailOnly=data.galleryAccessMode==="email" || (!data.galleryAccessMode && !!data.emailOnly);
  const password = emailOnly ? "" : data.galleryPassword || "";
  if (!emailOnly && password.trim().length < 10)
    throw Error("Choose a password with at least 10 characters.");
  const until = data.expires ? Date.parse(data.expires) : 0;
  if (data.expires && (!Number.isFinite(until) || until <= Date.now()))
    throw Error("Choose a future expiration time.");
  for (const s of choices) {
    if(music?.size)linkMusic.set(s,music);
    if(data.shareAlias){
      s.alias=data.shareAlias.trim().toLowerCase();
      if(!/^[a-z0-9-]{1,48}$/.test(s.alias))throw Error("Use letters, digits or dashes for the link label.");
    }
    s.recipient = recipient;
    s.seed = randomHex(32);
    s.until = until;
    s.locked = !!password;
    s.cover = data.coverId || "";
    s.directoryKey = password
      ? await deriveDirectoryKey(s.seed, password, s.route)
      : s.seed;
  }
  return choices;
}
async function gate(op, until, data) {
  const path = "/functions/sf-expiry/executions";
  const payload = {
    body: JSON.stringify({ op, until, data }),
    async: false,
    method: "POST",
    headers: { "content-type": "application/json" },
  };
  let result;
  if (op === "seal") result = await api(path, "POST", payload);
  else {
    const response = await fetch(endpoint + path, {
      method: "POST",
      headers: {
        "X-Appwrite-Project": project,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw Error("Link verification failed.");
    result = await response.json();
  }
  if (result.responseStatusCode === 410) throw Error("This link has expired.");
  const out = JSON.parse(result.responseBody || "{}");
  if (result.responseStatusCode !== 200 || !out.data)
    throw Error("Link verification failed.");
  return out.data;
}
function expiredLink(s) {
  return !!s.until && s.until <= Date.now();
}
function protectionFields(g) {
  const photos = g.media.filter((m) => m.type.startsWith("image/"));
  return (
    '<fieldset id="recipientSettings" disabled hidden><legend>Private access</legend>' +
    (g.id ? field("galleryRecipient","Invited email","email",clientAddress(g),req) : '<p>Only the client email entered above can open these links.</p>') +
    '<div class="field"><label>Link label (optional)<input name="shareAlias" maxlength="48" placeholder="summer-portraits"></label></div>' +
    galleryChoices(state.studio.galleryEmailOnly!==true) +
    '<div class="field"><label for="galleryPassword">Gallery password</label><input id="galleryPassword" name="galleryPassword" type="password" autocomplete="new-password" required minlength="10" maxlength="128" placeholder="Choose at least 10 characters"><button type="button" class="small showGalleryPassword" aria-pressed="false">Show password</button></div>' +
    expiryOptions(studioExpiry()) +
    '<small>Applies to the selected links. Send any password separately. Paid access still requires an unlock code.</small></fieldset>' +
    '<details class="sf-options"><summary>Link cover</summary><div class="field"><label for="coverId">Cover photo</label><select name="coverId" id="coverId"><option value="">Gallery cover (automatic if unset)</option>' +
    photos
      .map(
        (m) => '<option value="' + esc(m.id) + '">' + esc(m.name) + "</option>",
      )
      .join("") +
    '</select></div></details>'
  );
}
async function resolveDirectory(row, seed, route, guest) {
  let payload = row.payload,
    master = await keyFor(seed),
    until = 0;
  if (payload.startsWith("{")) {
    const wrapper = JSON.parse(payload);
    until = wrapper.until;
    payload = until ? await gate("open", until, wrapper.data) : wrapper.data;
    if (wrapper.locked) {
      guest.innerHTML =
        '<div class="eyebrow">SolvaFrame · Private gallery</div><form class="card" id="passwordGate"><h1>Open gallery</h1><div class="field"><label for="entryPassword">Gallery password</label><input type="password" id="entryPassword" autocomplete="current-password" required></div><button class="primary">Continue</button><p role="status" id="passwordError"></p></form>';
      const ref = await new Promise((resolve) => {
        $("#passwordGate").onsubmit = async (e) => {
          e.preventDefault();
          const btn = e.target.querySelector("button");
          btn.disabled = true;
          try {
            if (until) payload = await gate("open", until, wrapper.data);
            master = await keyFor(
              await deriveDirectoryKey(seed, $("#entryPassword").value, route),
            );
            const value = await decode();
            $("#entryPassword").value = "";
            resolve(value);
          } catch (err) {
            $("#passwordError").textContent = err.message.includes("expired")
              ? err.message
              : "Could not open the gallery. Check your password and connection.";
          } finally {
            btn.disabled = false;
          }
        };
      });
      return { ref, until };
    }
  }
  async function decode() {
    const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
    return JSON.parse(
      new TextDecoder().decode(await unseal(new Blob([bytes]), master, route)),
    );
  }
  return { ref: await decode(), until };
}

function linkPicker(g,team=false) {
  const options = Object.keys(shareLabels).filter(
    (mode) => team ? mode!=="paid" : !linksOf(g).some((s) => !s.team && s.mode === mode),
  );
  if (!options.length) return "";
  return (
    '<fieldset class="link-options"><legend>Gallery links</legend><p class="muted">' +
    (g.media.length
      ? "Select additional access options for the current files."
      : "Choose any combination. Leave blank to keep this gallery private. Links open after the first completed upload.") +
    "</p>" +
    (options.length === 3
      ? '<label><input id="allLinkModes" type="checkbox"> <strong>Create all three links</strong></label>'
      : "") +
    options
      .map(
        (mode) =>
          '<label><input type="checkbox" name="share_' +
          mode +
          '"> ' +
          shareLabels[mode] +
          "</label>",
      )
      .join("") +
    '<p class="muted" id="proofHelp" hidden>Watermarked photos and silent clips up to 20 seconds. Video proofs require supported videos up to 500 MB. Screenshots are possible.</p>' +
    '<p id="downloadHelp" hidden>The verified recipient of a download link gets the uploaded files for free, even if a separate paid link exists. Share it only with intended recipients.</p>' +
    '<fieldset disabled hidden id="paidFields" style="padding:0;border:0"><p>Confirm payment yourself before sending the unlock code.</p><div class="field"><label for="fee">Price in EC$</label><input id="fee" name="share_fee" type="number" required min="0.01" max="999999" step="0.01"></div><div class="field"><label for="payInfo">Payment instructions</label><textarea required maxlength="600" name="share_info" id="payInfo" placeholder="How to pay and receive the code"></textarea></div></fieldset>' +
    '<p id="accessHint" class="muted" role="status"></p>' +
    '<details><summary>Slideshow soundtrack</summary><label>MP3 you own or have licensed, up to 12 MB<input type="file" name="galleryMusic" accept="audio/mpeg"></label><small>Include photos in this upload. Clients can enable music while viewing.</small></details>' +
    protectionFields(g) +
    "<small>Each link uses extra storage. Each can be revoked separately.</small></fieldset>"
  );
}
function bindPicker() {
  const box = $(".link-options");
  if (!box) return;
  bindExpiry(box);
  const accessHint = () => {
    const selected = !!box.querySelector("input[name^=share_][type=checkbox]:checked");
    const settings = $("#recipientSettings"), emailOnly = $("#emailOnly").checked;
    const summary=$("#accessSummary");
    if(summary){
      const types=Object.keys(shareLabels).filter(mode=>box.querySelector("[name=share_"+mode+"]")?.checked);
      const date=box.querySelector("[name=expires]");
      summary.textContent=selected?types.map(mode=>shareLabels[mode]).join(" + ")+" · "+
        (emailOnly?"No password":"Password required")+" · "+
        (date.disabled?"No expiration":date.value?"Expires "+date.value.replace("T"," "):"Choose an expiry date"):
        "Private · No links selected";
    }
    settings.disabled = settings.hidden = !selected;
    const password = $("#galleryPassword");
    password.disabled = password.parentElement.hidden = emailOnly;
    password.required=!emailOnly;
    if(emailOnly){password.value="";concealPassword(password)}
    const email = box.closest("form").elements.deliveryEmail;
    if (email) {
      email.required = selected;
      email.labels[0].textContent = selected ? "Invited client email (required)" : "Client email (optional)";
    }
    const hint = $("#accessHint");
    hint.hidden = !selected;
    hint.textContent = emailOnly ? "Only the verified recipient can open this link. No gallery password."
      : "The invited email and a separate gallery password are required.";
  };
  box.onchange = (e) => {
    const all = box.querySelector("#allLinkModes"),
      modes = [...box.querySelectorAll("input[type=checkbox][name]")];
    if (all) {
      if (e.target === all)
        modes.forEach((input) => (input.checked = all.checked));
      all.checked = modes.every((input) => input.checked);
      all.indeterminate = !all.checked && modes.some((input) => input.checked);
    }
    const selected = (name) =>
      !!box.querySelector("[name=share_" + name + "]")?.checked;
    $("#paidFields").disabled = $("#paidFields").hidden = !selected("paid");
    $("#downloadHelp").hidden = !selected("download");
    $("#proofHelp").hidden = !selected("view");
    accessHint();
  };
  box.onchange({ target: null });
}
function pickLinks(data) {
  const choices = [];
  for (const mode of Object.keys(shareLabels)) {
    if (!data["share_" + mode]) continue;
    const paid = mode === "paid",
      amount = paid ? Number(data.share_fee) : 0,
      instructions = paid ? data.share_info?.trim() : "";
    if (paid && (!instructions || !(amount > 0 && amount <= 999999)))
      throw Error("Enter a valid price and payment instructions.");
    choices.push({
      mode,
      amount,
      instructions,
      route: crypto.randomUUID(),
      key: randomHex(32),
      created: Date.now(),
      ids: [],
      bytes: 0,
      count: 0,
    });
  }
  return choices;
}
async function directoryData(g, s) {
  const info = s.root
    ? { root: s.root, album:albumInfo(g,s), mediaKey: s.seed ? s.key : undefined, display: g.display ? galleryStyle(g.display) : undefined }
    : {
        waiting: true,
        title: g.title.slice(0, 200),
        studio: state.studio.name.slice(0, 120),
        mode: s.mode,
      };
  const encrypted = await seal(
    jsonBlob(info),
    await keyFor(s.directoryKey || s.key),
    s.route,
  );
  let data = btoa(
    String.fromCharCode(...new Uint8Array(await encrypted.arrayBuffer())),
  );
  if (!s.seed) return { payload: data };
  if (s.until) data = await gate("seal", s.until, data);
  return {
    payload: JSON.stringify({ recipient:s.recipient, reviewHash:s.reviewHash, count:s.count, locked:s.locked, until:s.until, data }),
  };
}
async function registerLink(g, s) {
  const data = await directoryData(g, s);
  try {
    await api(linkRows, "POST", {
      rowId: s.route,
      data,
      permissions: s.recipient ? acl() : [
        'read("any")',
        ...acl().filter((p) => !p.startsWith("read")),
      ],
    });
  } catch (e) {
    if (e.code !== 409) throw e;
    const row = await api(linkRows + "/" + s.route);
    if (!row.$permissions.includes(acl()[1]) || (s.recipient && (row.$permissions.length!==3 || !acl().every(x=>row.$permissions.includes(x)))))
      throw Error("Link registration failed.");
    await api(linkRows + "/" + s.route, "PATCH", { data });
  }
  s.registered = true;
}
async function linkSave() {
  await save();
  if (dirty)
    throw Error("Workspace changes are unsaved. Retry saving before sharing.");
}
async function publishWaiting(g, tick, selected = linksOf(g)) {
  let errors = [];
  for (const s of selected) {
    if (!s.route || s.active || s.cleanup || expiredLink(s)) continue;
    try {
      tick("Preparing " + shareLabels[s.mode] + "…");
      if (!s.registered) {
        await registerLink(g, s);
        await linkSave();
      }
      if (!g.media.length) continue;
      if (!s.root) {
        const snapshot = await buildLink(
          g,
          s.mode,
          s.amount,
          s.instructions,
          tick,
          s,
        );
        Object.assign(s, snapshot);
        await linkSave();
      }
      await api(linkRows + "/" + s.route, "PATCH", {
        data: await directoryData(g, s),
      });
      s.active = true;
      await linkSave();
    } catch (e) {
      errors.push(shareLabels[s.mode] + " — " + e.message);
      if (dirty) break;
    }
  }
  return errors.join(" ");
}
async function revokeOne(g, s) {
  // Deleting the link takes priority over optional review cleanup.
  if(s.reviewHash)await service("clearReview",{id:s.route}).catch(()=>{});
  if (s.route)
    await api(linkRows + "/" + s.route, "DELETE").catch((e) => {
      if (e.code !== 404) throw e;
    });
  s.cleanup = true;
  if (await eraseCopies(s)) g.links = linksOf(g).filter((t) => t !== s);
  delete g.link;
}
async function lockGallery(action) {
  const dialog = $("#modal"),
    block = (e) => e.preventDefault();
  const controls = [
    ...dialog.querySelectorAll("button,input,textarea,select"),
  ].filter((c) => !c.disabled);
  controls.forEach((c) => (c.disabled = true));
  dialog.addEventListener("cancel", block);
  writing++;
  try {
    return await action();
  } finally {
    writing--;
    controls.forEach((c) => (c.disabled = false));
    dialog.removeEventListener("cancel", block);
  }
}
// Optional Gmail authorization is confined to the owner's email panel.
const gmailClientId =
  "556356895834-asoqub15psv0lqonkahhcmmt2ord6q86.apps.googleusercontent.com";
const sendScope = "https://www.googleapis.com/auth/gmail.send";
function clientAddress(g) {
  if (g.deliveryEmail) return g.deliveryEmail;
  const found = state.clients.filter(
    (c) => c.name.trim().toLowerCase() === g.client.trim().toLowerCase(),
  );
  return found.length === 1 ? found[0].email || "" : "";
}
function oneAddress(value) {
  const address = value.trim();
  if (
    address.length > 254 ||
    !/^[a-zA-Z0-9_+.'%-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(address) ||
    address.includes("..")
  )
    throw Error("Enter one valid email address.");
  return address;
}
function emailText(g, s, message) {
  const waiting = s.route && !s.active;
  const intro = waiting
    ? "Your gallery is being prepared. The same link will work when the first upload is complete."
    : "Your gallery is ready.";
  const details = {
    view: "View watermarked previews. Original files are not included.",
    download:
      "This link allows downloads of the uploaded files. Please keep it private.",
    paid:
      "Price: EC$" +
      Number(s.amount).toFixed(2) +
      ". Payment is arranged with the studio. You will receive a separate unlock code after payment is confirmed.",
  };
  return [
    s.team?"Hello photographer,":"Hello " + g.client + ",",
    deliveryPrefs().intro||"",
    message.trim(),
    intro,
    g.title + " · " + shareLabels[s.mode],
    details[s.mode],
    s.recipient ? "Open this link with the verified email address that received this invitation." : "",
    s.locked
      ? "A password is required. The studio will send it separately."
      : "",
    s.until ? "Expires " + new Date(s.until).toUTCString() : "",
    linkUrl(s),
    studioSignature(),
  ]
    .filter(Boolean)
    .join("\n\n");
}
function mailBytes(str) {
  const bytes = new TextEncoder().encode(str);
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
}
function mimeMail(to, subject, text) {
  to = oneAddress(to);
  if (!subject.trim() || /[\r\n\x00-\x1f\x7f]/.test(subject))
    throw Error("Enter a one-line subject.");
  let parts = [],
    part = "";
  for (const ch of subject.trim()) {
    if (new TextEncoder().encode(part + ch).length > 42) {
      parts.push(part);
      part = "";
    }
    part += ch;
  }
  parts.push(part);
  const encoded = parts
    .map((p) => "=?UTF-8?B?" + mailBytes(p) + "?=")
    .join("\r\n ");
  const content = mailBytes(text.replace(/\r?\n/g, "\r\n"))
    .match(/.{1,76}/g)
    .join("\r\n");
  const raw = [
    "To: " + to,
    "Subject: " + encoded,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    content,
    "",
  ].join("\r\n");
  return mailBytes(raw)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function mailDraft(to, subject, body) {
  return (
    "mailto:" +
    encodeURIComponent(oneAddress(to)).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent(subject.replace(/[\r\n]/g, " ")) +
    "&body=" +
    encodeURIComponent(body)
  );
}
async function sendWithGmail(token, raw) {
  let response;
  try {
    response = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
      },
    );
  } catch {
    throw Error("Delivery is uncertain. Check Gmail Sent before trying again.");
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data?.id) return;
  if (response.status === 403)
    throw Error(
      "Gmail denied sending. Check Gmail API access and consent, or use your email app.",
    );
  if (response.status === 401)
    throw Error("Gmail authorization expired. Reconnect Gmail.");
  if (response.status >= 500 || response.ok)
    throw Error("Delivery is uncertain. Check Gmail Sent before trying again.");
  throw Error(
    "Gmail did not accept the message. Check the recipient or use your email app.",
  );
}
let gmailLoader;
function loadGmail() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return (gmailLoader ??= new Promise((ok, fail) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.referrerPolicy = "no-referrer";
    const timer = setTimeout(
      () => fail(Error("Gmail did not load. Use your email app.")),
      13000,
    );
    script.onload = () => {
      clearTimeout(timer);
      ok();
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail(Error("Gmail unavailable. Use your email app."));
    };
    document.head.append(script);
  }).catch((e) => {
    gmailLoader = null;
    throw e;
  }));
}
function emailPanel(g, s, custom) {
  if (
    !user ||
    role !== "creator" ||
    (!custom &&
      (!s ||
        s.cleanup ||
        (s.route && !s.registered) ||
        !linksOf(g).includes(s)))
  )
    return;
  const title = (custom ? custom.title : "Gallery invitation · " + g.title)
    .replace(/[\r\n]/g, " ")
    .slice(0, 140);
  const warning = custom
    ? "Verify the address before sending."
    : s.mode === "download"
      ? "This link gives free access to the uploaded files."
      : s.mode === "paid"
        ? "Only the paid link is included. Send the unlock code separately after payment."
        : "Only watermarked previews are included.";
  modal(
    "Email client",
    '<form id="emailGallery"><p><strong>' +
      esc(custom ? "Studio message" : shareLabels[s.mode]) +
      "</strong> · " +
      esc(g.title) +
      '</p><p class="muted">' +
      warning +
      "</p>" +
      field("mailTo", "Client email", "email", s?.recipient || clientAddress(g), req) +
      field("mailSubject", "Subject", "text", title, req) +
      field("mailNote", "Personal message (optional)", "textarea", "") +
      '<details open><summary>Review email</summary><div class="mail-preview" id="mailPreview"></div></details><p id="mailState" role="status">Connect Gmail to send directly, or open a draft in your email app.</p><div class="actions"><button type="button" id="mailConnect">Connect Gmail</button><button class="primary" type="submit" id="mailSend" disabled>Send via Gmail</button><button type="button" id="mailApp">Open email app</button><button type="button" id="emailBack">Back to links</button></div></form>',
  );
  const form = $("#emailGallery"),
    status = $("#mailState"),
    recipient = $("#f-mailTo"),
    subject = $("#f-mailSubject"),
    note = $("#f-mailNote"),
    preview = $("#mailPreview"),
    connect = $("#mailConnect"),
    send = $("#mailSend"),
    app = $("#mailApp");
  let token = "",
    busy = false,
    sent = false,
    authAttempt = 0;
  recipient.readOnly = !!s?.recipient;
  subject.maxLength = 140;
  note.maxLength = 600;
  const compose = () =>
    custom ? custom.text(note.value) : emailText(g, s, note.value);
  const update = () => {
    preview.textContent = compose();
  };
  form.oninput = update;
  update();
  if (custom) $("#emailBack").textContent = "Close";
  $("#emailBack").onclick = () => (custom ? close() : sharePanel(g.id));
  function details() {
    if (!form.reportValidity()) return;
    if (!subject.value.trim()) throw Error("Enter a subject.");
    if (dirty || (!custom && (!linksOf(g).includes(s) || s.cleanup)))
      throw Error("Check your gallery link and finish saving before sending.");
    return {
      to: s?.recipient || oneAddress(recipient.value),
      subject: subject.value.trim(),
      body: compose(),
    };
  }
  if (!custom && user.emailVerification && eligibleSolvaMailGallery(s)) {
    const bridge = document.createElement("button");
    bridge.type = "button";
    bridge.id = "galleryToSolvaMail";
    bridge.textContent = "Review in SolvaMail";
    app.after(bridge);
    bridge.onclick = () => {
      if (busy || sent) return;
      try {
        const draft = details();
        if (draft) openSolvaMailGallery(g, s, draft);
      } catch (e) {
        status.textContent = e.message;
      }
    };
  }
  app.onclick = () => {
    if (busy || sent) return;
    try {
      const d = details();
      if (!d) return;
      location.href = mailDraft(d.to, d.subject, d.body);
      status.textContent =
        "Finish sending in your email app. SolvaFrame has not sent a message.";
    } catch (e) {
      status.textContent = e.message;
    }
  };
  const unavailable = () => {
    connect.disabled = false;
    status.textContent =
      "Gmail connection was not completed. Retry or open your email app.";
  };
  function authorize() {
    const attempt = ++authAttempt;
    const current = () =>
      attempt === authAttempt && form.isConnected && $("#modal").open;
    connect.disabled = true;
    status.textContent = "Choose the Gmail account to send from.";
    try {
      window.google.accounts.oauth2
        .initTokenClient({
          client_id: gmailClientId,
          scope: sendScope,
          include_granted_scopes: false,
          prompt: "select_account",
          error_callback: () => {
            if (current()) unavailable();
          },
          callback: (r) => {
            if (!current()) return;
            if (!r.access_token || !r.scope?.split(" ").includes(sendScope))
              return unavailable();
            token = r.access_token;
            send.disabled = false;
            connect.hidden = true;
            status.textContent =
              "Gmail connected. Review the address and link, then select Send via Gmail.";
          },
        })
        .requestAccessToken();
    } catch {
      unavailable();
    }
  }
  connect.onclick = () => {
    if (window.google?.accounts?.oauth2) return authorize();
    connect.disabled = true;
    status.textContent = "Loading Google authorization…";
    loadGmail()
      .then(() => {
        connect.disabled = false;
        connect.textContent = "Choose Gmail account";
        status.textContent = "Select Choose Gmail account to continue.";
      })
      .catch((e) => {
        connect.disabled = false;
        status.textContent = e.message;
      });
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!token || busy || sent) return;
    try {
      const d = details();
      if (!d) return;
      const raw = mimeMail(d.to, d.subject, d.body);
      if (!confirm("Send “" + d.subject + "” to " + d.to + "?")) return;
      busy = true;
      status.textContent = "Sending…";
      await lockGallery(async () => {
        const account = await api("/account");
        if (account.$id !== user.$id)
          throw Error("Your studio session changed. Reload before sending.");
        const current = await api(rows + "/" + user.$id);
        if (current.$updatedAt !== revision && current.payload !== payload)
          throw Error(
            "Your workspace changed. Reload and verify this link before sending.",
          );
        await sendWithGmail(token, raw);
      });
      sent = true;
      status.textContent = "Gmail accepted the message for " + d.to + ".";
      recipient.readOnly = subject.readOnly = note.readOnly = true;
      connect.hidden = app.hidden = send.hidden = true;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      token = "";
      send.disabled = true;
      if (!sent) {
        connect.hidden = false;
        connect.disabled = false;
      }
    }
  };
}

// Only these values can cross the boundary into a shared gallery.
const rowStyles=["Panorama","Portrait pair","Landscape pair","Square trio","Single photo"];
const displayChoices = {
  palette: ["Colour theme", "Midnight", "Ivory", "Evergreen", "Rose", "Ocean", "Sand"],
  layout: ["Layout", "Grid", "Mosaic", "Journal", "Mixed"],
  firstrow:["First row",...rowStyles],
  secondrow:["Second row","Portrait pair",...rowStyles.filter(x=>x!=="Portrait pair"),"Skip"],
  thirdrow:["Third row","Square trio",...rowStyles.filter(x=>x!=="Square trio"),"Skip"],
  corners:["Corners","Default","Sharp","Soft","Rounded"],
  frame:["Photo border","None","Fine line","White mat","Black mat"],
  crop: ["Thumbnails", "Fill", "Full image"],
  banner: ["Cover", "Full", "Compact", "Title only", "Split"],
  align: ["Title position", "Left", "Centre", "Right"],
  spacing: ["Spacing", "Standard", "Close", "Airy"],
  shape: ["Photo shape", "Auto", "Portrait", "Square", "Landscape"],
  font: ["Title style", "Classic", "Modern", "Typewriter"],
  motion:["Slideshow transition","Fade","Cinema","Cut"],
  tempo: ["Slide duration", "5 seconds", "3 seconds", "8 seconds", "12 seconds"],
};
function galleryStyle(source) {
  const result = {};
  for (const [key, [,first,...others]] of Object.entries(displayChoices))
    result[key] = others.includes(source?.[key]) ? source[key] : first;
  result.welcome = typeof source?.welcome === "string" ? source.welcome.trim().slice(0,180) : "";
  return result;
}
function paintGallery(host, style) {
  for (const key of Object.keys(displayChoices)) host.dataset[key] = style[key];
  arrangeRows(host);
  const message = host.querySelector(".sf-welcome");
  message.textContent = style.welcome;
  message.hidden = !style.welcome;
}
acts.galleryDisplay = (id) => {
  const g = galleryGet(id);
  if (!g || role !== "creator") return;
  clearPreviews();
  const live = () => user ? linksOf(g).filter(s =>
    s.active && s.registered && s.root && s.route && !s.cleanup && !expiredLink(s)) : [];
  const current = galleryStyle(g.display);
  const choices = Object.entries(displayChoices).map(([key,[label,...values]]) =>
    options(key,label,current[key],values)).join("");
  modal("Client gallery display",
    '<form id="displayEditor" class="studioDesign"><section><div class="previewBar"><strong>Live preview</strong></div><div class="sf-sample" aria-label="Gallery preview">' +
    '<div class="sampleBanner"><small>GALLERY PREVIEW</small><h2>' + esc(g.title) +
    '</h2></div><p class="sf-welcome"></p><div class="sampleGrid">' +
    sampleFrames() +
    '</div></div><p class="muted">The preview uses small photos or sample tiles. Choose the default cover under Cover & groups.</p></section><aside>' + presetButtons() + '<div class="form-grid">' + choices + '</div>' +
    field("welcome","Welcome message for clients (optional, 180 characters)","textarea",current.welcome) +
    '<p class="muted">This design applies to future links for this gallery. Link settings can override the gallery cover. Keep private details out of the welcome message.</p>' +
    (live().length ? '<label class="agreement"><input name="updateLinks" type="checkbox"> Also update ' +
      live().length + ' active link(s) on next open. Files and access stay the same.</label>' : '') +
    '<p role="status"></p><div class="actions"><button class="primary">Save display</button>' +
    '<button type="button" id="displayReset">Reset preview</button><button type="button" data-act="close">Cancel</button></div></aside></form>');
  const editor = $("#displayEditor"), sample = editor.querySelector(".sf-sample");
  editor.elements.welcome.maxLength = 180;
  const preview = () => paintGallery(sample,galleryStyle(Object.fromEntries(new FormData(editor))));
  wirePresets(editor,preview);
  editor.oninput = preview;
  $("#displayReset").onclick = () => {
    for (const [k,v] of Object.entries(galleryStyle())) editor.elements[k].value = v;
    preview();
  };
  preview();
  const photos = galleryMedia(g).filter(m => m.type.startsWith("image/") && m.size <= 150000000).sort((a,b)=>Number(b.id===g.coverId)-Number(a.id===g.coverId));
  sample.querySelectorAll(".sampleFrame").forEach((frame,i) => queuePhoto(async()=>{
    const m = photos[i];
    if (!m) return;
    try {
      if(!frame.isConnected)return;
      const blob = await resizePhoto(await previewSource(m),680,.84);
      if (!frame.isConnected || !blob) return;
      const img = new Image();
      img.alt = "";
      img.src = URL.createObjectURL(blob);
      previewUrls.push(img.src);
      frame.append(img);
      if (!i) sample.querySelector(".sampleBanner").prepend(img.cloneNode());
    } catch { /* Keep the example tile when a preview is unavailable. */ }
  }));
  editor.onsubmit = async e => {
    e.preventDefault();
    const status = editor.querySelector('[role=status]');
    if (writing || dirty) { status.textContent = "Finish saving your workspace first."; return; }
    const values = Object.fromEntries(new FormData(editor));
    const targets = values.updateLinks ? live() : [];
    try {
      await lockGallery(async () => {
        g.display = galleryStyle(values);
        await linkSave();
        let failed = 0;
        for (const link of targets) {
          try {
            status.textContent = "Updating gallery display…";
            const data = await directoryData(g,link);
            await api(linkRows + "/" + link.route,"PATCH",{data});
          } catch { failed++; }
        }
        if (failed) throw Error("Saved for future links. " + failed + " active link(s) could not be updated. Retry or check Manage links.");
      });
      close();
      render();
      toast(targets.length ? "Gallery display and active links updated." : "Display saved for future links.","success");
    } catch (err) { status.textContent = err.message; }
  };
};

function sharePanel(id, warning = "", team=false) {
  const g = galleryGet(id);
  if (!g || role !== "creator") return;
  if (!user) {
    modal(
      "Share a gallery",
      '<p>Sign in to create view-only, download and paid links. Demo files stay on this device.</p><button class="primary" id="shareLogin">Sign in</button>',
    );
    $("#shareLogin").onclick = login;
    return;
  }
  const list = linksOf(g),
    picker = linkPicker(g,team);
  const cards = list
    .map((s, i) => {
      const ready = !expiredLink(s) && !s.cleanup && (!s.route || s.registered),
        active = ready && (!s.route || s.active);
      return (
        '<section class="link-card"><strong>' +
        (s.team?"Photographer · ":"")+esc(shareLabels[s.mode] || "Shared files") +
        "</strong><p>" +
        esc(
          s.cleanup
            ? "Cleanup needed"
            : expiredLink(s)
              ? "Expired · revoke to free storage"
              : !ready
                ? "Registration pending"
                : active
                  ? s.count +
                    (s.count === 1 ? " file" : " files") +
                    " · " +
                    byteLabel(s.bytes)
                  : "Waiting for publication",
        ) +
        "</p>" +
        (active && s.mode === "view" && s.mediaIds
          ? "<details><summary>Match proof numbers to originals</summary><ol>" +
            s.mediaIds
              .map(
                (mid) =>
                  "<li>" +
                  esc(
                    g.media.find((m) => m.id === mid)?.name || "Unavailable",
                  ) +
                  "</li>",
              )
              .join("") +
            "</ol></details>"
          : "") +
        (ready ? "<p>" + (s.recipient ? "Verified email · "+esc(s.recipient) : "Older link · No email check") +
          (s.locked ? " · Password required" : " · No password") +
          (s.mode==="paid" ? " · Unlock code required for files" : "") + "</p>" : "") +
        (s.until
          ? "<p>Expires " + esc(new Date(s.until).toLocaleString()) + "</p>"
          : "<p>No expiration</p>") +
        (ready
          ? '<input aria-label="' +
            esc(shareLabels[s.mode]) +
            ' URL" readonly id="link' +
            i +
            '" value="' +
            esc(linkUrl(s)) +
            '"><button type="button" class="primary small" data-copy="link' +
            i +
            '">Copy link</button><button type="button" class="small" data-email-link="' +
            i +
            '">Email client</button>'
          : "") +
        (ready&&s.recipient&&s.seed&&s.registered?'<button type="button" class="small" data-edit-access="'+i+'">Password &amp; expiry</button>':"") +
        (s.mode === "paid" && !s.cleanup
          ? "<p>EC$" +
            Number(s.amount).toFixed(2) +
            " · Confirm payment manually. Send the code separately.</p>" +
            (active
              ? s.released
                ? '<input aria-label="Unlock code" readonly id="code' +
                  i +
                  '" value="' +
                  esc(s.code) +
                  '"><button data-copy="code' +
                  i +
                  '">Copy unlock code</button>'
                : '<button data-release="' +
                  i +
                  '">I received payment · Reveal code</button>'
              : "")
          : "") +
        (!expiredLink(s) &&
        !s.cleanup &&
        s.route &&
        !s.active &&
        (!s.registered || g.media.length)
          ? '<button data-retry="' + i + '">Retry setup</button>'
          : "") +
        '<button class="danger small" data-revoke="' +
        i +
        '">' +
        (s.cleanup ? "Remove remaining copies" : "Revoke link") +
        "</button></section>"
      );
    })
    .join("");
  modal(
    team?"Photographer access":"Gallery links",
    "<h3>" +
      esc(g.title) +
      '</h3><p class="muted">Revoke and recreate older links to require email verification. Each link shares one snapshot. Later uploads stay private. To replace a snapshot, revoke its link and create another.</p><div class="actions"><button id="addFiles" class="primary">Upload media</button><button id="customizeLink">Customize display</button><button id="backGallery">Back to gallery</button></div><p id="linkMsg" role="status"></p>' +
      (team ? '<p>Invite one verified photographer to this snapshot. Choose view only for proof review or download for retouching. No access to bookings, invoices or the studio workspace.</p>' : '<button id="invitePhotographer">Invite photographer</button>'+cards) +
      (picker
        ? '<form id="extraLinks">' +
          picker +
          '<button class="primary">Create selected links</button></form>'
        : ""),
  );
  bindPicker();
  if(team)$("#f-galleryRecipient").value="";
  else $("#invitePhotographer").onclick=()=>sharePanel(id,"",true);
  const msg = $("#linkMsg");
  msg.textContent = warning;
  $("#customizeLink").onclick = () => acts.galleryDisplay(id);
  $("#backGallery").onclick = () => galleryView(id);
  $("#addFiles").onclick = () => batchDialog(g);
  async function work(action,receipt="Gallery links updated.",noticeIsWarning=true) {
    if (dirty) {
      msg.textContent = "Finish saving the workspace first.";
      return;
    }
    let result,failed=false;
    try {
      result = await lockGallery(async () => {
        const notice = await action((t) => (msg.textContent = t));
        await linkSave();
        return notice;
      });
    } catch (e) {
      failed=true;
      result = e.message;
    }
    render();
    sharePanel(id, result || receipt);
    if(!dirty)toast(result||receipt,failed?"error":result&&noticeIsWarning?"warning":"success");
  }
  for (const b of $("#modal").querySelectorAll("[data-email-link]"))
    b.onclick = () => emailPanel(g, list[b.dataset.emailLink]);
  for (const b of $("#modal").querySelectorAll("[data-copy]"))
    b.onclick = async () => {
      const input = document.getElementById(b.dataset.copy);
      try {
        await navigator.clipboard.writeText(input.value);
        msg.textContent = "Copied.";
        toast("Copied to clipboard.","success");
      } catch {
        input.select();
        msg.textContent = "Select Copy on your device.";
      }
    };
  for (const b of $("#modal").querySelectorAll("[data-edit-access]"))
    b.onclick=()=>editLinkAccess(g,list[+b.dataset.editAccess],+b.dataset.editAccess,work);
  for (const b of $("#modal").querySelectorAll("[data-revoke]"))
    b.onclick = () => {
      if (confirm("Revoke only this link? Saved copies cannot be recalled."))
        work(async (tick) => {
          tick("Removing this link…");
          await revokeOne(g, list[b.dataset.revoke]);
        },"Gallery link revoked.");
    };
  for (const b of $("#modal").querySelectorAll("[data-release]"))
    b.onclick = () =>
      work(async () => {
        list[b.dataset.release].released = true;
      },"Unlock code revealed. Send it separately.");
  for (const b of $("#modal").querySelectorAll("[data-retry]"))
    b.onclick = () =>
      work((tick) => publishWaiting(g, tick, [list[b.dataset.retry]]));
  if (picker)
    $("#extraLinks").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const values = Object.fromEntries(new FormData(e.target));
        const chosen = await lockGallery(() => protectLinks(values));
        if (!chosen.length) throw Error("Choose at least one access option.");
        if(team){
          if(chosen.length!==1)throw Error("Choose a single permission per invitation.");
          chosen[0].team=true;
        }
        work(async (tick) => {
          if(!g.media.length && values.galleryMusic?.size)throw Error("Add photos before attaching a soundtrack.");
          g.links = [...list, ...chosen];
          delete g.link;
          await linkSave();
          return publishWaiting(g, tick, chosen);
        },g.media.length?"Gallery links created. Share them with your client.":"Links created. Upload media to activate them.");
      } catch (err) {
        msg.textContent = err.message;
      }
    };
}

// Stream uncompressed originals into a ZIP. Use ZIP64 only for large entries or offsets.
function zipName(name) {
  const safe = String(name)
    .replace(/[\x00-\x1f\\/:*?"<>|\u202a-\u202e\u2066-\u2069]/g, "_")
    .replace(/^\.+|[. ]+$/g, "");
  return Array.from(safe || "gallery")
    .slice(-62)
    .join("");
}
async function galleryZip(list, readPart, write, notify, numberFor = i => i + 1) {
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let n = 0; n < 8; n++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
    return i >>> 0;
  });
  const u16 = (n) => [n & 255, (n >>> 8) & 255];
  const u32 = (n) => [...u16(n), ...u16(n >>> 16)];
  const u64 = (n) => [...u32(n), ...u32(Math.floor(n / 4294967296))];
  const max = 4294967295,
    central = [];
  let pos = 0,
    zip64 = false;
  async function emit(a) {
    const buf = a instanceof Uint8Array ? a : new Uint8Array(a);
    await write(buf);
    pos += buf.byteLength;
  }
  for (const [i, item] of list.entries()) {
    const offset = pos,
      size = item.size,
      big = size >= max,
      far = offset >= max;
    if (big || far) zip64 = true;
    const name = new TextEncoder().encode(
      String(numberFor(i)).padStart(3, "0") + "-" + zipName(item.name),
    );
    const common = [
      ...u16(big || far ? 45 : 20),
      ...u16(0x808),
      ...u16(0),
      ...u16(0),
      ...u16(33),
    ];
    const extra = big ? [1, 0, 16, 0, ...u64(size), ...u64(size)] : [];
    await emit([
      ...u32(0x04034b50),
      ...common,
      ...u32(0),
      ...u32(big ? max : 0),
      ...u32(big ? max : 0),
      ...u16(name.length),
      ...u16(extra.length),
      ...name,
      ...extra,
    ]);
    let crc = -1,
      count = 0;
    for (const id of item.chunks) {
      const bytes = new Uint8Array(await readPart(id));
      count += bytes.length;
      if (count > size) throw Error("Invalid file size.");
      for (let j = 0; j < bytes.length; j++)
        crc = table[(crc ^ bytes[j]) & 255] ^ (crc >>> 8);
      await emit(bytes);
      notify(i + 1, pos);
    }
    if (count !== size) throw Error("Incomplete file. Please retry.");
    crc = (crc ^ -1) >>> 0;
    const len = big ? u64(size) : u32(size);
    await emit([...u32(0x08074b50), ...u32(crc), ...len, ...len]);
    const z = [
      ...(big ? [...u64(size), ...u64(size)] : []),
      ...(far ? u64(offset) : []),
    ];
    const ex = z.length ? [1, 0, ...u16(z.length), ...z] : [];
    central.push([
      ...u32(0x02014b50),
      ...u16(45),
      ...common,
      ...u32(crc),
      ...u32(big ? max : size),
      ...u32(big ? max : size),
      ...u16(name.length),
      ...u16(ex.length),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(0),
      ...u32(far ? max : offset),
      ...name,
      ...ex,
    ]);
  }
  const start = pos,
    n = list.length;
  for (const entry of central) await emit(entry);
  const length = pos - start;
  if (zip64 || start >= max || length >= max || n >= 65535) {
    const end = pos;
    await emit([
      ...u32(0x06064b50),
      ...u64(44),
      ...u16(45),
      ...u16(45),
      ...u32(0),
      ...u32(0),
      ...u64(n),
      ...u64(n),
      ...u64(length),
      ...u64(start),
    ]);
    await emit([...u32(0x07064b50), ...u32(0), ...u64(end), ...u32(1)]);
  }
  await emit([
    ...u32(0x06054b50),
    ...u32(0),
    ...u16(Math.min(n, 65535)),
    ...u16(Math.min(n, 65535)),
    ...u32(Math.min(length, max)),
    ...u32(Math.min(start, max)),
    ...u16(0),
  ]);
}

// The URL contains no address. Only a verified session can request a directory.
async function recipientDirectory(route, guest) {
  let account;
  try {
    account = await api("/account");
  } catch (e) {
    if (e.code !== 401) throw e;
    sessionStorage.removeItem(sessionKey);
  }
  if (account) {
    const bar = document.createElement("aside");
    bar.className = "gallerySession";
    bar.innerHTML = '<span></span><button type="button">Sign out</button>';
    bar.querySelector("span").textContent = account.email;
    guest.before(bar);
    bar.querySelector("button").onclick = async e => {
      if (!confirm("Sign out of SolvaFrame on this browser and close the gallery?")) return;
      e.target.disabled = true;
      try {
        await api("/account/sessions/current","DELETE");
      } catch (error) {
        if (error.code !== 401) {
          e.target.disabled = false;
          alert("Could not sign out. Check your connection and retry.");
          return;
        }
      }
      sessionStorage.removeItem(sessionKey);
      try {localStorage.setItem("sf-signout",crypto.randomUUID())} catch {}
      location.reload();
    };
    try {
      if (account.emailVerification) return await service("galleryDirectory",{id:route});
    } catch (e) {
      if (e.message === "This link has expired.") throw e;
    }
    guest.innerHTML = '<section class="card recipientGate"><h1>Gallery unavailable</h1><p>Check that you signed in with the invited email. To switch accounts, sign out above. If this is the right address, retry or ask the studio for a new link.</p><button>Retry</button></section>';
    guest.querySelector("button").onclick = () => location.reload();
    return;
  }
  guest.innerHTML = '<section class="card recipientGate"><div class="eyebrow">SolvaFrame · Private gallery</div><h1>Verify your email</h1><p>Use the address your studio invited. We’ll send a one-time sign-in code.</p><form id="recipientForm"><label for="inviteEmail">Invited email</label><input id="inviteEmail" type="email" autocomplete="email" required maxlength="254"><button class="primary">Send code</button></form><p role="status"></p></section>';
  const form = guest.querySelector("form"), status = guest.querySelector("[role=status]");
  let tokenUser;
  form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = "Please wait…";
    try {
      if (!tokenUser) {
        const email = oneAddress($("#inviteEmail").value);
        const token = await api("/account/tokens/email","POST",{userId:"unique()",email});
        tokenUser = token.userId;
        form.innerHTML = '<label for="inviteCode">Code from your email</label><input id="inviteCode" autocomplete="one-time-code" inputmode="numeric" required><button class="primary">Verify and continue</button><button type="button" id="changeInvite">Change email or request another code</button>';
        $("#changeInvite").onclick = () => location.reload();
        status.textContent = "Use the latest code sent to " + email + ".";
        $("#inviteCode").focus();
      } else {
        $("#changeInvite").disabled = true;
        await api("/account/sessions/token","POST",{userId:tokenUser,secret:$("#inviteCode").value.trim()});
        location.reload();
      }
    } catch (error) {
      status.textContent = tokenUser ? "Could not verify. Check the latest code or request a new one." : "Could not send the code. Check the email and try again later.";
      if (tokenUser) $("#changeInvite").disabled = false;
    } finally {button.disabled = false}
  };
}

async function openShared(fragment) {
  const match = /^#(?:share|gallery|recipient)=([a-f0-9-]{36})\.([a-f0-9]{64})(?:\/[a-z0-9-]{1,48})?$/.exec(
    fragment,
  );
  const guest = document.createElement("main");
  guest.className = "sf-guest";
  $(".shell").replaceWith(guest);
  document.body.classList.remove("opening");
  const message = (txt) => {
    guest.innerHTML =
      '<div class="eyebrow">SolvaFrame · Client gallery</div><h1>' +
      esc(txt) +
      "</h1>";
  };
  message("Opening gallery…");
  try {
    if (!match) throw Error();
    let master = await keyFor(match[2]),
      expiresAt = 0;
    async function read(id, key) {
      if (expiresAt && Date.now() >= expiresAt)
        throw Error("This link has expired.");
      if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
        throw Error("Invalid link.");
      const r = await fetch(
        endpoint + files + "/" + id + "/download?project=" + project,
        {
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
        },
      );
      if (!r.ok)
        throw Error("File unavailable. Check the link with your studio.");
      return unseal(await r.blob(), key, id);
    }
    const readJSON = async (id, key) =>
      JSON.parse(new TextDecoder().decode(await read(id, key)));
    let rootId = match[1], sharedDisplay, sharedAlbum;
    if (fragment.startsWith("#share=") || fragment.startsWith("#recipient=")) {
      const privateLink = fragment.startsWith("#recipient=");
      let row;
      if (privateLink) {
        row = await recipientDirectory(rootId,guest);
        if (!row) return;
      } else {
        const response = await fetch(endpoint + linkRows + "/" + rootId, {
          credentials: "omit",
          headers: { "X-Appwrite-Project": project },
          cache: "no-store",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) throw Error();
        row = await response.json();
      }
      const { ref, until } = await resolveDirectory(
        row,
        match[2],
        rootId,
        guest,
      );
      if (ref.mediaKey) master = await keyFor(ref.mediaKey);
      expiresAt = until;
      if (until) {
        const timer = setInterval(() => {
          if (Date.now() >= until) {
            clearInterval(timer);
            location.reload();
          }
        }, 15000);
      }
      if (ref.waiting) {
        message(ref.title);
        const text = document.createElement("p");
        text.textContent =
          ref.studio +
          " · " +
          shareLabels[ref.mode] +
          " · The studio is preparing your gallery. Check back soon.";
        const refresh = document.createElement("button");
        refresh.textContent = "Check for photos and videos";
        refresh.onclick = () => location.reload();
        guest.append(text, refresh);
        return;
      }
      rootId = ref.root;
      sharedDisplay = ref.display; sharedAlbum=ref.album;
    }
    const root = await readJSON(rootId, master);
    const style = galleryStyle(sharedDisplay);
    const proof = root.mode === "view",
      paid = root.mode === "paid";
    if (!["view", "download", "paid"].includes(root.mode)) throw Error();
    guest.innerHTML =
      '<div class="eyebrow">SolvaFrame · ' +
      esc(root.studio) +
      "</div><h1>" +
      esc(root.title) +
      "</h1><p>" +
      esc(root.count) +
      (root.count === 1 ? " file · " : " files · ") +
      esc(shareLabels[root.mode]) +
      '</p><section id="guestBody"></section>';
    const body = $("#guestBody");
    async function show(key) {
      const list = await readJSON(root.index, key);
      if (
        !Array.isArray(list) ||
        !list.length ||
        list.length !== root.count ||
        list.some(
          (m) =>
            !typesOk.includes(m.type) ||
            !Number.isSafeInteger(m.size) ||
            m.size < 1 ||
            !Array.isArray(m.chunks),
        )
      )
        throw Error();
      const album=Array.isArray(sharedAlbum?.assign)&&sharedAlbum.assign.length===list.length&&Array.isArray(sharedAlbum.names)?sharedAlbum:{names:[],assign:[]};
      const names=album.names.map(String),groupFor=i=>Number.isInteger(album.assign[i])&&names[album.assign[i]]?album.assign[i]:-1;
      const cover = Number.isInteger(album.cover)&&list[album.cover]?album.cover:
        Number.isInteger(root.cover) && list[root.cover] ? root.cover : 0;
      const cacheKey = "sf-favourites-" + match[1] + "-" + root.index;
      try {
        localStorage.setItem(
          "sf-proof-index-" + match[1] + "-" + rootId,
          cacheKey,
        );
      } catch {}
      let saved = [];
      try {
        saved = JSON.parse(localStorage.getItem(cacheKey) || "[]");
      } catch {}
      const picks = new Set(
        Array.isArray(saved)
          ? saved.filter((i) => Number.isInteger(i) && list[i])
          : [],
      );
      const tag = (i) => String(i + 1).padStart(3, "0");
      const video = (m) => m.type.startsWith("video/");
      const indices=list.map((_,i)=>i);
      const initial=Array.isArray(album.order)&&album.order.length===list.length&&new Set(album.order).size===list.length&&album.order.every(i=>Number.isInteger(i)&&list[i])?album.order:[cover,...indices.filter(i=>i!==cover)];
      const order=initial.slice(),selected=new Set();
      guest.innerHTML =
        '<header class="sf-brand"><strong>Solva<span>Frame</span></strong><span>' +
        esc(root.studio) +
        "</span></header>" +
        '<div class="sf-cover"><div id="heroArt"></div><div class="sf-caption"><small>' +
        esc(proof?"Proofs":"Client gallery") +
        " &nbsp; / &nbsp; " +
        list.length +
        (list.length === 1 ? " FILE" : " FILES") +
        "</small><h1>" +
        esc(root.title) +
        '</h1><button id="sfPlay">▶ &nbsp; Slideshow</button></div></div><p class="sf-welcome" hidden></p>' +
        (expiresAt
          ? '<p class="muted">Available until ' +
            esc(new Date(expiresAt).toLocaleString()) +
            "</p>"
          : "") +
        '<div class="sf-tools"><label class="sf-layout">Layout <select id="sfLayout">'+albumOptions(displayChoices.layout.slice(1))+'</select></label><button id="sfAll" aria-pressed="true">All files</button><button id="sfPicks" aria-pressed="false"></button><button id="sfShare">Share favourites</button>' +
        (names.length?'<select id="sfGroup" aria-label="Group">'+albumFilter(names,indices.some(i=>groupFor(i)<0))+'</select>':"")+
        '<select id="sfSort" aria-label="Sort gallery">'+albumOptions(["Studio order","Upload order","Newest first",...(!proof?["Name A–Z","Name Z–A"]:[]),...(names.length?["Group order"]:[])])+'</select>'+
        '</div><p id="sfStatus" role="status"></p><div id="sfGrid"></div><div id="sfNone" hidden>No favourites yet. Select the heart on a photo or video.</div>' +
        '<dialog id="sfLight" aria-label="Gallery slideshow"><div class="sf-strip"><span id="slideName"></span><button id="slideHeart"></button><button id="slideFull">Full screen</button><button id="slideClose" aria-label="Close slideshow">✕</button></div><div id="slideArt"></div><div class="sf-strip"><button id="slidePrev" aria-label="Previous">←</button><button id="slidePlay">Play</button><button id="slideNext" aria-label="Next">→</button></div>' + (proof?"":'<div class="fileMenu" id="slideDownloads" hidden></div>')+'</dialog>';
      paintGallery(guest,style);
      const brand=guest.querySelector(".sf-brand strong");
      if(root.identity?.white)brand.textContent=root.studio;
      if(safePicture(root.identity)){
        const logo=new Image();logo.alt="";logo.className="studioStamp";logo.src=root.identity.image;brand.prepend(logo);
      }
      if(root.identity?.white)guest.querySelector(".sf-brand span:last-child")?.remove();
      $("#sfLayout").value = style.layout;
      $("#sfLayout").onchange = e => {
        guest.dataset.layout = galleryStyle({layout:e.target.value}).layout;
        arrangeRows(guest);
      };
      const grid = $("#sfGrid"),
        status = $("#sfStatus"),
        light = $("#sfLight"),
        cards = [];
      let only = false,
        busy = false,
        position = cover,
        running = false,
        timer,
        version = 0,
        slideUrl;
      let activeGroup="all",direct=false;
      const filtered=()=>order.filter(i=>(!only||picks.has(i))&&(activeGroup==="all"||groupFor(i)===Number(activeGroup)));
      if(list[0].reviewProof&&fragment.startsWith("#recipient="))
        clientFeedback(guest,match[1],list[0].reviewProof,list,picks,refresh);
      const soundtrack=list[0].music?setupSound(light,()=>read(list[0].music,key)):null;
      setupComparison(guest,list,preview);
      if(/^[a-z0-9-]{3,35}$/.test(root.shopSlug||""))guest.insertAdjacentHTML("beforeend",'<a class="storeJump" target="_blank" rel="noreferrer" href="?portfolio='+encodeURIComponent(root.shopSlug)+'#printStore">Order prints and downloads</a>');
      if(fragment.startsWith("#recipient="))offerGalleryShortcut(guest,match[1],root.title);
      const menu=$("#slideDownloads");
      const updateMenu=proof?null:downloadMenu(menu,order,names,groupFor,selected,(ids,zip,suffix)=>{
        setRunning(false);saveItems(ids,zip,suffix);
      });
      if(menu)menu.addEventListener("selectionchange",refresh);
      if(names.length)$("#sfGroup").onchange=e=>{activeGroup=e.target.value;refresh()};
      $("#sfSort").onchange=e=>{
        const mode=e.target.value;
        const next=mode==="Studio order"?initial:sortAlbum(indices,mode,i=>list[i].name,groupFor);
        order.splice(0,order.length,...next);
        for(const i of order)grid.append(cards[i]);
        refresh();
      };
      const assertOpen = () => {
        if (expiresAt && Date.now() >= expiresAt)
          throw Error("This link has expired.");
      };
      const label = (i) => tag(i) + " · " + list[i].name;
      const part = (id) => {
        assertOpen();
        return read(id, key);
      };
      async function collect(m, write) {
        let n = 0;
        for (const id of m.chunks) {
          const bytes = await part(id);
          n += bytes.byteLength;
          if (n > m.size) throw Error("Invalid file length.");
          await write(bytes);
        }
        if (n !== m.size) throw Error("Incomplete file.");
      }
      async function preview(m, thumbnail = false) {
        if (thumbnail && m.thumb)
          return new Blob([await part(m.thumb)], { type: "image/jpeg" });
        if (m.size > 500000000)
          throw Error("Use Download for this large file.");
        const buffers = [];
        await collect(m, (b) => buffers.push(b));
        return new Blob(buffers, { type: m.type });
      }
      async function saveItems(indices, zip, suffix) {
        if (busy || proof || !indices.length) return;
        const items = indices.map((i) => list[i]),
          total = items.reduce((n, m) => n + m.size, 0);
        const name = zip
          ? zipName(root.title) + "-" + zipName(suffix) + ".zip"
          : zipName(items[0].name);
        let sink;
        busy = true;
        writing++;
        refresh();
        const status=menu.querySelector("small");
        status.textContent = "Preparing download…";
        const buffers = [];
        try {
          assertOpen();
          if (window.showSaveFilePicker && (zip || total > 500000000))
            sink = await (
              await window.showSaveFilePicker({ suggestedName: name })
            ).createWritable();
          else if (total > 500000000)
            throw Error(
              "Use desktop Chrome or Edge for downloads over 500 MB, or choose fewer favourites.",
            );
          const write = async (b) => {
            if (sink) await sink.write(b);
            else buffers.push(b);
          };
          if (zip)
            await galleryZip(
              items,
              part,
              write,
              (i, n) =>
                (status.textContent =
                  "Packing " +
                  i +
                  " of " +
                  items.length +
                  " · " +
                  byteLabel(n)),
              // Cover order and favourite filters must not renumber client proofs.
              i => indices[i] + 1,
            );
          else await collect(items[0], write);
          if (sink) await sink.close();
          else
            download(
              name,
              new Blob(buffers, {
                type: zip ? "application/zip" : items[0].type,
              }),
            );
          if(fragment.startsWith("#recipient=")&&list[0].reviewProof)
            service("galleryDownload",{id:match[1],proof:list[0].reviewProof,count:items.length}).catch(()=>{});
          status.textContent =
            "Download prepared · " +
            items.length +
            (items.length === 1 ? " file" : " files");
          toast(status.textContent,"success");
        } catch (e) {
          if (sink) await sink.abort().catch(() => {});
          status.textContent =
            e.name === "AbortError" ? "Cancelled" : e.message;
        } finally {
          busy = false;
          writing--;
          refresh();
        }
      }
      function paintHeart(button, i) {
        button.textContent = picks.has(i) ? "♥" : "♡";
        button.setAttribute("aria-pressed", String(picks.has(i)));
        button.setAttribute(
          "aria-label",
          (picks.has(i) ? "Remove favourite " : "Favourite ") + label(i),
        );
      }
      function refresh() {
        $("#sfPicks").textContent = "♥ Favourites (" + picks.size + ")";
        $("#sfPicks").setAttribute("aria-pressed", String(only));
        $("#sfAll").setAttribute("aria-pressed", String(!only && activeGroup==="all"));
        $("#sfShare").disabled = !picks.size;
        const visible=new Set(filtered());
        $("#sfPlay").disabled=!visible.size;
        if(menu)updateMenu(position,busy);
        $("#sfNone").hidden=!!visible.size;
        $("#sfNone").textContent="No files match this selection.";
        for (const [i, node] of cards.entries()) {
          node.hidden=!visible.has(i);
          if(!proof)node.querySelector("input").checked=selected.has(i);
          paintHeart(node.querySelector(".sf-heart"), i);
        }
        drawSections(guest,album,groupFor);
        arrangeRows(guest);
        paintHeart($("#slideHeart"), position);
      }
      function favourite(i) {
        if (picks.has(i)) picks.delete(i);
        else picks.add(i);
        try {
          localStorage.setItem(cacheKey, JSON.stringify([...picks]));
          status.textContent =
            "Favourites saved on this device. Share your selection with the studio.";
          toast(picks.has(i)?"Added to favourites on this device.":"Removed from favourites on this device.","success");
        } catch {
          status.textContent =
            "Favourites are available only until you close this page.";
          toast(status.textContent,"warning");
        }
        refresh();
        if (light.open && only && !picks.has(position)) {
          if (filtered().length) display(filtered()[0]);
          else light.close();
        }
      }
      $("#sfAll").onclick = () => {
        only = false;activeGroup="all";if(names.length)$("#sfGroup").value="all";
        refresh();
      };
      $("#sfPicks").onclick = () => {
        only = true;
        refresh();
      };
      $("#sfShare").onclick = async () => {
        const text = [
          root.title + " · " + root.studio,
          "My favourites",
          ...list.map((m, i) => (picks.has(i) ? label(i) : "")).filter(Boolean),
        ].join("\n");
        try {
          if (navigator.share) {
            await navigator.share({ title: root.title, text });
            status.textContent = "Selection shared.";
          } else {
            await navigator.clipboard.writeText(text);
            status.textContent =
              "Selection copied. Paste it into a message to the studio.";
          }
        } catch (e) {
          if (e.name !== "AbortError") {
            download("favourites.txt", new Blob([text], { type: "text/plain" }));
            status.textContent = "Send the downloaded favourites.txt file to your studio.";
          }
        }
      };

      const pendingArt = [],
        artMap = new Map();
      let workers = 0;
      function pump() {
        while (workers < 3 && pendingArt.length) {
          const i = pendingArt.shift(),
            m = list[i],
            node = cards[i].querySelector(".sf-photo");
          if (!m.thumb && (video(m) || m.size > 12000000)) continue;
          workers++;
          preview(m, true)
            .then((blob) => {
              const img = document.createElement("img");
              img.src = URL.createObjectURL(blob);
              img.alt = m.name;
              node.replaceChildren(img);
              if (i === cover) $("#heroArt").replaceChildren(img.cloneNode());
            })
            .catch(() => {
              node.textContent = "Open file";
            })
            .finally(() => {
              workers--;
              pump();
            });
        }
      }
      const observer = new IntersectionObserver(
        (entries) => {
          for (const item of entries)
            if (item.isIntersecting) {
              observer.unobserve(item.target);
              pendingArt.push(artMap.get(item.target));
            }
          pump();
        },
        { rootMargin: "260px" },
      );
      for (const i of order) {
        const m = list[i],
          card = document.createElement("article");
        card.innerHTML =
          '<button class="sf-photo" aria-label="Open ' +
          esc(m.name) +
          '">' +
          (video(m) ? "▶ Video" : "View photo") +
          '</button><div class="sf-meta"><span>' +
          esc(label(i)) +
          '</span><button class="sf-heart"></button></div>' +
          '<div class="sf-meta"><small>'+esc(names[groupFor(i)]||(names.length?"Ungrouped":""))+'</small>'+
          (proof?"":'<label class="filePick"><input type="checkbox">Select</label>')+'</div>';
        card.querySelector(".sf-photo").onclick = () => launch(i, false);
        card.querySelector(".sf-heart").onclick = () => favourite(i);
        if(!proof)card.querySelector("input").onchange=e=>{
          if(e.target.checked)selected.add(i);else selected.delete(i);
          refresh();
        };
        card.dataset.file=i;
        cards[i] = card;
        grid.append(card);
        artMap.set(card, i);
        if (i === cover) pendingArt.push(i);
        else observer.observe(card);
      }
      pump();
      function setRunning(value) {
        running = value;
        light.dataset.playing=String(value);
        if(!value)soundtrack?.pause();
        clearTimeout(timer);
        $("#slidePlay").textContent = running ? "Pause" : "Play";
        if (value && filtered().length>1) timer = setTimeout(() => move(1), parseInt(style.tempo,10)*1000);
      }
      async function display(i) {
        const seq = ++version,
          m = list[i],
          box = $("#slideArt");
        position = i;
        if(menu){menu.hidden=!direct;updateMenu(i,busy)}
        clearTimeout(timer);
        paintHeart($("#slideHeart"), i);
        $("#slideName").textContent = label(i);
        box.textContent = "Loading…";
        if (slideUrl) URL.revokeObjectURL(slideUrl);
        try {
          const blob = await preview(m);
          if (seq !== version || !light.open) return;
          const el = document.createElement(video(m) ? "video" : "img");
          slideUrl = URL.createObjectURL(blob);
          el.src = slideUrl;
          if (video(m)) {
            el.controls = true;
            el.playsInline = true;
            el.setAttribute("controlsList", "nodownload");
            if (running) {
              el.muted = true;
              el.play().catch(() => {});
            }
          } else el.alt = m.name;
          box.replaceChildren(el);
          if(el.tagName==="VIDEO"&&soundtrack&&!soundtrack.paused)el.muted=true;
        } catch (e) {
          if (seq === version) box.textContent = e.message;
        }
        if (seq === version) setRunning(running);
      }
      function move(direction) {
        const a = filtered();
        if (a.length)
          display(a[(a.indexOf(position) + direction + a.length) % a.length]);
      }
      function launch(i, auto) {
        if (i === undefined) return;
        direct=!auto;
        if(menu){menu.querySelector("small").textContent="";menu.querySelector("select").value="one";}
        light.showModal();
        if (auto && guest.requestFullscreen)
          guest.requestFullscreen().catch(() => {});
        setRunning(auto);
        display(i);
      }
      $("#sfPlay").onclick = () => launch(filtered()[0], true);
      if(menu)$("#slideArt").onclick=()=>{setRunning(false);direct=true;menu.hidden=false;updateMenu(position,busy)};
      $("#slideHeart").onclick = () => favourite(position);
      $("#slideClose").onclick = () => light.close();
      $("#slidePrev").onclick = () => move(-1);
      $("#slideNext").onclick = () => move(1);
      $("#slidePlay").onclick = () => setRunning(!running);
      $("#slideFull").hidden = !guest.requestFullscreen;
      $("#slideFull").onclick = () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else guest.requestFullscreen().catch(() => {});
      };
      light.addEventListener("keydown", (e) => {
        if(e.target.tagName==="SELECT")return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      });
      light.onclose = () => {
        version++;
        setRunning(false);
        if (document.fullscreenElement === guest) document.exitFullscreen();
        if (slideUrl) URL.revokeObjectURL(slideUrl);
        $("#slideArt").replaceChildren();
      };
      refresh();
    }
    if (!paid) return await show(master);
    body.innerHTML =
      '<form class="card" id="redeem"><h2>EC$' +
      Number(root.amount).toFixed(2) +
      '</h2><p style="white-space:pre-wrap">' +
      esc(root.instructions) +
      '</p><p class="muted">Payment is arranged directly with the studio. Verify the recipient before paying. Ask the sender for your unlock code after payment.</p><div class="field"><label for="passcode">Unlock code</label><input id="passcode" autocomplete="off" required></div><button class="primary">Unlock gallery</button><p role="status" id="unlockError"></p></form>';
    $("#redeem").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget, submit = form.querySelector("button");
      if (submit.disabled) return;
      const code = $("#passcode").value.trim().toLowerCase();
      submit.disabled = true;
      $("#unlockError").textContent = "Opening gallery…";
      try {
        if (!/^[a-f0-9]{32}$/.test(code)) throw Error();
        await show(await keyFor(code));
      } catch {
        if ($("#unlockError"))
          $("#unlockError").textContent =
            "Could not unlock. Check the code and your connection.";
      } finally {
        submit.disabled = false;
      }
    };
  } catch (e) {
    message(
      e.message === "This link has expired."
        ? "This link has expired."
        : "Gallery unavailable",
    );
    guest.insertAdjacentHTML(
      "beforeend",
      "<p>Check your connection or ask the sender for a new link.</p>",
    );
  }
}
addEventListener("hashchange", () => location.reload());

// Studio operations use Grenada time (UTC−04:00).
function studioDate(ms = Date.now()) {
  return new Date(ms - 14400000).toISOString().slice(0, 10);
}
function sessionTime(b, field = "start") {
  return Date.parse(
    b.date +
      "T" +
      (b[field] || (field === "start" ? "09:00" : "10:00")) +
      ":00-04:00",
  );
}
function matchName(a, b) {
  return (
    String(a || "")
      .trim()
      .toLowerCase() ===
    String(b || "")
      .trim()
      .toLowerCase()
  );
}
function clientFor(name) {
  const matches = state.clients.filter((c) => matchName(c.name, name));
  return matches.length === 1 ? matches[0] : null;
}
function issueInvoice(d) {
  if (
    d.type !== "Invoice" ||
    d.status !== "Draft" ||
    state.invoices.some((i) => i.id === d.id)
  )
    return;
  d.status = "Issued";
  state.invoices.push({
    id: d.id,
    number: d.number,
    client: d.client,
    description: d.items.map((i) => i.description).join("; "),
    amount: d.amount,
    date: d.date,
    status: "Unpaid",
  });
}
function bookingAutomation(b, choice) {
  const early = choice === "Issue accepted quote" && b.quoteId && b.status === "Pending";
  if (!user || (!early && !["Confirmed", "Completed"].includes(b.status))) return;
  for (const type of early ? ["Invoice"] : ["Invoice", "Contract"]) {
    const existing = state.documents.find(
      (d) => d.bookingId === b.id && d.type === type && d.status !== "Void",
    );
    if (existing || choice === "Skip" || (type === "Invoice" && !b.amount))
      continue;
    const service =
      b.service + " · " + b.date + " · " + b.start + "–" + b.end + " AST";
    const notes =
      type === "Invoice"
        ? "Session for " +
          b.client +
          ". Please include the invoice number when paying."
        : "Session: " +
          service +
          "\nScope and deliverables: [complete before issue]\nDelivery schedule: [complete before issue]\nPayment and cancellation terms: [complete before issue]\nUsage rights: [complete before issue]";
    const date = studioDate(),
      due = b.date > date ? b.date : date;
    const d = makeDoc(
      type,
      {
        client: b.client,
        date,
        due,
        notes:
          notes +
          (b.depositAgreement
            ? "\nAgreed deposit terms: " + b.depositAgreement
            : ""),
      },
      [{ description: service, qty: 1, unit: b.amount }],
    );
    d.bookingId = b.id;
    if (b.quoteId) {
      d.quoteId = b.quoteId;
      d.notes += "\nRequired deposit: " + money(b.depositDue);
    }
    state.documents.unshift(d);
    if (type === "Invoice" && (early || choice === "Issue invoice and draft contract"))
      issueInvoice(d);
  }
}
function bookingUpdate(b, x, choice) {
  if (!user) return;
  if (!x.client.trim() || !x.service.trim())
    throw Error("Enter a client and service.");
  const changed =
    b &&
    (["client", "service", "date", "start", "end", "amount"].some(
      (k) => b[k] !== x[k],
    ) ||
      ["Cancelled", "Pending"].includes(x.status));
  const linked = state.documents.filter(
    (d) => d.bookingId === x.id && d.status !== "Void",
  );
  if (
    changed &&
    linked.some((d) => d.status === "Issued" || d.status === "Signed")
  )
    throw Error(
      "Void outstanding issued documents before changing the booking. Signed contracts require separate review.",
    );
  if (changed && linked.some((d) => d.status === "Paid"))
    throw Error(
      "This booking has a paid invoice. Keep the original record and create a new booking for changed work.",
    );
  if (
    changed &&
    linked.some((d) => d.status === "Draft") &&
    !confirm("Void the linked drafts and keep them in document history?")
  )
    throw Error("Booking unchanged.");
  if (changed)
    for (const d of linked) if (d.status === "Draft") d.status = "Void";
  bookingAutomation(x, choice);
}
function icsText(b) {
  const stamp = (ms) =>
    new Date(ms)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z$/, "Z");
  const safe = (s) =>
    String(s)
      .replaceAll("\\", "\\\\")
      .replaceAll(";", "\\;")
      .replaceAll(",", "\\,")
      .replace(/[\r\n]+/g, " ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SolvaFrame//Sessions//EN",
    "BEGIN:VEVENT",
    "UID:" + safe(b.id) + "@solvaframe",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(sessionTime(b)),
    "DTEND:" + stamp(sessionTime(b, "end")),
    "SUMMARY:" + safe(b.service),
    "DESCRIPTION:Studio appointment in Grenada time",
    "STATUS:CONFIRMED",
  ];
  for (const trigger of ["-P1D", "-PT1H"])
    lines.push(
      "BEGIN:VALARM",
      "TRIGGER:" + trigger,
      "ACTION:DISPLAY",
      "DESCRIPTION:Upcoming studio session",
      "END:VALARM",
    );
  lines.push("END:VEVENT", "END:VCALENDAR");
  return (
    lines
      .map((line) => {
        let out = "",
          n = 0;
        for (const ch of line) {
          const len = encodeText(ch).length;
          if (n + len > 74) {
            out += "\r\n ";
            n = 1;
          }
          out += ch;
          n += len;
        }
        return out;
      })
      .join("\r\n") + "\r\n"
  );
}
function downloadSession(b) {
  download(
    "SolvaFrame-" + b.date + ".ics",
    new Blob([icsText(b)], { type: "text/calendar;charset=utf-8" }),
  );
}
function studioAlerts() {
  const a = [],
    now = Date.now(),
    date = studioDate();
  for (const b of state.bookings.filter(ownerBooking)) {
    const diff = sessionTime(b) - now;
    if (b.status === "Confirmed" && diff >= 0 && diff <= 7 * 86400000)
      a.push({
        title:
          diff < 3600000
            ? "Session within an hour"
            : diff <= 86400000
              ? "Session within 24 hours"
              : "Upcoming session",
        detail:
          b.client +
          " · " +
          b.service +
          " · " +
          b.date +
          " " +
          b.start +
          " AST",
        action:
          button("Email reminder", "remindSession", b.id) +
          button("Calendar", "saveSession", b.id),
      });
    if (b.status === "Pending")
      a.push({
        title: "Booking request",
        detail: b.client + " · " + b.service + " · " + b.date,
        action: button("Review", "editBooking", b.id),
      });
  }
  for (const d of state.documents) {
    if (
      d.type === "Invoice" &&
      d.status === "Issued" &&
      d.due &&
      d.due <= studioDate(now + 3 * 86400000)
    )
      a.push({
        title: d.due < date ? "Overdue invoice" : "Invoice due soon",
        detail: d.client + " · " + money(balance(d)) + " · " + d.due,
        action:
          button("View invoice", "docView", d.id) +
          button("Email reminder", "remindBill", d.id),
      });
    if (d.status === "Draft" && d.bookingId)
      a.push({
        title: d.type + " awaiting review",
        detail: d.client + " · " + d.number,
        action: button("Review", "docView", d.id),
      });
    if (d.status === "Issued" && d.type === "Contract")
      a.push({
        title: "Awaiting signature",
        detail: d.client + " · " + d.number,
        action: button("Review", "docView", d.id),
      });
  }
  for (const g of state.galleries)
    if (linksOf(g).some(expiredLink))
      a.push({
        title: "Expired gallery link",
        detail: g.title,
        action: button("Manage links", "linkPanel", g.id),
      });
  return a;
}
function refreshAlerts() {
  if (!user || !$("#alerts")) return;
  $("#alerts").textContent = "Updates (" + studioAlerts().length + ")";
}
function studioSetup() {
  icons.portals = icons.clients;
  icons.updates = icons.calendar;
  navs.creator.splice(
    navs.creator.findIndex((n) => n[0] === "clients") + 1,
    0,
    ["portals", "Client portals"],
    ["updates", "Notifications"],
  );
  $("#alerts").hidden = false;
  $("#alerts").onclick = () => go("updates");
  refreshAlerts();
  const refreshTimer = setInterval(() => {
    refreshAlerts();
    if (page === "updates" && !$("#modal").open) render();
  }, 60000);
  refreshTimer.unref?.();
}
views.updates = () => {
  const alerts = studioAlerts();
  return (
    heading(
      "Notifications",
      "Upcoming sessions in the next seven days, upcoming payments and documents for review.",
    ) +
    '<p class="notice">Calendar files include reminders one day and one hour before the session. Review each email before sending.</p><div class="v9-list">' +
    (alerts
      .map(
        (a) =>
          '<div class="card v9-row"><div><strong>' +
          esc(a.title) +
          "</strong><p>" +
          esc(a.detail) +
          '</p></div><div class="actions">' +
          a.action +
          "</div></div>",
      )
      .join("") || empty("You are up to date.")) +
    "</div>"
  );
};
Object.assign(acts, {
  saveSession: (id) => saveSession(get("bookings", id)),
  remindSession: (id) => {
    const b = get("bookings", id);
    if (!user || !b || b.status !== "Confirmed") return;
    studioMail(
      b.client,
      "Session reminder · " + b.service,
      "A reminder about your " +
        b.service +
        " appointment on " +
        b.date +
        " from " +
        b.start +
        " to " +
        b.end +
        " (Grenada time). Please reply if you need to reschedule.",
    );
  },
  remindBill: (id) => {
    const d = docGet(id);
    if (!user || d?.status !== "Issued" || d.type !== "Invoice") return;
    studioMail(
      d.client,
      "Payment reminder · " + d.number,
      "Invoice " +
        d.number +
        " has an outstanding balance of " +
        money(balance(d)) +
        " due " +
        d.due +
        ". Please reply if you have already paid.",
    );
  },
  contractIssue: (id) => {
    const d = docGet(id);
    if (!user || d?.type !== "Contract" || d.status !== "Draft") return;
    if (
      !d.notes.trim() ||
      d.notes.includes("[complete before issue]") ||
      /^(Scope and deliverables|Payment and cancellation|Usage rights and delivery schedule|Changes and approval):[ \t]*$/m.test(
        d.notes,
      )
    ) {
      editDoc("", id);
      $("#record-form").insertAdjacentHTML(
        "afterbegin",
        '<p class="notice">Complete the agreement terms before issuing this contract.</p>',
      );
      return;
    }
    d.status = "Issued";
    save("Document issued.");
    render();
    viewDoc(id);
  },
  contractSigned: (id) => {
    const d = docGet(id);
    if (!user || d?.type !== "Contract" || d.status !== "Issued") return;
    form(
      "Record an external signature",
      field("signedBy", "Signed by", "text", d.client, req) +
        field("signedOn", "Date signed", "date", studioDate(), req) +
        "<p>Keep the signed agreement on file. This records an existing signature.</p>",
      (v) => {
        if (!v.signedBy.trim() || v.signedOn > studioDate())
          throw Error("Check the signer and date.");
        Object.assign(d, v, { status: "Signed" });
      },
    );
  },
  docVoid: (id) => {
    const d = docGet(id);
    if (
      !user ||
      !d ||
      d.payments?.length ||
      !["Issued", "Draft"].includes(d.status) ||
      !confirm(
        "Void this document? This removes any unpaid balance and keeps the document history.",
      )
    )
      return;
    d.status = "Void";
    const i = state.invoices.find((i) => i.id === id);
    if (i) i.status = "Void";
    save("Document voided.");
    render();
    viewDoc(id);
  },
});

// Clients receive a separate encrypted snapshot. Never publish a workspace object.
const portalRows = "/tablesdb/solvaframe/tables/client_portals/rows";
const portalURL = (p) =>
  home + (p.verified ? "?invite=" : "?v=0.9.0#portal=") + p.id;
const portalCache = new Map(),
  portalErrors = new Map();
const portalKey = (p) => keyFor(p.code);
function availableRecords(c) {
  const items = [];
  const own = (x) => matchName(x.client, c.name);
  for (const b of state.bookings.filter((x) => ownerBooking(x) && own(x))) {
    const { id, date, service, start, end, amount, status } = b;
    items.push({
      id: "b-" + id,
      type: "bookings",
      label: date + " · " + service + " · " + status,
      record: { id, date, service, start, end, amount, status },
    });
  }
  for (const d of state.documents.filter(
    (x) =>
      own(x) &&
      ["Issued", "Paid", "Signed", "Converted", "Void"].includes(x.status),
  )) {
    const {
      id,
      number,
      type,
      client,
      issuer,
      date,
      due,
      amount,
      items: lines,
      status,
      notes,
      paidDate,
      paymentMethod,
      signedBy,
      signedOn,
    } = d;
    items.push({
      id: "d-" + id,
      type: "documents",
      label: type + " " + number + " · " + money(amount) + " · " + status,
      record: {
        id,
        number,
        type,
        client,
        issuer,
        date,
        due,
        amount,
        items: lines.map(({ description, qty, unit }) => ({
          description,
          qty,
          unit,
        })),
        status,
        notes,
        paidDate,
        paymentMethod,
        signedBy,
        signedOn,
        signatureHash: d.signatureHash,
        payments: d.payments?.map(({ amount, date, method }) => ({
          amount,
          date,
          method,
        })),
      },
    });
  }
  for (const g of state.galleries.filter(own)) {
    for (const s of linksOf(g)) {
      if (s.cleanup || expiredLink(s) || (s.route && !s.registered)) continue;
      if(s.team || (s.recipient && s.recipient !== c.email?.trim().toLowerCase())) continue;
      const label = shareLabels[s.mode];
      items.push({
        id: "g-" + (s.route || s.root),
        type: "galleries",
        label: g.title + " · " + label,
        record: {
          title: g.title,
          access: label,
          snapshot: s.root || "",
          count:
            s.mode === "view" && s.active !== false
              ? s.mediaIds?.length || 0
              : 0,
          href: linkUrl(s),
          verifiedEmail: !!s.recipient,
          locked: !!s.locked,
          expires: s.until || 0,
        },
      });
    }
  }
  return items;
}
function portalContent(c) {
  const portal = c.portal,
    output = {
      client: c.name,
      studio: state.studio.name,
      bookings: [],
      documents: [],
      galleries: [],
    };
  for (const item of availableRecords(c))
    if (portal.selection.includes(item.id)) output[item.type].push(item.record);
  return output;
}
async function encryptPortal(p, text) {
  const sealed = await seal(new Blob([text]), await portalKey(p), p.id);
  if (sealed.size > 600000)
    throw Error("Select fewer items in this client portal.");
  const bytes = new Uint8Array(await sealed.arrayBuffer());
  let raw = "";
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}
async function updatePortals() {
  if (!user) return;
  for (const c of state.clients) {
    const p = c.portal;
    if (!p) continue;
    const text = JSON.stringify(portalContent(c));
    if (portalCache.get(p.id) === text && !portalErrors.has(p.id)) continue;
    try {
      const data = { payload: await encryptPortal(p, text) };
      if (p.verified) {
        const items = (await reviewItems(JSON.parse(text))).map(
          ({ hash, kind, count, x }) => ({
            hash,
            kind,
            count,
            expires: x.expires || 0,
          }),
        );
        await service("publish", {
          id: p.id,
          email: c.email.trim().toLowerCase(),
          items,
          ...data,
        });
      } else {
        try {
          await api(portalRows + "/" + p.id, "PATCH", { data });
        } catch (e) {
          if (e.code !== 404) throw e;
          await api(portalRows, "POST", {
            rowId: p.id,
            data,
            permissions: [
              'read("any")',
              ...acl().filter((x) => !x.startsWith("read")),
            ],
          });
        }
      }
      portalCache.set(p.id, text);
      portalErrors.delete(p.id);
    } catch (e) {
      portalErrors.set(p.id, e.message);
    }
  }
}
function studioMail(client, title, body, c = clientFor(client)) {
  const text = (message) =>
    [
      "Hello " + client + ",",
      message.trim(),
      body,
      studioSignature(),
    ]
      .filter(Boolean)
      .join("\n\n");
  emailPanel({ title, client, deliveryEmail: c?.email || "" }, null, {
    title,
    text,
  });
}
function portalPanel(id) {
  const c = get("clients", id);
  if (!user || !c) return;
  const p = c.portal,
    records = availableRecords(c),
    existing = p?.selection || [];
  const sections = [
    ["bookings", "Bookings"],
    ["documents", "Issued documents and receipts"],
    ["galleries", "Gallery links"],
  ]
    .map(([type, title]) => {
      const choices = records.filter((x) => x.type === type);
      return choices.length
        ? '<fieldset class="v9-choice"><legend>' +
            title +
            "</legend>" +
            choices
              .map(
                (x) =>
                  '<label><input type="checkbox" name="record" value="' +
                  esc(x.id) +
                  '" ' +
                  (existing.includes(x.id) ? "checked" : "") +
                  "> " +
                  esc(x.label) +
                  "</label>",
              )
              .join("") +
            "</fieldset>"
        : "";
    })
    .join("");
  const active = p && !portalErrors.has(p.id) && !dirty;
  modal(
    c.name + " · Client portal",
    (p && !p.verified
      ? "<p>Legacy code-only portal. Revoke and recreate to require verified sign-in.</p>"
      : "<p>Requires sign-in as " +
        esc(c.email || "the client") +
        " and a separate access code. Gallery links can be forwarded. Use password protection for sensitive galleries.</p>") +
      "<p>Choose exactly what this client can see. Selected items update when saved. New items stay private until selected.</p>" +
      (active
        ? '<section class="link-card"><label>Private link<input readonly id="portalAddress" value="' +
          esc(portalURL(p)) +
          '"></label><button id="copyPortal">Copy link</button><button id="mailPortal" class="primary">Email invitation</button><button id="copySecret">Copy access code</button><p>Send the code separately. Keep gallery links and access codes private.</p><details><summary>Show code</summary><code>' +
          esc(p.code) +
          "</code></details></section>"
        : "") +
      (p
        ? '<button id="revokePortal" class="danger">Revoke portal</button>'
        : "") +
      '<form id="portalSelection">' +
      (sections ||
        empty(
          "Add bookings, issue documents or create gallery links for this client first.",
        )) +
      '<p class="muted">Check the client name and each item. Download links provide free access to uploaded files. Document notes are visible to the client.</p><div class="actions"><button class="primary">' +
      (p ? "Update portal" : "Create portal") +
      '</button><button type="button" data-act="close">Close</button></div></form><p id="portalMessage" role="status"></p>',
  );
  const msg = $("#portalMessage");
  if (p && portalErrors.has(p.id))
    msg.textContent =
      "Publication failed. The previous version may still be available. " +
      portalErrors.get(p.id);
  if (active) {
    const copy = async (value) => {
      try {
        await navigator.clipboard.writeText(value);
        msg.textContent = "Copied.";
        toast("Copied to clipboard.","success");
      } catch {
        msg.textContent = "Copy the value manually.";
      }
    };
    $("#copyPortal").onclick = () => copy(portalURL(p));
    $("#copySecret").onclick = () => copy(p.code);
    $("#mailPortal").onclick = () =>
      studioMail(
        c.name,
        "Client portal · " + state.studio.name,
        "Open your private client portal to see the appointments, documents and galleries shared with you. I will send your access code separately.\n\n" +
          portalURL(p),
        c,
      );
  }
  async function commit(revoke, selection) {
    try {
      await lockGallery(async () => {
        await pending;
        if (dirty) throw Error("Finish saving the studio first.");
        if (revoke) {
          const current = await api(rows + "/" + user.$id);
          if (current.$updatedAt !== revision && current.payload !== payload)
            throw Error("Reload before revoking. The workspace changed.");
          if (p.verified) await service("revoke", { id: p.id });
          else
            await api(portalRows + "/" + p.id, "DELETE").catch((e) => {
              if (e.code !== 404) throw e;
            });
          portalCache.delete(p.id);
          portalErrors.delete(p.id);
          delete c.portal;
        } else
          c.portal = {
            ...(p || {
              id: crypto.randomUUID(),
              code: randomHex(32),
              verified: true,
            }),
            selection,
          };
        await linkSave();
      });
      render();
      portalPanel(id);
      if (!portalErrors.has(c.portal?.id)) {
        $("#portalMessage").textContent = revoke ? "Portal revoked." : "Portal saved.";
        toast($("#portalMessage").textContent,"success");
      }
    } catch (e) {
      msg.textContent = e.message;
    }
  }
  if (p)
    $("#revokePortal").onclick = () => {
      if (
        confirm(
          "Revoke this portal and its code? Individual gallery links stay active until revoked separately.",
        )
      )
        commit(true);
    };
  $("#portalSelection").onsubmit = (e) => {
    e.preventDefault();
    const selection = new FormData(e.target).getAll("record");
    if (!p && (!serviceReady || !validAddress(c.email))) {
      msg.textContent =
        "Check the client email and verify your studio account first.";
      return;
    }
    if (!selection.length && !p) {
      msg.textContent = "Choose at least one item.";
      return;
    }
    if (!p && clientFor(c.name) !== c) {
      msg.textContent = "Use a unique client name to prevent mix-ups.";
      return;
    }
    commit(false, selection);
  };
}
acts.portal = portalPanel;
views.portals = () =>
  heading(
    "Client portals",
    "Share selected bookings, issued documents and gallery links. Each client gets a separate access code.",
    button("＋ Add client", "newClient", "", "primary"),
  ) +
  '<div class="v9-list">' +
  (state.clients
    .map(
      (c) =>
        '<div class="card v9-row"><div><strong>' +
        esc(c.name) +
        "</strong><p>" +
        esc(c.email || "No email on file") +
        "</p><small>" +
        (!c.portal
          ? "Private · no portal"
          : portalErrors.has(c.portal.id)
            ? "Needs attention"
            : "Portal created · " + c.portal.selection.length + " selected") +
        '</small></div><div class="actions">' +
        button("Edit client", "editClient", c.id) +
        button(
          c.portal ? "Manage portal" : "Create portal",
          "portal",
          c.id,
          "primary",
        ) +
        "</div></div>",
    )
    .join("") || empty("Add a client to create your first portal.")) +
  "</div>";
async function openPortal(id, verified = false) {
  const host = document.createElement("main");
  host.className = "sf-guest v9-portal";
  $(".shell").replaceWith(host);
  document.body.classList.remove("opening");
  host.innerHTML =
    '<header class="sf-brand"><strong>Solva<span>Frame</span></strong>Client portal</header><form class="card" id="passwordGate"><div class="eyebrow">Private access</div><h1>Welcome back</h1><label for="portalCode">Access code from your studio</label><input id="portalCode" type="password" autocomplete="off" required><button class="primary">Open portal</button><p id="portalError" role="status"></p></form>';
  if (verified) {
    host
      .querySelector("header")
      .insertAdjacentHTML(
        "beforeend",
        '<button id="switchAccount">Switch account</button>',
      );
    $("#switchAccount").onclick = async () => {
      try {
        await api("/account/sessions/current", "DELETE");
        sessionStorage.removeItem(sessionKey);
        location.replace(entry);
      } catch {
        toast("Could not sign out");
      }
    };
  }
  $("#passwordGate").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"),
      code = $("#portalCode").value.trim().toLowerCase();
    btn.disabled = true;
    try {
      if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{64}$/.test(code))
        throw Error();
      let row;
      if (verified) {
        row = await service("read", { id });
      } else {
        const r = await fetch(endpoint + portalRows + "/" + id, {
          credentials: "omit",
          headers: { "X-Appwrite-Project": project },
          cache: "no-store",
          referrerPolicy: "no-referrer",
        });
        if (!r.ok) throw Error();
        row = await r.json();
      }
      const bytes = Uint8Array.from(atob(row.payload), (c) => c.charCodeAt(0));
      const data = JSON.parse(
        new TextDecoder().decode(
          await unseal(new Blob([bytes]), await keyFor(code), id),
        ),
      );
      renderPortal(host, data);
      if (verified) clientActions(host, data, id);
      let idle;
      const reset = () => {
        clearTimeout(idle);
        idle = setTimeout(() => location.reload(), 15 * 60 * 1000);
      };
      for (const event of ["pointerdown", "keydown", "scroll"])
        addEventListener(event, reset, { passive: true });
      addEventListener("pageshow", (ev) => {
        if (ev.persisted) location.reload();
      });
      reset();
    } catch {
      if ($("#portalError"))
        $("#portalError").textContent =
          "Check the link, code and connection, or request a new invitation.";
    } finally {
      btn.disabled = false;
    }
  };
}
function renderPortal(host, data) {
  const { bookings, documents, galleries } = data,
    now = Date.now(),
    upcoming = bookings
      .filter((b) => b.status === "Confirmed" && sessionTime(b) >= now)
      .sort((a, b) => sessionTime(a) - sessionTime(b));
  const outstanding = documents
    .filter((d) => d.type === "Invoice" && d.status === "Issued")
    .reduce((sum, d) => sum + balance(d), 0);
  const notices = [];
  for (const b of upcoming)
    if (sessionTime(b) - now <= 86400000)
      notices.push(
        "Within 24 hours · " + b.service + " at " + b.start + " AST",
      );
  for (const d of documents) {
    if (d.status === "Issued" && d.type === "Contract")
      notices.push(
        (invite
          ? "Review and sign below · "
          : "Review and sign separately · ") + d.number,
      );
    if (d.status === "Issued" && d.type === "Invoice" && d.due)
      notices.push(
        (d.due < studioDate() ? "Overdue · " : "Payment due " + d.due + " · ") +
          d.number +
          " · " +
          money(balance(d)),
      );
  }
  host.innerHTML =
    '<header class="sf-brand"><strong>Solva<span>Frame</span></strong><button id="lockPortal">Lock portal</button></header><section class="v9-hero"><div class="eyebrow">' +
    esc(data.studio) +
    "</div><h1>" +
    esc(data.client) +
    "</h1><p>" +
    (upcoming.length
      ? "Next session · " +
        esc(upcoming[0].date + " at " + upcoming[0].start) +
        " AST"
      : "No upcoming sessions") +
    " &nbsp; · &nbsp; Outstanding " +
    money(outstanding) +
    '</p></section><div class="v9-list">' +
    (notices.length
      ? '<section class="notice"><strong>Reminders</strong>' +
        notices.map((n) => "<p>" + esc(n) + "</p>").join("") +
        "</section>"
      : "") +
    "<h2>Appointments</h2>" +
    (bookings
      .map(
        (b, i) =>
          '<div class="card v9-row"><div><strong>' +
          esc(b.service) +
          "</strong><p>" +
          esc(b.date + " · " + b.start + "–" + b.end) +
          " AST · " +
          esc(b.status) +
          "</p></div>" +
          (b.status === "Confirmed"
            ? '<button data-calendar="' + i + '">Add to calendar</button>'
            : "") +
          "</div>",
      )
      .join("") || empty("No appointments shared.")) +
    "<h2>Documents</h2>" +
    (documents
      .map(
        (d, i) =>
          '<details class="card"><summary>' +
          esc(d.number + " · " + d.type + " · " + d.status) +
          " · " +
          money(d.amount) +
          "</summary>" +
          documentBody(d) +
          '<button data-paper="' +
          i +
          '">Save printable copy</button>' +
          (d.type === "Invoice" && d.status === "Paid"
            ? '<button data-receipt="' + i + '">Save receipt</button>'
            : "") +
          "</details>",
      )
      .join("") || empty("No documents shared.")) +
    "<h2>Galleries</h2>" +
    (galleries
      .map(
        (g) =>
          '<div class="card v9-row"><div><strong>' +
          esc(g.title) +
          "</strong><p>" +
          esc(g.access) +
          (g.verifiedEmail ? " · Verified email" : "") +
          (g.locked ? " · Password required" : "") +
          "</p></div>" +
          (g.expires && g.expires <= Date.now()
            ? "Expired"
            : g.href.startsWith(home + "?v=") || g.href.startsWith("https://solvaframe.appwrite.network/?v=") || Object.keys(studioHosts).some(h=>g.href.startsWith("https://"+h+"/?v=")) ||
                g.href.startsWith(
                  "https://solvaton473.github.io/SolvaFrame/?v=",
                )
              ? '<a href="' +
                esc(g.href) +
                '" target="_blank" rel="noopener noreferrer">Open gallery ↗</a>'
              : "Unavailable") +
          "</div>",
      )
      .join("") || empty("No galleries shared.")) +
    "</div>";
  $("#lockPortal").onclick = () => location.reload();
  for (const b of host.querySelectorAll("[data-calendar]"))
    b.onclick = () => saveSession(bookings[b.dataset.calendar]);
  for (const b of host.querySelectorAll("[data-paper]"))
    b.onclick = () => printDocument(documents[b.dataset.paper], false);
  for (const b of host.querySelectorAll("[data-receipt]"))
    b.onclick = () => printDocument(documents[b.dataset.receipt], true);
}

// A password is a second check. The recipient and paid release rules do not change.
function localExpiry(ms){
  const date=new Date(ms);
  return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function expiryOptions(date){
  return '<fieldset class="passwordChoices"><legend>Expiration (optional)</legend>'+
    '<label><input type="radio" name="expiryMode" value="none" '+(!date?'checked':'')+'> No expiration</label>'+
    '<label><input type="radio" name="expiryMode" value="date" '+(date?'checked':'')+'> Set date &amp; time</label>'+
    '<div class="field expiryField"><span>Expires in your device’s local time</span><input aria-label="Expiration date and time" type="datetime-local" name="expires" value="'+esc(date)+'"></div>'+
    '<small>Expiration blocks future opens. You can also revoke a link at any time.</small></fieldset>';
}
function concealPassword(input){
  input.type="password";
  const btn=input.parentElement.querySelector(".showGalleryPassword");
  btn.textContent="Show password";btn.setAttribute("aria-pressed","false");
}
function bindExpiry(container){
  const date=container.querySelector('[name=expires]');
  const refresh=()=>{
    const on=container.querySelector('[name=expiryMode]:checked').value==="date";
    date.required=on;date.disabled=date.parentElement.hidden=!on;
    if(on&&!date.value)date.value=localExpiry(Date.now()+7*86400000);
  };
  for(const radio of container.querySelectorAll('[name=expiryMode]'))radio.addEventListener("change",refresh);
  const btn=container.querySelector(".showGalleryPassword");
  btn.onclick=()=>{
    const input=btn.parentElement.querySelector("input");
    if(input.type==="text")return concealPassword(input);
    input.type="text";btn.textContent="Hide password";btn.setAttribute("aria-pressed","true");
  };
  refresh();
}
function galleryChoices(locked){
  return '<fieldset class="passwordChoices"><legend>Gallery password</legend>'+
    '<label><input type="radio" name="galleryAccessMode" id="requirePassword" value="password" '+(locked?'checked':'')+'> Require a password</label>'+
    '<label><input type="radio" name="galleryAccessMode" id="emailOnly" value="email" '+(!locked?'checked':'')+'> No password</label>'+
    '<small>Both options require the invited email to be verified.</small></fieldset>';
}
acts.galleryDefaults=()=>{
  if(!user||role!=="creator")return;
  form("Password & expiry",galleryChoices(state.studio.galleryEmailOnly!==true)+expiryDefaults()+
    '<p>Choose the default for new gallery links. You can override it when sharing. Existing links stay as they are.</p>',v=>{
    state.studio.galleryEmailOnly=v.galleryAccessMode==="email";
    state.studio.deliveryPrefs={...deliveryPrefs(),days:Number(v.days)||0};
  });
};
function editLinkAccess(g,s,index,work){
  if(!user||role!=="creator"||!s.recipient||!s.seed||!s.registered||s.cleanup||expiredLink(s))return;
  modal("Password & expiry",'<p>'+esc(g.title)+' · '+esc(shareLabels[s.mode])+'</p><p>Invited email · '+esc(s.recipient)+'</p>'+
    '<form id="editLinkAccess">'+galleryChoices(s.locked)+
    '<div class="field"><label for="changedPassword">New gallery password</label><input type="password" autocomplete="new-password" minlength="10" maxlength="128" id="changedPassword" placeholder="Choose at least 10 characters"><button type="button" class="small showGalleryPassword" aria-pressed="false">Show password</button></div>'+
    (s.locked?'<small>Leave the password blank to keep your current password when changing the expiration.</small>':"")+
    expiryOptions(s.until?localExpiry(s.until):"")+
    '<p>The link stays the same. Changes apply to future opens only. Send any new password separately. Already opened galleries and saved copies are unaffected.'+
    (s.mode==="paid"?" The payment unlock code is still required.":"")+'</p>'+
    '<p id="linkMsg" role="alert"></p><div class="actions"><button class="primary">Save access</button><button type="button" id="cancelAccess">Cancel</button></div></form>');
  const f=$("#editLinkAccess"),pw=$("#changedPassword"),msg=$("#linkMsg");
  bindExpiry(f);
  f.onchange=()=>{
    const enabled=$("#requirePassword").checked;
    pw.required=enabled&&!s.locked;
    pw.disabled=pw.parentElement.hidden=!enabled;
    if(pw.disabled){pw.value="";concealPassword(pw)}
  };
  f.onchange();
  $("#cancelAccess").onclick=()=>sharePanel(g.id);
  f.onsubmit=async e=>{
    e.preventDefault();
    const locked=$("#requirePassword").checked;
    if(locked&&(!s.locked||pw.value)&&pw.value.trim().length<10){msg.textContent="Use at least 10 characters.";return}
    const selected=f.elements.expires;
    const until=selected.disabled?0:s.until&&selected.value===localExpiry(s.until)?s.until:Date.parse(selected.value);
    if(!Number.isFinite(until)||(until&&until<=Date.now())){msg.textContent="Choose a future date and time.";return}
    if(locked===s.locked&&!pw.value&&until===(s.until||0))return sharePanel(g.id);
    if(dirty||writing){msg.textContent="Finish syncing before changing access.";return}
    if(s.locked&&!locked&&!confirm("Remove the password for this link? The invited email must still be verified."))return;
    if(s.until&&!until&&!confirm("Remove the expiration date? This link will work until revoked."))return;
    const value=pw.value;pw.value="";
    await work(async()=>{
      const path=linkRows+"/"+s.route;
      const [record,workspace]=await Promise.all([api(path),api(rows+"/"+user.$id)]);
      if(workspace.$updatedAt!==revision||linksOf(g)[index]!==s||expiredLink(s))throw Error("The gallery changed. Reload before editing.");
      const old=JSON.parse(record.payload);
      if((old.until||0)!==(s.until||0)||old.recipient!==s.recipient||old.locked!==s.locked||old.reviewHash!==s.reviewHash||record.$permissions.length!==3||!acl().every(x=>record.$permissions.includes(x)))throw Error("Link settings changed. Reload before editing.");
      const next={...s,locked,until,directoryKey:!locked?s.seed:value?await deriveDirectoryKey(s.seed,value,s.route):s.directoryKey};
      if(!next.directoryKey)throw Error("Enter a new password before updating this link.");
      const data=await directoryData(g,next);
      try{await api(path,"PATCH",{data})}
      catch(err){
        if((await api(path)).payload!==data.payload)throw err;
      }
      const removed=s.locked&&!locked;
      Object.assign(s,{locked,directoryKey:next.directoryKey,until});
      return value?"Gallery access updated. Send the new password separately.":removed?"Password removed. Verified email is still required.":until?"Expiration updated.":"Expiration removed.";
    },"Password settings saved.",false);
  };
}
