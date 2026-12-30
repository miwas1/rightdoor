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
export function matchTrips(start, end, now) {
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
    .slice(0, 12);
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
      (e) => e.stop === key || e.stop === stationId(key),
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
  const [a, b] = await Promise.all([stop(from, access), stop(to, access)]);
  const now = Date.now();
  const trips = a.p && b.p ? matchTrips(a.p, b.p, now) : null;
  return Response.json(
    { checked: now, from: a.details, to: b.details, trips },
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
