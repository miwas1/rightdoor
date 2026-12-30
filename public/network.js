import { icon } from "/design.js";
import { freight } from "/kit/freight.js";
import { affected, repairs } from "/kit/recover.js";
import { Engine } from "/runtime/index.js";
import { roles, urlFor, contact } from "/kit/providers.js";
import { negotiate } from "/kit/negotiate.js";
import { commit } from "/kit/commit.js";
const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog");
const domain = location.search.includes("freight") ? "freight" : "arrival";
if (domain === "freight") {
  document.querySelector("h1").textContent = "Will the trailer fit?";
  $("story").textContent =
    "Tomorrow · A 410 cm trailer needs a loading bay and forklift by 19:10 UTC. West has 380 cm clearance. Garden has 450 cm. Pair the desk console to take the forklift offline.";
  document.querySelector("details p").textContent =
    "Enter the room code in the desk console to take the forklift offline.";
  document.querySelector("section").hidden = true;
}
const comparison = document.createElement("div");
comparison.className = "comparison";
const cargo = domain === "freight";
comparison.innerHTML = `
<div>${icon("venue")}West ${cargo ? "bay" : "closes"}<strong>${cargo ? "380 cm" : "19:00"}</strong></div>
<b>${cargo ? "30 cm over" : "5 min late"}</b>
<div>${icon(cargo ? "freight" : "clock")}${cargo ? "Trailer" : "Van arrives"}<strong>${cargo ? "410 cm" : "19:05"}</strong></div>`;
$("story").after(comparison);
$("extra").checked = localStorage.getItem("extraProvider") === "shuttle";
const prefix = "net-" + domain,
  room = localStorage.getItem(prefix) || crypto.randomUUID();
localStorage.setItem(prefix, room);
$("key").textContent = room;
for (const id of roles) {
  const a = document.createElement("a");
  a.href = urlFor(id) + "/operator.html?" + domain;
  a.textContent = id + " →";
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  $("partners").append(a);
}
$("fresh").onclick = () => {
  if (
    confirm("Leave this demo room? Existing records will expire separately.")
  ) {
    localStorage.removeItem(prefix);
    location.reload();
  }
};
const call = (id, op, data) => contact(id, room, domain, op, data);
const put = (el, tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  el.append(node);
  return node;
};
const status = (t) => {
  $("status").textContent = t;
  $("status").focus();
};
function ask(title, text) {
  $("title").textContent = title;
  $("question").textContent = text;
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise(
    (done) => (dialog.onclose = () => done(dialog.returnValue === "yes")),
  );
}
const journal = (records, phase) => {
  localStorage.setItem(room + "-journal", JSON.stringify({ records, phase }));
};
let saved = JSON.parse(localStorage.getItem(room) || "[]");
const describe = (a) => a.map((x) => x.issuer + " / " + x.resource).join(" · ");
function receipt() {
  $("receipt").textContent = saved.length
    ? "Last approved · " + describe(saved)
    : "No confirmed agreement in this room.";
}
receipt();
const results = $("results");
let engine;
async function discover(id) {
  const role = id === "shuttle" ? "ride" : id;
  const peer = await engine.resolveRemote(
    urlFor(id) + "/" + role + "/" + role,
    [],
    null,
    engine.top.manifest,
  );
  const { result } = await peer.invoke(
    { user_message: { text: "Read current facts" } },
    {},
  );
  const policy = JSON.parse(result.text);
  if (
    policy.issuer !== id ||
    policy.role !== role ||
    policy.exchange !== urlFor(id) + "/exchange" ||
    policy.version !== 1 ||
    policy.rounds !== 2 ||
    !policy.scenarios?.includes(domain)
  )
    throw Error("Unverified capability for " + id);
  return policy;
}
const prefs = () => ({
  policy: domain === "freight" ? freight : undefined,
  budget: $("price").valueAsNumber * 100,
  preference: $("pref").value,
  by: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + "T19:10:00Z",
});
async function run(auto = false) {
  const ids = auto
    ? approvedIds
    : roles.slice(
        0,
        $("extra").checked || saved.some((x) => x.issuer === "shuttle") ? 4 : 3,
      );
  if (!$("price").value || !$("price").checkValidity())
    return status("Enter a whole dollar amount from 0 to 500.");
  if (
    !auto &&
    !(await ask(
      "Allow this session?",
      ids.map(urlFor).join(", ") +
        ". Load their agent networks, read availability and negotiate using your room code, scenario and staff coverage. Check for disruptions while this tab is open. No cost ceiling is shared.",
    ))
  )
    return;
  approvedIds = ids;
  monitoring = true;
  $("start").disabled = true;
  results.replaceChildren();
  try {
    status("Loading partner networks…");
    engine = new Engine({ originUrl: location.origin });
    await engine.loadTop();
    const providers = await Promise.all(ids.map(discover));
    status("Comparing initial offers and counteroffers…");
    const out = await negotiate(
      providers.map((x) => x.issuer),
      call,
      prefs(),
    );
    const states = await readStates();
    const broken = affected(saved, states);
    const keep = saved.filter((x) => !broken.includes(x));
    out.plans = repairs(out.plans, keep);
    render(out, keep, broken);
  } catch (e) {
    status("Unable to verify. " + e.message);
    console.error(e);
  } finally {
    $("start").disabled = false;
  }
}
$("start").onclick = () => run();
for (const id of ["price", "pref", "extra"])
  $(id).onchange = () => results.replaceChildren();
function render(out, keep, broken) {
  status(
    (out.plans.length
      ? out.plans.length + " feasible plans"
      : "No verified plan") +
      " · Two rounds completed" +
      (out.truncated ? " · Search truncated" : ""),
  );
  if (out.plans.length)
    put(
      results,
      "p",
      domain === "arrival"
        ? "West normally closes before the 19:05 ride. Compare an extension with an escort, an earlier ride and Garden. Only feasible options appear below."
        : "The 410 cm trailer exceeds West’s 380 cm clearance. Garden allows 450 cm.",
    );
  if (saved.length)
    put(
      results,
      "p",
      "Keep · " +
        (describe(keep) || "none") +
        " / Replace · " +
        (describe(broken) || "none"),
    );
  const trace = put(results, "details", "");
  put(trace, "summary", "Review terms and reasons");
  for (const [i, list] of out.trace.entries()) {
    put(
      trace,
      "h3",
      i ? "Round 2 · Alternatives" : "Round 1 · Published terms",
    );
    for (const x of list)
      put(
        trace,
        "p",
        x.issuer +
          " · " +
          x.resource +
          " · " +
          x.start.slice(11, 16) +
          "–" +
          x.end.slice(11, 16) +
          " UTC · $" +
          x.cents / 100 +
          (x.facts.available ? "" : " · unavailable"),
      );
  }
  for (const r of out.rejected)
    put(trace, "p", (r.items ? describe(r.items) : "") + " — " + r.reason);
  const grid = put(results, "div", "");
  grid.className = "grid";
  for (const p of out.plans) {
    const el = put(grid, "article", "");
    el.className = "box";
    put(
      el,
      "span",
      grid.children.length === 1
        ? "Top match"
        : "Option " + grid.children.length,
    ).className = "pill";
    const time = new Date(p.start).toISOString().slice(11, 16);
    put(el, "h2", p.point + " · " + time + " UTC · $" + p.cost / 100);
    put(el, "p", describe(p.items));
    put(el, "p", p.margin + " min to spare · " + p.distance + " m");
    const button = put(el, "button", "Review terms →");
    button.className = "primary";
    button.onclick = () => approve(p, keep, broken);
  }
}
async function approve(plan, keep, broken) {
  if (
    !(await ask(
      "Confirm fictional reservations?",
      describe(plan.items) +
        " at " +
        new Date(plan.start).toISOString() +
        " for $" +
        plan.cost / 100 +
        ". Approve two-minute holds, confirmation and release of unused holds. After confirmation retire replaced receipts for " +
        (describe(broken) || "none") +
        ".",
    ))
  )
    return;
  results.replaceChildren();
  monitoring = true;
  $("start").disabled = true;
  try {
    saved = await commit(plan, call, keep, journal);
    lastEvent = "";
    journal(saved, "confirmed");
    localStorage.setItem(room, JSON.stringify(saved));
    receipt();
    for (const old of broken) {
      const replacement = plan.items.find((x) => x.issuer === old.issuer);
      try {
        const revision =
          replacement?.revision ?? (await call(old.issuer, "read")).revision;
        const r = await call(old.issuer, "release", {
          revision,
          token: old.token,
          resource: old.resource,
        });
        if (r.error) throw Error();
      } catch {
        return status(
          "New plan confirmed. Previous receipt release uncertain. Check provider records.",
        );
      }
    }
    status(
      "Confirmed by all three providers. Open their consoles to inspect receipts.",
    );
  } catch (e) {
    status(e.message);
  } finally {
    $("start").disabled = false;
  }
}
let approvedIds = [],
  monitoring = false,
  reading = false,
  lastEvent = "";
async function watch() {
  if (
    !monitoring ||
    reading ||
    document.hidden ||
    !saved.length ||
    $("start").disabled
  )
    return;
  reading = true;
  try {
    const states = await readStates();
    const broken = affected(saved, states);
    const event = JSON.stringify(
      broken.map((x) => [x.issuer, states[x.issuer].revision]),
    );
    if (broken.length && event !== lastEvent) {
      lastEvent = event;
      status("Plan changed · " + describe(broken) + ". Checking alternatives…");
      await run(true);
    }
  } catch {
    lastEvent = "";
    status(
      "Offline or provider unavailable. Last approval needs verification.",
    );
  } finally {
    reading = false;
  }
}
async function readStates() {
  return Object.fromEntries(
    await Promise.all(
      saved.map(async (x) => [x.issuer, await call(x.issuer, "read")]),
    ),
  );
}
setInterval(watch, 20000);
document.addEventListener("visibilitychange", watch);
window.addEventListener("online", watch);
window.addEventListener("focus", watch);
let timer;
$("live").onclick = async () => {
  clearTimeout(timer);
  $("feed").textContent = "Checking MassDOT…";
  try {
    const result = await (await fetch("/station.json")).json();
    const age = Date.now() - result.observed;
    $("feed").textContent = !result.observed
      ? "Unavailable"
      : age > 300000
        ? "Stale"
        : result.status +
          " · Retrieved " +
          new Date(result.observed).toUTCString() +
          (result.updated
            ? " · Source updated " + new Date(result.updated).toUTCString()
            : "");
    if (age >= 0 && age < 300000)
      timer = setTimeout(
        () => ($("feed").textContent = "Stale · refresh the feed"),
        300000 - age,
      );
  } catch {
    $("feed").textContent = "Unavailable";
  }
};
$("replay").onclick = () => {
  clearTimeout(timer);
  $("feed").textContent =
    "Synthetic replay · Elevator 51 out of service. Path needs an alternative.";
};
