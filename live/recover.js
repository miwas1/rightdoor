// What changed, what still holds, and how an alternative compares. Plain rules,
// no model. Options come from the planner. Times are local strings.
import { minutesBetween, vehicles } from "./home.js";
const plain = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/\bstation\b/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
const names = (d) => vehicles(d).map((r) => r.split("|")[0]);
const rides = (d) => vehicles(d).join();
export const sameTrip = (a, b) => rides(a) === rides(b);
// Live times move by a minute or two. That is still the same departure.
export const close = (a, b) =>
  names(a).join() === names(b).join() &&
  Math.abs(minutesBetween(a.leave, b.leave)) <= 5 &&
  Math.abs(minutesBetween(a.arrive, b.arrive)) <= 5;
export const stops = (o) => [
  ...new Set(o.legs.filter((l) => l.ride).flatMap((l) => [l.from, l.to])),
];
export const uses = (o, station) =>
  stops(o).some((s) => plain(s) === plain(station));
// Compare a trip with every departure a new search checked. Returns the new
// problems, or null when the search was too thin to tell.
export function newProblems(option, fresh) {
  const now =
    fresh.known.find((d) => sameTrip(d, option)) ||
    fresh.known.find((d) => close(d, option));
  if (now) {
    const old = new Set(option.checks.map((c) => c.text));
    return now.problems.filter((p) => !old.has(p.text));
  }
  if (fresh.partial) return null;
  const leave = option.leave.slice(11);
  const other = fresh.known
    .filter((d) => names(d).join() === names(option).join())
    .sort(
      (a, b) =>
        Math.abs(minutesBetween(a.leave, option.leave)) -
        Math.abs(minutesBetween(b.leave, option.leave)),
    )[0];
  return [
    {
      status: "blocked",
      text: other
        ? `The ${leave} departure is no longer listed. The same route now leaves at ${other.leave.slice(11)}.`
        : `The ${leave} trip is no longer listed.`,
    },
  ];
}
const sound = (o) => o.status === "clear" || o.status === "unknown";
// The rider's own limits, which no alternative may break.
export function limit(request) {
  if (request.home)
    return request.home_by
      ? { label: "Home by", time: request.home_by, by: "arrive" }
      : null;
  return request.time
    ? {
        label: request.by === "arrive" ? "Arrive by" : "Leave from",
        time: request.time,
        by: request.by,
      }
    : null;
}
export function meets(option, request) {
  const l = limit(request);
  if (request.home && request.after && option.leave < request.after)
    return false;
  return (
    !l || (l.by === "arrive" ? option.arrive <= l.time : option.leave >= l.time)
  );
}
// An alternative must have no reported problem, keep the rider's limits, skip
// the failed stop and leave the rest of the outing as it is.
export function fits(
  option,
  { original, request, station, now, next, before },
) {
  return (
    sound(option) &&
    !sameTrip(option, original) &&
    meets(option, request) &&
    option.leave > now &&
    !(station && uses(option, station)) &&
    !(next && option.arrive > next.leave) &&
    !(before && option.leave < before.arrive)
  );
}
// Least time, changes and street travel. A change counts as five minutes, and
// 50 metres outside a vehicle as one.
const effort = (o) => o.minutes + o.changes * 5 + o.streetMetres / 50;
export const easiest = (list, of = (x) => x) =>
  list.toSorted((a, b) => effort(of(a)) - effort(of(b)))[0];
const shift = (word, n) =>
  `${word} ${Math.abs(n)} min ${n > 0 ? "later" : "earlier"}`;
const reported = (o) =>
  o.status === "blocked" || o.status === "warning"
    ? "Yes"
    : o.status === "unknown"
      ? "None, some parts unconfirmed"
      : "None";
// The rows of the before and after table, and the same in short sentences.
export function compare(original, other, request, station) {
  const row = (name, f) => ({
    name,
    before: f(original),
    after: other && f(other),
  });
  const l = limit(request);
  const rows = [
    row("Leave", (o) => o.leave.slice(11)),
    row("Arrive", (o) => o.arrive.slice(11)),
    row("Changes", (o) => String(o.changes)),
    row("Outside vehicles", (o) => o.streetMetres + " m"),
    row("Reported problem", reported),
    l &&
      row(`${l.label} ${l.time.slice(11)}`, (o) =>
        meets(o, request) ? "Met" : "Not met",
      ),
  ].filter(Boolean);
  if (!other) return { rows, changes: [] };
  const leave = minutesBetween(original.leave, other.leave),
    arrive = minutesBetween(original.arrive, other.arrive),
    street = other.streetMetres - original.streetMetres,
    changes = other.changes - original.changes;
  return {
    rows,
    changes: [
      leave && shift("Leaves", leave),
      arrive && shift("Arrives", arrive),
      changes &&
        `${Math.abs(changes)} ${changes > 0 ? "more" : "fewer"} ${Math.abs(changes) === 1 ? "change" : "changes"}`,
      street &&
        `${Math.abs(street)} m ${street > 0 ? "more" : "less"} outside vehicles`,
      station && "Does not use " + station,
    ].filter(Boolean),
  };
}
// Put new problems first, and drop a "no outage" line that they contradict.
export function withProblems(option, problems) {
  const at = problems.map((p) => plain(p.station)).filter(Boolean);
  return {
    ...option,
    status: [...problems, option].some((p) => p.status === "blocked")
      ? "blocked"
      : "warning",
    checks: [
      ...problems,
      ...option.checks.filter(
        (c) =>
          c.status !== "clear" ||
          !at.some((name) => plain(c.text).includes(name)),
      ),
    ],
  };
}
// Pretend that step-free access at one stop has failed. For replays only.
export const pretend = (station) => ({
  status: "blocked",
  station,
  text: `Replay, not a real report: step-free access at ${station} is out.`,
});
