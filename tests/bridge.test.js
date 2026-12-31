import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forAgent } from "../live/journey-result.js";
test("Other sites get one public read and no elevator directory", () => {
  const source = readFileSync("live/bridge-actions.js", "utf8");
  assert.equal(source.match(/actions\.register\(/g).length, 1);
  assert.match(source, /effect: "read"/);
  assert.doesNotMatch(source, /document|localStorage/);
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
        detour: { reason: "why" },
        arrivalPlatform: { name: "planned" },
        legs: [],
      },
    ],
  });
  assert.equal(out.from.elevatorCount, 2);
  assert.equal(out.from.elevators, undefined);
  assert.equal(out.trips[0].arrivalPlatform, null);
  assert.equal(out.trips[0].detour.reason, "why");
});
