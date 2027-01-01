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
  again,
  findAnother,
  nowIn,
} from "./outing-data.js";
import { spell } from "./home.js";
import {
  close,
  compare,
  easiest,
  fits,
  limit,
  meets,
  newProblems,
  pretend,
  sameTrip,
  stops,
  uses,
  withProblems,
} from "./recover.js";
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
  recovery = replay = null;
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
  return el;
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
  timer,
  busy = false,
  recovery = null, // Problems waiting for the rider's answer.
  replay = null; // A pretend fault, and the real plan to go back to.
const say = (text) => ($("notice").textContent = text);
const isBack = (e) => !!(e.request.home || e.homeRequest);
const sameEnds = (a, b) =>
  a.from.name === b.from.name && a.to.name === b.to.name;
// A plan has one trip each way. Before that, the page only lists options.
const isPlan = () =>
  shown.length > 0 &&
  shown.every((e, i) => !shown.some((x, j) => j < i && sameEnds(e, x)));
const leg = (e) =>
  isBack(e) ? "way home" : shown.some(isBack) ? "way there" : "trip";
const limits = (e) =>
  e.homeRequest ? { ...e.homeRequest, home: true } : e.request;
const button = (parent, text, onclick, className) => {
  const b = add(parent, "button", text, className);
  b.type = "button";
  b.onclick = onclick;
  return b;
};
// Redrawing removes the button that was pressed, so move focus to the plan.
function settle(text) {
  draw();
  say(text);
  $("outing").querySelector("h2")?.focus();
}
function choose(entry) {
  shown = shown.filter((e) => e === entry || !sameEnds(e, entry));
  home = wayHome(shown) || home;
  title = shown.some(isBack) ? "Your outing" : "Your trip";
  settle(`You chose the ${entry.option.leave.slice(11)} trip.`);
}
function draw() {
  const out = $("outing");
  out.replaceChildren();
  if (!shown.length) return;
  add(out, "h2", title).tabIndex = -1;
  if (replay) {
    const el = add(out, "div", undefined, "box replaying");
    add(el, "strong", "Replay. This fault is not real. ");
    el.append(
      `RightDoor is pretending that step-free access at ${replay.station} is out. The alternatives are real searches.`,
    );
    button(el, "Stop the replay", stopReplay);
  }
  if (recovery) for (const item of recovery) problemPanel(out, item);
  // A replay cannot change the operator's reports, so say what it would mean.
  const hurt = replay && shown.find((e) => isBack(e) && failed(e));
  if (home)
    homePanel(
      out,
      hurt
        ? {
            ...home,
            verdict: "risk",
            title: "Your way home is at risk",
            reasons: [pretend(replay.station).text],
            facts: {},
          }
        : home,
    );
  // With a way home to judge, keep the two directions apart.
  const back = shown.filter((e) => home && isBack(e));
  const there = shown.filter((e) => !back.includes(e));
  const plan = isPlan();
  for (const [name, list] of [
    ["Way there", there],
    ["Way home", back],
  ]) {
    if (!list.length) continue;
    if (back.length) add(out, "h3", name, "way");
    const grid = add(out, "div", undefined, "trips");
    for (const entry of list) {
      const el = card(grid, entry, back.length ? "h4" : "h3");
      if (!plan && list.length > 1 && entry.option.status !== "blocked")
        button(el, "Choose this trip", () => choose(entry)).setAttribute(
          "aria-label",
          `Choose this trip, leaving at ${entry.option.leave.slice(11)}`,
        );
    }
  }
  if (!plan)
    return add(
      out,
      "p",
      "Choose a trip and RightDoor can watch it. If something breaks, it looks for another way.",
    );
  if (!replay && !recovery) tools(out);
}
const failed = (e) =>
  e.option.checks.some((c) => c.text === pretend(replay?.station).text);
function tools(out) {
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
  button(out, "Check now", recheck).id = "check-now";
  const open = shown.filter((e) => e.option.leave > nowIn(e.trip.zone));
  const list = [...new Set(open.flatMap((e) => stops(e.option)))];
  if (!list.length) return;
  const box = add(out, "details", undefined, "box replay");
  add(box, "summary", "See what happens if a lift fails");
  add(
    box,
    "p",
    "This is a replay. RightDoor pretends that one stop has no step-free access and looks for another way. Your real plan comes back when you stop it.",
  );
  const pick = add(box, "label", "Stop that fails ");
  const select = add(pick, "select");
  select.id = "fail-at";
  for (const name of list) {
    const where = open.filter((e) => uses(e.option, name)).map(leg);
    add(select, "option", `${name} (${where.join(" and ")})`).value = name;
  }
  button(box, "Start the replay", () => startReplay(select.value), "primary");
}
// One affected trip: what happened, what still holds, and the two side by side.
function problemPanel(out, item) {
  const entry = shown[item.i],
    { alternative: other, problems } = item,
    name = leg(entry),
    request = limits(entry);
  const el = add(out, "section", undefined, "box recover");
  const id = "recover-" + item.i;
  el.setAttribute("aria-labelledby", id);
  if (replay) add(el, "span", "Replay", "pill");
  add(el, "h3", `Your ${name} needs attention`).id = id;
  const ul = add(el, "ul");
  for (const p of problems) {
    const li = add(ul, "li", p.text);
    if (p.officialAlternative)
      add(li, "small", `${p.source} advice: ${p.officialAlternative}`);
  }
  for (const e of shown)
    if (e !== entry && !recovery.some((x) => shown[x.i] === e))
      add(el, "p", `Your ${leg(e)} is not affected and stays as it is.`);
  if (item.searching) add(el, "p", "Looking for another way…");
  else if (!other) {
    const l = limit(request);
    add(
      el,
      "p",
      (item.failed
        ? "A route search did not answer, so there may be another way that is not shown here."
        : "No other way without a reported problem was found") +
        (item.failed
          ? ""
          : l
            ? ` that keeps to “${l.label.toLowerCase()} ${l.time.slice(11)}”.`
            : "."),
    );
  } else {
    const { rows, changes } = compare(
      entry.option,
      other.option,
      request,
      item.station && !uses(other.option, item.station) && item.station,
    );
    if (!meets(other.option, request))
      add(
        el,
        "p",
        "This alternative breaks a limit you set. Accept it only if that is fine.",
        "warning",
      );
    const table = add(el, "table");
    add(table, "caption", `Your ${name}, before and after`);
    const head = add(add(table, "thead"), "tr");
    for (const text of ["", "Current", "Alternative"])
      if (text) add(head, "th", text).scope = "col";
      else add(head, "td");
    const body = add(table, "tbody");
    for (const r of rows) {
      const tr = add(body, "tr", undefined, r.before === r.after ? "" : "diff");
      add(tr, "th", r.name).scope = "row";
      add(tr, "td", r.before);
      add(tr, "td", r.after);
    }
    add(el, "p", "What changes: " + changes.join(". ") + ".");
    if (isBack(entry)) {
      const then = wayHome(shown.with(item.i, other));
      if (then) add(el, "p", `With this change: ${then.title}.`);
    }
    const more = add(el, "details");
    add(more, "summary", "Review the alternative step by step");
    card(more, other, "h4");
  }
  const row = add(el, "div", undefined, "actions");
  if (other) button(row, "Use this alternative", () => accept(item), "primary");
  button(row, "Keep current plan", () => keepPlan(item));
  // The agents only ever hear about real problems.
  if (!replay)
    button(row, "Ask RightDoor for another way", () =>
      ask(
        `My ${name} from ${entry.from.name} to ${entry.to.name}, ${timing(entry)}, has a new problem: ${problems[0].text} Please find another way.${shown.length > 1 ? " Keep my other trip as it is." : ""}`,
      ),
    );
}
function done(item) {
  recovery = recovery.filter((x) => x !== item);
  if (!recovery.length) recovery = null;
}
function accept(item) {
  const entry = shown[item.i],
    { alternative: other } = item;
  if (other.option.leave <= nowIn(other.trip.zone)) {
    item.alternative = null;
    return settle("That alternative has already left. Check again.");
  }
  const name = leg(entry),
    kept = shown.filter((e) => e !== entry).map(leg);
  shown = shown.with(item.i, other);
  home = wayHome(shown) || home;
  done(item);
  settle(
    `Your ${name} now leaves at ${other.option.leave.slice(11)} and arrives at ${other.option.arrive.slice(11)}.` +
      (kept.length && !recovery ? ` Your ${kept.join(" and ")} was kept.` : ""),
  );
}
function keepPlan(item) {
  const name = leg(shown[item.i]);
  done(item);
  settle(`You kept your ${name}. Its warning stays on the card.`);
}
const worse = ["good", "tight", "risk", "none"];
const timing = (entry) => {
  const r = limits(entry),
    l = limit(r);
  if (r.home)
    return l
      ? `to be home by ${l.time.slice(11)} on ${l.time.slice(0, 10)}`
      : `leaving at ${entry.option.leave}`;
  return `${r.by === "arrive" ? "arriving by" : "leaving at"} ${r.time || "now"}`;
};
// Look for a way around each problem. Nothing changes until the rider agrees.
async function recover(items) {
  const mine = (recovery = items.map((x) => ({ ...x, searching: true })));
  draw();
  const names = mine.map((x) => leg(shown[x.i])).join(" and your ");
  const lead =
    (replay ? "Replay. " : "") +
    `Your ${names} ${mine.length > 1 ? "need" : "needs"} attention.`;
  say(lead + " Looking for another way…");
  for (const item of mine) {
    const entry = shown[item.i],
      { trip, option: original } = entry;
    const before = shown[item.i - 1]?.option,
      changed = mine.find((x) => x.i === item.i - 1)?.alternative?.option;
    const ok = (e) =>
      fits(e.option, {
        original,
        request: limits(entry),
        station: item.station,
        now: nowIn(trip.zone),
        next: shown[item.i + 1]?.option,
        before: changed && changed.arrive > before.arrive ? changed : before,
      });
    const { found, failed } = await findAnother(entry, { ...item, ok });
    if (!recovery?.includes(item)) continue;
    // An agent may have offered one in the meantime.
    if (item.searching) {
      // The way home search already puts a trip with a later one to spare first.
      item.alternative = isBack(entry)
        ? found[0]
        : easiest(found, (e) => e.option);
      item.failed = failed;
      item.searching = false;
    }
    draw();
  }
  if (!recovery) return;
  const ready = recovery.filter((x) => x.alternative).length;
  say(
    `${lead} ${ready ? "Compare the alternative and choose." : "No suitable alternative was found."}`,
  );
}
// Ask the same question again and compare. Nothing is sent to a model.
export async function recheck() {
  if (document.hidden || busy || recovery || replay || !isPlan()) return;
  busy = true;
  try {
    const plan = shown,
      next = [...plan],
      items = [],
      notes = [];
    for (const [i, entry] of plan.entries()) {
      const { option: o, trip } = entry,
        now = nowIn(trip.zone);
      if (o.arrive <= now) continue;
      if (o.leave <= now) {
        notes.push(`Your ${leg(entry)} has started, so it was not checked.`);
        continue;
      }
      const fresh = await again(entry);
      // The rider moved on while this was running.
      if (shown !== plan || replay) return;
      if (fresh.error) {
        notes.push(`Could not check your ${leg(entry)} again. ${fresh.error}`);
        continue;
      }
      const problems = newProblems(o, fresh);
      if (!problems) {
        notes.push(`Could not fully check your ${leg(entry)}. Try again soon.`);
        continue;
      }
      const seed = fresh.options.map((x) => option(x.id));
      const same =
        seed.find((e) => sameTrip(e.option, o)) ||
        seed.find((e) => close(e.option, o));
      next[i] = {
        ...entry,
        option: problems.length ? withProblems(o, problems) : same?.option || o,
        ...(entry.homeRequest ? { home: fresh } : { trip: fresh }),
      };
      const station = problems.find((p) => p.station)?.station;
      if (problems.length) items.push({ i, problems, station, seed });
    }
    const before = home?.verdict;
    shown = next;
    home = wayHome(shown) || home;
    if (items.length) return await recover(items);
    draw();
    if (worse.indexOf(home?.verdict) > worse.indexOf(before)) {
      say(`Something changed. ${home.title}. ${home.reasons[0] || ""} `);
      const back = shown.find(isBack);
      button($("notice"), "Find another way", () =>
        ask(
          `My way home from ${back.from.name} to ${back.to.name}, ${timing(back)}, got worse: ${home.reasons[0] || home.title} Please find another way.`,
        ),
      );
    } else say(notes.join(" ") || "Checked again. No new problems reported.");
  } finally {
    busy = false;
  }
}
function startReplay(station) {
  replay = { station, shown, home };
  const items = [];
  shown = shown.map((entry, i) => {
    const { option: o, trip } = entry;
    if (!uses(o, station) || o.leave <= nowIn(trip.zone)) return entry;
    const problems = [pretend(station)];
    items.push({ i, problems, station });
    return { ...entry, option: withProblems(o, problems) };
  });
  recover(items);
}
function stopReplay() {
  ({ shown, home } = replay);
  replay = recovery = null;
  settle("The replay has ended. Your real plan is back.");
}
onShow((name, entries, finding) => {
  // With a problem open, an agent's trip is an offer. The rider decides.
  const offers = (!replay && recovery ? recovery : []).filter((item) => {
    const now = shown[item.i];
    const other = entries.find(
      (e) => sameEnds(e, now) && !sameTrip(e.option, now.option),
    );
    if (other) Object.assign(item, { alternative: other, searching: false });
    return other;
  });
  if (offers.length) {
    draw();
    say("RightDoor found another way. Compare it with your plan and choose.");
    return "proposed";
  }
  recovery = replay = null;
  shown = entries;
  home = finding;
  title = name;
  say("");
  draw();
});
const soon = new Date(Date.now() + 86400000);
$("time").value =
  new Date(soon - soon.getTimezoneOffset() * 60000).toISOString().slice(0, 11) +
  "14:00";
$("manual").onsubmit = async (e) => {
  e.preventDefault();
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
  home = recovery = replay = null;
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
