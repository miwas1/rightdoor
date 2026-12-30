import test from "node:test";
import assert from "node:assert/strict";
import { active, matchTrips, journey } from "../workers/transit.js";
function feed(order, change = {}) {
  const time = new Date(order * 60000).toISOString();
  return {
    included: [
      {
        id: "A",
        type: "trip",
        attributes: { wheelchair_accessible: 1, headsign: "Braintree" },
      },
    ],
    data: [
      {
        relationships: {
          trip: { data: { id: "A" } },
          route: { data: { id: "Red" } },
        },
        attributes: {
          revenue: "REVENUE",
          stop_sequence: order,
          departure_time: time,
          arrival_time: time,
          ...change,
        },
      },
    ],
  };
}
test("Only forward, upcoming predictions for the same train qualify", () => {
  assert.equal(matchTrips(feed(1), feed(2), 0)[0].accessible, true);
  assert.deepEqual(matchTrips(feed(2), feed(1), 0), []);
  assert.deepEqual(matchTrips(feed(1), feed(2), 60000), []);
  const other = feed(2);
  other.data[0].relationships.trip.data.id = "B";
  assert.deepEqual(matchTrips(feed(1), other, 0), []);
});
test("Cancelled, skipped, missing arrival and non-revenue trips are excluded", () => {
  for (const item of [
    { schedule_relationship: "CANCELLED" },
    { schedule_relationship: "SKIPPED" },
    { arrival_time: null },
    { revenue: "NON_REVENUE" },
  ])
    assert.deepEqual(matchTrips(feed(1), feed(2, item), 0), []);
});
test("Missing train accessibility is unknown", () => {
  const start = feed(1);
  delete start.included[0].attributes.wheelchair_accessible;
  assert.equal(matchTrips(start, feed(2), 0)[0].accessible, null);
});
test("Active disruptions respect validity and closure", () => {
  const a = {
    attributes: {
      active_period: [
        {
          start: new Date(1000).toISOString(),
          end: new Date(2000).toISOString(),
        },
      ],
    },
  };
  assert.equal(active(a, 999), false);
  assert.equal(active(a, 1000), true);
  assert.equal(active(a, 2000), false);
  a.attributes.closed_timestamp = "closed";
  assert.equal(active(a, 1500), false);
});
test("Only distinct known stations may reach the upstream feed", async () => {
  for (const q of [
    "from=constructor&to=place-sstat",
    "from=place-pktrm&to=place-pktrm",
    "",
  ])
    assert.equal(
      (await journey(new URL("https://example.org/?" + q))).status,
      400,
    );
});
import { combineAlerts } from "../workers/transit.js";
test("Include activity-only elevator closures once, exclude other stations", () => {
  const elevator = {
    id: "51",
    attributes: { informed_entity: [{ stop: "WML-0214", facility: "51" }] },
  };
  const feed = { data: [elevator] };
  assert.deepEqual(combineAlerts("WML-0214", { data: [] }, feed), [elevator]);
  assert.deepEqual(combineAlerts("WML-0214", feed, feed), [elevator]);
  assert.deepEqual(combineAlerts("place-pktrm", null, feed), []);
  assert.deepEqual(combineAlerts("WML-0214", feed, null), [elevator]);
});
import { stationId } from "../workers/transit.js";
test("Use Framingham parent station for facilities and retain alerts issued against the platform", () => {
  assert.equal(stationId("WML-0214"), "place-WML-0214");
  assert.equal(stationId("place-harsq"), "place-harsq");
  const item = {
    id: "50",
    attributes: { informed_entity: [{ stop: "place-WML-0214" }] },
  };
  assert.deepEqual(combineAlerts("WML-0214", null, { data: [item] }), [item]);
});
test("Harvard to Kendall uses the arrival stop, never a different platform or headsign", () => {
  const origin = feed(1),
    arrival = feed(2);
  arrival.data[0].relationships.stop = { data: { id: "70071" } };
  arrival.included.push({
    id: "70072",
    type: "stop",
    attributes: { platform_name: "Alewife" },
  });
  assert.equal(matchTrips(origin, arrival, 0)[0].arrivalPlatform.name, null);
  arrival.included.push({
    id: "70071",
    type: "stop",
    attributes: { platform_name: "Ashmont/Braintree" },
  });
  const t = matchTrips(origin, arrival, 0)[0];
  assert.deepEqual(t.arrivalPlatform, {
    stopId: "70071",
    name: "Ashmont/Braintree",
  });
  assert.equal(t.departurePlatform.name, null);
});
