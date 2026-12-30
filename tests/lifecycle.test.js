import test from "node:test";
import assert from "node:assert/strict";
import { reserve } from "../workers/lifecycle.js";
const request = {
  op: "hold",
  token: crypto.randomUUID(),
  revision: 0,
  resource: "West",
};
test("one slot and idempotent status after lost response", () => {
  const state = { revision: 0, records: {} };
  const run = (patch) => reserve(state, { ...request, ...patch }, ["West"], 0);
  assert.ok(run({ token: "bad" }));
  assert.equal(run({}), undefined);
  assert.ok(run({ token: crypto.randomUUID() }));
  assert.equal(run({ op: "confirm" }), undefined);
  assert.equal(state.records[request.token].status, "confirmed");
  assert.equal(run({ op: "confirm" }), undefined);
  assert.equal(run({ op: "release" }), undefined);
  assert.ok(run({}));
});
test("expiry and revision", () => {
  const s = { revision: 0, records: {} };
  reserve(s, request, ["West"], 0);
  assert.ok(reserve(s, { ...request, op: "confirm" }, ["West"], 120000));
  s.revision++;
  assert.ok(reserve(s, request, ["West"], 2));
});
