import test from "node:test";
import assert from "node:assert/strict";
import { terms } from "../workers/offers.js";
import { commit } from "../kit/commit.js";
const plan = {
  items: ["ride", "desk", "venue"].map(
    (i) => terms(i, { revision: 0 }, "arrival", "trip", 2, true)[0],
  ),
};
test("unknown write reconciled without retry", async () => {
  const records = {};
  let writes = 0;
  const out = await commit(plan, async (i, op, d) => {
    if (op === "hold") {
      writes++;
      records[d.token] = { status: "held" };
      throw Error();
    }
    if (op === "confirm") records[d.token].status = "confirmed";
    return { records, revision: 0 };
  });
  assert.equal(writes, 3);
  assert.equal(out[0].status, "confirmed");
});
test("stale approval stops before writes", async () =>
  assert.rejects(
    commit(plan, async () => ({ revision: 1 })),
    /changed/,
  ));
test("failed second hold releases first", async () => {
  const ops = [];
  await assert.rejects(
    commit(plan, async (i, op, d) => {
      if (op === "read") return { revision: 0 };
      ops.push(op);
      if (i === "desk") return { error: "declined" };
      return {
        records: { [d.token]: { status: op === "hold" ? "held" : "released" } },
      };
    }),
  );
  assert.deepEqual(ops, ["hold", "hold", "release"]);
});
