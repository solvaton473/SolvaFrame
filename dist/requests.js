// Booking requests are private. Publishing service details is an explicit studio choice.
const rate = (x) => (x ? money(x / 100) : "Quote on request");
function packageList(offer) {
  return (
    '<div class="packages">' +
    offer.services
      .map(
        (s) =>
          "<article><b>" +
          esc(s.name) +
          "</b><span>" +
          s.minutes +
          " min</span><strong>" +
          rate(s.cents) +
          "</strong></article>",
      )
      .join("") +
    '</div><p class="terms">' +
    esc(offer.terms) +
    "</p>"
  );
}
function pilotPanel() {
  if (!user) return "";
  const passes = db.workspaces[activeStudio].pilot?.passes;
  if (!passes) return "";
  const ready = state.studio.publishedURL && state.studio.booking?.open;
  if (ready)
    queueMicrotask(async () => {
      const box = $("#pilotLinks");
      if (!box) return;
      try {
        const used = new Set();
        let offset = 0;
        while (true) {
          const { list, total } = await service("bookingInbox", { offset });
          for (const item of list)
            if (item.invitation) used.add(item.invitation);
          offset += list.length;
          if (!list.length || !Number.isFinite(total) || offset >= total) break;
        }
        if (!box.isConnected) return;
        box.innerHTML = passes
          .map(
            (_, n) =>
              '<div class="passLine"><b>Invitation ' +
              (n + 1) +
              "</b>" +
              (used.has(n + 1)
                ? pill("Used")
                : button("Copy invitation", "copyPass", String(n))) +
              "</div>",
          )
          .join("");
      } catch {
        box.textContent = "Could not check invitations. Refresh the page.";
      }
    });
  return (
    '<section class="card setup"><div class="eyebrow">Private pilot</div><h2>Five single-use invitations</h2><p>Copy one message per client. Anyone with the link and a verified account can use it once. A submitted request uses the invitation even if declined. Keep track of who received each link.</p><div id="pilotLinks">' +
    (ready
      ? "Checking availability…"
      : "Open bookings and publish the page to use invitations.") +
    "</div></section>"
  );
}
acts.copyPass = async (n) => {
  const token = db.workspaces[activeStudio].pilot?.passes[Number(n)];
  if (!user || !token || !state.studio.publishedURL) return;
  const link = siteURL(state.studio.publishedURL) + "#pass=" + token;
  const message =
    "You’re invited to request a photography session with " +
    state.studio.name +
    " in Grenada. Sign in with your email or Google, choose a session and suggest a time. We’ll agree on the quote and deposit before confirming. Please keep this single-use link private.\n\n" +
    link;
  try {
    await navigator.clipboard.writeText(message);
    toast("Invitation " + (Number(n) + 1) + " copied. Nothing was sent.");
  } catch {
    modal(
      "Copy this private invitation",
      '<textarea readonly rows="9">' + esc(message) + "</textarea>",
    );
    $("#modal-content textarea").select();
  }
};
function requestSetup() {
  const x = state.studio.booking || {};
  return (
    pilotPanel() +
    '<section class="card setup"><div class="eyebrow">Online bookings</div><h2>' +
    (x.open
      ? "Accept requests on your portfolio"
      : "Booking requests are off") +
    "</h2><p>Set your services and terms here. Publish the portfolio to make the form available. Saving a change pauses intake until you publish again.</p>" +
    (x.open && x.quoteRequired && !x.inviteOnly && state.studio.publishedURL
      ? '<p>Public requests are open. Client approval and the agreed deposit are required before confirmation.</p><a class="contact" href="' +
        esc(siteURL(state.studio.publishedURL)) + '">Open public booking page ↗</a>'
      : "") +
    (x.open ? packageList(x) : "") +
    '<div class="actions">' +
    button("Booking settings", "manageIntake", "", "primary") +
    button("Open inbox", "go", "requests") +
    "</div></section>"
  );
}
acts.manageIntake = () => {
  const x = state.studio.booking || {};
  form(
    "Booking settings",
    options(
      "intake",
      "Accept requests after publishing",
      x.open ? "Open" : "Closed",
      ["Closed", "Open"],
    ) +
      "<p>Enter up to 12 services, one per line. Separate the name, duration in minutes and price in XCD with a vertical bar. Use 0 for a custom quote.</p>" +
      field(
        "packages",
        "Service | minutes | XCD",
        "textarea",
        (x.services || [])
          .map((s) => [s.name, s.minutes, s.cents / 100].join(" | "))
          .join("\n"),
      ) +
      field(
        "terms",
        "Public terms including deposits, cancellation and delivery",
        "textarea",
        x.terms || "",
      ) +
      "<p>Clients sign in before sending a request. A request never reserves a time or collects payment. Closing stops new requests immediately after saving.</p>",
    (v) => {
      if (v.intake === "Closed") {
        state.studio.booking = {
          ...x,
          open: false,
          version: crypto.randomUUID(),
        };
        return;
      }
      const names = new Set(),
        services = v.packages
          .trim()
          .split(/\n/)
          .filter((s) => s.trim())
          .map((line) => {
            const parts = line.split("|").map((y) => y.trim()),
              [name, duration, price] = parts,
              minutes = Number(duration);
            if (
              parts.length !== 3 ||
              !name ||
              name.length > 80 ||
              names.has(name.toLowerCase()) ||
              !Number.isInteger(minutes) ||
              minutes < 15 ||
              minutes > 720 ||
              !/^\d+(\.\d{1,2})?$/.test(price) ||
              Number(price) > 1000000
            )
              throw Error(
                "Use a distinct name, 15–720 minutes and a non-negative XCD price for each service.",
              );
            names.add(name.toLowerCase());
            return { name, minutes, cents: cents(price) };
          });
      if (
        !services.length ||
        services.length > 12 ||
        !v.terms.trim() ||
        v.terms.length > 600
      )
        throw Error(
          "List 1–12 services and provide terms of up to 600 characters.",
        );
      state.studio.booking = {
        inviteOnly: !!db.workspaces[activeStudio].pilot,
        quoteRequired: x.quoteRequired === true,
        open: true,
        version: crypto.randomUUID(),
        terms: v.terms.trim(),
        services,
      };
    },
  );
  $("#f-packages").placeholder = "Portrait session | 60 | 0";
};
function requestSummary(x, studio = false) {
  return (
    '<article class="card enquiry"><div class="eyebrow">' +
    esc(studio ? x.name : x.studioName) +
    "</div><h3>" +
    esc(x.service) +
    "</h3>" +
    pill(x.status) +
    (x.quote ? '<section class="terms"><h4>Quotation · ' + money(x.amount) +
      '</h4>Deposit before confirmation ' + money(x.quote.deposit / 100) +
      '<p>' + esc(x.quote.terms) + '</p>' +
      (x.quote.acceptedAt ? 'Accepted · ' + esc(x.quote.acceptedAt.slice(0,10)) :
        x.status === "Reviewing" ? 'Awaiting client acceptance' : 'Closed') +
      (x.quote.invoiced ? '<p>Received ' + money(x.quote.paid / 100) +
        ' · Balance ' + money((cents(x.amount) - x.quote.paid) / 100) + '</p>' : '') +
      (!studio && !x.quote.acceptedAt && x.status === "Reviewing" ?
        '<p>Accepting does not reserve the time or charge you. Arrange payment directly with the studio.</p><button class="primary" data-accept="' +
        esc(x.id) + '">Accept quotation</button><p role="status"></p>' : '') + '</section>' : '') +
    "<p>" +
    esc(x.date) +
    " · " +
    esc(x.start) +
    "–" +
    esc(x.end) +
    " AST · " +
    (x.amount ? money(x.amount) : "Quote on request") +
    "</p>" +
    (!studio && x.status==="Confirmed" && x.start && x.end ? '<button data-request-calendar="'+esc(x.id)+'">Add to calendar</button>' : "") +
    (studio && x.invitation
      ? "<p>Invitation " + esc(x.invitation) + "</p>"
      : "") +
    (studio ? "<p>" + esc(x.email) + "</p>" : "") +
    '<p class="terms">' +
    esc(x.notes) +
    '</p><details><summary>Terms at request</summary><p class="terms">' +
    esc(x.terms) +
    "</p><small>Reference " +
    esc(x.id) +
    '</small></details><div class="actions"></div></article>'
  );
}
async function visitorPanel(host, site, slug) {
  const offer = site.booking;
  const slot = "sf-pass-" + slug;
  const provided = /^#pass=([a-f0-9]{32})$/.exec(location.hash);
  if (provided && !offer?.inviteOnly) {
    sessionStorage.removeItem(slot);
    window.history.replaceState(null, "", entry);
  }
  if (offer?.inviteOnly && provided) {
    sessionStorage.setItem(slot, provided[1]);
    window.history.replaceState(null, "", entry);
  }
  const pass = offer?.inviteOnly ? sessionStorage.getItem(slot) : null;
  if (offer?.inviteOnly && !pass) {
    host.innerHTML =
      '<div class="eyebrow">Private pilot</div><h2>Sessions by invitation</h2>' +
      packageList(offer) +
      '<p>Open your personal invitation to request a time. Already submitted a request?</p><a class="contact" href="?requests=mine">View my requests ↗</a>';
    return;
  }
  host.innerHTML = requestsOnly
    ? '<div class="eyebrow">SolvaFrame</div><h2>Session requests</h2><div id="customerActions">Checking sign-in…</div>'
    : '<div class="eyebrow">Session requests</div><h2>Book a session</h2>' +
      packageList(offer) +
      '<p>Times are in Grenada (AST). Your request needs studio confirmation. No payment is taken here.</p><div id="customerActions">Checking sign-in…</div>';
  const zone = host.querySelector("#customerActions");
  let account;
  try {
    if (params.has("secret")) {
      const nonce = sessionStorage.getItem("sf-nonce");
      sessionStorage.removeItem("sf-nonce");
      if (!nonce || params.get("sf") !== nonce) throw Error();
      await api("/account/sessions/token", "POST", {
        userId: params.get("userId"),
        secret: params.get("secret"),
      });
    }
    account = await api("/account");
  } catch (e) {
    if (e.code === 401) sessionStorage.removeItem(sessionKey);
    zone.innerHTML =
      '<button id="clientLogin" class="primary">Sign in to request a time</button><p>Use Google or a code sent to your email.</p>';
    if (requestsOnly)
      zone.querySelector("button").textContent = "Sign in to see your requests";
    zone.querySelector("button").onclick = login;
    if (params.has("failed") || params.has("secret")) {
      zone.insertAdjacentHTML("afterbegin", '<p role="alert">Google sign-in did not finish. Try again in this tab or use an email code.</p>');
    } else if (e.code !== 401) {
      zone.insertAdjacentHTML("afterbegin", '<p role="alert">Could not check your session. Refresh before signing in again.</p>');
    }
    return;
  }
  user = account;
  zone.innerHTML =
    '<div class="actions"><span>' +
    esc(account.email) +
    '</span><button id="exitBooking">Sign out</button></div>';
  $("#exitBooking").onclick = signout;
  if (!account.emailVerification) {
    zone.insertAdjacentHTML(
      "beforeend",
      "<p>Verify your email to continue.</p>",
    );
    return;
  }
  zone.insertAdjacentHTML(
    "beforeend",
    requestsOnly
      ? '<div id="sent"></div>'
      : '<form id="enquire">' +
          field("name", "Full name", "text", account.name || "", req) +
          options(
            "service",
            "Service",
            offer.services[0].name,
            offer.services.map((s) => s.name),
          ) +
          '<div class="form-grid">' +
          field("date", "Preferred date", "date", "", req) +
          field("start", "Preferred start (AST)", "time", "", req) +
          "</div>" +
          field("notes", "What are you planning? (optional)", "textarea") +
          '<label class="agreement"><input type="checkbox" required> I have read the terms and agree to share my name, email and request with this studio for booking and follow-up.</label><p>Leave out sensitive information. Only submit once.</p><button class="primary">Send request</button><p role="status"></p></form><h3><a href="?requests=mine">My requests ↗</a></h3><div id="sent"></div>',
  );
  const f = $("#enquire");
  const history = async (offset = 0) => {
    const box = $("#sent");
    box.textContent = "Loading…";
    try {
      const { list, total } = await service("bookingSent", { offset });
      box.innerHTML =
        list
          .filter((x) => requestsOnly || x.slug === slug)
          .map((x) => requestSummary(x))
          .join("") || "<p>No requests on this page.</p>";
      for(const btn of box.querySelectorAll("[data-request-calendar]"))
        btn.onclick=()=>saveSession(list.find(x=>x.id===btn.dataset.requestCalendar));
      for (const btn of box.querySelectorAll("[data-accept]")) {
        const item = list.find(x => x.id === btn.dataset.accept);
        btn.onclick = async () => {
          if (!confirm("Agree to " + money(item.amount) + " and the displayed deposit terms?")) return;
          btn.disabled = true;
          try {
            await service("acceptBookingQuote", {id:item.id, version:item.quote.version});
            await history(offset);
            toast("Quotation accepted. The studio will confirm your booking.","success");
          } catch(e) {
            btn.nextElementSibling.textContent = e.message;
            btn.disabled = false;
          }
        };
      }
      pager(box, total, offset, history);
    } catch {
      box.textContent = "Unable to load requests. Refresh to retry.";
    }
  };
  if (requestsOnly) {
    await history();
    return;
  }
  f.elements.date.min = studioDate();
  f.elements.notes.maxLength = 700;
  f.elements.name.maxLength = 90;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button"),
      msg = f.querySelector("[role=status]");
    b.disabled = true;
    msg.textContent = "Sending…";
    try {
      const v = Object.fromEntries(new FormData(f));
      await service("bookSession", {
        slug,
        pass,
        version: offer.version,
        consent: true,
        name: v.name,
        service: v.service,
        date: v.date,
        start: v.start,
        notes: v.notes,
      });
      f.reset();
      if (pass) {
        sessionStorage.removeItem(slot);
        for (const node of f.querySelectorAll("input,textarea,select,button"))
          node.disabled = true;
        b.hidden = true;
      }
      msg.textContent =
        "Request sent. Return to this page to check your status. Your time is not reserved yet.";
      toast("Request sent. Your booking is awaiting confirmation.","success");
      await history();
    } catch (e) {
      msg.textContent =
        e.message === "Access denied"
          ? "Requests are unavailable or terms changed. Refresh the page or contact the studio."
          : e.message;
    } finally {
      b.disabled = false;
    }
  };
  await history();
}
function pager(box, total, offset, run) {
  for (const [label, next] of [
    ["Previous", offset - 25],
    ["Next", offset + 25],
  ])
    if (next >= 0 && next < total) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => run(next);
      box.append(b);
    }
}
views.requests = () => {
  if (user) queueMicrotask(() => loadInbox());
  return (
    heading(
      "Booking inbox",
      "Review requests before confirming a time. New enquiries never block your calendar.",
      button("Refresh", "refreshInbox", "", "primary") +
        button("Portfolio website", "go", "website"),
    ) +
    '<div class="v9-list" id="incoming">' +
    (user ? "Loading…" : "Sign in to manage client requests.") +
    "</div>"
  );
};
acts.refreshInbox = () => {
  if (user) loadInbox();
};
async function loadInbox(offset = 0) {
  const box = $("#incoming");
  if (!box || !user) return;
  try {
    const { list, total } = await service("bookingInbox", { offset });
    box.innerHTML = list.length
      ? ""
      : empty(
          "No requests yet. Open Booking settings in Portfolio website, then publish your page.",
        );
    for (const record of list) {
      box.insertAdjacentHTML("beforeend", requestSummary(record, true));
      const card = box.lastElementChild,
        actions = card.querySelector(".actions");
      const add = (label, handler, primary = false) => {
        const btn = document.createElement("button");
        btn.textContent = label;
        if (primary) btn.className = "primary";
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            await handler();
          } catch (e) {
            toast(e.message);
          } finally {
            btn.disabled = false;
          }
        };
        actions.append(btn);
      };
      const booking = state.bookings.find((x) => x.id === record.id);
      const change = async (status) => {
        await service("bookingDecision", { id: record.id, status });
        await loadInbox(offset);
        toast(status==="Reviewing"?"Added to your calendar as pending.":"Client request updated · "+status+".","success");
      };
      if (!booking && record.status === "Requested") {
        add(
          "Add to calendar as pending",
          async () => {
            if (dirty || writing) throw Error("Finish saving first.");
            const clients = state.clients.filter((c) =>
              matchName(c.email, record.email),
            );
            if (clients.length > 1)
              throw Error("Resolve duplicate client email addresses first.");
            const name = clients[0]?.name || record.name;
            if (
              !clients.length &&
              state.clients.some((x) => matchName(name, x.name))
            )
              throw Error(
                "A different client uses this name. Add a distinct client with the request email first.",
              );
            if (
              !confirm(
                "Add " +
                  record.name +
                  " to the calendar as pending? The client will see Reviewing.",
              )
            )
              return;
            if (!clients.length)
              state.clients.push({ id: uid(), name, email: record.email });
            state.bookings.push({
              id: record.id,
              client: name,
              creator: state.studio.name,
              studioId: activeStudio,
              service: record.service,
              date: record.date,
              start: record.start,
              end: record.end,
              amount: record.amount,
              status: "Pending",
              source: "portfolio",
              invitation: record.invitation,
              quoteRequired: record.quoteRequired === true,
            });
            await save();
            if (dirty)
              throw Error("Retry the workspace save before continuing.");
            await change("Reviewing");
          },
          true,
        );
        add("Decline", async () => {
          if (
            confirm("Decline this request? The client will see this decision.")
          )
            await change("Declined");
        });
      }
      if (booking) {
        const target =
          booking.status === "Pending" ? "Reviewing" : booking.status;
        if (
          record.status !== target ||
          (target === "Confirmed" &&
            ["date", "start", "end", "amount", "service"].some(
              (k) => record[k] !== booking[k],
            ))
        ) {
          add(
            "Update client status",
            async () => {
              if (record.status === "Requested" && target !== "Reviewing")
                await change("Reviewing");
              await change(target);
            },
            true,
          );
        }
        if ((booking.invitation || booking.quoteRequired) && booking.status === "Pending" && record.status === "Reviewing") {
          const invoice = bookingInvoice(booking);
          const current = quoteMatches(record, booking);
          if (!invoice) add(record.quote ? "Revise quotation" : "Prepare quotation", () => {
            form("Share quotation in My requests",
              "<p>" + esc(booking.service) + " · " + esc(booking.date) + " · " + esc(booking.start) +
              " AST. Saving shares this offer with the client. Revisions require new acceptance.</p>" +
              field("amount","Total (EC$)","number",booking.amount,req) +
              field("deposit","Required deposit (EC$, 0 for none)","number",booking.depositDue ?? "",req) +
              field("terms","Payment and cancellation terms (up to 400 characters)","textarea",booking.depositAgreement || "",req),
              v => {
                const amount = cents(v.amount), due = cents(v.deposit), terms = v.terms.trim();
                if (dirty || writing || bookingInvoice(booking)) throw Error("Finish saving or refresh the inbox.");
                if (!(amount > 0 && amount <= 100000000 && due >= 0 && due <= amount && terms && terms.length <= 400))
                  throw Error("Check quotation, deposit and terms.");
                Object.assign(booking,{amount:amount/100,depositDue:due/100,depositAgreement:terms,
                  quoteId:crypto.randomUUID(),agreedAt:null,acceptedQuote:null});
                return () => publishBookingStatus(booking);
              });
          },true);
          if (current && record.quote.acceptedAt && !invoice)
            add("Issue invoice", async () => {
              if (dirty || writing || bookingInvoice(booking)) throw Error("Refresh the booking inbox.");
              if (!confirm("Issue one invoice for " + money(booking.amount) + " against this accepted quotation?")) return;
              booking.acceptedQuote = booking.quoteId;
              bookingAutomation(booking,"Issue accepted quote");
              await save();
              await publishBookingStatus(booking);
            },true);
          if (invoice && balance(invoice)) add("Record deposit or payment",()=>acts.docPay(invoice.id),true);
        }
        if (booking.quoteId) add("Sync quotation and payments",()=>publishBookingStatus(booking));
        add("Review booking", () => bookingForm(booking.id), true);
        const c = clientFor(booking.client);
        if (c && matchName(c.email, record.email))
          add("Client portal", () => portalPanel(c.id));
        add("Documents", () => go("documents"));
      }
    }
    pager(box, total, offset, loadInbox);
  } catch (e) {
    box.textContent = "Could not load requests. " + e.message;
  }
}
navs.creator.splice(3, 0, ["requests", "Booking inbox"]);
icons.requests = icons.bookings;

function bookingInvoice(b) {
  return state.documents.find(d => d.bookingId === b.id && d.type === "Invoice" && d.status !== "Void");
}
function quoteMatches(r,b) {
  return r.quote && r.quote.offerId === b.quoteId && r.quote.terms === b.depositAgreement &&
    r.quote.deposit === cents(b.depositDue) &&
    ["date","start","end","amount","service"].every(k => r[k] === b[k]);
}
async function publishBookingStatus(x) {
  if (!user || x.source !== "portfolio") return;
  await pending;
  if (dirty) return;
  try {
    await service("bookingDecision", {
      id: x.id,
      status: x.status === "Pending" ? "Reviewing" : x.status,
    });
    if ($("#incoming")) await loadInbox();
    toast(x.quoteId?"Client booking and quotation updated.":"Client booking status updated.","success");
  } catch {
    toast("Booking saved. Retry the client status from Booking inbox.","warning");
  }
}
