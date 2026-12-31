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
