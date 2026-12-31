import test from "node:test";
import assert from "node:assert/strict";
import { plans, connect, minimum, windowFor } from "../workers/subway.js";
import { stations } from "../live/stations.js";
import { paths, parents } from "../workers/subway-data.js";
test("Every subway station occurs on a canonical pattern in both directions", () => {
  const subway = Object.keys(stations).filter((k) => k.startsWith("place-"));
  assert.equal(subway.length, 124);
  for (const k of subway) {
    assert(
      paths.some((p) => p.slice(1, -1).some((i) => parents[i] === k)),
      k,
    );
    assert(
      paths.some((p) => p.slice(2).some((i) => parents[i] === k)),
      k,
    );
  }
  assert.equal(new Set(Object.values(stations)).size, 125);
});
test("Red branches, Green extensions and Mattapan to Blue", () => {
  const routes = (a, b) => plans("place-" + a, "place-" + b);
  assert.deepEqual(routes("harsq", "knncl"), [[]]);
  assert.deepEqual(routes("brntn", "asmnl")[0], ["place-jfk"]);
  assert.deepEqual(routes("mdftf", "unsqu")[0], ["place-lech"]);
  assert(
    routes("matt", "wondl").some(
      (v) => v.join() === "place-asmnl,place-pktrm,place-gover",
    ),
  );
  assert(!routes("ogmnl", "alfcl").some((v) => v.join() === "place-dwnxg"));
});
test("Exact wheelchair pair, transfer margin and live alert gates", () => {
  const via = ["place-pktrm"],
    details = {
      "place-pktrm": { alertsComplete: true, alerts: [], boarding: 1 },
    };
  const a = {
    trip: "a",
    leave: 0,
    reach: 60000,
    arrivalPlatform: { stopId: "70075" },
    accessible: true,
  };
  const b = {
    trip: "b",
    leave: 280000,
    reach: 420000,
    departurePlatform: { stopId: "70196" },
    accessible: true,
  };
  const run = () => connect([[a], [b]], via, details);
  assert.equal(minimum("70075", "70196"), 220);
  assert.equal(run()[0].transfers[0].waitSeconds, 220);
  b.leave--;
  assert.equal(run().length, 0);
  b.leave++;
  b.departurePlatform.stopId = null;
  assert.equal(run().length, 0);
  b.departurePlatform.stopId = "70196";
  const stop = details[via[0]];
  stop.boarding = 2;
  assert.equal(run().length, 0);
  stop.boarding = 1;
  stop.alertsComplete = false;
  assert.equal(run().length, 0);
  stop.alertsComplete = true;
  stop.alerts = [{ effect: "ELEVATOR_CLOSURE" }];
  assert.equal(run().length, 0);
  assert.equal(minimum("70077", "70020"), undefined);
});
test("Boston service day extends past midnight", () => {
  const w = windowFor(Date.parse("2026-12-31T06:15:00Z"));
  assert.equal(w.date, "2026-12-30");
  assert.equal(w.start, "25:15");
});
import { splitFeed } from "../workers/subway.js";
import { matchTrips } from "../workers/transit.js";
test("Pair predictions across platforms and suppress scheduled copies of observed trips", () => {
  const keys = ["place-harsq", "place-knncl"];
  const row = (stop, n) => ({
    attributes: {
      revenue: "REVENUE",
      stop_sequence: n,
      departure_time: new Date(n * 60000).toISOString(),
      arrival_time: new Date(n * 60000).toISOString(),
    },
    relationships: {
      stop: { data: { id: stop } },
      trip: { data: { id: "x" } },
      route: { data: { id: "Red" } },
    },
  });
  const feed = {
    included: [
      {
        id: "x",
        type: "trip",
        attributes: { wheelchair_accessible: 1, revenue: "REVENUE" },
      },
    ],
    data: [row("70067", 1), row("70071", 2)],
  };
  const f = splitFeed(feed, keys);
  assert.equal(matchTrips(f[keys[0]], f[keys[1]], 0).length, 1);
  feed.data[0].attributes.pickup_type = 1;
  assert.equal(matchTrips(f[keys[0]], f[keys[1]], 0).length, 0);
  delete feed.data[0].attributes.pickup_type;
  feed.data[1].attributes.drop_off_type = 1;
  assert.equal(matchTrips(f[keys[0]], f[keys[1]], 0).length, 0);
  const fallback = splitFeed(feed, keys, { blocked: new Set(["x"]) });
  assert.equal(fallback[keys[0]].data.length, 0);
});
import { detour } from "../workers/subway.js";
const leg = (route, toward, a, b) => ({
  route,
  toward,
  departurePlatform: { stopId: a },
  arrivalPlatform: { stopId: b },
});
test("Explain riding past Downtown Crossing only when records show no transfer that way", () => {
  // North Station, Tufts and back. 70020 is the Forest Hills platform.
  const back = leg("Orange", "Oak Grove", "70017", "70021"),
    red = leg("Red", "Braintree", "70077", "70079");
  const d = detour([
    leg("Orange", "Forest Hills", "70026", "70016"),
    back,
    red,
  ]);
  assert.equal(d.passes, "Downtown Crossing");
  assert.equal(d.turnsBackAt, "Tufts Medical Center");
  assert.match(d.reason, /no wheelchair transfer there from the Orange Line/);
  assert.equal(minimum("70020", "70077"), undefined);
  // An ordinary two-change trip has nothing to explain.
  assert.equal(
    detour([
      leg("Red", "Ashmont", "70067", "70077"),
      leg("Orange", "Oak Grove", "70021", "70023"),
      leg("Blue", "Wonderland", "70042", "70048"),
    ]),
    null,
  );
  assert.equal(detour([leg("Red", "Ashmont", null, null), back, red]), null);
});
