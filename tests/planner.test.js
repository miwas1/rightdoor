import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "../kit/planner.js";
import fixtures from "../kit/fixtures.json" with { type: "json" };
const a = fixtures.valid;
const items = ["ride", "venue", "desk"].map((role) => ({
  ...a,
  role,
  messageId: role,
  facts: {
    available: true,
    staff: true,
    loading: true,
    stepFree: true,
    height: 250,
    clearance: 250,
  },
}));
const opts = { by: a.start, now: Date.parse(a.issued), budget: 0 };
test("exact boundaries accepted across zones", () =>
  assert.equal(
    solve(items, { ...opts, by: "2026-12-30T07:00:00-05:00" }).plans.length,
    1,
  ));
for (const patch of [
  { point: "other" },
  { units: "ft" },
  { cents: 1 },
  { facts: {} },
  { start: a.end },
  { correlationId: "another" },
  { type: "hold" },
  { expires: a.issued },
]) {
  test("reject " + JSON.stringify(patch), () =>
    assert.equal(
      solve([{ ...items[0], ...patch }, ...items.slice(1)], opts).plans.length,
      0,
    ),
  );
}
test("ranking matches exhaustive price oracle in either order", () => {
  const rides = Array.from({ length: 10 }, (_, n) => ({
    ...items[0],
    messageId: "v" + n,
    cents: (n * 7) % 10,
  }));
  for (const preference of [
    "cost",
    "start",
    "distance",
    "transfers",
    "reliability",
  ]) {
    const list = [...rides, ...items.slice(1)];
    for (const order of [list, [...list].reverse()]) {
      const out = solve(order, { ...opts, budget: 5, preference });
      assert.deepEqual(
        out.plans.map((x) => x.cost),
        rides
          .map((r) => r.cents)
          .filter((c) => c <= 5)
          .sort((a, b) => a - b),
      );
      assert.equal(solve(order, { ...opts, limit: 2 }).truncated, true);
    }
  }
});
