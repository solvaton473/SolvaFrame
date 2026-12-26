const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  "EC$" +
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dateStr = (d) =>
  d
    ? new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not scheduled";
const today = () => new Date(Date.now() - 14400000).toISOString().slice(0, 10);
const icons = {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  portfolio:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 4-5 4 4"/>',
  bookings:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  projects: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>',
  galleries:
    '<rect x="6" y="6" width="15" height="15" rx="2"/><path d="M3 17V3h14m-8 13 4-4 3 3 2-2 3 3"/>',
  clients:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  finances:
    '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-5 5h2"/>',
  marketplace: '<path d="M3 9 5 4h14l2 5v3H3zM5 12v8h14v-8M9 20v-5h6v5"/>',
  planning:
    '<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-3M8 3h8v4H8zm0 9h8m-8 5h8"/>',
  ai: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 3v4l3 3 3 1 1 3h4l1-3 3-1 3-3v-4l-3-3-3-1-1-3z"/>',
  discover: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  jobs: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 13h18"/>',
  users:
    '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M2 21v-3a6 6 0 0 1 12 0v3m3-7a5 5 0 0 1 5 5v2"/>',
  reports: '<path d="M4 3v18h17M8 16v-4m5 4V8m5 8V5"/>',
  moderation:
    '<path d="M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6zM8 12l3 3 5-6"/>',
};
const icon = (n) =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${icons[n] || icons.overview}</svg>`;
const seed = {
  studio: {
    name: "SpiceFrame Studios",
    location: "Grenada",
    bio: "Every Frame. A Taste of Life.",
    specialty: "Photography & videography",
    email: "",
    currency: "XCD",
  },
  bookings: [
    {
      id: "b1",
      client: "Amelia Joseph",
      service: "Couples portrait",
      date: "2026-12-18",
      amount: 350,
      status: "Confirmed",
      creator: "SpiceFrame Studios",
    },
    {
      id: "b2",
      client: "Island Bloom Co.",
      service: "Brand campaign",
      date: "2026-12-21",
      amount: 850,
      status: "Pending",
      creator: "SpiceFrame Studios",
    },
    {
      id: "b3",
      client: "Demo Client",
      service: "Family portrait",
      date: "2026-12-23",
      amount: 250,
      status: "Confirmed",
      creator: "SpiceFrame Studios",
    },
  ],
  projects: [
    {
      id: "p1",
      title: "Coastal wedding",
      client: "Amelia Joseph",
      due: "2026-12-22",
      stage: "Editing",
      kind: "wedding",
    },
    {
      id: "p2",
      title: "Island Bloom campaign",
      client: "Island Bloom Co.",
      due: "2026-12-28",
      stage: "Planning",
      kind: "product",
    },
    {
      id: "p3",
      title: "Family portrait collection",
      client: "Demo Client",
      due: "2026-12-24",
      stage: "Delivery",
      kind: "portrait",
    },
    {
      id: "p4",
      title: "Sunset short film",
      client: "Harbour Media",
      due: "2026-12-30",
      stage: "Shooting",
      kind: "film",
    },
  ],
  portfolio: [
    {
      id: "pf1",
      title: "Coastal wedding",
      kind: "wedding",
      description: "A warm coastal celebration.",
      published: true,
    },
    {
      id: "pf2",
      title: "Island portraits",
      kind: "portrait",
      description: "Natural light portrait collection.",
      published: true,
    },
    {
      id: "pf3",
      title: "Product stories",
      kind: "product",
      description: "Editorial brand photography.",
      published: true,
    },
    {
      id: "pf4",
      title: "Island in motion",
      kind: "film",
      description: "Cinematic short film concept.",
      published: false,
    },
  ],
  galleries: [
    {
      id: "g1",
      title: "Family portrait collection",
      client: "Demo Client",
      kind: "portrait",
      count: 24,
      status: "Ready",
      favorites: false,
    },
    {
      id: "g2",
      title: "Coastal wedding previews",
      client: "Amelia Joseph",
      kind: "wedding",
      count: 48,
      status: "Review",
      favorites: false,
    },
  ],
  clients: [
    {
      id: "c1",
      name: "Amelia Joseph",
      email: "amelia@example.test",
      phone: "",
      notes: "Wedding and portrait client",
    },
    {
      id: "c2",
      name: "Island Bloom Co.",
      email: "bloom@example.test",
      phone: "",
      notes: "Commercial photography",
    },
    {
      id: "c3",
      name: "Demo Client",
      email: "client@example.test",
      phone: "",
      notes: "Demo client account",
    },
  ],
  invoices: [
    {
      id: "i1",
      number: "SF-001",
      client: "Amelia Joseph",
      description: "Wedding deposit",
      amount: 1200,
      status: "Paid",
      date: "2026-12-04",
    },
    {
      id: "i2",
      number: "SF-002",
      client: "Island Bloom Co.",
      description: "Brand campaign",
      amount: 850,
      status: "Unpaid",
      date: "2026-12-21",
    },
    {
      id: "i3",
      number: "SF-003",
      client: "Demo Client",
      description: "Family portrait",
      amount: 250,
      status: "Paid",
      date: "2026-12-10",
    },
  ],
  expenses: [
    { id: "e1", description: "Transport", amount: 85, date: "2026-12-08" },
    {
      id: "e2",
      description: "Studio supplies",
      amount: 120,
      date: "2026-12-09",
    },
  ],
  creators: [
    {
      id: "s1",
      name: "SpiceFrame Studios",
      location: "Grenada",
      specialty: "Photography & videography",
      kind: "wedding",
      status: "Active",
    },
    {
      id: "s2",
      name: "Coastal Light Creative",
      location: "Barbados",
      specialty: "Portrait photography",
      kind: "portrait",
      status: "Active",
    },
    {
      id: "s3",
      name: "Harbour Motion",
      location: "Grenada",
      specialty: "Film & production",
      kind: "film",
      status: "Pending",
    },
  ],
  jobs: [
    {
      id: "j1",
      title: "Restaurant brand photos",
      client: "Demo Client",
      location: "Grenada",
      budget: 600,
      description: "Food and venue photographs for a new menu.",
      status: "Open",
      applied: false,
    },
  ],
  products: [
    {
      id: "m1",
      title: "Island Gold Presets",
      creator: "SpiceFrame Studios",
      price: 35,
      kind: "portrait",
      status: "Published",
    },
    {
      id: "m2",
      title: "Coastal Film LUT Pack",
      creator: "Coastal Light Creative",
      price: 45,
      kind: "film",
      status: "Published",
    },
  ],
  plans: [
    {
      id: "t1",
      title: "Coastal wedding shot list",
      notes:
        "Venue establishing shot\nCouple portraits\nCeremony details\nGolden-hour portraits",
      done: false,
    },
  ],
  orders: [],
};
const privateKeys = [
  "portfolio",
  "projects",
  "galleries",
  "clients",
  "invoices",
  "expenses",
  "plans",
];
const globalKeys = ["bookings", "creators", "jobs", "products", "orders"];
const key = "solvaframe-v050";
let role = "creator",
  page = "overview",
  query = "",
  filter = "All",
  toastTimer;
var user;
let db,
  activeStudio = "s1";
function makeWorkspace(profile, source = {}) {
  let w = {
    studio: {
      name: profile.name,
      location: profile.location || "Grenada",
      specialty: profile.specialty || "Photography",
      bio: profile.bio || "",
      email: profile.email || "",
      currency: "XCD",
    },
  };
  for (let k of privateKeys) w[k] = structuredClone(source[k] || []);
  return w;
}
function initial() {
  const src = structuredClone(seed);
  const d = { workspaces: {}, activeStudio: "s1" };
  for (let k of globalKeys) d[k] = src[k];
  for (let c of d.creators)
    d.workspaces[c.id] = makeWorkspace(c, c.id === "s1" ? src : {});
  d.workspaces.s1.studio = src.studio;
  for (let b of d.bookings)
    b.studioId = d.creators.find((c) => c.name === b.creator)?.id || "s1";
  for (let p of d.products)
    p.studioId = d.creators.find((c) => c.name === p.creator)?.id || "s1";
  return d;
}
try {
  db =
    JSON.parse(
      localStorage.getItem(key) ||
        localStorage.getItem("solvaframe-v040") ||
        localStorage.getItem("solvaframe-v030"),
    ) || initial();
  if (!db.workspaces || !db.creators) db = initial();
} catch {
  db = initial();
}
activeStudio = db.workspaces[db.activeStudio] ? db.activeStudio : "s1";
const state = {};
Object.defineProperty(state, "studio", {
  get: () => db.workspaces[activeStudio].studio,
});
for (let k of globalKeys)
  Object.defineProperty(state, k, {
    get: () => db[k],
    set: (v) => (db[k] = v),
  });
for (let k of privateKeys)
  Object.defineProperty(state, k, {
    get: () =>
      role === "creator"
        ? db.workspaces[activeStudio][k]
        : Object.values(db.workspaces).flatMap((w) => w[k]),
    set: (v) => {
      if (role !== "creator") throw Error("Preview workspace required");
      db.workspaces[activeStudio][k] = v;
    },
  });
function save() {
  db.activeStudio = activeStudio;
  if (user) return sync();
  try {
    localStorage.setItem(key, JSON.stringify(db));
  } catch {
    toast("Browser storage is full; changes may not persist.");
  }
}
function studioSwitch(id) {
  if (!db.workspaces[id]) return;
  activeStudio = id;
  save();
  go("overview");
}
function registerStudio() {
  form(
    "Create a demo studio",
    field("name", "Studio name", "text", "", req) +
      field("location", "Country / location", "text", "Grenada", req) +
      field(
        "specialty",
        "Creative specialty",
        "text",
        "Photography & videography",
        req,
      ) +
      field("bio", "Studio description", "textarea") +
      field("email", "Business email (demo only)", "email") +
      options("kind", "Primary category", "portrait", kinds),
    (d) => {
      let name = d.name.trim();
      if (!name) throw Error("Enter a studio name.");
      if (db.creators.some((c) => c.name.toLowerCase() === name.toLowerCase()))
        throw Error("Choose a unique studio name.");
      let id = uid();
      let c = {
        id,
        name,
        location: d.location,
        specialty: d.specialty,
        kind: d.kind,
        status: "Pending",
      };
      db.creators.push(c);
      db.workspaces[id] = makeWorkspace({ ...c, bio: d.bio, email: d.email });
      activeStudio = id;
      role = "creator";
      page = "overview";
      query = "";
      filter = "All";
    },
  );
}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3500);
}
const navs = {
  creator: [
    ["overview", "Overview"],
    ["portfolio", "Portfolio"],
    ["bookings", "Bookings"],
    ["projects", "Projects"],
    ["galleries", "Client galleries"],
    ["clients", "Clients"],
    ["finances", "Finances"],
    ["marketplace", "Marketplace"],
    ["jobs", "Job board"],
    ["planning", "Creative planning"],
    ["ai", "AI Studio"],
    ["settings", "Settings"],
  ],
  client: [
    ["overview", "Home"],
    ["discover", "Discover creators"],
    ["bookings", "My bookings"],
    ["galleries", "My galleries"],
    ["jobs", "My job requests"],
    ["marketplace", "Marketplace"],
    ["finances", "My invoices"],
  ],
  admin: [
    ["overview", "Overview"],
    ["users", "Creator accounts"],
    ["moderation", "Moderation"],
    ["reports", "Platform reports"],
  ],
};
const currentName = () =>
  role === "creator"
    ? state.studio.name
    : role === "client"
      ? "Demo Client"
      : "Platform administration";
const button = (label, act, id = "", cls = "") =>
  `<button class="${cls}" data-act="${act}" data-id="${esc(id)}">${esc(label)}</button>`;
const heading = (title, desc, action = "") =>
  `<div class="heading"><div><div class="eyebrow">${esc(role)} workspace</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="actions">${action}</div></div>`;
const pill = (s) =>
  `<span class="pill ${["Pending", "Unpaid", "Review", "Planning", "Open"].includes(s) ? "pending" : ["Cancelled", "Suspended"].includes(s) ? "bad" : ["Completed", "Delivery", "Paid", "Ready", "Closed"].includes(s) ? "closed" : ""}">${esc(s)}</span>`;
const metric = (label, value, note, i) =>
  `<div class="card"><div class="metric"><span class="muted">${esc(label)}</span>${icon(i)}</div><div class="metric-value">${esc(value)}</div><div class="metric-note">${esc(note)}</div></div>`;
const cover = (kind, label, img) =>
  `<div class="cover ${esc(kind)}">${img ? `<img loading="lazy" decoding="async" src="${esc(img)}" alt="${esc(label)}">` : ""}<span class="cover-label">${esc(img ? "Portfolio image" : "Demo visual · " + label)}</span></div>`;
const empty = (t) => `<div class="empty">${esc(t)}</div>`;
const table = (headers, rows) =>
  `<div class="table-wrap"><table><thead><tr>${headers.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>${rows.length ? "" : empty("No records to display.")}</div>`;
const matches = (x) =>
  !query ||
  Object.values(x).some((v) =>
    String(v).toLowerCase().includes(query.toLowerCase()),
  );
const filters = (opts = []) =>
  `<div class="filterbar"><input id="search" placeholder="Search this workspace…" aria-label="Search" value="${esc(query)}">${opts.length ? `<select id="filter" aria-label="Filter">${["All", ...opts].map((x) => `<option ${filter === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : ""}</div>`;
const get = (arr, id) => state[arr].find((x) => x.id === id);
const ownerBooking = (b) => b.studioId === activeStudio;
const ownInvoice = (i) => i.client === "Demo Client";
function go(p) {
  if (!navs[role].some((n) => n[0] === p)) return;
  page = p;
  query = "";
  filter = "All";
  $("#sidebar").classList.remove("open");
  render();
  window.scrollTo(0, 0);
}
function render() {
  let nav = navs[role];
  $("#workspace").innerHTML = `<div class="workspace-row"><div class="avatar">${
    role === "creator"
      ? esc(
          state.studio.name
            .split(/\s+/)
            .map((x) => x[0])
            .slice(0, 2)
            .join("")
            .toUpperCase(),
        )
      : role === "client"
        ? "DC"
        : "SA"
  }</div><div><strong>${esc(currentName())}</strong><small>${role === "creator" ? esc(db.creators.find((c) => c.id === activeStudio)?.status || "Pending") + (user ? " · Private workspace" : " · Demo workspace") : role === "client" ? "Client account · Demo" : "SolvaFrame · Demo"}</small></div></div>${
    role === "creator"
      ? `<div class="workspace-tools"><select id="studio-switch" class="studio-select" aria-label="Select demo studio">${db.creators
          .filter((c) => db.workspaces[c.id])
          .map(
            (c) =>
              `<option value="${esc(c.id)}" ${c.id === activeStudio ? "selected" : ""}>${esc(c.name)}</option>`,
          )
          .join(
            "",
          )}</select>${button("＋ Register demo studio", "registerStudio", "", "ghost small")}</div>`
      : ""
  }`;
  $("#nav").innerHTML = nav
    .map(
      ([p, l]) =>
        `<button data-nav="${p}" class="${page === p ? "active" : ""}" ${page === p ? 'aria-current="page"' : ""}>${icon(p)}${l}</button>`,
    )
    .join("");
  $("#crumb").textContent = nav.find((n) => n[0] === page)?.[1] || "Overview";
  $("#role").value = role;
  $("#content").innerHTML = views[page]();
  if(typeof previewCards==="function")previewCards();
}
const views = {
  overview: () => {
    if (role === "creator") {
      const bs = state.bookings.filter(ownerBooking),
        paid = state.invoices.reduce((a, i) => a + collected(i), 0),
        unpaid = state.invoices.reduce((a, i) => a + balance(i), 0);
      const months = user
        ? ["Collected", "Outstanding"]
        : ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      let amounts = user
        ? [paid, unpaid]
        : activeStudio === "s1"
          ? [650, 1050, 800, 1750, 1400, paid]
          : [0, 0, 0, 0, 0, paid];
      const max = Math.max(1, ...amounts);
      return (
        heading(
          "Studio overview",
          "Bookings, projects and payments at a glance.",
          button("＋ New booking", "newBooking", "", "primary"),
        ) +
        `<div class="hero"><div><div class="eyebrow">${activeStudio === "s1" ? "Founding studio" : "Independent studio"} · ${esc(db.creators.find((c) => c.id === activeStudio)?.status || "Pending")}</div><h2>${esc(state.studio.name)}</h2><p>${esc(state.studio.bio)}</p><div class="actions">${button("View portfolio", "go", "portfolio", "primary")}${button("Open projects", "go", "projects", "ghost")}</div></div><div class="avatar" style="width:78px;height:78px;font-size:30px;background:#d4af372b">SF</div></div><div class="grid stats">${metric("Collected revenue", money(paid), "Paid invoices", "finances")}${metric("Bookings", bs.filter((b) => b.status !== "Cancelled").length, "All non-cancelled bookings", "bookings")}${metric("Active projects", state.projects.filter((p) => p.stage !== "Completed").length, "Across all stages", "projects")}${metric("Outstanding", money(unpaid), "Unpaid invoices", "reports")}</div><div class="grid two"><div class="card"><div class="section-head"><div><h2>Revenue snapshot</h2><small>${user ? "Invoice totals in EC dollars" : "Illustrative historical data · December reflects paid invoices"}</small></div>${button("Finances", "go", "finances", "small")}</div><div class="chart">${months.map((m, i) => `<div class="bar-group" title="${money(amounts[i])}"><small>${Math.round(amounts[i])}</small><div class="bar" style="height:${Math.max(3, (amounts[i] / max) * 76)}%"></div><span class="bar-label">${m}</span></div>`).join("")}</div></div><div class="card"><div class="section-head"><h2>Upcoming bookings</h2>${button("All bookings", "go", "bookings", "small")}</div>${
          bs
            .filter(
              (b) => b.status !== "Cancelled" && (!user || b.date >= today()),
            )
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 4)
            .map(
              (b) =>
                `<div class="item"><div class="avatar">${esc(b.date.slice(-2))}</div><div class="grow"><strong>${esc(b.service)}</strong><small>${esc(b.client)} · ${dateStr(b.date)}</small></div>${pill(b.status)}</div>`,
            )
            .join("") || empty("No upcoming bookings")
        }</div></div><div class="spacer"></div><div class="section-head"><h2>Active projects</h2>${button("Project board", "go", "projects", "small")}</div><div class="grid three">${state.projects
          .slice(0, 3)
          .map(
            (p) =>
              `<div class="card media-card">${cover(p.kind, p.kind)}<div class="media-body"><h3>${esc(p.title)}</h3><p class="muted">${esc(p.client)} · ${dateStr(p.due)}</p>${pill(p.stage)}</div></div>`,
          )
          .join("")}</div>`
      );
    }
    if (role === "client")
      return (
        heading(
          "Your creative journey",
          "Discover talented creatives and keep your bookings and memories together.",
          button("Find a creator", "go", "discover", "primary"),
        ) +
        `<div class="hero"><div><div class="eyebrow">Make something memorable</div><h2>Find the right creative for your story.</h2><p>Explore independent studios, request a session and receive your finished photos in one workspace.</p>${button("Explore creators", "go", "discover", "primary")}</div></div><div class="grid stats">${metric("My bookings", state.bookings.filter((b) => b.client === "Demo Client").length, "Requests and confirmed sessions", "bookings")}${metric("My galleries", state.galleries.filter((g) => g.client === "Demo Client" && g.status === "Ready").length, "Private demo collections", "galleries")}${metric("Job requests", state.jobs.filter((j) => j.client === "Demo Client").length, "Your creative briefs", "jobs")}${metric("Unpaid invoices", money(state.invoices.filter((i) => ownInvoice(i) && i.status === "Unpaid").reduce((a, i) => a + Number(i.amount), 0)), "No live payments", "finances")}</div><div class="section-head"><h2>Featured creators</h2></div><div class="grid three">${creatorCards()}</div>`
      );
    return (
      heading(
        "Platform overview",
        "Review the demo ecosystem and its activity.",
      ) +
      `<div class="notice">Administrator preview only. No live accounts or moderation authority are connected.</div><div class="grid stats">${metric("Creator profiles", state.creators.length, "Demo directory", "users")}${metric("Bookings", state.bookings.length, "Across demo records", "bookings")}${metric("Open jobs", state.jobs.filter((j) => j.status === "Open").length, "Client requests", "jobs")}${metric("Listings", state.products.length, "Digital products", "marketplace")}</div><div class="grid two"><div class="card"><div class="section-head"><h2>Creator review queue</h2>${button("Review accounts", "go", "users", "small")}</div>${
        state.creators
          .filter((c) => c.status === "Pending")
          .map(
            (c) =>
              `<div class="item"><div class="grow"><strong>${esc(c.name)}</strong><small>${esc(c.location)}</small></div>${pill(c.status)}</div>`,
          )
          .join("") || empty("No pending accounts")
      }</div><div class="card"><h2>Platform health</h2><p class="muted">Local prototype · no authentication, payment processing or live storage.</p>${button("View reports", "go", "reports")}</div></div>`
    );
  },
  portfolio: () =>
    heading(
      "Portfolio",
      "Prepare a showcase for your studio.",
      button("＋ Add work", "newPortfolio", "", "primary") + button("Design portfolio", "designSite") + button("Portfolio website","go","website"),
    ) +
    filters(["Published", "Draft"]) +
    `<div class="grid three">${
      state.portfolio
        .filter(
          (p) =>
            matches(p) &&
            (filter === "All" ||
              (p.published ? "Published" : "Draft") === filter),
        )
        .map(
          (p) =>
            `<div class="card media-card">${cover(p.kind, p.kind, p.image)}<div class="media-body"><h3>${esc(p.title)}</h3><p class="muted">${esc(p.description)}</p>${pill(p.published ? "Published" : "Draft")}<div class="actions">${button(p.published ? "Unpublish" : "Publish", "togglePortfolio", p.id, "small")}${button("Edit","editWork",p.id,"small")}${state.portfolio.indexOf(p)>0?button("Move earlier","earlierWork",p.id,"small"):""}${state.portfolio.indexOf(p)<state.portfolio.length-1?button("Move later","laterWork",p.id,"small"):""}${button("Delete", "deletePortfolio", p.id, "small danger")}</div></div></div>`,
        )
        .join("") || empty("No portfolio items")
    }</div>`,
  bookings: () => {
    const items = state.bookings.filter(
      (b) =>
        (role === "creator" ? ownerBooking(b) : b.client === "Demo Client") &&
        matches(b) &&
        (filter === "All" || b.status === filter),
    );
    return (
      heading(
        role === "creator" ? "Bookings" : "My bookings",
        "Manage requests, session dates and booking status.",
        button(
          role === "creator" ? "＋ New booking" : "＋ Request booking",
          "newBooking",
          "",
          "primary",
        ),
      ) +
      filters(["Pending", "Confirmed", "Completed", "Cancelled"]) +
      `<div class="card">${table(
        [
          "Service",
          role === "creator" ? "Client" : "Creator",
          "Date",
          "Amount",
          "Status",
          "Action",
        ],
        items.map((b) => [
          esc(b.service),
          esc(role === "creator" ? b.client : b.creator),
          dateStr(b.date),
          money(b.amount),
          pill(b.status),
          role === "creator"
            ? button("Edit", "editBooking", b.id, "small") +
              (user && b.status === "Confirmed"
                ? button("Reminder", "remindSession", b.id, "small") +
                  button("Calendar", "saveSession", b.id, "small")
                : "")
            : b.status === "Pending"
              ? button("Cancel", "cancelBooking", b.id, "small")
              : "—",
        ]),
      )}</div>`
    );
  },
  projects: () =>
    heading(
      "Project board",
      "Track each production from planning to final delivery.",
      button("＋ New project", "newProject", "", "primary"),
    ) +
    `<div class="kanban">${[
      "Planning",
      "Shooting",
      "Editing",
      "Delivery",
      "Completed",
    ]
      .map(
        (stage) =>
          `<div class="lane"><h3>${stage}<span class="muted">${state.projects.filter((p) => p.stage === stage).length}</span></h3>${state.projects
            .filter((p) => p.stage === stage)
            .map(
              (p) =>
                `<div class="card"><strong>${esc(p.title)}</strong><p class="subtle">${esc(p.client)}</p><small>Due ${dateStr(p.due)}</small><select data-stage="${esc(p.id)}" aria-label="Move ${esc(p.title)}">${["Planning", "Shooting", "Editing", "Delivery", "Completed"].map((s) => `<option ${s === stage ? "selected" : ""}>${s}</option>`).join("")}</select><div style="margin-top:9px">${button("Delete", "deleteProject", p.id, "small danger")}</div></div>`,
            )
            .join("")}</div>`,
      )
      .join("")}</div>`,
  galleries: () =>
    heading(
      role === "creator" ? "Client galleries" : "My galleries",
      role === "creator"
        ? "Create delivery collections and review status."
        : "Review the collections shared with your demo account.",
      role === "creator"
        ? button("＋ Create gallery", "newGallery", "", "primary")
        : "",
    ) +
    `<div class="notice">Demo galleries contain sample metadata and optional local preview images only. Secure media delivery requires live storage and authentication.</div><div class="grid three">${
      state.galleries
        .filter(
          (g) =>
            role === "creator" ||
            (g.client === "Demo Client" && g.status === "Ready"),
        )
        .map(
          (g) =>
            `<div class="card media-card">${(g.coverId || !g.image) && g.media?.some(m=>m.type.startsWith("image/")) ? `<div class="cover" data-gallery-cover="${esc(g.id)}">Loading preview…</div>` : cover(g.kind, g.kind, g.image)}<div class="media-body"><h3>${esc(g.title)}</h3><p class="muted">${esc(g.client)} · ${g.count} item${g.count === 1 ? "" : "s"} (declared)</p>${pill(g.status)}<div class="actions">${button("View gallery", "viewGallery", g.id, "small primary")}${role === "creator" ? button("Change status", "toggleGallery", g.id, "small") : button(g.favorites ? "♥ Saved" : "♡ Favourite", "favoriteGallery", g.id, "small")}</div></div></div>`,
        )
        .join("") || empty("No galleries")
    }</div>`,
  clients: () =>
    heading(
      "Clients",
      "Maintain a directory of your client relationships.",
      button("＋ Add client", "newClient", "", "primary"),
    ) +
    filters() +
    `<div class="card">${table(
      ["Name", "Email", "Phone", "Notes", "Action"],
      state.clients
        .filter(matches)
        .map((c) => [
          esc(c.name),
          esc(c.email),
          esc(c.phone || "—"),
          esc(c.notes || "—"),
          button("Edit", "editClient", c.id, "small") +
            (user ? button("Portal", "portal", c.id, "small") : ""),
        ]),
    )}</div>`,
  finances: () => {
    const list = state.invoices.filter(
        (i) => role === "creator" || ownInvoice(i),
      ),
      paid = list.reduce((a, i) => a + collected(i), 0),
      unpaid = list.reduce((a, i) => a + balance(i), 0),
      expenses = state.expenses.reduce((a, e) => a + Number(e.amount), 0);
    return (
      heading(
        role === "creator" ? "Finances" : "My invoices",
        "Track invoice records and payment status in Eastern Caribbean dollars.",
        role === "creator"
          ? button("＋ New invoice", "newInvoice", "", "primary") +
              button("Add expense", "newExpense")
          : button("Export CSV", "exportInvoices"),
      ) +
      `<div class="grid stats">${metric("Paid", money(paid), "Recorded payments", "finances")}${metric("Outstanding", money(unpaid), "Unpaid invoices", "reports")}${role === "creator" ? metric("Expenses", money(expenses), "Recorded expenses", "finances") + metric("Net cash recorded", money(paid - expenses), "Collected less expenses", "reports") : ""}</div><div class="card"><div class="section-head"><h2>Invoices</h2>${role === "creator" ? button("Export CSV", "exportInvoices", "", "small") : ""}</div>${table(
        ["Invoice", "Client", "Description", "Amount", "Status", "Action"],
        list.map((i) => [
          esc(i.number),
          esc(i.client),
          esc(i.description),
          money(i.amount) +
            (i.payments?.length ? " · Due " + money(balance(i)) : ""),
          pill(i.status),
          button("View", "viewInvoice", i.id, "small") +
            (role === "creator" && i.status === "Unpaid"
              ? button("Record payment", "payInvoice", i.id, "small")
              : ""),
        ]),
      )}</div>${
        role === "creator"
          ? `<div class="spacer"></div><div class="card"><h2>Expenses</h2>${table(
              ["Description", "Date", "Amount"],
              state.expenses.map((e) => [
                esc(e.description),
                dateStr(e.date),
                money(e.amount),
              ]),
            )}</div>`
          : ""
      }`
    );
  },
  marketplace: () =>
    heading(
      "Marketplace",
      "Explore digital creative assets and showcase your own products.",
      role === "creator"
        ? button("＋ Add listing", "newProduct", "", "primary")
        : "",
    ) +
    `<div class="notice">Listings and purchases are simulated. No checkout, file delivery or payment processing is connected.</div>` +
    filters() +
    `<div class="grid three">${
      state.products
        .filter(
          (p) =>
            p.status === "Published" &&
            db.creators.some(
              (c) => c.id === p.studioId && c.status === "Active",
            ) &&
            matches(p),
        )
        .map(
          (p) =>
            `<div class="card media-card">${cover(p.kind, "Digital asset")}<div class="media-body"><h3>${esc(p.title)}</h3><p class="muted">${esc(p.creator)}</p><strong>${money(p.price)}</strong><div class="actions">${button("Demo purchase", "buyProduct", p.id, "small primary")}</div></div></div>`,
        )
        .join("") || empty("No listings")
    }</div>`,
  jobs: () =>
    heading(
      role === "creator" ? "Job board" : "My job requests",
      "Connect creative briefs with talented independent professionals.",
      role === "client" ? button("＋ Post a job", "newJob", "", "primary") : "",
    ) +
    `<div class="grid three">${
      state.jobs
        .filter((j) => role === "creator" || j.client === "Demo Client")
        .map(
          (j) =>
            `<div class="card"><div class="section-head">${pill(j.status)}<strong>${money(j.budget)}</strong></div><h3>${esc(j.title)}</h3><p class="subtle">${esc(j.location)} · ${esc(j.client)}</p><p>${esc(j.description)}</p><div class="actions">${role === "creator" ? button(j.applied ? "Withdraw demo proposal" : "Submit demo proposal", "applyJob", j.id, "small primary") : button(j.status === "Open" ? "Close request" : "Reopen request", "closeJob", j.id, "small")}</div></div>`,
        )
        .join("") || empty("No job requests")
    }</div>`,
  planning: () =>
    heading(
      "Creative planning",
      "Build shot lists and production notes before you arrive on location.",
      button("＋ New plan", "newPlan", "", "primary"),
    ) +
    `<div class="grid three">${state.plans.map((p) => `<div class="card"><h3>${esc(p.title)}</h3><p style="white-space:pre-wrap">${esc(p.notes)}</p>${pill(p.done ? "Completed" : "Planning")}<div class="actions" style="margin-top:12px">${button(p.done ? "Reopen" : "Complete", "togglePlan", p.id, "small")}${button("Edit", "editPlan", p.id, "small")}</div></div>`).join("") || empty("No plans")}</div>`,
  ai: () =>
    heading("AI Studio", "A starting point for creative assistance.") +
    `<div class="notice">This prototype uses local planning templates, not a live AI model. No prompts are sent to an external service.</div><div class="grid two"><div class="card"><h2>Creative brief builder</h2><p class="muted">Enter a concept and select a starting template.</p><div class="field"><label for="brief">Project concept</label><textarea id="brief" placeholder="e.g. Golden-hour portraits for a clothing brand"></textarea></div><div class="field"><label for="brief-type">Template</label><select id="brief-type"><option>Shot list</option><option>Video storyboard</option><option>Social campaign</option></select></div>${button("Build template", "generateBrief", "", "primary")}</div><div class="card"><h2>Planning output</h2><p id="brief-output" class="muted" style="white-space:pre-wrap">Your editable planning outline will appear here.</p><div id="brief-actions"></div></div></div>`,
  settings: () =>
    heading("Studio settings", "Personalize your creator workspace.") +
    `<div class="grid two"><div class="card"><h2>Studio profile</h2><form id="settings-form"><div class="field"><label>Studio name</label><input name="name" required value="${esc(state.studio.name)}"></div><div class="field"><label>Location</label><input name="location" required value="${esc(state.studio.location)}"></div><div class="field"><label>Specialty</label><input name="specialty" required value="${esc(state.studio.specialty)}"></div><div class="field"><label>Brand statement</label><textarea name="bio">${esc(state.studio.bio)}</textarea></div><div class="field"><label>Business email</label><input name="email" type="email" value="${esc(state.studio.email)}"></div><button class="primary" type="submit">Save settings</button></form></div><div class="card"><h2>Membership preview</h2><p class="muted">Proposed monthly prices, not purchasable in the demo.</p>${[
      ["Starter", "Free"],
      ["Creator", "EC$15"],
      ["Professional", "EC$35"],
      ["Studio", "EC$75"],
    ]
      .map(
        ([n, p]) =>
          `<div class="item"><div class="grow"><strong>${n}</strong><small>Proposed plan</small></div>${p}</div>`,
      )
      .join("")}</div></div>`,
  discover: () =>
    heading(
      "Discover creators",
      "Find photographers, filmmakers and creative studios across the Caribbean.",
    ) +
    filters() +
    `<div class="grid three">${creatorCards()}</div>`,
  users: () =>
    heading(
      "Creator accounts",
      "Review, activate or suspend demo creator profiles.",
      button("＋ Add demo creator", "newCreator", "", "primary"),
    ) +
    filters(["Active", "Pending", "Suspended"]) +
    `<div class="card">${table(
      ["Studio", "Location", "Specialty", "Status", "Action"],
      state.creators
        .filter((c) => matches(c) && (filter === "All" || c.status === filter))
        .map((c) => [
          esc(c.name),
          esc(c.location),
          esc(c.specialty),
          pill(c.status),
          button(
            c.status === "Active" ? "Suspend" : "Activate",
            "toggleCreator",
            c.id,
            "small",
          ),
        ]),
    )}</div>`,
  moderation: () =>
    heading(
      "Moderation",
      "Review marketplace listings in the demo directory.",
    ) +
    `<div class="card">${table(
      ["Listing", "Creator", "Status", "Action"],
      state.products.map((p) => [
        esc(p.title),
        esc(p.creator),
        pill(p.status),
        button(
          p.status === "Published" ? "Hide listing" : "Publish listing",
          "moderateProduct",
          p.id,
          "small",
        ),
      ]),
    )}</div>`,
  reports: () =>
    heading(
      "Platform reports",
      "Inspect and export demo activity records.",
      button("Export activity CSV", "exportReport", "", "primary"),
    ) +
    `<div class="grid stats">${metric("Active studios", state.creators.filter((c) => c.status === "Active").length, "Directory visibility", "users")}${metric("Pending studios", state.creators.filter((c) => c.status === "Pending").length, "Awaiting review", "moderation")}${metric("Booking value", money(state.bookings.filter((b) => b.status !== "Cancelled").reduce((a, b) => a + Number(b.amount), 0)), "Not platform revenue", "finances")}${metric("Demo purchases", state.orders.length, "No payment collected", "marketplace")}</div><div class="card"><h2>Activity records</h2>${table(
      ["Creator", "Service", "Date", "Status"],
      state.bookings.map((b) => [
        esc(b.creator),
        esc(b.service),
        dateStr(b.date),
        pill(b.status),
      ]),
    )}</div>`,
};
function creatorCards() {
  return (
    state.creators
      .filter((c) => c.status === "Active" && matches(c))
      .map(
        (c) =>
          `<div class="card media-card">${cover(c.kind, c.specialty)}<div class="media-body"><h3>${esc(c.name)}</h3><p class="muted">${esc(c.location)} · ${esc(c.specialty)}</p><div class="actions">${button("Request booking", "newBooking", c.id, "small primary")}${button("View profile", "viewCreator", c.id, "small")}</div></div></div>`,
      )
      .join("") || empty("No matching creators")
  );
}
function modal(title, content) {
  $("#modal-title").textContent = title;
  $("#modal-content").innerHTML = content;
  if (!$("#modal").open) $("#modal").showModal();
}
function close() {
  if ($("#modal").open) $("#modal").close();
}
const field = (name, label, type = "text", value = "", opts = {}) =>
  `<div class="field"><label for="f-${name}">${esc(label)}</label>${type === "select" ? `<select id="f-${name}" name="${name}" ${opts.required ? "required" : ""}>${opts.options.map((v) => `<option ${v === value ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>` : type === "textarea" ? `<textarea id="f-${name}" name="${name}" ${opts.required ? "required" : ""}>${esc(value)}</textarea>` : `<input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${opts.required ? "required" : ""} ${type === "number" ? 'min="0" step="0.01"' : ""} ${type === "file" ? 'accept="image/*"' : ""}>`}</div>`;
const req = { required: true };
const options = (name, label, value, opts) =>
  field(name, label, "select", value, { options: opts, required: true });
const kinds = ["wedding", "portrait", "product", "film", "event"];
function form(title, fields, onSubmit) {
  modal(
    title,
    `<form id="record-form">${fields}<div class="actions"><button type="submit" class="primary">Save</button><button type="button" class="ghost" data-act="close">Cancel</button></div></form>`,
  );
  bindPhotoInput();
  $("#record-form").onsubmit = async (e) => {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(e.target));
    try {
      const onSaved = await onSubmit(data);
      save();
      close();
      render();
      if (typeof onSaved === "function") onSaved();
      if (!user) toast("Saved in this demo.");
    } catch (err) {
      toast(err.message || "Could not save.");
    }
  };
}
async function imageData(file) {
  if (!file || !file.size) return "";
  if (file.size > 1500000)
    throw Error("Please use an image smaller than 1.5 MB for the workspace.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Select a JPEG, PNG or WebP image.");
  await validateMedia(file);
  return await new Promise((res, rej) => {
    let r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function mutate(fn, msg = "Updated.") {
  fn();
  save();
  render();
  toast(msg);
}
function remove(arr, id) {
  if (confirm("Delete this record?"))
    mutate(
      () => (state[arr] = state[arr].filter((x) => x.id !== id)),
      "Record deleted.",
    );
}
function bookingForm(id, creatorId) {
  let b = id ? get("bookings", id) : null;
  const chosen = get("creators", creatorId);
  let names = state.creators
    .filter((c) => c.status === "Active")
    .map((c) => c.name);
  if (role === "client" && !names.length) {
    toast("No active creators are available.");
    return;
  }
  if (!names.length) names = [state.studio.name];
  form(
    b ? "Edit booking" : "Request a booking",
    `${role === "creator" ? field("client", "Client name", "text", b?.client || "", req) : options("creator", "Creator", chosen?.name || names[0], names)}${field("service", "Service", "text", b?.service || "", req)}<div class="form-grid">${field("date", "Session date", "date", b?.date || today(), req)}${field("amount", role === "creator" ? "Amount (EC$)" : "Proposed budget (EC$)", "number", b?.amount || 0, req)}</div>${role === "creator" ? options("status", "Status", b?.status || "Pending", ["Pending", "Confirmed", "Completed", "Cancelled"]) : ""}`,
    (d) => {
      let x = {
        id: b?.id || uid(),
        client: role === "creator" ? d.client : "Demo Client",
        creator: role === "creator" ? state.studio.name : d.creator,
        studioId:
          role === "creator"
            ? activeStudio
            : db.creators.find(
                (c) => c.name === d.creator && c.status === "Active",
              )?.id,
        service: d.service,
        date: d.date,
        amount: Number(d.amount),
        status: role === "creator" ? d.status : "Pending",
      };
      if (b) Object.assign(b, x);
      else state.bookings.push(x);
    },
  );
}
function downloadCSV(name, headers, rows) {
  const cell = (v) =>
    '"' +
    String(v ?? "")
      .replace(/"/g, '""')
      .replace(/^[=+@-]/, "'$&") +
    '"';
  const blob = new Blob(
    [[headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  download(name, blob);
}
function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
const acts = {
  registerStudio: () => registerStudio(),
  go: (id) => go(id),
  close: () => close(),
  newBooking: (id) => bookingForm(null, id),
  editBooking: (id) => bookingForm(id),
  cancelBooking: (id) =>
    mutate(() => (get("bookings", id).status = "Cancelled")),
  newPortfolio: () =>
    form(
      "Add portfolio work",
      field("title", "Title", "text", "", req) +
        options("kind", "Category", "portrait", kinds) +
        field("description", "Description", "textarea") +
        field("image", "Photo (large images automatically resized)", "file"),
      async (d) =>
        state.portfolio.push({
          id: uid(),
          title: d.title,
          kind: d.kind,
          description: d.description,
          published: false,
          image: await portfolioImage(d.image),
        }),
    ),
  togglePortfolio: (id) =>
    mutate(() => {
      let x = get("portfolio", id);
      x.published = !x.published;
    }),
  deletePortfolio: (id) => remove("portfolio", id),
  newProject: () =>
    form(
      "Create project",
      field("title", "Project title", "text", "", req) +
        field("client", "Client", "text", "", req) +
        field("due", "Due date", "date", today(), req) +
        options("kind", "Category", "portrait", kinds),
      (d) => state.projects.push({ id: uid(), ...d, stage: "Planning" }),
    ),
  deleteProject: (id) => remove("projects", id),
  newGallery: () =>
    form(
      "Create gallery",
      field("title", "Gallery name", "text", "", req) +
        field(
          "client",
          "Client name (use Demo Client to test sharing)",
          "text",
          "Demo Client",
          req,
        ) +
        options("kind", "Category", "portrait", kinds) +
        field("count", "Declared item count", "number", 1, req) +
        field("image", "Optional preview image (max 1.5 MB)", "file"),
      async (d) =>
        state.galleries.push({
          id: uid(),
          title: d.title,
          client: d.client,
          kind: d.kind,
          count: Math.floor(Number(d.count)),
          status: "Review",
          favorites: false,
          image: await imageData(d.image),
        }),
    ),
  viewGallery: (id) => {
    let g = get("galleries", id);
    modal(
      g.title,
      `${cover(g.kind, g.kind, g.image)}<p>${esc(g.client)} · ${g.count} declared items · ${pill(g.status)}</p><p class="muted">${g.image ? "One local preview image is available." : "No original photo files are attached to this demo collection."}</p>${g.image ? button("Download preview", "downloadGallery", id, "primary") : ""}`,
    );
  },
  downloadGallery: (id) => {
    let g = get("galleries", id);
    if (g.image) {
      let a = document.createElement("a");
      a.href = g.image;
      a.download =
        "gallery-preview." +
        (g.image.match(/^data:image\/([^;]+)/)?.[1] || "png").replace(
          "jpeg",
          "jpg",
        );
      a.click();
    }
  },
  toggleGallery: (id) =>
    mutate(() => {
      let g = get("galleries", id);
      g.status = g.status === "Ready" ? "Review" : "Ready";
    }),
  favoriteGallery: (id) =>
    mutate(() => {
      let g = get("galleries", id);
      g.favorites = !g.favorites;
    }),
  newClient: () => clientForm(),
  editClient: (id) => clientForm(id),
  newInvoice: () =>
    form(
      "Create invoice record",
      field("client", "Client", "text", "", req) +
        field("description", "Service description", "text", "", req) +
        field("amount", "Amount (EC$)", "number", 0, req) +
        field("date", "Invoice date", "date", today(), req),
      (d) =>
        state.invoices.push({
          id: uid(),
          number: "SF-" + String(state.invoices.length + 1).padStart(3, "0"),
          ...d,
          amount: Number(d.amount),
          status: "Unpaid",
        }),
    ),
  newExpense: () =>
    form(
      "Record expense",
      field("description", "Description", "text", "", req) +
        field("amount", "Amount (EC$)", "number", 0, req) +
        field("date", "Date", "date", today(), req),
      (d) => state.expenses.push({ id: uid(), ...d, amount: Number(d.amount) }),
    ),
  payInvoice: (id) =>
    mutate(
      () => (get("invoices", id).status = "Paid"),
      "Marked paid locally; no payment processed.",
    ),
  viewInvoice: (id) => {
    let i = get("invoices", id);
    let issuer =
      Object.values(db.workspaces).find((w) => w.invoices.includes(i))?.studio
        .name || state.studio.name;
    modal(
      "Invoice " + i.number,
      `<div class="card"><div class="eyebrow">${esc(issuer)}</div><h1>${money(i.amount)}</h1><p>${esc(i.description)}</p><p>Bill to: ${esc(i.client)}</p><p>Date: ${dateStr(i.date)}</p>${pill(i.status)}<p class="muted">Demo invoice · not a tax or payment document.</p></div><div class="spacer"></div>${button("Download invoice record", "downloadInvoice", id, "primary")}`,
    );
  },
  downloadInvoice: (id) => {
    let i = get("invoices", id);
    let issuer =
      Object.values(db.workspaces).find((w) => w.invoices.includes(i))?.studio
        .name || state.studio.name;
    download(
      i.number + "-demo.txt",
      new Blob(
        [
          `DEMO INVOICE RECORD — NOT A TAX DOCUMENT\n${issuer}\n${i.number}\nClient: ${i.client}\nService: ${i.description}\nAmount: ${money(i.amount)}\nDate: ${i.date}\nStatus: ${i.status}\nNo payment processed.`,
        ],
        { type: "text/plain" },
      ),
    );
  },
  exportInvoices: () =>
    downloadCSV(
      "solvaframe-demo-invoices.csv",
      ["Invoice", "Client", "Description", "Amount XCD", "Status", "Date"],
      state.invoices
        .filter((i) => role === "creator" || ownInvoice(i))
        .map((i) => [
          i.number,
          i.client,
          i.description,
          i.amount,
          i.status,
          i.date,
        ]),
    ),
  newProduct: () =>
    form(
      "New digital listing",
      field("title", "Listing title", "text", "", req) +
        field("price", "Price (EC$)", "number", 0, req) +
        options("kind", "Category", "product", kinds),
      (d) =>
        state.products.push({
          id: uid(),
          ...d,
          price: Number(d.price),
          creator: state.studio.name,
          studioId: activeStudio,
          status: "Published",
        }),
    ),
  buyProduct: (id) => {
    let p = get("products", id);
    modal(
      "Demo purchase",
      `<p>${esc(p.title)} — ${money(p.price)}</p><p class="muted">This records a simulated order only. No money or digital file is exchanged.</p>${button("Confirm demo order", "confirmBuy", id, "primary")}`,
    );
  },
  confirmBuy: (id) => {
    state.orders.push({ id: uid(), product: id, role });
    save();
    close();
    render();
    toast("Simulated order saved. No payment taken.");
  },
  newJob: () =>
    form(
      "Post creative job",
      field("title", "Job title", "text", "", req) +
        field("location", "Location", "text", "Grenada", req) +
        field("budget", "Budget (EC$)", "number", 0, req) +
        field("description", "Creative brief", "textarea", "", req),
      (d) =>
        state.jobs.push({
          id: uid(),
          ...d,
          budget: Number(d.budget),
          client: "Demo Client",
          status: "Open",
          applied: false,
        }),
    ),
  applyJob: (id) =>
    mutate(() => {
      let j = get("jobs", id);
      if (j.status === "Open" || j.applied) j.applied = !j.applied;
    }),
  closeJob: (id) =>
    mutate(() => {
      let j = get("jobs", id);
      j.status = j.status === "Open" ? "Closed" : "Open";
    }),
  newPlan: () => planForm(),
  editPlan: (id) => planForm(id),
  togglePlan: (id) =>
    mutate(() => {
      let p = get("plans", id);
      p.done = !p.done;
    }),
  generateBrief: () => {
    let b = $("#brief").value.trim();
    if (!b) {
      toast("Enter a project concept first.");
      return;
    }
    let t = $("#brief-type").value;
    let items =
      t === "Shot list"
        ? [
            "Confirm creative direction and references",
            "Capture wide establishing shots",
            "Capture medium and close-up variations",
            "Plan lighting and backup angles",
            "Check final selects and delivery requirements",
          ]
        : t === "Video storyboard"
          ? [
              "Opening establishing frame",
              "Introduce subject or product",
              "Develop story with medium shots",
              "Capture detail shots and ambient sound",
              "End with a clear closing frame",
            ]
          : [
              "Define audience and campaign objective",
              "Plan hero image or short clip",
              "Create supporting posts and captions",
              "Schedule publishing and review",
              "Measure engagement and client feedback",
            ];
    let out = `${b}\n\n${t}\n${items.map((v, i) => `${i + 1}. ${v}`).join("\n")}`;
    $("#brief-output").textContent = out;
    $("#brief-actions").innerHTML = button(
      "Save to creative planning",
      "saveBrief",
      "",
      "primary",
    );
  },
  saveBrief: () => {
    let notes = $("#brief-output").textContent;
    state.plans.push({
      id: uid(),
      title: $("#brief-type").value,
      notes,
      done: false,
    });
    save();
    go("planning");
    toast("Planning template saved.");
  },
  viewCreator: (id) => {
    let c = get("creators", id);
    modal(
      c.name,
      cover(c.kind, c.specialty) +
        `<p>${esc(c.location)} · ${esc(c.specialty)}</p><p class="muted">Illustrative demo profile. Availability and pricing must be confirmed.</p>${button("Request booking", "newBooking", id, "primary")}`,
    );
  },
  newCreator: () =>
    form(
      "Add demo creator",
      field("name", "Studio name", "text", "", req) +
        field("location", "Location", "text", "Grenada", req) +
        field("specialty", "Specialty", "text", "", req) +
        options("kind", "Category", "portrait", kinds),
      (d) => {
        if (
          db.creators.some(
            (c) => c.name.toLowerCase() === d.name.trim().toLowerCase(),
          )
        )
          throw Error("Choose a unique studio name.");
        let c = { id: uid(), ...d, name: d.name.trim(), status: "Pending" };
        db.creators.push(c);
        db.workspaces[c.id] = makeWorkspace(c);
      },
    ),
  toggleCreator: (id) =>
    mutate(() => {
      let c = get("creators", id);
      c.status = c.status === "Active" ? "Suspended" : "Active";
    }),
  moderateProduct: (id) =>
    mutate(() => {
      let p = get("products", id);
      p.status = p.status === "Published" ? "Hidden" : "Published";
    }),
  exportReport: () =>
    downloadCSV(
      "solvaframe-demo-activity.csv",
      ["Creator", "Service", "Date", "Status", "Amount XCD"],
      state.bookings.map((b) => [
        b.creator,
        b.service,
        b.date,
        b.status,
        b.amount,
      ]),
    ),
};
function clientForm(id) {
  let c = id ? get("clients", id) : null;
  form(
    c ? "Edit client" : "Add client",
    field("name", "Name", "text", c?.name || "", req) +
      field("email", "Email", "email", c?.email || "") +
      field("phone", "Phone", "tel", c?.phone || "") +
      field("notes", "Notes", "textarea", c?.notes || ""),
    (d) => {
      if (user) {
        d.name = d.name.trim();
        if (
          !d.name ||
          state.clients.some((o) => o !== c && matchName(o.name, d.name))
        )
          throw Error("Choose a unique client name.");
        if (c?.portal && (c.name !== d.name || c.email !== d.email))
          throw Error(
            "Revoke this portal before changing the client name or email.",
          );
      }
      if (c) Object.assign(c, d);
      else state.clients.push({ id: uid(), ...d });
    },
  );
}
function planForm(id) {
  let p = id ? get("plans", id) : null;
  form(
    p ? "Edit plan" : "New plan",
    field("title", "Title", "text", p?.title || "", req) +
      field("notes", "Notes / shot list", "textarea", p?.notes || "", req),
    (d) => {
      if (p) Object.assign(p, d);
      else state.plans.push({ id: uid(), ...d, done: false });
    },
  );
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-nav],[data-act]");
  if (!b) return;
  if (b.dataset.nav) go(b.dataset.nav);
  else if (acts[b.dataset.act]) acts[b.dataset.act](b.dataset.id);
});
document.addEventListener("change", (e) => {
  if (!user && e.target.id === "studio-switch") {
    studioSwitch(e.target.value);
    return;
  }
  if (!user && e.target.id === "role") {
    role = e.target.value;
    go("overview");
  }
  if (e.target.id === "filter") {
    filter = e.target.value;
    render();
  }
  if (e.target.dataset.stage)
    mutate(
      () => (get("projects", e.target.dataset.stage).stage = e.target.value),
    );
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    let pos = e.target.selectionStart;
    render();
    $("#search")?.focus();
    $("#search")?.setSelectionRange(pos, pos);
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "settings-form") {
    e.preventDefault();
    let d = Object.fromEntries(new FormData(e.target));
    let old = state.studio.name;
    d.name = d.name.trim();
    if (
      !d.name ||
      db.creators.some(
        (c) =>
          c.id !== activeStudio &&
          c.name.toLowerCase() === d.name.toLowerCase(),
      )
    ) {
      toast("Choose a unique studio name.");
      return;
    }
    Object.assign(state.studio, d);
    let c = get("creators", activeStudio);
    if (c)
      Object.assign(c, {
        name: d.name,
        location: d.location,
        specialty: d.specialty,
      });
    state.bookings.forEach((b) => {
      if (b.studioId === activeStudio) b.creator = d.name;
    });
    state.products.forEach((p) => {
      if (p.studioId === activeStudio) p.creator = d.name;
    });
    save();
    render();
    toast("Studio profile saved.");
  }
});
$("#close-modal").onclick = close;
$("#menu").onclick = () => $("#sidebar").classList.toggle("open");
$("#alerts").onclick = () =>
  modal(
    "Workspace updates",
    `<p>Welcome to SolvaFrame v0.5.0.</p><p class="muted">This is a local multi-studio preview. The role selector and workspace selector are demonstrations, not authentication. Do not enter real customer records. No live services are connected.</p>`,
  );
$("#reset").onclick = () => {
  if (confirm("Reset all local demo changes?")) {
    db = initial();
    activeStudio = "s1";
    save();
    go("overview");
    toast("Demo reset.");
  }
};

// v0.5.0 studio operations — demonstration only
for (const w of Object.values(db.workspaces)) {
  w.documents ??= [];
  w.invoices ??= [];
}
privateKeys.push("documents");
Object.defineProperty(state, "documents", {
  get: () =>
    role === "creator"
      ? (db.workspaces[activeStudio].documents ??= [])
      : Object.values(db.workspaces).flatMap((w) => w.documents || []),
});
navs.creator.splice(3, 0, ["calendar", "Calendar"]);
navs.creator.splice(navs.creator.findIndex((n) => n[0] === "finances") + 1, 0, [
  "documents",
  "Documents",
]);
navs.client.splice(navs.client.findIndex((n) => n[0] === "finances") + 1, 0, [
  "documents",
  "My documents",
]);
icons.calendar = icons.bookings;
icons.documents = icons.planning;
let calMonth = today().slice(0, 7),
  calDay = today();
const visibleBookings = () =>
  state.bookings.filter((b) =>
    role === "creator" ? ownerBooking(b) : b.client === "Demo Client",
  );
function calendarDate(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
views.calendar = () => {
  let [y, m] = calMonth.split("-").map(Number);
  m--;
  let first = new Date(y, m, 1).getDay(),
    last = new Date(y, m + 1, 0).getDate(),
    items = visibleBookings().filter((b) => b.status !== "Cancelled");
  let cells = Array.from(
    { length: first },
    () => '<div class="cal-blank"></div>',
  );
  for (let d = 1; d <= last; d++) {
    let date = calendarDate(y, m, d),
      bs = items.filter((b) => b.date === date);
    cells.push(
      `<button class="cal-cell ${date === calDay ? "selected" : ""}" data-act="calendarDay" data-id="${date}"><strong>${d}</strong>${bs
        .slice(0, 2)
        .map(
          (b) =>
            `<span class="cal-event">${esc(b.start || "")}${b.start ? " · " : ""}${esc(b.service)}</span>`,
        )
        .join(
          "",
        )}${bs.length > 2 ? `<small>+${bs.length - 2} more</small>` : ""}</button>`,
    );
  }
  let day = items
    .filter((b) => b.date === calDay)
    .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  return (
    heading(
      "Booking calendar",
      "Plan sessions and avoid overlapping confirmed bookings.",
      button("＋ New booking", "calendarNew", "", "primary"),
    ) +
    `<div class="card"><div class="section-head"><h2>${new Date(y, m, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2><div class="actions">${button("←", "calPrev")}${button("Today", "calToday")}${button("→", "calNext")}</div></div><div class="cal-grid">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => `<div class="cal-label">${d}</div>`).join("")}${cells.join("")}</div></div><div class="spacer"></div><div class="card"><div class="section-head"><h2>${dateStr(calDay)}</h2>${button("Add session", "calendarNew")}</div>${table(
      ["Time", "Service", "Client", "Status", "Action"],
      day.map((b) => [
        esc(b.start ? b.start + "–" + b.end : "Unscheduled"),
        esc(b.service),
        esc(b.client),
        pill(b.status),
        button("Edit", "editBooking", b.id, "small"),
      ]),
    )}</div>`
  );
};
function shiftCal(n) {
  let [y, m] = calMonth.split("-").map(Number),
    d = new Date(y, m - 1 + n, 1);
  calMonth = calendarDate(d.getFullYear(), d.getMonth(), 1).slice(0, 7);
  calDay = calMonth + "-01";
  render();
}
Object.assign(acts, {
  calPrev: () => shiftCal(-1),
  calNext: () => shiftCal(1),
  calToday: () => {
    calDay = today();
    calMonth = calDay.slice(0, 7);
    render();
  },
  calendarDay: (id) => {
    calDay = id;
    render();
  },
  calendarNew: () => bookingForm(null, null, calDay),
});
bookingForm = function (id, creatorId, selectedDate) {
  let b = id ? get("bookings", id) : null;
  if (b && !(role === "creator" && ownerBooking(b))) return;
  let creators = state.creators.filter((c) => c.status === "Active"),
    names = creators.map((c) => c.name);
  if (role === "client" && !names.length)
    return toast("No active creators available.");
  let chosen = creators.find((c) => c.id === creatorId);
  form(
    b ? "Edit booking" : "Request a booking",
    (role === "creator"
      ? field("client", "Client name", "text", b?.client || "", req)
      : options("creator", "Creator", chosen?.name || names[0], names)) +
      field("service", "Service", "text", b?.service || "", req) +
      `<div class="form-grid">${field("date", "Session date", "date", b?.date || selectedDate || today(), req)}${field("amount", "Amount / budget (EC$)", "number", b?.amount || 0, req)}${field("start", "Start time (studio local)", "time", b?.start || "09:00", req)}${field("end", "End time (studio local)", "time", b?.end || "10:00", req)}</div>` +
      (role === "creator"
        ? options("status", "Status", b?.status || "Pending", [
            "Pending",
            "Confirmed",
            "Completed",
            "Cancelled",
          ])
        : "") +
      ((b?.invitation || b?.quoteRequired)
        ? field(
            "depositAgreement",
            "Agreed deposit terms (required before confirmation)",
            "textarea",
            b.depositAgreement || "",
          ) +
          '<label class="agreement"><input type="checkbox" name="agreed"> The client and I agreed on this quote and these deposit terms.</label>'
        : "") +
      (user
        ? options(
            "automation",
            "On confirmation or completion",
            "Draft invoice and contract",
            [
              "Draft invoice and contract",
              "Issue invoice and draft contract",
              "Skip",
            ],
          ) +
          '<p class="muted">Changing a session voids its linked drafts. Review issued documents first. Reminders use Grenada time.</p>'
        : ""),
    (d) => {
      if (d.end <= d.start) throw Error("End time must be after start time.");
      let studioId =
          role === "creator"
            ? activeStudio
            : creators.find((c) => c.name === d.creator)?.id,
        status = role === "creator" ? d.status : "Pending";
      if (!studioId) throw Error("Select an active creator.");
      if (
        status === "Confirmed" &&
        state.bookings.some(
          (z) =>
            z.id !== b?.id &&
            z.studioId === studioId &&
            z.date === d.date &&
            z.status === "Confirmed" &&
            (!z.start || !z.end || (d.start < z.end && d.end > z.start)),
        )
      )
        throw Error(
          "Overlaps a confirmed session or an older untimed booking. Reschedule before confirming.",
        );
      let x = {
        id: b?.id || uid(),
        client: role === "creator" ? d.client : "Demo Client",
        creator: role === "creator" ? state.studio.name : d.creator,
        studioId,
        service: d.service,
        date: d.date,
        amount: Number(d.amount),
        start: d.start,
        end: d.end,
        status,
      };
      if (
        b?.source === "portfolio" &&
        ["Cancelled", "Completed"].includes(b.status) &&
        b.status !== x.status
      )
        throw Error("Create a new booking for a closed request.");
      if (b?.source === "portfolio" && x.service.length > 150)
        throw Error("Use a shorter service name.");
      if (b?.source === "portfolio" && b.client !== x.client)
        throw Error("Create a separate booking for a different client.");
      if (b?.source === "portfolio" && x.status === "Confirmed" && !x.amount)
        throw Error("Set the agreed session price before confirming.");
      if ((b?.invitation || b?.quoteRequired)) {
        x.depositAgreement = d.depositAgreement.trim();
        if (b.quoteRequired && !b.quoteId && ["Confirmed","Completed"].includes(status))
          throw Error("Prepare a quotation in Booking inbox and get client approval first.");
        if (b.quoteId) {
          if (["date","start","end","service","amount","depositAgreement"].some(k => b[k] !== x[k]))
            throw Error("Revise pricing and terms in Booking inbox. Use a new request for a different session.");
          if (["Confirmed","Completed"].includes(status)) {
            const invoice = bookingInvoice(b);
            if (!invoice || b.acceptedQuote !== b.quoteId || invoice.quoteId !== b.quoteId ||
                cents(collected(invoice)) < cents(b.depositDue))
              throw Error("Check client acceptance, issue the invoice and record the required deposit in Booking inbox first.");
          }
          Object.assign(x,{quoteId:b.quoteId,depositDue:b.depositDue});
        }
        if (["Confirmed", "Completed"].includes(status)) {
          if (
            !Number.isFinite(x.amount) ||
            x.amount <= 0 ||
            !x.depositAgreement ||
            !d.agreed
          )
            throw Error("Confirm the agreed quote and deposit terms first.");
          x.agreedAt = new Date().toISOString();
        }
      }
      bookingUpdate(b, x, d.automation);
      if (b) Object.assign(b, x);
      else state.bookings.push(x);
      if (b?.source === "portfolio") return () => publishBookingStatus(b);
    },
  );
};
// Editable line items, totals in integer cents, document snapshots.
function docList() {
  return role === "creator"
    ? state.documents
    : state.documents.filter(
        (d) => d.client === "Demo Client" && d.status !== "Draft",
      );
}
function docGet(id) {
  return docList().find((d) => d.id === id);
}
function docTotal(items) {
  return items.reduce((n, i) => n + Math.round(i.qty * i.unit * 100), 0) / 100;
}
function parseLines(s) {
  let rows = s
    .trim()
    .split(/\n/)
    .filter((x) => x.trim())
    .map((l) => {
      let a = l.split("|").map((v) => v.trim());
      if (a.length !== 3 || !a[0] || !a[1] || !a[2])
        throw Error("Use description | quantity | unit price on each line.");
      let qty = Number(a[1]),
        unit = Number(a[2]);
      if (
        !Number.isFinite(qty) ||
        !Number.isFinite(unit) ||
        qty <= 0 ||
        unit < 0 ||
        qty > 10000 ||
        unit > 1000000
      )
        throw Error("Enter valid positive quantities and nonnegative prices.");
      return { description: a[0], qty, unit };
    });
  if (!rows.length || rows.length > 50) throw Error("Enter 1–50 line items.");
  return rows;
}
function makeDoc(type, d, items) {
  let id = uid();
  return {
    id,
    type,
    number: `${type === "Quote" ? "QT" : type === "Invoice" ? "INV" : "CT"}-${id.toUpperCase()}`,
    issuer: state.studio.name,
    client: d.client,
    date: d.date,
    due: d.due || "",
    items,
    amount: docTotal(items),
    notes: d.notes || "",
    status: "Draft",
  };
}
function editDoc(type, id) {
  if (role !== "creator") return;
  let x = id ? docGet(id) : null;
  if (x && x.status !== "Draft") return toast("Only drafts may be edited.");
  type = x?.type || type;
  let contract = type === "Contract";
  form(
    `${x ? "Edit" : "New"} ${type.toLowerCase()} draft`,
    field("client", "Client name", "text", x?.client || "", req) +
      `<div class="form-grid">${field("date", "Issue date", "date", x?.date || today(), req)}${field("due", type === "Quote" ? "Valid until" : contract ? "Session date" : "Due date", "date", x?.due || today(), req)}</div>` +
      field(
        "lines",
        "Line items: description | quantity | unit price (EC$), one per line",
        "textarea",
        x?.items
          .map((i) => `${i.description} | ${i.qty} | ${i.unit}`)
          .join("\n") || "Photography session | 1 | 350",
        req,
      ) +
      field(
        "notes",
        contract
          ? "Draft agreement terms (review before signing)"
          : "Notes / terms",
        "textarea",
        x?.notes ||
          (contract
            ? "Scope and deliverables: \nPayment and cancellation: \nUsage rights and delivery schedule: \nChanges and approval: "
            : ""),
        contract ? req : {},
      ),
    (d) => {
      if (d.due < d.date)
        throw Error("Due / session date cannot precede issue date.");
      let items = parseLines(d.lines);
      if (!d.client.trim()) throw Error("Client name is required.");
      let next = makeDoc(type, d, items);
      if (x?.bookingId && !matchName(x.client, d.client))
        throw Error("The client must match the booking.");
      if (x)
        Object.assign(x, next, {
          id: x.id,
          number: x.number,
          issuer: x.issuer,
        });
      else state.documents.push(next);
    },
  );
}
views.documents = () => {
  let ds = docList().filter(matches);
  return (
    heading(
      role === "creator" ? "Studio documents" : "My documents",
      "Prepare quotations, invoices and contracts. Record payments and download receipts.",
      role === "creator"
        ? button("＋ Quotation", "newQuote", "", "primary") +
            button("＋ Invoice", "newDocInvoice") +
            button("＋ Contract", "newContract")
        : "",
    ) +
    `<div class="grid stats">${metric("Quotations", ds.filter((d) => d.type === "Quote").length, "Prepared quotes", "documents")}${metric("Invoices", ds.filter((d) => d.type === "Invoice").length, "Itemised invoices", "finances")}${metric("Contracts", ds.filter((d) => d.type === "Contract").length, "Agreements", "documents")}${metric("Receipts", ds.filter((d) => d.type === "Invoice" && d.status === "Paid").length, "Recorded payments only", "finances")}</div>${filters()}<div class="card">${table(
      ["Reference", "Type", "Client", "Total", "Status", "Actions"],
      ds.map((d) => [
        esc(d.number),
        esc(d.type),
        esc(d.client),
        money(d.amount),
        pill(d.status) + (d.response ? " · " + esc(d.response) : ""),
        button("View", "docView", d.id, "small") +
          (role === "creator" && d.status === "Draft"
            ? button("Edit", "docEdit", d.id, "small")
            : ""),
      ]),
    )}</div>`
  );
};
function documentBody(d, receipt = false) {
  return `<div class="doc-paper"><div class="doc-meta">${esc(d.issuer)} · XCD</div><h1>${receipt ? "Receipt" : d.type === "Quote" ? "Quotation" : esc(d.type)} ${esc(d.number)}</h1>${user || location.hash.startsWith("#portal=") ? "" : "<p><strong>DEMONSTRATION</strong></p>"}<p>Bill to: ${esc(d.client)}<br>Issue: ${esc(d.date)}<br>${d.due ? "Due / valid until / session: " + esc(d.due) : ""}</p>${table(
    ["Description", "Qty", "Unit price", "Total"],
    d.items.map((i) => [
      esc(i.description),
      esc(i.qty),
      money(i.unit),
      money(Math.round(i.qty * i.unit * 100) / 100),
    ]),
  )}<h2>Total ${money(d.amount)}</h2>${paymentSummary(d)}<p>Status: ${esc(d.status)}</p>${receipt ? `<p>Payment recorded: ${esc(d.paidDate || "")} · ${esc(d.paymentMethod || "")} · ${esc(d.paymentRef || "")}</p><p>The studio recorded this payment outside SolvaFrame.</p>` : ""}<p style="white-space:pre-wrap">${esc(d.notes)}</p>${d.type === "Contract" ? (d.status === "Signed" ? "<p>Signature recorded for " + esc(d.signedBy) + " on " + esc(d.signedOn) + ".</p>" : "<p>Signature __________________________ &nbsp; Date ______________</p><p>Review the terms before signing.</p>") : ""}</div>`;
}
function exportDoc(id, receipt = false) {
  let d = docGet(id);
  if (!d || (receipt && (d.type !== "Invoice" || d.status !== "Paid"))) return;
  printDocument(d, receipt);
}
function printDocument(d, receipt) {
  let html =
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    esc(d.number) +
    '</title><style>body{font:15px system-ui;color:#202020;margin:40px;max-width:900px}h1,h2{color:#8b0f18}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:10px;border-bottom:1px solid #ccc}.doc-meta{color:#5b2e1d;font-weight:bold}@media print{button{display:none}}</style></head><body><button onclick="window.print()">Print / Save as PDF</button>' +
    documentBody(d, receipt) +
    "</body></html>";
  download(
    d.number + (receipt ? "-receipt" : "") + ".html",
    new Blob([html], { type: "text/html;charset=utf-8" }),
  );
}
function viewDoc(id) {
  let d = docGet(id);
  if (!d) return;
  let actions = button(
    "Download printable document",
    "docExport",
    id,
    "primary",
  );
  if (role === "creator") {
    if (d.status === "Draft" && d.type !== "Contract")
      actions += button(
        user ? "Issue document" : "Issue demo document",
        "docIssue",
        id,
      );
    if (user && d.status === "Draft")
      actions += button("Edit draft", "docEdit", id);
    if (user && d.type === "Contract" && d.status === "Draft")
      actions += button("Issue contract", "contractIssue", id);
    if (user && d.type === "Contract" && d.status === "Issued")
      actions += button("Record signature", "contractSigned", id);
    if (user && ["Draft", "Issued"].includes(d.status))
      if (!d.payments?.length)
        actions += button("Void", "docVoid", id, "danger");
    if (user && d.type === "Invoice" && d.status === "Issued")
      actions += button("Email reminder", "remindBill", id);
    if (d.type === "Quote" && d.status === "Issued" && d.response !== "Decline")
      actions += button("Convert to invoice", "docConvert", id);
    if (d.type === "Invoice" && d.status === "Issued")
      actions += button("Record deposit or payment", "docPay", id);
  }
  if (d.type === "Invoice" && d.status === "Paid")
    actions += button("Download receipt", "docReceipt", id);
  modal(d.type, documentBody(d) + `<div class="actions">${actions}</div>`);
}
Object.assign(acts, {
  newQuote: () => editDoc("Quote"),
  newDocInvoice: () => editDoc("Invoice"),
  newContract: () => editDoc("Contract"),
  docEdit: (id) => editDoc("", id),
  docView: viewDoc,
  docExport: (id) => exportDoc(id),
  docReceipt: (id) => exportDoc(id, true),
  docIssue: (id) => {
    let d = docGet(id);
    if (
      role !== "creator" ||
      !d ||
      d.status !== "Draft" ||
      d.type === "Contract"
    )
      return;
    d.status = "Issued";
    if (d.type === "Invoice")
      state.invoices.push({
        id: d.id,
        number: d.number,
        client: d.client,
        description: d.items.map((i) => i.description).join("; "),
        amount: d.amount,
        date: d.date,
        status: "Unpaid",
      });
    save();
    render();
    viewDoc(id);
  },
  docConvert: (id) => {
    let d = docGet(id);
    if (
      role !== "creator" ||
      d?.type !== "Quote" ||
      d.response === "Decline" ||
      d.status !== "Issued"
    )
      return;
    let x = makeDoc(
      "Invoice",
      { client: d.client, date: today(), due: today(), notes: d.notes },
      structuredClone(d.items),
    );
    state.documents.push(x);
    d.status = "Converted";
    save();
    render();
    viewDoc(x.id);
  },
  docPay: (id) => {
    let d = docGet(id);
    if (role !== "creator" || d?.type !== "Invoice" || d.status !== "Issued")
      return;
    form(
      "Record full payment",
      field("paidDate", "Payment date", "date", today(), req) +
        options("paymentMethod", "Method", "Bank transfer", [
          "Bank transfer",
          "Cash",
          "Card",
          "Other",
        ]) +
        field("paymentRef", "Payment reference", "text", ""),
      (v) => {
        let i = state.invoices.find((i) => i.id === id);
        if (!i) throw Error("Invoice record not found.");
        Object.assign(d, v, { status: "Paid" });
        i.status = "Paid";
      },
    );
  },
});
const legacyPay = acts.payInvoice,
  legacyView = acts.viewInvoice;
acts.payInvoice = (id) => {
  if (role !== "creator") return;
  let d = docGet(id);
  if (d?.type === "Invoice") acts.docPay(id);
  else legacyPay(id);
};
acts.viewInvoice = (id) => {
  let d = docGet(id);
  if (d?.type === "Invoice") viewDoc(id);
  else legacyView(id);
};
acts.newInvoice = () => editDoc("Invoice");

// v0.5.0 — local gallery delivery. No real authentication or privacy guarantees.
const galleryAccess = (g) =>
  !!g &&
  (role === "creator" ||
    (role === "client" &&
      g.client === "Demo Client" &&
      ["Review", "Ready"].includes(g.status) &&
      g.shared));
const galleryGet = (id) =>
  state.galleries.find((g) => g.id === id && galleryAccess(g));
const galleryMedia = (g) => (g.media ??= []);
for (const w of Object.values(db.workspaces))
  for (const g of w.galleries) {
    g.media ??= [];
    g.shared ??= g.status === "Ready";
    g.approval ??= "Pending";
    g.notes ??= "";
  }
let mediaDbPromise;
function mediaDB() {
  return (mediaDbPromise ??= new Promise((resolve, reject) => {
    const r = indexedDB.open("solvaframe-media-v040", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
}
async function mediaStore(mode, fn) {
  const d = await mediaDB();
  return new Promise((resolve, reject) => {
    const tx = d.transaction("files", mode),
      store = tx.objectStore("files");
    let req = fn(store);
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
const mediaRead = (id) =>
  user
    ? api(files + "/" + encodeURIComponent(id) + "/view", "GET", null, {}, true)
    : mediaStore("readonly", (s) => s.get(id));
const mediaWrite = (id, file) =>
  user ? upload(id, file) : mediaStore("readwrite", (s) => s.put(file, id));
const mediaRemove = (id) =>
  user
    ? api(files + "/" + encodeURIComponent(id), "DELETE").catch((e) => {
        if (e.code !== 404) throw e;
      })
    : mediaStore("readwrite", (s) => s.delete(id));
const typesOk = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
];
let previewUrls = [];
function clearPreviews() {
  mediaObserver?.disconnect();
  previewUrls.forEach((u) => URL.revokeObjectURL(u));
  previewUrls = [];
}
$("#modal").addEventListener("close", () => {
  clearPreviews();
  if (!$("#modal").open) $("#modal-content").replaceChildren();
});
function proofImage(blob, label) {
  return new Promise((resolve, reject) => {
    let img = new Image(),
      url = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        let scale = Math.min(1, 1400 / Math.max(img.width, img.height)),
          c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        let ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        ctx.save();
        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate(-Math.PI / 7);
        ctx.font = `bold ${Math.max(13, Math.min(c.width, c.height) * 0.065)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(0,0,0,.6)";
        ctx.lineWidth = 3;
        ctx.fillStyle = "rgba(255,255,255,.8)";
        for (
          let y = -c.height / 2;
          y < c.height / 2;
          y += Math.max(45, c.height / 4)
        ) {
          ctx.strokeText(label, 0, y);
          ctx.fillText(label, 0, y);
        }
        ctx.restore();
        c.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Proof creation failed"))),
          "image/jpeg",
          0.85,
        );
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Error("Image could not be decoded"));
    };
    img.src = url;
  });
}
function galleryForm(id) {
  if (role !== "creator") return;
  let g = id ? galleryGet(id) : null;
  const fields =
    field("title", "Gallery name", "text", g?.title || "", req) +
    field(
      "client",
      "Client name",
      "text",
      g?.client || (user ? "" : "Demo Client"),
      req,
    ) +
    (user
      ? field(
          "deliveryEmail",
          "Client email (optional)",
          "email",
          g?.deliveryEmail || "",
        )
      : "") +
    options("kind", "Category", g?.kind || "portrait", kinds) +
    field("notes", "Delivery instructions", "textarea", g?.notes || "");
  if (user && !g) return newCloudGallery(fields);
  form(g ? "Edit gallery" : "Create gallery", fields, (d) => {
    if (!d.title.trim() || !d.client.trim())
      throw Error("Enter a title and client.");
    if (g) {
      if (hasLinks(g) && g.client !== d.client)
        throw Error("Revoke the link before changing the client.");
      if (g.client !== d.client)
        Object.assign(g, {
          shared: false,
          status: "Review",
          approval: "Pending",
        });
      Object.assign(g, d);
    } else
      state.galleries.push({
        id: uid(),
        ...d,
        count: 0,
        status: "Review",
        shared: false,
        approval: "Pending",
        media: [],
      });
  });
}
views.galleries = () => {
  let gs = state.galleries.filter((g) => galleryAccess(g) && matches(g));
  return (
    heading(
      role === "creator" ? "Client galleries" : "My galleries",
      "Organize photos and videos by client.",
      role === "creator"
        ? button("＋ Create gallery", "newGallery", "", "primary")
        : "",
    ) +
    `<div class="notice">${user ? "Create view-only, download and paid links together when you create a gallery." : "Local demo only · media is stored in this browser, not in the cloud. Role switching is not authentication. Do not upload confidential media. Watermarked proofs are not DRM."}</div><div class="grid stats">${metric("Collections", gs.length, "Accessible galleries", "galleries")}${metric(
      "Media files",
      gs.reduce((n, g) => n + galleryMedia(g).length, 0),
      "Attached files",
      "portfolio",
    )}${metric("Awaiting review", gs.filter((g) => g.shared && g.approval === "Pending").length, "Client feedback", "clients")}${metric("Approved", gs.filter((g) => g.approval === "Approved").length, "Local approvals", "projects")}</div>${filters()}<div class="grid three">${gs.map((g) => `<div class="card media-card">${(g.coverId || !g.image) && g.media?.some(m=>m.type.startsWith("image/")) ? `<div class="cover" data-gallery-cover="${esc(g.id)}">Loading preview…</div>` : cover(g.kind, g.kind, g.image)}<div class="media-body"><h3>${esc(g.title)}</h3><p class="muted">${esc(g.client)} · ${galleryMedia(g).length} attached files</p>${pill(g.status)} ${pill(g.approval || "Pending")}<p class="subtle">${hasLinks(g) ? linksOf(g).length + (linksOf(g).length === 1 ? " link" : " links") : g.shared ? "Shared with demo client" : "Not shared"}</p><div class="actions">${button("Open gallery", "viewGallery", g.id, "small primary")}${role === "creator" ? button(hasLinks(g) ? "Manage links" : "Share link", "linkPanel", g.id, "small") + button("Customize display", "galleryDisplay", g.id, "small") + button("Edit", "editGallery", g.id, "small") : ""}</div></div></div>`).join("") || empty("No galleries available")}</div>`
  );
};
function galleryView(id) {
  const g = galleryGet(id);
  if (!g) return;
  clearPreviews();
  let items = galleryMedia(g);
  modal(
    g.title,
    `<div class="section-head"><div>${pill(g.status)} ${pill(g.approval || "Pending")}<p class="muted">${esc(g.client)} · ${items.length} files · ${items.filter((m) => m.favorite).length} favourites</p></div></div><p>${esc(g.notes || "No delivery notes yet.")}</p>${g.feedback ? `<div class="notice">Client feedback: ${esc(g.feedback)}</div>` : ""}<div class="actions">${role === "creator" ? button("Upload media", "uploadMedia", id, "primary") + button("Cover & groups","organizeGallery",id) + button("Customize display", "galleryDisplay", id) + button(hasLinks(g) ? "Manage links" : "Share link", "linkPanel", id) + (user ? "" : button(g.shared ? "Unshare" : "Share for review", "shareGallery", id)) + button("Release files", "releaseGallery", id) + button("Delete gallery", "deleteGallery", id, "danger") : button("Approve gallery", "approveGallery", id, "primary") + button("Request changes", "requestChanges", id)}</div><div class="spacer"></div>${items.length ? `<div class="grid two">${items.map((m) => `<div class="card"><div class="media-proof" id="media-${esc(m.id)}">Loading preview…</div><p><strong>${esc(m.name)}</strong><br><small>${esc(m.type)} · ${esc(m.quality||"Original")} · ${(m.size / 1048576).toFixed(2)} MB</small></p><div class="actions">${role === "client" ? button(m.favorite ? "♥ Selected" : "♡ Select favourite", "favoriteMedia", id + "|" + m.id, "small") : ""}${role === "creator" ? button("Remove", "removeMedia", id + "|" + m.id, "small danger") : ""}</div></div>`).join("")}</div>` : empty("No actual media attached. Upload a JPG, PNG, WebP, MP4 or WebM to test.")}`,
  );
  const jobs=[];
  for(const m of items){
    const box=document.getElementById("media-"+m.id);
    if(m.type.startsWith("image/")){
      jobs.push([box,{m,proof:role==="client"&&g.status!=="Ready"}]);
    }else if(m.parts)box.textContent="Large video · Download to view";
    else {
      const button=document.createElement("button");
      button.textContent="Load video";
      button.onclick=()=>renderMedia(g,m);
      box.replaceChildren(button);
    }
  }
  studioCollection(g,items);
  mediaObserver=autoPhotos($("#modal-content"),jobs);
}
async function renderMedia(g, m) {
  let box = document.getElementById("media-" + m.id);
  try {
    let file = await readOriginalPart(m, m.id);
    if (!file) throw Error("File unavailable");
    let proof = role === "client" && g.status !== "Ready";
    let blob =
      proof && m.type.startsWith("image/")
        ? await proofImage(file, "SOLVAFRAME • PROOF")
        : file;
    if (!box?.isConnected) return;
    let url = URL.createObjectURL(blob);
    previewUrls.push(url);
    box.innerHTML = m.type.startsWith("video/")
      ? `<video controls preload="metadata" src="${url}"></video>${proof ? '<span class="proof-mark">SOLVAFRAME • PROOF</span>' : ""}`
      : `<img src="${url}" alt="${esc(m.name)}">`;
  } catch (e) {
    if (box?.isConnected) box.textContent = e.message || "Preview unavailable";
  }
}
function mediaPair(s) {
  let [gid, mid] = s.split("|"),
    g = galleryGet(gid),
    m = g && galleryMedia(g).find((x) => x.id === mid);
  return [g, m];
}
Object.assign(acts, {
  linkPanel: (id) => sharePanel(id),
  newGallery: () => galleryForm(),
  editGallery: galleryForm,
  viewGallery: galleryView,
  uploadMedia: (id) => {
    const g = galleryGet(id);
    if (role === "creator" && g) batchDialog(g);
  },
  shareGallery: (id) => {
    let g = galleryGet(id);
    if (role !== "creator" || !g) return;
    if (!g.shared && !galleryMedia(g).length)
      return toast("Attach media before sharing.");
    g.shared = !g.shared;
    if (!g.shared) g.status = "Review";
    save();
    render();
    galleryView(id);
  },
  releaseGallery: (id) => {
    let g = galleryGet(id);
    if (role !== "creator" || !g) return;
    if (!g.media.length || !g.shared || g.approval !== "Approved")
      return toast("Share the gallery and obtain client approval first.");
    g.status = "Ready";
    save();
    render();
    galleryView(id);
  },
  approveGallery: (id) => {
    let g = galleryGet(id);
    if (role !== "client" || !g || !g.media.length) return;
    g.approval = "Approved";
    g.feedback = "";
    save();
    render();
    galleryView(id);
  },
  requestChanges: (id) => {
    let g = galleryGet(id);
    if (role !== "client" || !g) return;
    form(
      "Request revisions",
      field("feedback", "What should the studio change?", "textarea", "", req),
      (d) => {
        g.approval = "Changes requested";
        g.status = "Review";
        g.feedback = d.feedback;
      },
    );
  },
  favoriteMedia: (s) => {
    let [g, m] = mediaPair(s);
    if (role !== "client" || !m) return;
    m.favorite = !m.favorite;
    save();
    galleryView(g.id);
  },
  originalMedia: async (s) => {
    let [g, m] = mediaPair(s);
    if (!m || !(role === "creator" || g.status === "Ready"))
      return toast("Originals have not been released.");
    try {
      await downloadOriginal(m);
    } catch (e) {
      toast(e.message);
    }
  },
  removeMedia: async (s) => {
    let [g, m] = mediaPair(s);
    if (hasLinks(g))
      return toast("Revoke the link before removing shared files.");
    if (role !== "creator" || !m || !confirm("Delete this file permanently?"))
      return;
    try {
      await removeOriginal(m);
      g.media = g.media.filter((x) => x !== m);
      if(g.coverId===m.id)g.coverId="";
      g.count = g.media.length;
      g.status = "Review";
      g.approval = "Pending";
      save();
      render();
      galleryView(g.id);
    } catch (e) {
      toast("Could not remove media.");
    }
  },
  deleteGallery: async (id) => {
    let g = galleryGet(id);
    if (hasLinks(g))
      return toast("Revoke the link before deleting this gallery.");
    if (
      role !== "creator" ||
      !g ||
      !confirm("Delete this gallery and its attached files?")
    )
      return;
    try {
      for (let m of g.media) await removeOriginal(m);
      state.galleries = state.galleries.filter((x) => x !== g);
      save();
      close();
      render();
    } catch (e) {
      toast("Could not delete gallery.");
    }
  },
});
// Prevent legacy handlers from bypassing the new gallery workflow.
for (const n of ["downloadGallery", "toggleGallery", "favoriteGallery"])
  acts[n] = () => toast("Use the gallery delivery controls.");

// v0.5.0 — local creative marketplace, proposals and collaborations.
for (const k of ["cart", "collaborations"]) db[k] ??= [];
for (const p of state.products) {
  p.category ??= p.kind === "film" ? "LUTs" : "Presets";
  p.description ??=
    "Sample creative asset listing. No downloadable content attached.";
  p.asset ??= null;
}
for (const j of state.jobs) {
  j.proposals ??= [];
  j.deadline ??= "";
  j.category ??= "Photography";
}
const activeCreator = (id) =>
  db.creators.some((c) => c.id === id && c.status === "Active");
const publicProducts = () =>
  state.products.filter(
    (p) => p.status === "Published" && activeCreator(p.studioId),
  );
const productGet = (id) =>
  state.products.find(
    (p) =>
      p.id === id &&
      ((role === "creator" && p.studioId === activeStudio) ||
        publicProducts().includes(p)),
  );
const marketCats = [
  "Presets",
  "LUTs",
  "Stock photos",
  "Stock footage",
  "Templates",
  "Courses",
  "Other",
];
const cart = () =>
  db.cart.filter((id) => publicProducts().some((p) => p.id === id));
const ordersFor = () =>
  state.orders.filter((o) =>
    role === "client"
      ? o.buyer === "Demo Client"
      : role === "creator"
        ? o.studioId === activeStudio
        : role === "admin",
  );
navs.creator.splice(
  navs.creator.findIndex((n) => n[0] === "marketplace") + 1,
  0,
  ["orders", "Sales & orders"],
  ["collaborations", "Collaborations"],
);
navs.client.splice(
  navs.client.findIndex((n) => n[0] === "marketplace") + 1,
  0,
  ["cart", "Cart"],
  ["orders", "My purchases"],
);
navs.admin.splice(navs.admin.findIndex((n) => n[0] === "moderation") + 1, 0, [
  "orders",
  "Demo orders",
]);
icons.orders = icons.finances;
icons.cart = icons.marketplace;
icons.collaborations = icons.users;
function listingForm(id) {
  if (role !== "creator") return;
  let p = id ? productGet(id) : null;
  form(
    p ? "Edit listing" : "New digital listing",
    field("title", "Product name", "text", p?.title || "", req) +
      options("category", "Category", p?.category || "Presets", marketCats) +
      field(
        "description",
        "Product description & license terms",
        "textarea",
        p?.description || "",
        req,
      ) +
      field("price", "Price (EC$)", "number", p?.price || 0, req) +
      options("kind", "Visual category", p?.kind || "product", kinds) +
      `<div class="field"><label for="f-asset">Optional digital file (ZIP, PDF, JPEG, PNG, MP4, XMP, CUBE, TXT; max 50 MB)</label><input id="f-asset" type="file" accept=".zip,.pdf,.jpg,.jpeg,.png,.mp4,.xmp,.cube,.txt"></div>`,
    async (d) => {
      let amount = Number(d.price);
      if (
        !d.title.trim() ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > 1000000
      )
        throw Error("Enter valid name and price.");
      let f = $("#f-asset").files[0],
        asset = p?.asset || null;
      if (f) {
        if (
          !f.size ||
          f.size > 50000000 ||
          !/\.(zip|pdf|jpe?g|png|mp4|xmp|cube|txt)$/i.test(f.name)
        )
          throw Error("Unsupported file or exceeds 50 MB.");
        let fid = uid();
        await mediaWrite(fid, f);
        asset = { id: fid, name: f.name, size: f.size };
      }
      let data = { ...d, price: Math.round(amount * 100) / 100, asset };
      if (p)
        Object.assign(p, data, {
          status: p.status === "Hidden" ? "Hidden" : "Draft",
        });
      else
        state.products.push({
          id: uid(),
          ...data,
          creator: state.studio.name,
          studioId: activeStudio,
          status: "Draft",
        });
    },
  );
}
views.marketplace = () => {
  let ps =
    role === "creator"
      ? state.products.filter((p) => p.studioId === activeStudio)
      : publicProducts();
  ps = ps.filter(
    (p) => matches(p) && (filter === "All" || p.category === filter),
  );
  return (
    heading(
      role === "creator" ? "Your digital storefront" : "Creative marketplace",
      "Digital assets from independent Caribbean creators.",
      role === "creator"
        ? button("＋ Add listing", "newProduct", "", "primary")
        : button("View cart (" + cart().length + ")", "go", "cart", "primary"),
    ) +
    `<div class="notice">Demo marketplace · checkout records a simulated order only. No card details, real payment, commission or payout. Uploaded files stay in this browser.</div>${filters(marketCats)}<div class="grid three">${ps.map((p) => `<div class="card media-card">${cover(p.kind, p.category)}<div class="media-body"><div class="section-head"><small>${esc(p.category)}</small>${pill(p.status)}</div><h3>${esc(p.title)}</h3><p class="muted">${esc(p.creator)}</p><p>${esc(p.description || "")}</p><strong>${money(p.price)}</strong><p class="subtle">${p.asset ? "Digital file attached" : "Listing only · no file"}</p><div class="actions">${role === "creator" ? button("Edit", "editProduct", p.id, "small") + button(p.status === "Published" ? "Unpublish" : "Publish", "publishProduct", p.id, "small primary") : button(cart().includes(p.id) ? "In cart" : "Add to cart", "addCart", p.id, "small primary")}</div></div></div>`).join("") || empty("No listings match")}</div>`
  );
};
views.cart = () => {
  let ps = cart().map((id) => productGet(id));
  let total = ps.reduce((n, p) => n + Math.round(p.price * 100), 0) / 100;
  return (
    heading(
      "Your cart",
      "Review digital assets before recording a demo purchase.",
    ) +
    `<div class="notice">No money is collected. Only available published listings are included at their current prices.</div><div class="grid two"><div class="card">${ps.map((p) => `<div class="item"><div class="grow"><strong>${esc(p.title)}</strong><small>${esc(p.creator)}</small></div><strong>${money(p.price)}</strong>${button("Remove", "removeCart", p.id, "small")}</div>`).join("") || empty("Your cart is empty.")}</div><div class="card"><h2>Order summary</h2><p>${ps.length} digital products</p><h1>${money(total)}</h1><p class="muted">XCD · simulated total · no payment or tax collected</p>${ps.length ? button("Review demo checkout", "checkout", "", "primary") : button("Browse marketplace", "go", "marketplace", "primary")}</div></div>`
  );
};
function checkout() {
  if (role !== "client") return;
  let ps = cart().map((id) => productGet(id));
  if (!ps.length) return;
  let total = ps.reduce((n, p) => n + Math.round(p.price * 100), 0) / 100;
  let snapshot = ps.map((p) => ({
    id: p.id,
    price: p.price,
    asset: p.asset?.id || null,
  }));
  modal(
    "Confirm simulated checkout",
    `<p>Order total: <strong>${money(total)}</strong></p><p>Nothing will be charged. No payment credentials are required.</p>${button("Confirm demo purchase", "placeOrder", "", "primary")}`,
  );
  acts.placeOrder = () => {
    if (role !== "client") return;
    let current = cart().map((id) => productGet(id));
    if (
      JSON.stringify(
        current.map((p) => ({
          id: p.id,
          price: p.price,
          asset: p.asset?.id || null,
        })),
      ) !== JSON.stringify(snapshot)
    ) {
      close();
      return toast("Cart changed. Review checkout again.");
    }
    let checkoutId = uid();
    for (let p of current)
      state.orders.push({
        id: uid(),
        checkoutId,
        buyer: "Demo Client",
        studioId: p.studioId,
        creator: p.creator,
        product: p.id,
        title: p.title,
        amount: p.price,
        asset: p.asset ? { ...p.asset } : null,
        date: today(),
        status: "Simulated",
      });
    db.cart = [];
    save();
    close();
    go("orders");
    toast("Demo order recorded. No payment collected.");
  };
}
views.orders = () => {
  let os = ordersFor();
  return (
    heading(
      role === "client"
        ? "My purchases"
        : role === "creator"
          ? "Sales & orders"
          : "Platform demo orders",
      "Order snapshots and digital delivery records.",
    ) +
    `<div class="notice">Simulated orders only. Totals are not revenue, funds collected or seller payouts.</div><div class="grid stats">${metric("Orders", os.length, "Demo purchases", "orders")}${metric("Recorded value", money(os.reduce((n, o) => n + Number(o.amount || 0), 0)), "Not collected", "finances")}${metric("File entitlements", os.filter((o) => o.asset).length, "Local browser files", "portfolio")}</div><div class="card">${table(
      ["Product", "Seller", "Date", "Total", "Status", "Actions"],
      os.map((o) => [
        esc(o.title || o.product),
        esc(o.creator || "Legacy demo"),
        esc(o.date || "—"),
        money(o.amount || 0),
        pill(o.status || "Legacy demo"),
        (role === "client" && o.asset
          ? button("Download asset", "orderAsset", o.id, "small primary")
          : "") + button("Order record", "orderRecord", o.id, "small"),
      ]),
    )}</div>`
  );
};
Object.assign(acts, {
  newProduct: () => listingForm(),
  editProduct: listingForm,
  publishProduct: (id) => {
    let p = productGet(id);
    if (role !== "creator" || !p || p.studioId !== activeStudio) return;
    if (!activeCreator(activeStudio))
      return toast("Studio must be active before publishing.");
    if (p.status === "Hidden") return toast("Listing hidden by moderation.");
    mutate(() => (p.status = p.status === "Published" ? "Draft" : "Published"));
  },
  addCart: (id) => {
    if (role !== "client" || !publicProducts().some((p) => p.id === id)) return;
    if (!db.cart.includes(id)) mutate(() => db.cart.push(id), "Added to cart.");
  },
  removeCart: (id) => {
    if (role === "client")
      mutate(() => (db.cart = db.cart.filter((x) => x !== id)));
  },
  checkout,
  orderAsset: async (id) => {
    let o = ordersFor().find((x) => x.id === id);
    if (role !== "client" || !o?.asset) return;
    try {
      let blob = await mediaRead(o.asset.id);
      if (!blob) throw Error("Asset is not in this browser.");
      download(o.asset.name, blob);
    } catch (e) {
      toast(e.message);
    }
  },
  orderRecord: (id) => {
    let o = ordersFor().find((x) => x.id === id);
    if (!o) return;
    download(
      "demo-order-" + o.id + ".txt",
      new Blob(
        [
          `SOLVAFRAME DEMO ORDER — NO PAYMENT COLLECTED\nProduct: ${o.title || o.product}\nSeller: ${o.creator || "Legacy demo"}\nDate: ${o.date || ""}\nTotal: ${money(o.amount || 0)}\nStatus: Simulated`,
        ],
        { type: "text/plain" },
      ),
    );
  },
  buyProduct: () => toast("Use the marketplace cart."),
  confirmBuy: () => toast("Use simulated checkout."),
});
function jobForm() {
  if (role !== "client") return;
  form(
    "Post a creative job",
    field("title", "Job title", "text", "", req) +
      options("category", "Category", "Photography", [
        "Photography",
        "Videography",
        "Editing",
        "Content creation",
        "Other",
      ]) +
      field("location", "Location", "text", "Grenada", req) +
      field("budget", "Budget (EC$)", "number", 0, req) +
      field("deadline", "Deadline", "date", today(), req) +
      field("description", "Creative brief", "textarea", "", req),
    (d) => {
      let budget = Number(d.budget);
      if (
        !d.title.trim() ||
        !d.description.trim() ||
        !Number.isFinite(budget) ||
        budget < 0 ||
        d.deadline < today()
      )
        throw Error("Provide a brief, valid budget and future deadline.");
      state.jobs.push({
        id: uid(),
        ...d,
        budget,
        client: "Demo Client",
        status: "Open",
        proposals: [],
      });
    },
  );
}
const jobGet = (id) =>
  state.jobs.find(
    (j) =>
      j.id === id &&
      ((role === "client" && j.client === "Demo Client") || role === "creator"),
  );
function proposalForm(id) {
  let j = jobGet(id);
  if (
    role !== "creator" ||
    !activeCreator(activeStudio) ||
    j?.status !== "Open"
  )
    return toast("Only active studios can propose on open jobs.");
  let p = j.proposals.find(
    (p) => p.studioId === activeStudio && p.status === "Submitted",
  );
  form(
    p ? "Edit proposal" : "Submit a proposal",
    field("amount", "Your quote (EC$)", "number", p?.amount || j.budget, req) +
      field(
        "message",
        "Approach and deliverables",
        "textarea",
        p?.message || "",
        req,
      ),
    (d) => {
      let amount = Number(d.amount);
      if (!d.message.trim() || !Number.isFinite(amount) || amount < 0)
        throw Error("Enter an approach and valid quote.");
      if (p) Object.assign(p, { message: d.message, amount });
      else
        j.proposals.push({
          id: uid(),
          studioId: activeStudio,
          studio: state.studio.name,
          amount,
          message: d.message,
          status: "Submitted",
        });
    },
  );
}
views.jobs = () => {
  let js = state.jobs.filter((j) =>
    role === "creator"
      ? j.status === "Open" ||
        j.proposals.some((p) => p.studioId === activeStudio)
      : j.client === "Demo Client",
  );
  return (
    heading(
      role === "creator" ? "Creative opportunities" : "My job requests",
      "Post briefs, compare proposals and award work to independent studios.",
      role === "client" ? button("＋ Post a job", "newJob", "", "primary") : "",
    ) +
    `<div class="notice">Demo hiring workflow. Awarding a job does not charge funds or create a binding contract.</div><div class="grid three">${
      js
        .filter(matches)
        .map((j) => {
          let mine = j.proposals.filter((p) => p.studioId === activeStudio);
          return `<div class="card"><div class="section-head">${pill(j.status)}<strong>${money(j.budget)}</strong></div><h3>${esc(j.title)}</h3><p class="subtle">${esc(j.category)} · ${esc(j.location)} ${j.deadline ? "· Due " + dateStr(j.deadline) : ""}</p><p>${esc(j.description)}</p>${role === "creator" ? mine.map((p) => `<p>${pill(p.status)} · ${money(p.amount)}</p>`).join("") : `<p>${j.proposals.filter((p) => p.status === "Submitted").length} active proposals</p>`}<div class="actions">${role === "creator" ? (j.status === "Open" ? button(mine.some((p) => p.status === "Submitted") ? "Edit proposal" : "Submit proposal", "applyJob", j.id, "small primary") + (mine.some((p) => p.status === "Submitted") ? button("Withdraw", "withdrawProposal", j.id, "small") : "") : "") : button("Review proposals", "reviewProposals", j.id, "small primary") + (j.status === "Open" ? button("Close request", "closeJob", j.id, "small") : "")}</div></div>`;
        })
        .join("") || empty("No job requests")
    }</div>`
  );
};
function reviewProposals(id) {
  let j = jobGet(id);
  if (role !== "client" || !j) return;
  modal(
    j.title,
    `<p>${esc(j.description)}</p>${j.proposals.map((p) => `<div class="card"><h3>${esc(db.creators.find((c) => c.id === p.studioId)?.name || p.studio)}</h3>${pill(p.status)} <strong>${money(p.amount)}</strong><p>${esc(p.message)}</p>${j.status === "Open" && p.status === "Submitted" && activeCreator(p.studioId) ? button("Award demo job", "awardJob", j.id + "|" + p.id, "primary") : ""}</div>`).join("") || empty("No proposals yet.")}`,
  );
}
Object.assign(acts, {
  newJob: jobForm,
  applyJob: proposalForm,
  withdrawProposal: (id) => {
    let j = jobGet(id);
    if (role !== "creator" || j?.status !== "Open") return;
    let p = j.proposals.find(
      (p) => p.studioId === activeStudio && p.status === "Submitted",
    );
    if (p) mutate(() => (p.status = "Withdrawn"));
  },
  reviewProposals,
  awardJob: (s) => {
    let [jid, pid] = s.split("|"),
      j = jobGet(jid),
      p = j?.proposals.find((p) => p.id === pid);
    if (
      role !== "client" ||
      j?.status !== "Open" ||
      p?.status !== "Submitted" ||
      !activeCreator(p.studioId)
    )
      return;
    let w = db.workspaces[p.studioId];
    j.status = "Awarded";
    for (let x of j.proposals)
      if (x.status === "Submitted")
        x.status = x.id === pid ? "Accepted" : "Declined";
    w.projects.push({
      id: uid(),
      title: j.title,
      client: j.client,
      due: j.deadline || today(),
      stage: "Planning",
      kind: "event",
    });
    save();
    render();
    reviewProposals(jid);
  },
  closeJob: (id) => {
    let j = jobGet(id);
    if (role === "client" && j?.status === "Open")
      mutate(() => {
        j.status = "Closed";
        j.proposals.forEach((p) => {
          if (p.status === "Submitted") p.status = "Declined";
        });
      });
  },
});
const myCollabs = () =>
  db.collaborations.filter(
    (c) => c.from === activeStudio || c.to === activeStudio,
  );
views.collaborations = () =>
  heading(
    "Creator collaborations",
    "Connect with other approved independent studios for shared productions.",
    button("＋ Send invitation", "inviteCollab", "", "primary"),
  ) +
  `<div class="notice">Local invitation demo · no messages or email are sent externally.</div><div class="grid two">${
    myCollabs()
      .map((c) => {
        let incoming = c.to === activeStudio;
        return `<div class="card"><h3>${esc(c.title)}</h3>${pill(c.status)}<p>${incoming ? "From" : "To"}: ${esc(db.creators.find((s) => s.id === (incoming ? c.from : c.to))?.name || "Studio")}</p><p>${esc(c.message)}</p>${incoming && c.status === "Pending" ? button("Accept", "acceptCollab", c.id, "primary") + button("Decline", "declineCollab", c.id) : !incoming && c.status === "Pending" ? button("Cancel invitation", "cancelCollab", c.id) : ""}</div>`;
      })
      .join("") || empty("No collaborations yet.")
  }</div>`;
acts.inviteCollab = () => {
  if (role !== "creator" || !activeCreator(activeStudio))
    return toast("Activate your studio first.");
  let choices = db.creators.filter(
    (c) => c.id !== activeStudio && c.status === "Active",
  );
  if (!choices.length) return toast("No active studios available.");
  form(
    "Invite a collaborator",
    options(
      "studio",
      "Studio",
      choices[0].name,
      choices.map((c) => c.name),
    ) +
      field("title", "Project title", "text", "", req) +
      field("message", "Collaboration proposal", "textarea", "", req),
    (d) => {
      let to = choices.find((c) => c.name === d.studio)?.id;
      if (!to || !activeCreator(to) || !d.title.trim() || !d.message.trim())
        throw Error("Enter a project and valid studio.");
      db.collaborations.push({
        id: uid(),
        from: activeStudio,
        to,
        title: d.title,
        message: d.message,
        status: "Pending",
      });
    },
  );
};
for (const [act, status, incoming] of [
  ["acceptCollab", "Accepted", true],
  ["declineCollab", "Declined", true],
  ["cancelCollab", "Cancelled", false],
])
  acts[act] = (id) => {
    let c = myCollabs().find((c) => c.id === id);
    if (
      role === "creator" &&
      c?.status === "Pending" &&
      (incoming ? c.to : c.from) === activeStudio
    )
      mutate(() => (c.status = status));
  };
// Moderation only hides / restores to draft; seller must republish.
acts.moderateProduct = (id) => {
  if (role !== "admin") return;
  let p = state.products.find((p) => p.id === id);
  if (p) mutate(() => (p.status = p.status === "Hidden" ? "Draft" : "Hidden"));
};
views.moderation = () =>
  heading("Moderation", "Review and hide marketplace listings.") +
  `<div class="card">${table(
    ["Listing", "Creator", "Status", "Action"],
    state.products.map((p) => [
      esc(p.title),
      esc(p.creator),
      pill(p.status),
      button(
        p.status === "Hidden" ? "Restore to draft" : "Hide listing",
        "moderateProduct",
        p.id,
        "small",
      ),
    ]),
  )}</div>`;

// Reinitialize new module fields on reset, including seed gallery metadata.
const initialBeforeDelivery = initial;
initial = function () {
  const fresh = initialBeforeDelivery();
  for (const w of Object.values(fresh.workspaces))
    for (const g of w.galleries) {
      g.media = [];
      g.shared = g.status === "Ready";
      g.approval = "Pending";
      g.notes = "";
    }
  return fresh;
};

const initialBeforeCommerce = initial;
initial = function () {
  const fresh = initialBeforeCommerce();
  fresh.cart = [];
  fresh.collaborations = [];
  for (const p of fresh.products) {
    p.category = p.kind === "film" ? "LUTs" : "Presets";
    p.description =
      "Sample creative asset listing. No downloadable content attached.";
    p.asset = null;
  }
  for (const j of fresh.jobs) {
    j.proposals = [];
    j.deadline = "";
    j.category = "Photography";
  }
  return fresh;
};
