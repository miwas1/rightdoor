import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forAgent } from "../live/journey-result.js";
import { findPlace, planTrip, checkReturn } from "../live/action-types.js";
test("Other sites get public reads and cannot change the visitor's page", () => {
  const source = readFileSync("live/bridge-actions.js", "utf8");
  assert.equal(source.match(/actions\.register\(/g).length, 4);
  assert.doesNotMatch(source, /document|localStorage|showOuting/);
  for (const a of [findPlace, planTrip, checkReturn])
    assert.equal(a.effect, "read");
});
test("No elevator directory or planned platform reaches an agent", () => {
  const stop = () => ({ elevators: ["a", "b"], alerts: [{ guidance: "x" }] });
  const out = forAgent({
    checked: 0,
    requiresTransfer: true,
    from: stop(),
    to: stop(),
    trips: [
      {
        source: "schedule",
        leave: 0,
        reach: 1,
        arrivalPlatform: { name: "planned" },
        legs: [],
      },
    ],
  });
  assert.equal(out.from.elevatorCount, 2);
  assert.equal(out.from.elevators, undefined);
  assert.equal(out.trips[0].arrivalPlatform, null);
});
