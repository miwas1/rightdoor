import "./design.js";
import { ask } from "./assistant.js";
import {
  findPlace,
  planTrip,
  checkReturn,
  option,
  onShow,
  heard,
  wayHome,
} from "./outing-data.js";
import { spell, vehicles } from "./home.js";
const $ = (id) => document.getElementById(id);
function add(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
}
// The box and the examples start a new outing, with its own deadline.
const start = (text) => {
  heard(text, { fresh: true });
  ask(text);
};
const examples = [
  "I use a wheelchair. Harvard Square in Cambridge, Massachusetts to the New England Aquarium by 2 pm tomorrow, and home by 6",
  "King’s Cross to the Cutty Sark in London, step-free, by 3 pm tomorrow",
  "Sarit Centre to Nairobi National Museum by wheelchair, tomorrow at 10 am",
];
for (const text of examples) {
  const chip = add(document.querySelector(".chips"), "button", text);
  chip.type = "button";
  chip.onclick = () => {
    $("question").value = text;
    start(text);
  };
}
$("plan").onsubmit = (e) => {
  e.preventDefault();
  const text = $("question").value.trim();
  if (text) start(text);
};
const words = {
  clear: "No problems reported",
  unknown: "Some parts unconfirmed",
  warning: "Check the warnings",
  blocked: "Blocked",
};
const venue = {
  yes: "Listed as wheelchair accessible",
  designated: "Listed as wheelchair accessible",
  limited: "Listed as partly accessible",
  no: "Listed as not accessible",
  unknown: "Wheelchair access not recorded",
};
const when = (t) =>
  new Date(t + "Z").toLocaleString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
function checks(el, list) {
  const order = ["blocked", "warning", "unknown", "clear"];
  const ul = add(el, "ul", undefined, "checks");
  for (const c of [...list].sort(
    (a, b) => order.indexOf(a.status) - order.indexOf(b.status),
  )) {
    const li = add(ul, "li", undefined, c.status);
    add(
      li,
      "strong",
      {
        blocked: "Blocked",
        warning: "Warning",
        unknown: "Unconfirmed",
        clear: "No report",
      }[c.status] + " ",
    );
    li.append(c.text);
    if (c.officialAlternative)
      add(li, "small", c.source + " advice: " + c.officialAlternative);
  }
}
function card(parent, entry, heading) {
  const { trip, option: o, from, to } = entry;
  const el = add(parent, "article", undefined, "box trip " + o.status);
  add(el, "span", words[o.status], "pill");
  add(el, heading, `${from.name} → ${to.name}`);
  add(
    el,
    "p",
    `${when(o.leave)} → ${o.arrive.slice(11)} · ${o.minutes} min · ${o.changes} ${o.changes === 1 ? "change" : "changes"} · ${o.streetMetres} m outside vehicles`,
  );
  const ol = add(el, "ol", undefined, "legs");
  for (const l of o.legs) {
    const li = add(ol, "li");
    add(
      li,
      "strong",
      l.ride
        ? l.ride + (l.toward ? " toward " + l.toward : "")
        : `Go ${l.metres} m`,
    );
    add(
      li,
      "span",
      `${l.leave} ${l.from} → ${l.arrive} ${l.to}${l.ride ? (l.live ? " · live" : " · timetable") : ""}${l.usesLift ? " · uses a lift" : ""}`,
    );
  }
  checks(el, o.checks);
  if (to.access) {
    const a = to.access;
    const box = add(el, "div", undefined, "venue");
    add(box, "strong", to.name + " · " + venue[a.wheelchair]);
    const facts = [
      a.toilet === "yes" && "Accessible toilet listed",
      a.note,
      a.hours && "Hours " + a.hours,
      a.source &&
        "Source " + a.source + (a.checked ? ", checked " + a.checked : ""),
    ].filter(Boolean);
    if (facts.length) add(box, "small", facts.join(" · "));
  }
  add(
    el,
    "small",
    [
      `Times are local (${trip.zone}). Checked ${trip.localNow.slice(11)}.`,
      trip.timetable,
    ]
      .filter(Boolean)
      .join(" "),
  );
}
const clock = (t) =>
  new Date(t + "Z").toLocaleString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const mark = {
  good: "Looks possible",
  tight: "Tight",
  risk: "At risk",
  none: "Not found",
  unknown: "Not checked",
};
function homePanel(parent, h) {
  const el = add(parent, "section", undefined, "box home " + h.verdict);
  el.setAttribute("aria-labelledby", "home-title");
  add(el, "span", "Will I get home? " + mark[h.verdict], "pill");
  add(el, "h3", h.title).id = "home-title";
  const f = h.facts;
  const rows = [
    f.leaveBy && [
      "Leave " + h.at,
      clock(f.leaveBy),
      "home at " + f.home.slice(11),
    ],
    f.lastLeave && [
      "Last suitable trip found",
      clock(f.lastLeave),
      "home at " + f.lastHome.slice(11),
    ],
    f.lastLeave && [
      "Spare time",
      spell(f.spare),
      "between your trip and the last one",
    ],
    f.there !== undefined && ["Time there", spell(f.there), "at " + h.at],
  ].filter(Boolean);
  if (rows.length) {
    const dl = add(el, "dl");
    for (const [name, value, note] of rows) {
      const row = add(dl, "div");
      add(row, "dt", name);
      const dd = add(row, "dd", value);
      add(dd, "small", note);
    }
  }
  if (h.reasons.length) {
    const ul = add(el, "ul");
    for (const reason of h.reasons) add(ul, "li", reason);
  }
  add(
    el,
    "small",
    "Based on open timetables and reported problems. Confirm with the operator before you leave.",
  );
}
let shown = [],
  home = null,
  title = "",
  timer;
function draw() {
  const out = $("outing");
  out.replaceChildren();
  if (!shown.length) return;
  add(out, "h2", title);
  if (home) homePanel(out, home);
  // With a way home to judge, keep the two directions apart.
  const back = shown.filter((e) => home && (e.home || e.request.home));
  const there = shown.filter((e) => !back.includes(e));
  for (const [name, list] of [
    ["Way there", there],
    ["Way home", back],
  ]) {
    if (!list.length) continue;
    if (back.length) add(out, "h3", name, "way");
    const grid = add(out, "div", undefined, "trips");
    for (const entry of list) card(grid, entry, back.length ? "h4" : "h3");
  }
  const label = add(out, "label", undefined, "tick");
  const watch = add(label, "input");
  watch.type = "checkbox";
  watch.id = "watch";
  watch.checked = !!timer;
  label.append(
    " Check these trips again every 5 minutes while this page is open",
  );
  watch.onchange = () => {
    clearInterval(timer);
    timer = watch.checked ? setInterval(recheck, 300000) : 0;
  };
}
const line = (o) => o.legs.map((l) => l.ride && l.ride + l.from + l.to).join();
const rides = (d) => vehicles(d).join();
const worse = ["good", "tight", "risk", "none"];
const timing = ({ request: r, option: o }) =>
  r.home
    ? r.home_by
      ? `to be home by ${r.home_by.slice(11)} on ${r.home_by.slice(0, 10)}`
      : `leaving at ${o.leave}`
    : `${r.by === "arrive" ? "arriving by" : "leaving at"} ${r.time || "now"}`;
// Ask the same question again and compare. A change becomes an offer to replan,
// which the rider sends. Nothing is sent to the model on its own.
export async function recheck() {
  if (document.hidden) return;
  for (const [i, entry] of shown.entries()) {
    const back = entry.request.home;
    const fresh = await (back ? checkReturn : planTrip)(entry.request);
    if (fresh.error) {
      $("notice").textContent = "Could not check again. " + fresh.error;
      return;
    }
    const same = fresh.options.find((o) => line(o) === line(entry.option));
    const known = new Set(entry.option.checks.map((c) => c.text));
    // Another trip home may now be the better one. This one still counts while
    // it is among the suitable departures.
    const listed =
      back &&
      !same &&
      fresh.check.pool.some((d) => rides(d) === rides(entry.option));
    const news = listed
      ? []
      : same
        ? same.checks
            .filter(
              (c) =>
                ["blocked", "warning"].includes(c.status) && !known.has(c.text),
            )
            .map((c) => c.text)
        : ["The planner no longer offers this trip."];
    const before = home?.verdict;
    const { home: judged, homeRequest } = entry;
    if (same) shown[i] = { ...option(same.id), home: judged, homeRequest };
    if (listed) shown[i] = { ...entry, trip: fresh };
    if (judged) {
      const again = await checkReturn(homeRequest);
      if (!again.error) shown[i] = { ...shown[i], home: again };
    }
    if (judged || same || listed) {
      home = wayHome(shown);
      if (
        home &&
        worse.indexOf(home.verdict) > worse.indexOf(before) &&
        !news.length
      )
        news.push(home.title + ".");
    }
    if (!news.length) continue;
    draw();
    $("notice").textContent = "Something changed: " + news[0] + " ";
    const b = add($("notice"), "button", "Find another way");
    b.type = "button";
    b.onclick = () =>
      ask(
        `My trip from ${entry.from.name} to ${entry.to.name}, ${timing(entry)}, has a new problem: ${news[0]} Please find another way.`,
      );
    return;
  }
  draw();
  $("notice").textContent = "Checked again. No new problems reported.";
}
onShow((name, entries, finding) => {
  shown = entries;
  home = finding;
  title = name;
  $("notice").textContent = "";
  draw();
});
const soon = new Date(Date.now() + 86400000);
$("time").value =
  new Date(soon - soon.getTimezoneOffset() * 60000).toISOString().slice(0, 11) +
  "14:00";
$("manual").onsubmit = async (e) => {
  e.preventDefault();
  const say = (t) => ($("notice").textContent = t);
  say("Looking up both places…");
  const from = await findPlace({ name: $("from").value });
  const a = from.places?.[0];
  const to = a && (await findPlace({ name: $("to").value, near: a.id }));
  const b = to?.places?.[0];
  if (!a || !b)
    return say("Could not find that place. Add the city or a nearby station.");
  const homeBy = $("home").value;
  if (homeBy && homeBy <= $("time").value)
    return say("Choose a time to be home that is after the trip there.");
  say(`Checking ${a.name}, ${a.area} to ${b.name}, ${b.area}…`);
  heard("", { fresh: true });
  home = null;
  const only = $("surface").checked ? "surface" : "any";
  const trip = await planTrip({
    from: a.id,
    to: b.id,
    time: $("time").value,
    by: $("by").value,
    vehicles: only,
  });
  if (trip.error || !trip.options.length) {
    shown = [];
    draw();
    return say(trip.error || trip.reason);
  }
  shown = trip.options.map((o) => option(o.id));
  title = "Ways to get there";
  draw();
  if (homeBy) {
    say("Checking the way home…");
    // Count from the trip there that the rider is most likely to take.
    const out = shown.find((e) => e.option.status !== "blocked") || shown[0];
    const back = await checkReturn({
      from: b.id,
      to: a.id,
      home_by: homeBy,
      after: out.option.arrive,
      vehicles: only,
    });
    const best = back.options?.[0] && option(back.options[0].id);
    home = back.error
      ? {
          verdict: "unknown",
          title: "The way home could not be checked",
          reasons: [back.error],
          facts: {},
        }
      : best
        ? wayHome([out, best])
        : { ...back.wayHome, facts: {} };
    if (best) shown = [...shown, best];
    title = "There and back";
    draw();
  }
  say(
    `From ${a.name}, ${a.area} to ${b.name}, ${b.area}. Not the right place? Add more detail.`,
  );
};
