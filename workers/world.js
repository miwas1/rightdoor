// Worldwide places and wheelchair trips. A public router proposes. Local
// records check. Anything without a source stays "unknown".
import tzlookup from "tz-lookup";
import { minimum } from "./subway.js";
import { parents } from "./subway-data.js";
import { cities } from "./cities.js";
import { chooseHome, nightEnd, vehicles } from "../live/home.js";
const ROUTER = "https://api.transitous.org/api/";
const cut = (s, n = 160) =>
  typeof s === "string" && s.trim()
    ? s.replace(/\s+/g, " ").trim().slice(0, n)
    : undefined;
async function read(url, ttl, env, timeout = 12000, again = true) {
  try {
    const r = await fetch(url, {
      headers: {
        // The router asks each app for a contact. Only it receives APP_CONTACT.
        "User-Agent":
          (url.toString().startsWith(ROUTER) && env?.APP_CONTACT) ||
          "accessible-outing-planner/2.0 (open source)",
        Accept: "application/json",
      },
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": ttl, "300-599": -1 },
      },
      signal: AbortSignal.timeout(timeout),
    });
    if (r.ok) return await r.json();
    failed(url, r.status);
  } catch (e) {
    // A dropped connection is worth one more try. A timeout is not.
    if (again && e instanceof TypeError)
      return read(url, ttl, env, timeout, false);
    failed(url, e.name);
  }
  return null;
}
// Name the source only. The address can hold a rider's trip.
const failed = (url, why) =>
  console.warn("Source failed", new URL(url).hostname, why);
const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const point = (s) => {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(s || "");
  if (!m || Math.abs(m[1]) > 85 || Math.abs(m[2]) > 180) return null;
  return [Number(m[1]), Number(m[2])];
};
const km = ([a, b], [c, d]) => {
  const r = Math.PI / 180,
    h =
      Math.sin(((c - a) * r) / 2) ** 2 +
      Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
export function localTime(ms, zone) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(ms)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
// Wall-clock time in a zone to UTC. Two passes settle daylight saving edges.
export function toUtc(local, zone) {
  const wanted = Date.parse(local + "Z");
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local) ||
    !Number.isFinite(wanted) ||
    new Date(wanted).toISOString().slice(0, 16) !== local
  )
    return null;
  let t = wanted;
  for (let i = 0; i < 2; i++)
    t += wanted - Date.parse(localTime(t, zone) + "Z");
  return t;
}
export function access(tags) {
  if (!tags) return { wheelchair: "unknown" };
  const known = ["yes", "limited", "no", "designated"];
  return {
    wheelchair: known.includes(tags.wheelchair) ? tags.wheelchair : "unknown",
    toilet: known.includes(tags["toilets:wheelchair"])
      ? tags["toilets:wheelchair"]
      : "unknown",
    note: cut(tags["wheelchair:description"], 200),
    hours: cut(tags.opening_hours, 120),
    checked: cut(tags.check_date || tags["check_date:wheelchair"], 10),
    source: "OpenStreetMap volunteers",
  };
}
export async function places(url, env) {
  const q = cut(url.searchParams.get("q"), 120),
    near = point(url.searchParams.get("near"));
  if (!q || q.length < 2) return reply({ error: "Name a place." }, 400);
  const lookup = (text, at) =>
    read(
      ROUTER +
        "v1/geocode?" +
        new URLSearchParams({
          text,
          ...(at && { place: at.join(","), placeBias: "3" }),
        }),
      86400,
      env,
    );
  let found = await lookup(q, near);
  if (!Array.isArray(found))
    return reply({ error: "Place search is unavailable." }, 502);
  // "Harvard Square, Boston" is really in Cambridge. Look for the bare name close
  // by as well, so a neighbouring city is not missed.
  let bare = q.split(",")[0].trim();
  // "Tioga station Philadelphia" can match only the city. When no result has the
  // first word, look for the shorter name around there.
  const lead = plain(q.split(/[\s,]+/)[0]);
  if (
    found[0] &&
    lead.length > 2 &&
    !found.some((x) => plain(x.name).includes(lead))
  ) {
    const short = (
      /^(.+?)\s+(?:station|stop)\b/i.exec(bare)?.[1] ||
      bare.split(/\s+/).slice(0, -1).join(" ")
    ).trim();
    const at = near || [found[0].lat, found[0].lon],
      close = short.length > 2 && (await lookup(short, at));
    if (Array.isArray(close)) {
      const local = close.filter((x) => km(at, [x.lat, x.lon]) < 25);
      if (local.length) {
        bare = short;
        found = [...local, ...found];
      }
    }
  } else if (found[0] && bare !== q && bare.length > 2) {
    const at = [found[0].lat, found[0].lon],
      close = await lookup(bare, at);
    if (Array.isArray(close))
      found = [...found, ...close.filter((x) => km(at, [x.lat, x.lon]) < 25)];
  }
  // A landmark or station with exactly this name beats a street that shares it.
  const exact = (x) =>
    x.type !== "ADDRESS" && plain(x.name) === plain(bare) ? 0 : 1;
  found = found
    .map((x, n) => ({ x, n }))
    .sort((a, b) => exact(a.x) - exact(b.x) || a.n - b.n)
    .map(({ x }) => x);
  const list = [];
  for (const x of found) {
    const at = [x.lat, x.lon];
    if (
      !at.every(Number.isFinite) ||
      list.some((y) => y.name === x.name && km(y.at, at) < 0.4)
    )
      continue;
    list.push({
      at,
      name: cut(x.name, 90),
      area: cut(
        [
          ...new Set(
            (x.areas || [])
              .filter((a) => a.default || a.adminLevel <= 4)
              .sort((a, b) => b.adminLevel - a.adminLevel)
              .map((a) => a.name),
          ),
        ].join(", "),
        110,
      ),
      osm: x.type === "PLACE" && /^(node|way|relation)\/\d+$/.exec(x.id)?.[0],
      kind:
        { STOP: "transit stop", ADDRESS: "street or address" }[x.type] ||
        "place",
    });
    if (list.length === 4) break;
  }
  const ids = list.map((x) => x.osm).filter(Boolean);
  const tags = new Map();
  if (ids.length) {
    const doc = await read(
      "https://overpass-api.de/api/interpreter?" +
        new URLSearchParams({
          data: `[out:json][timeout:6];(${ids.map((i) => i.replace("/", "(") + ");").join("")});out tags;`,
        }),
      86400,
      env,
      7000,
    );
    for (const e of doc?.elements || []) tags.set(e.type + "/" + e.id, e.tags);
    if (!doc) {
      const one = await read(
        "https://api.openstreetmap.org/api/0.6/" + ids[0] + ".json",
        86400,
        env,
        5000,
      );
      if (one?.elements?.[0]) tags.set(ids[0], one.elements[0].tags || {});
    }
  }
  return reply({
    days: list.length
      ? calendar(Date.now(), tzlookup(...list[0].at))
      : undefined,
    places: list.map(({ at, name, area, osm, kind }) => {
      const twin = list.find(
        (y) => y.at !== at && plain(y.name) === plain(name) && km(y.at, at) > 1,
      );
      const zone = tzlookup(...at);
      return {
        id: at.map((n) => n.toFixed(5)).join(","),
        name,
        area,
        kind,
        sameNameIn: twin?.area,
        localNow: localTime(Date.now(), zone),
        access: access(tags.get(osm)),
      };
    }),
  });
}
// Models get weekday sums wrong. Give them a list to read from.
export function calendar(ms, zone, count = 14) {
  const today = Date.parse(localTime(ms, zone).slice(0, 10) + "T12:00Z");
  return Array.from({ length: count }, (_, n) => dayName(today + n * 86400000));
}
const dayName = (ms) =>
  new Date(ms).toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  }) +
  " " +
  new Date(ms).toISOString().slice(0, 10);
const RAIL = /SUBWAY|SUBURBAN|RAIL|METRO|HIGHSPEED|LONG_DISTANCE|FUNICULAR/;
const plain = (s) =>
  (s || "")
    .toLowerCase()
    .replace(
      /\b(underground|rail|dlr|overground|elizabeth line)?\s*station\b/g,
      "",
    )
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]/g, "");
const HOUR = 3600000;
// Compare a report's dates with the time the rider is at the station. Trains
// run late, so a closure that starts soon after still counts. A report without
// dates describes now, and always counts.
export function closure(periods, from, to, now = Date.now()) {
  if (!periods) return { when: "during" };
  const spans = periods.map((p) => ({
    start: p.start ? Date.parse(p.start) : -Infinity,
    end: p.end ? Date.parse(p.end) : Infinity,
  }));
  const hit = spans.find((p) => p.start <= to + HOUR / 2 && p.end > from);
  if (hit) return { when: "during", planned: hit.start > now && hit.start };
  const open = spans.find((p) => p.start <= now && p.end > now);
  return open ? { when: "before", end: open.end } : null;
}
// Live elevator and lift reports, by operator. Add a city here.
export const operators = [
  {
    name: "MBTA",
    zone: "America/New_York",
    covers: (s) => s.stopId?.startsWith("us-ma-MBTA_"),
    async load(env) {
      const doc = await read(
        "https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR",
        45,
        env,
      );
      return doc?.data
        ?.filter((a) => a.attributes.effect === "ELEVATOR_CLOSURE")
        .map((a) => ({
          periods: a.attributes.active_period,
          stops: a.attributes.informed_entity.map((e) => e.stop),
          text: cut(a.attributes.header, 220),
          alternative: cut(a.attributes.description, 420),
        }));
    },
    match: (report, s) =>
      report.stops.some(
        (k) =>
          k && (s.stopId.endsWith("_" + k) || s.parentId?.endsWith("_" + k)),
      ),
  },
  {
    name: "Transport for London",
    // Undated messages about today. Planned work is not listed.
    todayOnly: true,
    // National Rail stations are not in this feed, so silence proves nothing there.
    covers: (s) =>
      /940GZZ/.test(s.stopId + " " + s.parentId) ||
      (/(underground|dlr) station$/i.test(s.name) && s.lat > 51 && s.lat < 52),
    async load(env) {
      // Without a key, TfL counts every Cloudflare app together and often
      // answers 429. Try again briefly, and keep a good answer for ten minutes.
      const url =
        "https://api.tfl.gov.uk/Disruptions/Lifts" +
        (env?.TFL_KEY ? "?app_key=" + encodeURIComponent(env.TFL_KEY) : "");
      let doc = await read(url, 600, env);
      for (const pause of [400, 900]) {
        if (doc) break;
        await new Promise((done) => setTimeout(done, pause));
        doc = await read(url, 600, env, 5000);
      }
      return Array.isArray(doc)
        ? doc.map((x) => ({
            station: plain(x.stopPointName),
            blocked: /no step[- ]free access/i.test(x.message),
            text: cut(x.message, 300),
          }))
        : null;
    },
    match: (report, s) =>
      report.station.length > 3 && report.station === plain(s.name),
  },
  ...cities({ read, cut, plain, toUtc }),
];
const mbta = (s) => /^us-ma-MBTA_(.+)$/.exec(s?.stopId || "")?.[1];
// Official boarding records. The router does not read them, and will happily
// send a wheelchair user to a station with stairs only.
export async function boardingRecords(itineraries, env) {
  const ids = new Set();
  for (const i of itineraries)
    for (const l of i.legs)
      if (l.mode !== "WALK")
        for (const s of [l.from, l.to]) if (mbta(s)) ids.add(mbta(s));
  const records = new Map();
  if (!ids.size) return records;
  const doc = await read(
    "https://api-v3.mbta.com/stops?" +
      new URLSearchParams({ "filter[id]": [...ids].sort().join(",") }),
    3600,
    env,
  );
  for (const x of doc?.data || [])
    records.set(x.id, x.attributes.wheelchair_boarding);
  return records;
}
export async function inspect(
  legs,
  reports,
  routed = true,
  boarding = new Map(),
) {
  const checks = [],
    add = (status, text, extra) => checks.push({ status, text, ...extra });
  const rides = legs.filter((l) => l.mode !== "WALK"),
    unsure = new Set();
  for (const l of legs) {
    if (l.mode === "WALK") {
      if (l.guess && l.distance > 60)
        add(
          "unknown",
          `No map confirms a step-free path from ${place(l.from)} to ${place(l.to)}. The distance is an estimate.`,
        );
      if (l.steps?.some((x) => x.relativeDirection === "STAIRS"))
        add("blocked", "The mapped path to " + place(l.to) + " has stairs.");
      continue;
    }
    if (l.cancelled) add("blocked", label(l) + " is cancelled.");
    // The router reports a feed with no wheelchair field as not accessible, so
    // this can only mean unconfirmed.
    if (l.wheelchairAccessible !== "ACCESSIBLE") unsure.add(label(l));
    for (const a of (l.alerts || []).slice(0, 2))
      add(
        a.effect === "NO_SERVICE" ? "blocked" : "warning",
        cut(a.headerText, 220) || "Service alert on " + label(l) + ".",
        { source: "Operator alert" },
      );
  }
  if (unsure.size)
    add(
      "unknown",
      "The timetable does not confirm wheelchair access on " +
        [...unsure].join(", ") +
        ".",
    );
  rides.slice(1).forEach((next, i) => {
    const a = mbta(rides[i].to),
      b = mbta(next.from);
    if (!parents[a] || parents[a] !== parents[b]) {
      // The looser search can assume a change that nobody has mapped.
      if (!routed && rides[i].to.name !== next.from.name)
        add(
          "unknown",
          `No map confirms a step-free path from ${rides[i].to.name} to ${next.from.name}.`,
        );
      else if (!routed && a !== b)
        add("unknown", "No map confirms the change at " + next.from.name + ".");
      return;
    }
    if (a === b) return;
    const need = minimum(a, b),
      wait = (Date.parse(next.startTime) - Date.parse(rides[i].endTime)) / 1000;
    if (!need)
      add(
        "blocked",
        "MBTA records list no wheelchair transfer between these platforms at " +
          next.from.name +
          ".",
        { source: "MassDOT", station: next.from.name },
      );
    else if (wait < need)
      add(
        "blocked",
        `The change at ${next.from.name} allows ${Math.floor(wait / 60)} minutes. A wheelchair transfer needs about ${Math.ceil(need / 60)}.`,
        { source: "MassDOT", station: next.from.name },
      );
  });
  const barred = new Map(),
    unlisted = new Set();
  for (const l of rides)
    for (const s of [l.from, l.to]) {
      const record = boarding.get(mbta(s)),
        operator = operators.find((o) => o.access && o.covers(s, l.mode)),
        listed = operator?.access(s);
      if (record === 2) barred.set(s.name, ["MBTA", "MassDOT"]);
      else if (listed === "no" || listed === "platform")
        barred.set(s.name, [
          operator.name,
          operator.name,
          listed === "platform" && "the platform for this train at ",
        ]);
      else if (record !== 1 && listed !== "yes") unlisted.add(s.name);
    }
  for (const [name, [lister, source, part]] of barred)
    add(
      "blocked",
      `${lister} lists ${part || ""}${name} as not wheelchair accessible.`,
      { station: name, source },
    );
  if (unlisted.size)
    add(
      "unknown",
      "No record here confirms step-free boarding at " +
        [...unlisted].slice(0, 4).join(", ") +
        (unlisted.size > 4 ? " and other stops" : "") +
        ".",
    );
  // Two stations can share a name, so keep them apart by id.
  const stations = new Map();
  for (const l of rides)
    for (const s of [l.from, l.to])
      if (
        RAIL.test(l.mode) ||
        // Boston's Green Line is a tram that uses underground stations.
        (l.mode === "TRAM" && parents[mbta(s)])
      ) {
        const key = s.name + "|" + (s.parentId || s.stopId),
          seen = stations.get(key) || {
            from: Infinity,
            to: -Infinity,
            lines: new Set(),
          };
        stations.set(key, {
          s,
          mode: l.mode,
          lines: seen.lines.add(label(l)),
          from: Math.min(Date.parse(l.startTime), seen.from),
          to: Math.max(Date.parse(l.endTime), seen.to),
        });
      }
  const silent = new Set(),
    troubled = new Set(barred.keys()),
    quiet = new Map(),
    told = new Set();
  for (const { s, mode, lines, from, to } of stations.values()) {
    const operator = operators.find((o) => o.covers(s, mode));
    const list = operator && (await reports(operator));
    if (!list) {
      silent.add(s.name);
      continue;
    }
    const date = (ms) => localTime(ms, operator.zone).replace("T", " ");
    const hits = list
      .filter((r) => operator.match(r, s, lines))
      .map((r) => ({ ...r, ...closure(r.periods, from, to) }))
      .filter((r) => r.when);
    if (!hits.length)
      quiet.set(s.name, {
        operator,
        sure: !operator.access
          ? operator.name === "MBTA"
          : operator.access(s) === "yes",
        later: operator.todayOnly && from > Date.now() + 3 * HOUR,
      });
    for (const r of hits) {
      troubled.add(s.name);
      if (told.has(r.text)) continue;
      told.add(r.text);
      const extra = {
        station: s.name,
        source: operator.name,
        officialAlternative: r.alternative,
      };
      if (r.when === "before")
        add(
          "unknown",
          `${r.text.replace(/[^.!?…]$/, "$&.")} This is due to end ${date(r.end)}, before the trip. Check that it has.`,
          extra,
        );
      else
        add(
          r.blocked ? "blocked" : "warning",
          r.planned ? `Planned from ${date(r.planned)}: ${r.text}` : r.text,
          extra,
        );
    }
  }
  const vague = new Map();
  for (const [name, { operator, sure, later }] of quiet) {
    // One line at a station can report while another does not.
    if (troubled.has(name) || silent.has(name)) continue;
    // No report only helps where the station is known to be step-free.
    if (sure)
      add(
        "clear",
        `No lift outage reported at ${name}${later ? " right now. Check again on the day" : ""}.`,
        { source: operator.name },
      );
    else
      vague.set(operator.name, {
        names: [...(vague.get(operator.name)?.names || []), name],
        later: later || vague.get(operator.name)?.later,
      });
  }
  for (const [operator, { names, later }] of vague)
    add(
      "unknown",
      `${operator} reports no lift outage right now at ${names.join(", ")}. That feed does not say which stations have lifts.${later ? " Check again on the day." : ""}`,
      { source: operator },
    );
  if (silent.size)
    add(
      "unknown",
      "No live lift reports connected for " +
        [...silent].join(", ") +
        ". Ask the operator before leaving.",
    );
  return checks;
}
const place = (s) =>
  s.name === "END"
    ? "the destination"
    : s.name === "START"
      ? "the start"
      : s.name;
// Some feeds use an internal train number as the display name.
const label = (l) =>
  [l.displayName, l.routeShortName, l.routeLongName, l.agencyName]
    .map((x) => cut(x, 60))
    .find((x) => x && !/^[A-Z]{0,3}\d{5,}$/.test(x)) ||
  l.mode.toLowerCase().replaceAll("_", " ");
const worst = (checks) =>
  ["blocked", "warning", "unknown"].find((s) =>
    checks.some((c) => c.status === s),
  ) || "clear";
// The two places, or the reason they cannot be used.
function ends(p) {
  const from = point(p.get("from")),
    to = point(p.get("to"));
  if (!from || !to) return { error: "Choose two places." };
  const apart = km(from, to);
  if (apart < 0.05) return { error: "Choose two different places." };
  if (apart > 200) return { error: "Choose places within 200 kilometres." };
  return {
    from,
    to,
    surface: p.get("vehicles") === "surface",
    // Several names can be given, separated by |.
    avoid: cut(p.get("avoid"), 200)?.split("|").join(" or "),
    avoids: (cut(p.get("avoid"), 200) || "")
      .split("|")
      .map(plain)
      .filter(Boolean),
  };
}
const badTime = "Use a time like 2027-01-08T14:00.";
// Search, drop what does not fit the time, and check every trip that is left.
// after is the earliest the rider can leave, when that matters.
async function find(q, env, timeout = 22000) {
  const { from, to, by, time, after, surface, avoids, zone, cache } = q;
  const nearestStation = async (at) => {
    const stops = await read(
      ROUTER +
        "v1/map/stops?" +
        new URLSearchParams({
          min: [at[0] - 0.005, at[1] - 0.007].join(","),
          max: [at[0] + 0.005, at[1] + 0.007].join(","),
        }),
      86400,
      env,
    );
    return (Array.isArray(stops) ? stops : [])
      .filter((s) => s.modes?.some((m) => RAIL.test(m)))
      .map((s) => ({ ...s, away: km(at, [s.lat, s.lon]) }))
      .filter((s) => s.away < 0.5)
      .sort((a, b) => a.away - b.away)[0];
  };
  // Street maps often miss the ramp or lift into a station. Start or end at the
  // station itself and say that the last stretch is not confirmed.
  const stationSearch = async () => {
    const [a, b] = await Promise.all([
      nearestStation(from),
      nearestStation(to),
    ]);
    if (!a && !b) return [];
    const found = await search(false, a?.stopId, b?.stopId);
    const stretch = (s, first, at) => ({
      mode: "WALK",
      guess: true,
      from: { name: first ? "START" : s.name },
      to: { name: first ? s.name : "END" },
      distance: s.away * 1300,
      startTime: new Date(at - (first ? s.away * 1300000 : 0)).toISOString(),
      endTime: new Date(at + (first ? 0 : s.away * 1300000)).toISOString(),
    });
    return (found || []).map((i) => {
      const legs = i.legs.filter(
        (l) =>
          l.mode !== "WALK" ||
          !((a && l.from.name === "START") || (b && l.to.name === "END")),
      );
      if (!legs.length) return i;
      if (a) legs.unshift(stretch(a, true, Date.parse(legs[0].startTime)));
      if (b) legs.push(stretch(b, false, Date.parse(legs.at(-1).endTime)));
      const startTime = legs[0].startTime,
        endTime = legs.at(-1).endTime;
      return {
        ...i,
        legs,
        startTime,
        endTime,
        duration: (Date.parse(endTime) - Date.parse(startTime)) / 1000,
      };
    });
  };
  // Some timetables run out before the date asked for. The router then returns
  // the nearest trips it has, which can be the night before.
  let offTime = false,
    partial = false;
  const near = (i) => {
    if (after) return Date.parse(i.startTime) >= after;
    const ok =
      by === "arrive"
        ? Date.parse(i.endTime) > time - 6 * HOUR
        : Date.parse(i.startTime) < time + 6 * HOUR;
    offTime ||= !ok;
    return ok;
  };
  const search = async (routed, start, end, bus = surface) => {
    const doc = await read(
      ROUTER +
        "v5/plan?" +
        new URLSearchParams({
          fromPlace: start || from.join(","),
          toPlace: end || to.join(","),
          time: new Date(time).toISOString(),
          arriveBy: String(by === "arrive"),
          pedestrianProfile: "WHEELCHAIR",
          useRoutedTransfers: String(routed),
          numItineraries: "15",
          maxPreTransitTime: "1200",
          maxPostTransitTime: "1200",
          ...(bus && { transitModes: "BUS,TRAM" }),
        }),
      60,
      env,
      // A free, shared service. It is sometimes slow.
      timeout,
    );
    partial ||= !doc?.itineraries;
    return (
      doc?.itineraries &&
      [...(doc.direct || []), ...doc.itineraries]
        .filter(near)
        .map((i) => ({ ...i, routed }))
    );
  };
  // Mapped changes come first. Search again without them where the map is thin,
  // or where MBTA transfer records can check the change instead.
  const boston = km(from, [42.36, -71.06]) < 25;
  const loose = async () =>
    (await Promise.all([search(false), surface ? [] : stationSearch()]))
      .filter(Boolean)
      .flat();
  const [mapped, more] = await Promise.all([
    search(true),
    boston ? loose() : null,
  ]);
  let wider = more || (mapped?.length > 1 ? [] : await loose());
  // Buses may still be timetabled when trains are not.
  if (!mapped?.length && !wider.length && offTime && !surface)
    wider = (await search(true, null, null, true)) || [];
  if (!mapped && !wider?.length) return { error: routerDown };
  const late = (i) => by === "arrive" && Date.parse(i.endTime) > time + 60000;
  const seen = new Map(),
    picked = [];
  let avoided = 0;
  const all = [...(mapped || []), ...(wider || [])];
  // The router lists early trips first. For a deadline the last ones matter most.
  if (by === "arrive")
    all.sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
  for (const i of all) {
    if (late(i)) continue;
    const rides = i.legs.filter((l) => l.mode !== "WALK");
    if (
      rides.some((l) =>
        [l.from, l.to].some((s) =>
          avoids.some((name) => plain(s.name).includes(name)),
        ),
      )
    ) {
      avoided++;
      continue;
    }
    const key = rides.map((l) => label(l) + l.from.name + l.to.name).join("|");
    // Keep a few departures of each route. One may have too short a change.
    const times = seen.get(key) || new Set();
    if (times.has(i.startTime) || times.size >= 3) continue;
    seen.set(key, times.add(i.startTime));
    picked.push({ ...i, key });
  }
  const reports = (o) => {
    if (!cache.has(o)) cache.set(o, o.load(env));
    return cache.get(o);
  };
  const candidates = picked.slice(0, 40),
    boarding = await boardingRecords(candidates, env);
  const options = await Promise.all(
    candidates.map(async (i) => {
      const checks = await inspect(i.legs, reports, i.routed, boarding);
      const paths = i.legs.filter((l) => l.mode === "WALK");
      return {
        key: i.key,
        status: worst(checks),
        leave: localTime(Date.parse(i.startTime), zone),
        arrive: localTime(Date.parse(i.endTime), zone),
        minutes: Math.round(i.duration / 60),
        changes: Math.max(0, i.legs.length - paths.length - 1),
        streetMetres: Math.round(
          paths.reduce((n, l) => n + (l.distance || 0), 0),
        ),
        longestStretchMetres: Math.round(
          Math.max(0, ...paths.map((l) => l.distance || 0)),
        ),
        legs: i.legs
          .filter((l) => l.mode !== "WALK" || l.distance > 15)
          .map((l) => ({
            ride: l.mode === "WALK" ? null : label(l),
            toward: l.mode === "WALK" ? undefined : cut(l.headsign, 60),
            from: place(l.from),
            to: place(l.to),
            leave: localTime(Date.parse(l.startTime), zone).slice(11),
            arrive: localTime(Date.parse(l.endTime), zone).slice(11),
            live: l.mode === "WALK" ? undefined : !!l.realTime,
            metres: l.mode === "WALK" ? Math.round(l.distance) : undefined,
            usesLift:
              l.steps?.some((s) => s.relativeDirection === "ELEVATOR") ||
              undefined,
          })),
        checks,
      };
    }),
  );
  return { options, avoided, offTime, partial };
}
const routerDown = "The trip router is unavailable. Try again.";
const caution =
  "Clear means no problem was reported. It does not prove a lift is working or a path is usable.";
const sources =
  "Transitous, OpenStreetMap, MassDOT, Transport for London, MTA, CTA, SEPTA, Wiener Linien";
const day = (ms, zone) =>
  dayName(Date.parse(localTime(ms, zone).slice(0, 10) + "T12:00Z"));
// Every departure checked, in brief, so the page can tell a trip that has gone
// from one that only ranks lower now.
const known = (options) =>
  options.map((o) => ({
    leave: o.leave,
    arrive: o.arrive,
    rides: vehicles(o),
    problems: o.checks
      .filter((c) => c.status === "blocked" || c.status === "warning")
      .map(({ status, text, station, source, officialAlternative }) => ({
        status,
        text,
        station,
        source,
        officialAlternative,
      })),
  }));
const publicOption = ({ key, route, why, ...o }) => o;
// Say why a search found nothing, as far as the sources show.
async function nothing(
  { from, surface, avoid },
  { avoided, offTime },
  env,
  otherwise,
) {
  const around = await read(
    ROUTER +
      "v1/map/stops?" +
      new URLSearchParams({
        min: [from[0] - 0.02, from[1] - 0.02].join(","),
        max: [from[0] + 0.02, from[1] + 0.02].join(","),
      }),
    86400,
    env,
  );
  return avoided
    ? "Every route found uses " + avoid + "."
    : Array.isArray(around) && !around.length
      ? "No open transit data covers the start of this trip."
      : otherwise
        ? otherwise
        : offTime
          ? "The open timetable has no trip near this time. It may not cover that date yet."
          : surface
            ? "No wheelchair route by bus or tram fits this time."
            : "No wheelchair route was found for this time.";
}
export async function trip(url, env) {
  const p = url.searchParams,
    q = ends(p),
    by = p.get("by") === "arrive" ? "arrive" : "depart";
  if (q.error) return reply(q, 400);
  const zone = tzlookup(...(by === "arrive" ? q.to : q.from)),
    now = Date.now(),
    asked = p.get("time"),
    time = asked ? toUtc(asked, zone) : now;
  if (time === null) return reply({ error: badTime }, 400);
  if (time < now - 300000)
    return reply(
      { error: "That time has passed.", localNow: localTime(now, zone) },
      400,
    );
  if (time > now + 60 * 86400000)
    return reply({ error: "Plan within the next 60 days." }, 400);
  const found = await find({ ...q, by, time, zone, cache: new Map() }, env);
  if (found.error) return reply(found, 502);
  const { options, offTime } = found;
  const rank = { clear: 0, unknown: 1, warning: 1, blocked: 2 };
  const time0 = (a, b) =>
    by === "arrive"
      ? b.leave.localeCompare(a.leave)
      : a.arrive.localeCompare(b.arrive);
  options.sort((a, b) => rank[a.status] - rank[b.status] || time0(a, b));
  const routes = new Set();
  const unique = options.filter((o) => !routes.has(o.key) && routes.add(o.key)),
    usable = unique.filter((o) => o.status !== "blocked").sort(time0),
    gentle = usable
      .slice()
      .sort((a, b) => a.longestStretchMetres - b.longestStretchMetres),
    blocked = unique.filter((o) => o.status === "blocked").sort(time0);
  // Offer the best confirmed, the best timed and the least street travel. Add a
  // better timed option that is blocked, so the reason to avoid it is visible.
  const shown = [
    ...new Set([unique[0], usable[0], gentle[0], usable[1]].filter(Boolean)),
  ].slice(0, 3);
  if (
    blocked[0] &&
    !shown.includes(blocked[0]) &&
    (!usable[0] || time0(blocked[0], usable[0]) < 0)
  )
    shown.push(blocked[0]);
  const reason = options.length ? undefined : await nothing(q, found, env);
  return reply({
    zone,
    localNow: localTime(now, zone),
    request: {
      by,
      time: localTime(time, zone),
      day: day(time, zone),
      avoid: q.avoid,
      vehicles: q.surface ? "surface" : "any",
    },
    options: shown.map(publicOption),
    known: known(options),
    partial: found.partial || undefined,
    timetable:
      offTime && shown.length
        ? "Some services have no open timetable for this date and are missing here."
        : undefined,
    reason,
    caution,
    sources,
  });
}
// Will I get home? homeBy is always when the rider must be home, never when they
// leave. after is when they reach the place they are coming home from.
export async function home(url, env) {
  const p = url.searchParams,
    q = ends(p);
  if (q.error) return reply(q, 400);
  const zone = tzlookup(...q.to),
    now = Date.now(),
    start = Date.now(),
    given = !!p.get("homeBy"),
    there = p.get("after") ? toUtc(p.get("after"), tzlookup(...q.from)) : now,
    after = there && Math.max(there, now),
    time =
      after &&
      toUtc(given ? p.get("homeBy") : nightEnd(localTime(after, zone)), zone);
  if (there === null || time === null) return reply({ error: badTime }, 400);
  if (time <= now)
    return reply(
      {
        error: "The time to be home has passed.",
        localNow: localTime(now, zone),
      },
      400,
    );
  if (time <= after)
    return reply(
      { error: "The time to be home is before the rider gets there." },
      400,
    );
  if (time > now + 60 * 86400000)
    return reply({ error: "Plan within the next 60 days." }, 400);
  const search = { ...q, by: "arrive", time, after, zone, cache: new Map() };
  const found = await find(search, env);
  if (found.error) return reply(found, 502);
  let { options } = found;
  // When every late trip has a problem, look earlier and try buses and trams.
  const fine = (o) => ["clear", "unknown"].includes(o.status);
  if (!options.some(fine) && Date.now() - start < 20000) {
    const first = Math.min(
      ...options.map((o) => toUtc(o.arrive, zone)),
      time - HOUR,
    );
    const more = await Promise.all([
      first > after && find({ ...search, time: first }, env, 12000),
      !q.surface && find({ ...search, surface: true }, env, 12000),
    ]);
    const known = new Set(options.map((o) => o.key + o.leave));
    found.partial ||= more.some((m) => m && (m.error || m.partial));
    for (const o of more.flatMap((m) => (m && m.options) || []))
      if (!known.has(o.key + o.leave)) {
        known.add(o.key + o.leave);
        options.push(o);
      }
  }
  const routes = [...new Set(options.map((o) => o.key))];
  const trips = options.map((o) => ({
    ...o,
    route: routes.indexOf(o.key),
    why: (
      o.checks.find((c) => c.status === "blocked") ||
      o.checks.find((c) => c.status === "warning")
    )?.text,
  }));
  const { aim, last, other, pool, ruledOut } = chooseHome(trips);
  const brief = (o) => ({
    leave: o.leave,
    arrive: o.arrive,
    route: o.route,
    status: o.status,
    rides: vehicles(o),
    why: o.why,
  });
  // Show one blocked trip when nothing else exists, so the reason is visible.
  const shown = [...new Set([aim, last, other].filter(Boolean))];
  if (!shown.length && ruledOut[0]) shown.push(ruledOut[0]);
  return reply({
    zone,
    localNow: localTime(now, zone),
    request: {
      homeBy: given ? localTime(time, zone) : undefined,
      after: localTime(after, zone),
      day: day(after, zone),
      avoid: q.avoid,
      vehicles: q.surface ? "surface" : "any",
    },
    options: shown.map(publicOption),
    known: known(options),
    partial: found.partial || undefined,
    check: {
      homeBy: localTime(time, zone),
      given,
      pool: pool.slice(0, 12).map(brief),
      ruledOut: ruledOut.slice(0, 2).map(brief),
      partial: found.partial || undefined,
      reason: options.length
        ? undefined
        : await nothing(
            q,
            found,
            env,
            "No trip was found that leaves after " +
              localTime(after, zone).slice(11) +
              " and gets home by " +
              localTime(time, zone).slice(11) +
              ". The open timetable may be incomplete.",
          ),
    },
    caution,
    sources,
  });
}
