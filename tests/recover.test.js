import { affected, repairs } from "../kit/recover.js";
import test from "node:test";
import assert from "node:assert/strict";
const records = { a: { status: "confirmed" } };
const saved = ["ride", "venue", "desk"].map((issuer) => ({
  issuer,
  resource: "West",
  revision: 2,
  token: "a",
}));
const states = Object.fromEntries(
  saved.map((x) => [x.issuer, { records, revision: 2 }]),
);
test("duplicate and unrelated events", () => {
  assert.equal(affected(saved, states).length, 0);
  const changed = { ...states, venue: { records, revision: 3 } };
  assert.equal(affected(saved, changed).length, 1);
  assert.equal(
    affected([{ ...saved[1], resource: "Garden" }], changed).length,
    0,
  );
  assert.equal(
    affected(saved, { ...changed, ride: { records, revision: 3 } }).length,
    2,
  );
  assert.equal(affected(saved, {}).length, 3);
});
test("retain unaffected offers only", () =>
  assert.equal(
    repairs([{ items: saved }, { items: [] }], [saved[0]]).length,
    1,
  ));
