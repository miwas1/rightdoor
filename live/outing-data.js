import {
  deadlineAfter,
  dropsDeadline,
  homeDeadline,
  judgeHome,
} from "./home.js";
// Places and trips this page has looked up. Agents refer to them by short ids, so
// a model never has to copy a route or a time.
const places = new Map(),
  options = new Map();
let count = 0,
  show = () => {};
export const onShow = (fn) => (show = fn);
// What the rider said, and the trips out. Both belong to this page only.
let stated = null,
  current = false,
  outward = [],
  refused = "";
// Note a deadline to be home from the rider's own words, so that no model can
// read "home by 6" as leaving at 6. It binds while that message is answered.
// Later it only fills a gap, because the rider may have changed their mind.
export function heard(text, { fresh, steer } = {}) {
  const found = homeDeadline(text);
  if (found || fresh || dropsDeadline(text)) stated = found;
  current = !!found || (!!steer && current);
  if (fresh) outward = [];
  refused = "";
}
// When the rider reaches a place, from the last trip planned to it.
const reached = (id) => outward.findLast((t) => t.to === id)?.at;
const deadline = (after) =>
  stated && after ? deadlineAfter(stated, after) : undefined;
const returning = ({ from, to }) =>
  outward.some((t) => t.from === to && t.to === from);
async function get(path, params) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v),
  );
  try {
    const r = await fetch(path + "?" + query, {
      signal: AbortSignal.timeout(45000),
    });
    return await r.json();
  } catch {
    return { error: "The search did not answer. Try again." };
  }
}
export async function findPlace({ name, near }) {
  const data = await get("/api/places", { q: name, near });
  for (const p of data.places || []) places.set(p.id, p);
  return data;
}
// Lists that the page needs and a model does not. They survive on the object but
// are left out of what agents read.
function hide(trip, lists) {
  for (const [name, value] of Object.entries(lists))
    Object.defineProperty(trip, name, { value });
  return trip;
}
// Give each option a short id and remember what it belongs to.
function keep(trip, request) {
  const known = (id) => places.get(id) || { name: "Selected place" };
  count++;
  trip.options.forEach((o, i) => {
    o.id = count + "ABCDE"[i];
    options.set(o.id, {
      trip,
      request,
      option: o,
      from: known(request.from),
      to: known(request.to),
    });
  });
  return trip;
}
export async function planTrip(request) {
  const { from, to, time, by, avoid, vehicles } = request;
  const back = returning(request);
  // If the trip home leaves at the hour they must be home, or gets there later,
  // plan it to arrive by then instead.
  const homeBy = back && current && deadline(reached(from));
  if (homeBy && time && (by === "arrive" ? time > homeBy : time === homeBy))
    return {
      note: `The rider must be home by ${homeBy.slice(11)}, so this was planned to arrive by then.`,
      ...(await checkReturn({ from, to, home_by: homeBy, avoid, vehicles })),
    };
  const leg = { from, to, at: by === "arrive" ? time : undefined };
  if (!back) outward.push(leg);
  const found = await get("/api/trip", request);
  if (found.error) return found;
  const { known, partial, ...trip } = found;
  hide(trip, { known, partial });
  leg.at ||= trip.options.find((o) => o.status !== "blocked")?.arrive;
  return keep(trip, request);
}
// Will I get home? Always works back from the time to be home.
export async function checkReturn(input) {
  const { from, to, avoid, vehicles } = input;
  const after = input.after || reached(from),
    said = deadline(after);
  let homeBy = input.home_by || said;
  if (current && said && homeBy > said) homeBy = said;
  const params = { from, to, homeBy, after, avoid, vehicles };
  const found = await get("/api/return", params);
  if (found.error) return found;
  const { check, known, partial, ...trip } = found;
  hide(trip, { check, known, partial });
  keep(trip, { from, to, home_by: homeBy, after, avoid, vehicles, home: true });
  const { verdict, title, reasons, facts } = judgeHome(
    check,
    trip.options[0],
    after,
  );
  return hide(
    { ...trip, wayHome: { verdict, title, reasons, ...facts } },
    { check, known, partial },
  );
}
// The finding for the trips on show, whichever trip home was chosen.
export function wayHome(entries) {
  const back = entries.findLast((e) => e.home || e.trip.check);
  if (!back) return null;
  const names = { at: back.from.name, to: back.to.name };
  if (back.home?.error)
    return {
      ...names,
      verdict: "unknown",
      title: "The way home could not be checked",
      reasons: [back.home.error],
      facts: {},
    };
  const out = entries.findLast((e) => e.request.to === back.request.from);
  return {
    ...names,
    ...judgeHome(
      back.home?.check || back.trip.check,
      back.option,
      out?.trip.zone === back.trip.zone ? out?.option.arrive : undefined,
    ),
  };
}
export const option = (id) => options.get(id);
// The time now where a trip runs, in the planner's own format.
export const nowIn = (zone) =>
  new Date()
    .toLocaleString("sv-SE", { timeZone: zone })
    .slice(0, 16)
    .replace(" ", "T");
// Ask again for a trip that is already on show.
export function again(entry, more) {
  const request = { ...(entry.homeRequest || entry.request), ...more };
  const now = nowIn(entry.trip.zone);
  if (request.by !== "arrive" && request.time < now) request.time = now;
  return entry.homeRequest || request.home
    ? checkReturn(request)
    : planTrip(request);
}
// Look for another way, one search at a time to spare the free route service.
// The rider's own limits go into every search.
export async function findAnother(entry, { station, seed = [], ok }) {
  const base = entry.homeRequest || entry.request;
  const avoid = [base.avoid, station].filter(Boolean).join("|") || undefined;
  let found = seed.filter(ok),
    failed = false;
  const tries = [
    station && { avoid },
    base.vehicles !== "surface" && { avoid, vehicles: "surface" },
  ].filter(Boolean);
  for (const more of tries) {
    if (found.length) break;
    const trip = await again(entry, more);
    if (trip.error) failed = true;
    else found = trip.options.map((o) => option(o.id)).filter(ok);
  }
  return { found, failed };
}
export async function showOuting({ title, options: ids }) {
  const entries = ids.map((id) => options.get(id.toUpperCase()));
  if (!entries.length || entries.some((e) => !e))
    return { error: "Unknown option id. Use ids from website_plan_trip." };
  // Every outing with a way back is checked, whichever tool planned it.
  const i = entries.findLastIndex(
    (e, n) => n && e.request.to === entries[0].request.from,
  );
  if (i > 0) {
    const { request, option: o, trip } = entries[i],
      { from, to, by, time } = request,
      after = entries[i - 1].option.arrive;
    const home_by =
      request.home_by ||
      (current && deadline(after)) ||
      (by === "arrive" ? time : undefined);
    const homeRequest = { from, to, home_by, after };
    const home = trip.check ? null : await checkReturn(homeRequest);
    if (home) entries[i] = { ...entries[i], home, homeRequest };
    const best = home?.options?.[0],
      key = [from, to, home_by].join();
    if (
      best &&
      home_by &&
      o.arrive > home_by &&
      home.wayHome.verdict !== "none" &&
      refused !== key
    ) {
      refused = key;
      return {
        error: `Option ${ids[i]} gets home at ${o.arrive.slice(11)}, after the ${home_by.slice(11)} deadline. Show option ${best.id} instead. It leaves at ${best.leave.slice(11)} and gets home at ${best.arrive.slice(11)}.`,
      };
    }
  }
  const home = wayHome(entries);
  // While a problem waits for the rider's answer, new trips are only proposed.
  if (show(title, entries, home) === "proposed")
    return {
      proposed: true,
      note: "The page shows this beside the current plan and asks the rider. Nothing has changed yet. Say that they can accept it or keep their plan.",
    };
  return {
    shown: entries.length,
    wayHome: home
      ? { title: home.title, reasons: home.reasons, ...home.facts }
      : undefined,
  };
}
