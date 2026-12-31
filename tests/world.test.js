import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toUtc,
  localTime,
  access,
  inspect,
  closure,
  operators,
  trip,
  places,
} from "../workers/world.js";
const [mbta, tfl] = operators;
const stop = (name, id, more) => ({
  name,
  stopId: "us-ma-MBTA_" + id,
  ...more,
});
const ride = (from, to, start, end, more) => ({
  mode: "SUBWAY",
  displayName: "Orange Line",
  wheelchairAccessible: "ACCESSIBLE",
  from,
  to,
  startTime: `2027-01-01T${start}:00Z`,
  endTime: `2027-01-01T${end}:00Z`,
  ...more,
});
const none = async () => [];
const found = (checks, status) => checks.filter((c) => c.status === status);
test("Local times survive zones and daylight saving", () => {
  assert.equal(
    toUtc("2027-01-08T14:00", "Africa/Lagos"),
    Date.parse("2027-01-08T13:00Z"),
  );
  assert.equal(
    toUtc("2027-07-08T14:00", "America/New_York"),
    Date.parse("2027-07-08T18:00Z"),
  );
  const t = toUtc("2027-03-14T09:00", "America/New_York");
  assert.equal(localTime(t, "America/New_York"), "2027-03-14T09:00");
  for (const bad of ["2027-02-30T10:00", "tomorrow", "2027-01-08"])
    assert.equal(toUtc(bad, "Europe/London"), null);
});
test("A venue without a record is unknown, never accessible", () => {
  assert.equal(access(undefined).wheelchair, "unknown");
  assert.equal(access({ wheelchair: "probably" }).wheelchair, "unknown");
  assert.equal(access({ wheelchair: "limited" }).wheelchair, "limited");
});
test("MBTA records overrule a change the worldwide router proposes", async () => {
  const change = (platform, start) =>
    inspect(
      [
        ride(
          stop("North Station", "70026"),
          stop("Downtown Crossing", platform),
          "10:00",
          "10:05",
        ),
        ride(
          stop("Downtown Crossing", "70077"),
          stop("South Station", "70079"),
          start,
          "10:30",
        ),
      ],
      none,
    );
  // Forest Hills platform: no listed transfer. Oak Grove platform: 401 seconds.
  assert.match(
    found(await change("70020", "10:20"), "blocked")[0].text,
    /no wheelchair transfer/,
  );
  assert.match(
    found(await change("70021", "10:08"), "blocked")[0].text,
    /needs about 7/,
  );
  assert.equal(found(await change("70021", "10:12"), "blocked").length, 0);
});
test("Lift reports attach to the right station and keep the operator's advice", async () => {
  const legs = [
    ride(
      stop("Park Street", "70200"),
      stop("Boylston", "70159"),
      "10:00",
      "10:05",
      { mode: "TRAM" },
    ),
  ];
  const report = {
    stops: ["place-pktrm", "70200"],
    text: "Elevator 979 out",
    alternative: "Use 808",
  };
  const checks = await inspect(legs, async (o) =>
    o === mbta ? [report] : null,
  );
  const [warning] = found(checks, "warning");
  assert.equal(warning.station, "Park Street");
  assert.equal(warning.officialAlternative, "Use 808");
  assert.equal(found(checks, "clear")[0].text.includes("Boylston"), true);
});
test("Silence from a source that does not cover a station is unknown", async () => {
  const rail = {
    name: "Greenwich",
    stopId: "gb-national-rail_9100GNWH",
    lat: 51.4,
    lon: 0,
  };
  const tube = {
    name: "Bank Underground Station",
    stopId: "x_940GZZLUBNK",
    lat: 51.5,
    lon: 0,
  };
  assert.equal(tfl.covers(rail), false);
  assert.equal(tfl.covers(tube), true);
  const checks = await inspect([ride(rail, tube, "10:00", "10:20")], none);
  assert.match(found(checks, "unknown")[0].text, /Greenwich/);
  assert.match(found(checks, "clear")[0].text, /Bank/);
  // A failed feed is not a clear one.
  const failed = await inspect(
    [ride(tube, tube, "10:00", "10:20")],
    async () => null,
  );
  assert.equal(found(failed, "clear").length, 0);
});
test("Stairs, cancellations and unconfirmed vehicles are never passed as fine", async () => {
  const a = { name: "A", stopId: "a" },
    b = { name: "B", stopId: "b" };
  const checks = await inspect(
    [
      {
        mode: "WALK",
        from: a,
        to: b,
        steps: [{ relativeDirection: "STAIRS" }],
      },
      ride(a, b, "10:00", "10:10", {
        mode: "BUS",
        cancelled: true,
        wheelchairAccessible: "NOT_ACCESSIBLE",
      }),
    ],
    none,
  );
  assert.equal(found(checks, "blocked").length, 2);
  assert.match(found(checks, "unknown")[0].text, /does not confirm/);
});
test("Bad requests never reach the router, and no coverage is said plainly", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(String(url));
    return Response.json(
      url.includes("/plan") ? { itineraries: [], direct: [] } : [],
    );
  });
  const get = async (q) => {
    const r = await trip(
      new URL("https://x/api/trip?" + new URLSearchParams(q)),
      {},
    );
    return [r.status, await r.json()];
  };
  const lagos = { from: "6.4965,3.3841", to: "6.4748,3.3688" };
  for (const bad of [
    { from: "x", to: "y" },
    { ...lagos, time: "2020-01-01T10:00" },
    { from: "6.49,3.38", to: "51.5,-0.1" },
    { from: "6.49,3.38", to: "6.49,3.38" },
  ])
    assert.equal((await get(bad))[0], 400);
  assert.equal(calls.length, 0);
  const [status, body] = await get(lagos);
  assert.equal(status, 200);
  assert.equal(body.zone, "Africa/Lagos");
  assert.equal(body.options.length, 0);
  assert.match(body.reason, /No open transit data/);
  assert(
    calls
      .filter((u) => u.includes("/plan"))
      .every((u) => u.includes("pedestrianProfile=WHEELCHAIR")),
  );
});

test("A station listed as not accessible is blocked, and silence is unknown", async () => {
  // Boylston has stairs only. The worldwide router still suggests it.
  const legs = [
    ride(
      stop("North Station", "70206"),
      stop("Boylston", "70159"),
      "10:00",
      "10:12",
      { mode: "TRAM" },
    ),
  ];
  const known = new Map([
    ["70206", 1],
    ["70159", 2],
  ]);
  const checks = await inspect(legs, none, true, known);
  assert.match(found(checks, "blocked")[0].text, /Boylston as not wheelchair/);
  assert(!found(checks, "clear").some((c) => c.text.includes("Boylston")));
  assert.equal(found(checks, "unknown").length, 0);
  // When the record cannot be read, nothing is assumed.
  const silent = await inspect(legs, none);
  assert.match(found(silent, "unknown")[0].text, /North Station, Boylston/);
});

test("A departure with a workable change is kept over a tight one on the same route", async (t) => {
  const at = (m) => new Date(Date.now() + m * 60000).toISOString();
  const journey = (start, wait) => {
    const leg = (a, b, from, to, name) => ({
      mode: "SUBWAY",
      displayName: name,
      wheelchairAccessible: "ACCESSIBLE",
      from: stop(a, from),
      to: stop(b, to),
      startTime: at(name === "Orange Line" ? start : start + 5 + wait),
      endTime: at(name === "Orange Line" ? start + 5 : start + 9 + wait),
    });
    return {
      startTime: at(start),
      endTime: at(start + 9 + wait),
      duration: 60 * (9 + wait),
      legs: [
        leg(
          "Tufts Medical Center",
          "Downtown Crossing",
          "70017",
          "70021",
          "Orange Line",
        ),
        leg("Downtown Crossing", "South Station", "70077", "70079", "Red Line"),
      ],
    };
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("/plan"))
      return Response.json({ itineraries: [journey(20, 3), journey(30, 9)] });
    if (url.includes("/stops?filter"))
      return Response.json({
        data: ["70017", "70021", "70077", "70079"].map((id) => ({
          id,
          attributes: { wheelchair_boarding: 1 },
        })),
      });
    return Response.json(url.includes("mbta") ? { data: [] } : []);
  });
  const r = await trip(
    new URL("https://x/?from=42.3497,-71.0639&to=42.3523,-71.0552"),
    {},
  );
  const { options } = await r.json();
  assert.equal(options.length, 1);
  assert.equal(options[0].status, "clear");
  assert.equal(options[0].key, undefined);
});

test("A landmark beats a street with the same name in the next city", async (t) => {
  const area = (name) => [{ name, adminLevel: 8, default: true }];
  const street = {
    type: "ADDRESS",
    name: "Harvard Square",
    lat: 42.3726,
    lon: -71.0632,
    areas: area("Boston"),
  };
  const square = {
    type: "PLACE",
    id: "node/1",
    name: "Harvard Square",
    lat: 42.3735,
    lon: -71.1189,
    areas: area("Cambridge"),
  };
  const far = {
    ...square,
    id: "node/2",
    lat: 36.1,
    lon: -95.9,
    areas: area("Tulsa"),
  };
  t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      !url.includes("geocode")
        ? { elements: [] }
        : url.includes("Boston")
          ? [street]
          : [far, square],
    ),
  );
  const r = await places(
    new URL(
      "https://x/?" + new URLSearchParams({ q: "Harvard Square, Boston" }),
    ),
    {},
  );
  const { places: list } = await r.json();
  assert.equal(list[0].area, "Cambridge");
  assert.equal(list[0].sameNameIn, "Boston");
  assert(!list.some((x) => x.area === "Tulsa"));
});
test("Only the route service receives the contact address", async (t) => {
  const seen = {};
  t.mock.method(globalThis, "fetch", async (url, options) => {
    seen[new URL(url).hostname] = options.headers["User-Agent"];
    return Response.json([]);
  });
  const env = { APP_CONTACT: "Example/1 (+https://example.org)" };
  await places(new URL("https://x/?q=Harvard"), env);
  for (const operator of operators) await operator.load(env);
  const { "api.transitous.org": router, ...others } = seen;
  assert.equal(router, env.APP_CONTACT);
  assert(others["api-v3.mbta.com"] && others["api.tfl.gov.uk"]);
  for (const agent of Object.values(others))
    assert.doesNotMatch(agent, /example/);
});
test("Lift closures count when the rider is there, not when they ask", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-31T15:00Z"),
  });
  const from = Date.parse("2027-01-01T15:00Z"),
    to = Date.parse("2027-01-01T15:05Z");
  const when = (...periods) =>
    closure(
      periods.map(([start, end]) => ({ start, end: end || null })),
      from,
      to,
    )?.when;
  assert.equal(when(["2026-12-20T00:00Z"]), "during");
  assert.equal(when(["2027-01-01T06:00Z", "2027-01-03T00:00Z"]), "during");
  // A late train would meet this one.
  assert.equal(when(["2027-01-01T15:20Z"]), "during");
  assert.equal(when(["2027-01-01T18:00Z"]), undefined);
  assert.equal(when(["2027-01-01T06:00Z", "2027-01-01T12:00Z"]), undefined);
  assert.equal(when(["2026-12-20T00:00Z", "2027-01-01T04:00Z"]), "before");
  // Nightly work, given as several periods.
  assert.equal(
    when(
      ["2026-12-30T04:00Z", "2026-12-30T09:00Z"],
      ["2027-01-01T14:00Z", "2027-01-01T17:00Z"],
    ),
    "during",
  );
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [
        ["North Station out", "70026", "2027-01-01T11:00Z", null],
        ["State out", "70023", "2026-12-20T00:00Z", "2027-01-01T04:00Z"],
        ["Haymarket out", "70024", "2027-02-01T00:00Z", null],
      ].map(([header, id, start, end]) => ({
        attributes: {
          effect: "ELEVATOR_CLOSURE",
          header,
          informed_entity: [{ stop: id }],
          active_period: [{ start, end }],
        },
      })),
    }),
  );
  const checks = await inspect(
    [
      ride(
        stop("North Station", "70026"),
        stop("State", "70023"),
        "15:00",
        "15:05",
      ),
      ride(
        stop("State", "70023"),
        stop("Haymarket", "70024"),
        "15:10",
        "15:15",
      ),
    ],
    (o) => o.load({}),
  );
  assert.deepEqual(
    found(checks, "warning").map((c) => c.text),
    ["Planned from 2027-01-01 06:00: North Station out"],
  );
  assert(
    found(checks, "unknown").some((c) =>
      /^State out\. This is due to end 2026-12-31 23:00/.test(c.text),
    ),
  );
  assert.deepEqual(
    found(checks, "clear").map((c) => c.text),
    ["No lift outage reported at Haymarket."],
  );
});
test("London lists no planned closures, so a later trip says so", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-31T15:00Z"),
  });
  const bank = { name: "Bank Underground Station", stopId: "x_940GZZLUBNK" };
  const text = async (start, end) =>
    found(await inspect([ride(bank, bank, start, end)], none), "clear")[0].text;
  assert.match(
    await text("10:00", "10:10"),
    /right now.*check again on the day/,
  );
  t.mock.timers.setTime(Date.parse("2027-01-01T09:30Z"));
  assert.doesNotMatch(await text("10:00", "10:10"), /right now/);
});
test("A busy London feed is tried again, then reported as missing", async (t) => {
  t.mock.method(console, "warn", () => {});
  let calls = 0,
    good = 2;
  t.mock.method(globalThis, "fetch", async () =>
    ++calls < good
      ? new Response("", { status: 429 })
      : Response.json([{ stopPointName: "Bank Station", message: "Lift out" }]),
  );
  assert.equal((await tfl.load({})).length, 1);
  assert.equal(calls, 2);
  calls = 0;
  good = 9;
  assert.equal(await tfl.load({}), null);
  assert.equal(calls, 3);
});
test("Trips from the wrong night are dropped, and buses are tried instead", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-31T21:00Z"),
  });
  const journey = (mode, start, end) => ({
    startTime: start,
    endTime: end,
    duration: 1800,
    legs: [
      {
        mode,
        displayName: mode,
        from: { name: "A", stopId: "x_1" },
        to: { name: "B", stopId: "x_2" },
        startTime: start,
        endTime: end,
      },
    ],
  });
  let bus = [journey("BUS", "2027-01-01T13:00:00Z", "2027-01-01T13:30:00Z")];
  t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      url.includes("transitModes")
        ? { itineraries: bus }
        : url.includes("/plan")
          ? {
              itineraries: [
                journey(
                  "SUBWAY",
                  "2026-12-31T23:10:00Z",
                  "2026-12-31T23:46:00Z",
                ),
              ],
            }
          : [{ stopId: "x_1" }],
    ),
  );
  const search = async () =>
    (
      await trip(
        new URL(
          "https://x/?from=51.53,-0.12&to=51.50,-0.02&time=2027-01-01T14:00&by=arrive",
        ),
        {},
      )
    ).json();
  const found = await search();
  assert.deepEqual(
    found.options.map((o) => o.leave),
    ["2027-01-01T13:00"],
  );
  assert.match(found.timetable, /missing here/);
  bus = [];
  const none = await search();
  assert.equal(none.options.length, 0);
  assert.match(none.reason, /no trip near this time/);
});
