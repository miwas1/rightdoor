import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toUtc,
  localTime,
  access,
  inspect,
  operators,
  trip,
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
