import {
  serves,
  plans,
  splitFeed,
  windowFor,
  connect,
  transferAllowed,
  detour,
} from "./subway.js";
import { parents, version } from "./subway-data.js";
import { stations } from "../live/stations.js";
const id = (item, rel) => item.relationships?.[rel]?.data?.id;
function platform(feed, prediction) {
  const stopId = id(prediction, "stop");
  const stop =
    stopId && feed.included?.find((s) => s.type === "stop" && s.id === stopId);
  return {
    stopId: stopId || null,
    name: stop?.attributes?.platform_name?.trim() || null,
  };
}
export function matchTrips(start, end, now, limit = 12) {
  const trips = new Map(
    (start.included || [])
      .filter((t) => t.type === "trip")
      .map((t) => [t.id, t.attributes]),
  );
  const valid = (t) =>
    t.attributes.revenue === "REVENUE" &&
    !["CANCELLED", "SKIPPED", "NO_DATA"].includes(
      t.attributes.schedule_relationship,
    );
  const arrivals = new Map(
    end.data.filter(valid).map((t) => [id(t, "trip"), t]),
  );
  return start.data
    .filter(valid)
    .flatMap((t) => {
      const trip = id(t, "trip"),
        a = arrivals.get(trip),
        info = trips.get(trip);
      const leave = Date.parse(t.attributes.departure_time),
        reach = Date.parse(a?.attributes.arrival_time);
      if (
        t.attributes.pickup_type === 1 ||
        a?.attributes.drop_off_type === 1 ||
        !trip ||
        !info ||
        !a ||
        !(
          leave > now &&
          reach > leave &&
          a.attributes.stop_sequence > t.attributes.stop_sequence
        ) ||
        id(t, "route") !== id(a, "route")
      )
        return [];
      return [
        {
          trip,
          departurePlatform: platform(start, t),
          arrivalPlatform: platform(end, a),
          route: id(t, "route"),
          toward: t.attributes.trip_headsign || info.headsign,
          leave,
          reach,
          accessible:
            info.wheelchair_accessible === 1
              ? true
              : info.wheelchair_accessible === 2
                ? false
                : null,
        },
      ];
    })
    .sort((a, b) => a.reach - b.reach || a.leave - b.leave)
    .slice(0, limit);
}
export function active(alert, now) {
  return (
    !alert.attributes.closed_timestamp &&
    alert.attributes.active_period.some(
      (p) =>
        (!p.start || Date.parse(p.start) <= now) &&
        (!p.end || Date.parse(p.end) > now),
    )
  );
}
async function get(path, ttl) {
  try {
    const r = await fetch("https://api-v3.mbta.com/" + path, {
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": ttl, "400-599": -1 },
      },
      signal: AbortSignal.timeout(8000),
    });
    const at = Date.parse(r.headers.get("date"));
    if (
      !r.ok ||
      !Number.isFinite(at) ||
      Date.now() - at > ttl * 1000 + 30000 ||
      at > Date.now() + 30000
    )
      return null;
    const doc = await r.json();
    return doc.data ? { ...doc, at } : null;
  } catch {
    return null;
  }
}
// MBTA stop queries can omit elevator closures listed by activity.
export const stationId = (key) => (key === "WML-0214" ? "place-WML-0214" : key);
export function combineAlerts(key, local, access) {
  const relevant = (access?.data || []).filter((a) =>
    a.attributes.informed_entity?.some(
      (e) =>
        parents[e.stop] === key || e.stop === key || e.stop === stationId(key),
    ),
  );
  const all = [...relevant, ...(local?.data || [])];
  return [...new Map(all.map((a) => [a.id, a])).values()];
}
async function stop(key, accessFeed, predictions = true) {
  const filter = "?filter%5Bstop%5D=" + stationId(key);
  const [s, e, l, p, access] = await Promise.all([
    get("stops/" + stationId(key), 3600),
    get("facilities" + filter, 3600),
    get("alerts" + filter, 45),
    predictions
      ? get(
          "predictions" + filter + "&include=trip,stop&sort=departure_time",
          15,
        )
      : null,
    accessFeed,
  ]);
  return describe(key, s, e, l, p, access);
}
function describe(key, s, e, l, p, access) {
  const alerts = combineAlerts(key, l, access)
    .filter((t) => active(t, Date.now()))
    .map((t) => ({
      routes: [
        ...new Set(
          (t.attributes.informed_entity || [])
            .map((e) => e.route)
            .filter(Boolean),
        ),
      ],
      effect: t.attributes.effect,
      wheelchair: t.attributes.informed_entity?.some((e) =>
        e.activities?.includes("USING_WHEELCHAIR"),
      ),
      header: t.attributes.header,
      guidance:
        t.attributes.effect === "ELEVATOR_CLOSURE"
          ? t.attributes.description
          : undefined,
      updated: t.attributes.updated_at,
    }));
  return {
    details: {
      id: key,
      stationId: stationId(key),
      name: stations[key],
      boarding: s?.data.attributes.wheelchair_boarding ?? 0,
      address: s?.data.attributes.address,
      coordinates:
        s &&
        [s.data.attributes.latitude, s.data.attributes.longitude].every(
          Number.isFinite,
        )
          ? [s.data.attributes.latitude, s.data.attributes.longitude]
          : null,
      elevators:
        e?.data
          .filter((t) => t.attributes.type === "ELEVATOR")
          .map((t) => t.attributes.long_name) ?? null,
      alerts,
      alertsComplete: Boolean(l && access),
      alertsAt: Math.min(l?.at ?? Infinity, access?.at ?? Infinity),
      predictionsAt: p?.at,
    },
    p,
  };
}
// Six upstream calls regardless of the number of transfer candidates.
async function stationBatch(keys, accessFeed) {
  const ids = keys.slice().sort().join(",");
  const filter = "?filter%5Bstop%5D=" + ids;
  const [stops, facilities, alerts, access] = await Promise.all([
    get("stops?filter%5Bid%5D=" + ids, 3600),
    get("facilities" + filter, 3600),
    get("alerts" + filter, 45),
    accessFeed,
  ]);
  return keys.map((k) => {
    const data = stops?.data.find((x) => x.id === k);
    const e = facilities && {
      data: facilities.data.filter(
        (x) => id(x, "stop") === k || parents[id(x, "stop")] === k,
      ),
    };
    const l = alerts && {
      at: alerts.at,
      data: alerts.data.filter((x) =>
        x.attributes.informed_entity.some(
          (entity) =>
            (!entity.stop && (!entity.route || serves(k, entity.route))) ||
            entity.stop === k ||
            parents[entity.stop] === k,
        ),
      ),
    };
    return describe(k, data ? { data } : null, e, l, null, access);
  });
}
export async function journey(url) {
  const from = url.searchParams.get("from"),
    to = url.searchParams.get("to");
  if (
    !Object.hasOwn(stations, from) ||
    !Object.hasOwn(stations, to) ||
    from === to
  )
    return Response.json(
      { error: "Select two different supported stations." },
      { status: 400 },
    );
  const access = get("alerts?filter%5Bactivity%5D=USING_WHEELCHAIR", 45);
  // Keep the original commuter-rail directory and direct service for Framingham.
  if ([from, to].includes("WML-0214")) {
    const [a, b] = await Promise.all([stop(from, access), stop(to, access)]);
    const now = Date.now();
    return Response.json(
      {
        checked: now,
        from: a.details,
        to: b.details,
        trips: a.p && b.p ? matchTrips(a.p, b.p, now) : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const window = windowFor(Date.now()),
    routes = plans(from, to);
  const hubs = [...new Set(routes.flat())],
    keys = [from, to, ...hubs];
  const query =
    "?filter%5Broute_type%5D=0,1&filter%5Bstop%5D=" +
    keys.slice().sort().join(",") +
    "&include=trip,stop";
  const [live, timetable, records] = await Promise.all([
    get("predictions" + query, 15),
    get(
      "schedules" +
        query +
        "&" +
        new URLSearchParams({
          "filter[date]": window.date,
          "filter[min_time]": window.start,
          "filter[max_time]": window.end,
        }),
      120,
    ),
    stationBatch(keys, access),
  ]);
  const now = Date.now(),
    details = Object.fromEntries(
      records.map(({ details: d }) => [
        d.id,
        { ...d, predictionsAt: live?.at },
      ]),
    );
  const predicted = splitFeed(live, keys);
  // Never resurrect a cancelled/skipped train or replace a partial realtime
  // observation with a more optimistic timetable for that same trip.
  const blocked = new Set(live?.data.map((row) => id(row, "trip")));
  const scheduled = splitFeed(timetable, keys, { blocked });
  const cache = new Map();
  function legs(a, b) {
    const key = a + "/" + b;
    if (cache.has(key)) return cache.get(key);
    const list = [];
    for (const [feed, source] of [
      [predicted, "prediction"],
      [scheduled, "schedule"],
    ]) {
      if (!feed[a] || !feed[b]) continue;
      for (const t of matchTrips(feed[a], feed[b], now, 80)) {
        if (
          [a, b].some((k) =>
            details[k].alerts.some(
              (alert) =>
                [
                  "STATION_CLOSURE",
                  "STOP_CLOSURE",
                  "SUSPENSION",
                  "SHUTTLE",
                ].includes(alert.effect) &&
                (!alert.routes.length || alert.routes.includes(t.route)),
            ),
          )
        )
          continue;
        list.push({ ...t, source, from: stations[a], to: stations[b] });
      }
    }
    list.sort((a, b) => a.reach - b.reach);
    cache.set(key, list);
    return list;
  }
  const trips = routes
    .flatMap((via) => {
      if (!via.length) return legs(from, to);
      if (!window.current) return [];
      const path = [from, ...via, to];
      const groups = path.slice(1).map((k, i) => legs(path[i], k));
      return connect(groups, via, details).map((t) => ({
        ...t,
        detour: detour(t.legs),
        source: t.legs.every((l) => l.source === "prediction")
          ? "prediction"
          : t.legs.every((l) => l.source === "schedule")
            ? "schedule"
            : "mixed",
      }));
    })
    .sort((a, b) => a.reach - b.reach || a.leave - b.leave)
    .slice(0, 12);
  const used = new Set(
    trips.flatMap((t) => t.transfers?.map((x) => x.id) || []),
  );
  const transferStations = hubs
    .filter((k) => used.has(k) || !transferAllowed(details[k]))
    .map((k) => ({
      ...details[k],
      eligible: window.current && transferAllowed(details[k]),
    }));
  return Response.json(
    {
      checked: now,
      from: details[from],
      to: details[to],
      trips: live || timetable ? trips : null,
      transferStations,
      requiresTransfer: hubs.length > 0,
      predictionsAvailable: !!live,
      schedulesAt: timetable?.at ?? null,
      transferDataCurrent: window.current,
      feedVersion: version,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function facilities(url) {
  const key = url.searchParams.get("station");
  if (!Object.hasOwn(stations, key))
    return Response.json({ error: "Unsupported station" }, { status: 400 });
  const { details } = await stop(
    key,
    get("alerts?filter%5Bactivity%5D=USING_WHEELCHAIR", 45),
    false,
  );
  return Response.json(
    { ...details, checked: Date.now() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
