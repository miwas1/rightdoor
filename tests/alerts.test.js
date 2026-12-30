import { station } from "../kit/alerts.js";
import { validate } from "../kit/contracts.js";
import test from "node:test";
import assert from "node:assert/strict";
test("only fresh mapped outages with timestamps yield events", () => {
  const now = Date.now(),
    start = new Date(now - 1000).toISOString();
  const a = {
    effect: "ELEVATOR_CLOSURE",
    updated_at: start,
    informed_entity: [{ facility: "51", stop: "WML-0214" }],
    active_period: [{ start, end: null }],
  };
  const data = [{ attributes: a }];
  assert.ok(validate(station(data, now, now).event, now));
  assert.equal(station(data, now - 300001).status, "Stale");
  assert.equal(station(null, now).status, "Unavailable");
  assert.equal(station([], now).event, undefined);
  delete a.updated_at;
  assert.equal(station(data, now).event, undefined);
  a.updated_at = start;
  a.informed_entity[0].stop = "elsewhere";
  assert.equal(station(data, now).event, undefined);
});
