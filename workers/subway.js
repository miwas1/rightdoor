import { paths, parents, changes, validUntil } from "./subway-data.js";
import { stations } from "../live/stations.js";

// Use canonical patterns to pick candidate interchanges. The timetable or
// prediction must still independently match every leg and actual platform.
const lines = paths.map(([route, ...ids]) => ({
  route,
  ids,
  places: ids.map((k) => parents[k]),
}));
const at = new Map();
for (const line of lines)
  line.places.forEach((place, i) => {
    if (!at.has(place)) at.set(place, []);
    if (i + 1 < line.ids.length) at.get(place).push({ line, i });
  });
export function serves(k, route) {
  return lines.some((l) => l.route === route && l.places.includes(k));
}
export const minimum = (a, b) => changes[a + "/" + b];
export function plans(from, to) {
  if (!at.has(from) || !at.has(to)) return [];
  const queue = at.get(from).map((x) => ({ ...x, via: [], cost: 0 }));
  if (queue.some(({ line, i }) => line.places.indexOf(to, i + 1) !== -1))
    return [[]];
  const results = new Map(),
    seen = new Map();
  for (let head = 0; head < queue.length; head++) {
    const { line, i, via, cost } = queue[head];
    const dest = line.places.indexOf(to, i + 1);
    if (dest !== -1) {
      const key = via.join(),
        score = cost + dest - i;
      if (!results.has(key) || results.get(key).score > score)
        results.set(key, { via, score });
      continue;
    }
    if (via.length >= 3) continue;
    for (let j = i + 1; j < line.ids.length; j++) {
      const hub = line.places[j];
      if (hub === from || via.includes(hub)) continue;
      for (const next of at.get(hub)) {
        if (next.line === line) continue;
        const seconds = minimum(line.ids[j], next.line.ids[next.i]);
        if (!seconds) continue;
        const score = cost + j - i + seconds / 100 + 3;
        const key = lines.indexOf(next.line) + "/" + next.i + "/" + via.length;
        if ((seen.get(key) ?? Infinity) <= score) continue;
        seen.set(key, score);
        queue.push({ ...next, via: [...via, hub], cost: score });
      }
    }
  }
  const ranked = [...results.values()].sort((a, b) => a.score - b.score);
  if (ranked.some((x) => !x.via.length)) return [[]];
  return ranked
    .filter(
      (x) =>
        !ranked.some(
          (y) =>
            y.via.length < x.via.length &&
            y.via.every((k) => x.via.includes(k)),
        ),
    )
    .slice(0, 3)
    .map((x) => x.via);
}
export function windowFor(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  const overnight = Number(parts.hour) < 2;
  const date = new Date(
    Date.UTC(+parts.year, parts.month - 1, +parts.day - Number(overnight)),
  )
    .toISOString()
    .slice(0, 10);
  const start = overnight ? +parts.hour + 24 : Math.max(4, +parts.hour);
  const t = (h) =>
    String(h).padStart(2, "0") + ":" + (start === 4 ? "00" : parts.minute);
  return {
    date,
    start: t(start),
    end: t(start + 3),
    current: date.replaceAll("-", "") <= validUntil,
  };
}
export function splitFeed(feed, keys, predictions) {
  if (!feed) return {};
  const out = Object.fromEntries(
    keys.map((k) => [k, { at: feed.at, data: [], included: feed.included }]),
  );
  const trips = new Map(
    (feed.included || [])
      .filter((x) => x.type === "trip")
      .map((x) => [x.id, x.attributes]),
  );
  for (const row of feed.data) {
    const key = parents[row.relationships.stop.data?.id],
      trip = row.relationships.trip.data?.id;
    if (!out[key]) continue;
    if (predictions) {
      if (predictions.blocked.has(trip)) continue;
      row.attributes.revenue = trips.get(trip)?.revenue;
    }
    out[key].data.push(row);
  }
  return out;
}
export function transferAllowed(stop) {
  return (
    stop?.boarding === 1 &&
    stop.alertsComplete &&
    !stop.alerts.some(
      (a) =>
        a.wheelchair ||
        [
          "ELEVATOR_CLOSURE",
          "STATION_CLOSURE",
          "STOP_CLOSURE",
          "SUSPENSION",
          "SHUTTLE",
          "ACCESS_ISSUE",
          "DETOUR",
          "DOCK_CLOSURE",
        ].includes(a.effect),
    )
  );
}
export function connect(groups, via, details) {
  if (!via.every((k) => transferAllowed(details[k]))) return [];
  const found = [];
  function join(legs, transfers) {
    if (legs.length === groups.length) {
      const first = legs[0],
        last = legs.at(-1);
      found.push({
        trip: legs.map((t) => t.trip).join("/"),
        leave: first.leave,
        reach: last.reach,
        departurePlatform: first.departurePlatform,
        arrivalPlatform: last.arrivalPlatform,
        accessible: legs.every((t) => t.accessible === true)
          ? true
          : legs.some((t) => t.accessible === false)
            ? false
            : null,
        legs,
        transfers,
      });
      return;
    }
    const prev = legs.at(-1),
      k = via[legs.length - 1];
    for (const t of groups[legs.length]) {
      if (legs.some((l) => l.trip === t.trip)) continue;
      const seconds = minimum(
        prev.arrivalPlatform.stopId,
        t.departurePlatform.stopId,
      );
      const gap = (t.leave - prev.reach) / 1000;
      if (!seconds || gap < seconds || gap > 3600) continue;
      join(
        [...legs, t],
        [
          ...transfers,
          {
            id: k,
            name: stations[k],
            minimumSeconds: seconds,
            waitSeconds: gap,
          },
        ],
      );
      if (found.length >= 24) return;
    }
  }
  for (const t of groups[0]) {
    const n = found.length;
    join([t], []);
    if (found.length > n) {
      const options = found
        .splice(n)
        .sort(
          (a, b) =>
            Number(b.accessible === true) - Number(a.accessible === true) ||
            a.reach - b.reach,
        );
      found.push(options[0]);
    }
    if (found.length >= 12) break;
  }
  return found.sort((a, b) => a.reach - b.reach || a.leave - b.leave);
}
const lineName = (route) =>
  route.startsWith("Green-") ? "Green Line " + route.slice(6) : route + " Line";
// Some stations have a wheelchair transfer from only one direction of a line.
// The rider then rides past, turns back and arrives on the other platform. Say
// so from the transfer records, or stay silent when they do not explain it.
export function detour(legs) {
  for (let i = 0; i + 2 < legs.length; i++) {
    const [ride, back, onward] = legs.slice(i, i + 3);
    if (ride.route.split("-")[0] !== back.route.split("-")[0]) continue;
    const start = parents[ride.departurePlatform?.stopId],
      turn = parents[ride.arrivalPlatform?.stopId],
      hub = parents[back.arrivalPlatform?.stopId],
      platform = onward.departurePlatform?.stopId;
    if (!start || !turn || !hub || !platform) continue;
    const passed = lines
      .filter((l) => l.route === ride.route)
      .map((l) => {
        const a = l.places.indexOf(start),
          h = l.places.indexOf(hub, a + 1);
        return a !== -1 && h !== -1 && l.places.indexOf(turn, h + 1) !== -1
          ? l.ids[h]
          : null;
      })
      .filter(Boolean);
    if (!passed.length || passed.some((k) => minimum(k, platform))) continue;
    return {
      passes: stations[hub],
      turnsBackAt: stations[turn],
      reason:
        "This trip passes " +
        stations[hub] +
        " and comes back. MBTA transfer records list no wheelchair transfer there from the " +
        lineName(ride.route) +
        " toward " +
        ride.toward +
        " to the " +
        lineName(onward.route) +
        " toward " +
        onward.toward +
        ". Turning back at " +
        stations[turn] +
        " brings you to the platform that has one. A step-free path through a neighbouring station may be shorter. Ask the MBTA before you travel.",
    };
  }
  return null;
}
