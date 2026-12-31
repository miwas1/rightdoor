import "./design.js";

import { stations } from "./stations.js";
import { cautiousText } from "./caution.js";
const $ = (id) => document.getElementById(id);
const time = (t) =>
  new Date(t).toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
const link = (id, label) =>
  '<a href="https://www.mbta.com/stops/' + id + '">' + label + " ↗</a>";
const options = Object.entries(stations)
  .map(([id, name]) => '<option value="' + id + '">' + name + "</option>")
  .join("");
$("page").innerHTML = `<section class="hero"><div class="intro">
<div class="pill">Boston · Accessible transit</div><h1>Find your<br><em>way in.</em></h1>
<p>Plan a subway trip, compare step-free transfers and check elevator alerts before you leave.</p>
<a class="launch" href="#plan">Check my journey →</a></div>
<div class="scene"><img src="/panorama.svg" alt="Illustration of a ramp leading into a transit station"><div class="ticket">Greater Boston <span>MassDOT</span></div></div></section>
<form class="box journey" id="plan" tabindex="-1"><div class="row"><h2>Your journey</h2><span class="tag">Eastern time</span></div>
<div class="controls"><label>From<select id="from">${options}</select></label><label>To<select id="to">${options}</select></label>
<div><label><input id="step" type="checkbox" checked> Accessible trains only</label>
<label><input id="watch" type="checkbox"> Refresh every minute</label></div>
<button class="primary" id="go">Check trains →</button></div>
<p>All 124 MBTA subway stations · Up to three changes · Framingham direct service. <a href="https://www.mbta.com/trip-planner">Open MBTA trip planner ↗</a></p></form>
<form class="box ask-bar" id="ask"><label for="question">Or ask in your own words</label>
<div class="ask-row"><input id="question" maxlength="300" autocomplete="off" required placeholder="How do I get from Harvard to Airport by wheelchair?"><button class="primary">Ask →</button></div>
<div class="chips"><button type="button">North Station to South Station by wheelchair. Why that route?</button><button type="button">Which transfers from Harvard to Airport avoid elevator outages?</button></div></form>
<p role="status" id="notice"></p><div id="results"></div><section id="access"><h2>Station access</h2><div class="grid" id="stations"></div></section>
<p>Data provided by MassDOT. RightDoor is independent. Predictions change and elevator availability can change without notice. Confirm your route with the <a href="https://www.mbta.com/accessibility">MBTA accessibility team</a> or check <a href="https://www.mbta.com/alerts">official alerts</a>.</p>`;
// Keep the answer beside the trip, ahead of the long station directory. The
// assistant stays outside #page, whose button styles would reach into the chat.
const credit = $("page").lastElementChild;
$("assistant").after($("access"), credit);
const params = new URLSearchParams(location.search);
for (const key of ["from", "to"])
  $(key).value = Object.hasOwn(stations, params.get(key))
    ? params.get(key)
    : key === "from"
      ? "place-pktrm"
      : "place-sstat";
function add(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
const sourceLabel = (t) =>
  t.source === "schedule"
    ? "Scheduled"
    : t.source === "mixed"
      ? "Predicted + scheduled"
      : "Predicted";
function itinerary(el, t) {
  for (const [index, leg] of t.legs.entries()) {
    const row = add(el, "div", "");
    row.className = "train-leg";
    const label = add(
      row,
      "strong",
      leg.route.replace("Green-", "Green ") + " · " + leg.to,
    );
    label.dataset.line = leg.route.split("-")[0];
    add(
      row,
      "p",
      time(leg.leave) + " → " + time(leg.reach) + " · " + sourceLabel(leg),
    );
    add(
      row,
      "small",
      "Board at " +
        leg.from +
        " · " +
        (leg.departurePlatform?.name || "Platform unverified"),
    );
    add(
      row,
      "small",
      "Arrive · " + (leg.arrivalPlatform?.name || "Platform unverified"),
    );
    const change = t.transfers[index];
    if (change) {
      const margin = add(el, "div", "Change at " + change.name);
      margin.className = "change";
      add(
        margin,
        "small",
        Math.floor(change.waitSeconds / 60) +
          " min between trains · allow " +
          Math.ceil(change.minimumSeconds / 60) +
          " min for wheelchair transfer",
      );
    }
  }
}
function why(el, t) {
  if (!t?.detour) return;
  const note = add(el, "div", "Why pass " + t.detour.passes + "?");
  note.className = "why";
  add(note, "small", t.detour.reason);
}
function panel(s) {
  const el = add($("stations"), "div", "");
  el.className = "box";
  add(el, "h3", s.name);
  if (s.eligible !== undefined)
    add(
      el,
      "strong",
      s.eligible
        ? "Transfer station"
        : "Transfer excluded · access or service unverified",
    );
  if (s.address) add(el, "p", s.address);
  add(
    el,
    "strong",
    s.boarding === 1
      ? "Listed for wheelchair boarding"
      : s.boarding === 2
        ? "Boarding listed as inaccessible"
        : "Boarding access unknown",
  );
  add(
    el,
    "p",
    !s.alertsComplete
      ? "Alert coverage incomplete. Check official alerts before travel."
      : s.alerts.length
        ? "Active alerts · " + time(s.alertsAt)
        : "No active alerts returned · " + time(s.alertsAt),
  );
  for (const alert of s.alerts || []) {
    const warning = add(el, "div", "");
    warning.className = "warning";
    add(warning, "strong", alert.header);
    if (alert.guidance) add(warning, "p", alert.guidance);
  }
  if (s.elevators?.length) {
    const d = add(el, "details", "");
    add(d, "summary", s.elevators.length + " elevator locations");
    for (const name of s.elevators) add(d, "p", name);
  } else
    add(
      el,
      "p",
      s.elevators ? "No elevators listed" : "Elevator directory unavailable",
    );
  el.insertAdjacentHTML(
    "beforeend",
    link(s.stationId || s.id, "Open official station page"),
  );
}
let version = 0,
  lastTrip,
  timer,
  expiry;
function clear() {
  $("evidence").hidden = true;
  clearTimeout(expiry);
  clearTimeout(timer);
  $("results").replaceChildren();
  $("stations").replaceChildren();
}
function schedule() {
  clearTimeout(timer);
  if ($("watch").checked && !document.hidden)
    timer = setTimeout(() => check(true), 60000);
}
export async function check(refresh = false) {
  const n = ++version;
  const from = $("from").value,
    to = $("to").value;
  clear();
  $("notice").textContent = "Checking MBTA predictions and alerts…";
  if (from === to) {
    $("notice").textContent = "Choose two different stations.";
    return;
  }
  const query = new URLSearchParams({ from, to });
  history.replaceState(null, "", "/?" + query + location.hash);
  try {
    const r = await fetch("/api/journey?" + query, {
      signal: AbortSignal.timeout(13000),
    });
    if (!r.ok) throw Error();
    const data = await r.json();
    if (n !== version) return;
    const stops = [data.from, data.to, ...(data.transferStations || [])],
      out = $("results");
    stops.forEach(panel);

    const filtered = data.trips?.filter(
      (t) => !$("step").checked || t.accessible === true,
    );
    const best = filtered?.[0];
    const evidence = $("evidence");
    evidence.replaceChildren();
    add(
      evidence,
      "strong",
      data.from.name +
        " → " +
        data.to.name +
        " · " +
        time(data.checked) +
        " ET",
    );
    add(
      evidence,
      "p",
      best
        ? sourceLabel(best) +
            " arrival at " +
            time(best.reach) +
            " · " +
            (best.arrivalPlatform?.name
              ? "Arrival platform: " + best.arrivalPlatform.name
              : "Arrival platform unverified")
        : "No matched departure. Platform unverified.",
    );
    if (best?.detour) add(evidence, "p", best.detour.reason);
    add(
      evidence,
      "small",
      "Station alerts do not establish which exit you need. Confirm the step-free path with MBTA.",
    );
    evidence.hidden = false;
    const issues = stops.some(
      (s) =>
        !s.alertsComplete ||
        s.boarding !== 1 ||
        s.alerts.some(
          (a) =>
            !a.routes?.length ||
            a.effect === "ELEVATOR_CLOSURE" ||
            filtered?.some((t) =>
              (t.legs || [t]).some((l) => a.routes.includes(l.route)),
            ),
        ),
    );
    $("notice").textContent =
      (refresh && lastTrip && lastTrip !== best?.trip
        ? "Departures changed. "
        : "") +
      data.from.name +
      " → " +
      data.to.name +
      " · Checked " +
      time(data.checked) +
      " ET" +
      (issues ? " · Review station warnings before travel." : "");
    lastTrip = best?.trip;
    add(
      out,
      "h2",
      data.requiresTransfer ? "Connecting trains" : "Upcoming direct trains",
    );
    if (data.predictionsAvailable === false)
      add(
        out,
        "p",
        "Live train predictions unavailable. Check MBTA before leaving.",
      ).className = "warning";
    if (data.requiresTransfer) {
      add(
        out,
        "p",
        data.transferDataCurrent
          ? "Changes use MBTA wheelchair transfer times plus a buffer. We exclude stations with incomplete alerts or reported elevator closures. Confirm the path before travel."
          : "Transfer information expired. Check MBTA for connections.",
      );
      const excluded = stops
        .filter((s) => s.eligible === false)
        .map((s) => s.name);
      if (excluded.length)
        add(
          out,
          "p",
          "Excluded from transfers · " + excluded.join(", "),
        ).className = "warning";
    }
    if (
      filtered
        ?.slice(0, 3)
        .some((t) => ["schedule", "mixed"].includes(t.source))
    )
      add(
        out,
        "p",
        "Scheduled times come from the MBTA timetable. They are not live predictions. Check again closer to departure.",
      );
    if ([data.from, data.to].some((s) => s.boarding !== 1))
      add(
        out,
        "p",
        "Wheelchair boarding is unavailable or unverified at an endpoint. The train filter checks equipment only.",
      ).className = "warning";
    if (issues)
      add(
        out,
        "p",
        "Service or access may be affected. Check the station details below.",
      ).className = "warning";
    if (!best)
      add(
        out,
        "p",
        !data.trips
          ? "Train predictions unavailable. Check the MBTA trip planner."
          : data.trips.length
            ? "No train with confirmed accessible equipment was returned."
            : "No matching journey in the current window. Check MBTA for later service or alternatives.",
      );
    else {
      const grid = add(out, "div", "");
      grid.className = "grid";
      for (const [i, t] of filtered.slice(0, 3).entries()) {
        const el = add(grid, "article", "");
        el.className = "box";
        add(
          el,
          "span",
          i === 0 ? "Earliest arrival" : "Alternative " + i,
        ).className = "pill";
        add(el, "h3", time(t.leave) + " → " + time(t.reach));
        add(
          el,
          "p",
          sourceLabel(t) +
            (t.legs
              ? " · " +
                t.transfers.length +
                (t.transfers.length === 1 ? " change" : " changes")
              : " · Direct"),
        );
        if (t.legs) {
          itinerary(el, t);
          if (i === 0) why(el, t);
          add(
            el,
            "p",
            t.accessible === true
              ? "All trains listed as accessible"
              : "Train accessibility unverified or unavailable",
          );
          continue;
        }
        add(
          el,
          "p",
          "Board · " + (t.departurePlatform?.name || "Platform unverified"),
        );
        add(
          el,
          "p",
          "Arrive · " + (t.arrivalPlatform?.name || "Platform unverified"),
        );
        add(el, "strong", t.route + " · " + (t.toward || data.to.name));
        add(
          el,
          "p",
          t.accessible === true
            ? "Train listed as accessible"
            : t.accessible === false
              ? "Train listed as inaccessible"
              : "Equipment access unknown",
        );
        const a = add(el, "a", "See route and stops ↗");
        a.href =
          "https://www.mbta.com/schedules/" +
          encodeURIComponent(t.route) +
          "/line";
      }
    }
    if (data.from.coordinates && data.to.coordinates) {
      const directions = add(out, "p", "");
      const map = add(directions, "a", "Open this trip in Google Maps ↗");
      map.href =
        "https://www.google.com/maps/dir/?" +
        new URLSearchParams({
          api: "1",
          origin: data.from.coordinates.join(","),
          destination: data.to.coordinates.join(","),
          travelmode: "transit",
        });
      add(directions, "small", " · Check step-free routing in Maps.");
    }
    expiry = setTimeout(() => {
      $("evidence").hidden = true;
      out.replaceChildren();
      $("stations").replaceChildren();
      $("notice").textContent =
        "Results expired. Check trains again for current conditions.";
    }, 90000);
    return { ...data, trips: filtered ?? null };
  } catch {
    if (n === version) {
      clear();
      $("notice").textContent =
        "Cannot reach transit data. Check the official MBTA links below.";
    }
  } finally {
    if (n === version) schedule();
  }
}
$("plan").onsubmit = (e) => {
  e.preventDefault();
  check();
};
for (const key of ["from", "to", "step"]) $(key).onchange = () => check();
$("watch").onchange = schedule;
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) check(true);
  else clearTimeout(timer);
});
check();
// Answers from a visitor's own model skip our Worker, so apply the same
// elevator guard here before the page shows them.
function guard(engine) {
  const streamTurn = engine.streamTurn.bind(engine);
  engine.streamTurn = (...args) => {
    const stream = streamTurn(...args);
    return {
      steer: (text) => stream.steer(text),
      async *[Symbol.asyncIterator]() {
        for await (const event of stream)
          yield event.type === "turn.completed" && event.result?.text
            ? {
                ...event,
                result: {
                  ...event.result,
                  text: cautiousText(event.result.text),
                },
              }
            : event;
      },
    };
  };
}
// The runtime's panel lists sites. Show the second agent on this one too.
function showAdvisor(trace) {
  const node = document.createElement("div");
  node.className = "ns-anode idle advisor";
  node.innerHTML =
    '<span class="ns-aicon" aria-hidden="true">♿</span><div class="ns-ameta"><div class="ns-aname">Access advisor</div><div class="ns-arole">checks transfers and elevators</div></div><span class="ns-adot"></span>';
  $("ns-anodes").after(node);
  trace.addEventListener("event", ({ detail: e }) => {
    const state =
      e.phase === "start" && e.kind === "run"
        ? "idle"
        : e.kind === "agent" && e.agent === "access_advisor"
          ? { start: "active", end: "done" }[e.phase]
          : null;
    if (state) node.className = "ns-anode advisor " + state;
  });
}
const assistant = import("/runtime/index.js")
  .then(({ boot }) => boot("#agent-app", { originUrl: location.origin + "/" }))
  .then(({ engine, trace }) => {
    guard(engine);
    showAdvisor(trace);
    const log = $("ns-msgs");
    log.tabIndex = 0;
    log.setAttribute("role", "log");
    log.setAttribute("aria-label", "Trip conversation");
    log.setAttribute("aria-live", "polite");
    log.setAttribute("aria-relevant", "additions text");
    $("ns-input").setAttribute("aria-label", "Ask a question about your trip");
    $("ns-send").setAttribute("aria-label", "Send trip question");
    $("peerCheck").disabled = false;
    $("peerCheck").onclick = () => {
      const input = $("ns-input");
      input.value =
        "Ask StepFree to check elevator alerts for " +
        stations[$("to").value] +
        ".";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    };
    return true;
  })
  .catch(() => {
    $("agent-app").textContent =
      "The assistant could not load. Reload to reconnect.";
  });
async function ask(text) {
  $("assistant").scrollIntoView();
  if (!(await assistant)) return;
  const input = $("ns-input");
  input.value = text;
  $("ns-send").click();
  $("agent-app").scrollIntoView();
  input.focus({ preventScroll: true });
}
$("ask").onsubmit = (e) => {
  e.preventDefault();
  const text = $("question").value.trim();
  if (text) ask(text);
};
for (const chip of document.querySelectorAll("#ask .chips button"))
  chip.onclick = () => {
    $("question").value = chip.textContent;
    ask(chip.textContent);
  };
