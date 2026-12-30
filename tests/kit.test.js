import test from "node:test";
import assert from "node:assert/strict";
import { assess } from "../kit/index.js";
const base = {
  door: { name: "West", clearance: 260, loading: true, stepFree: true },
  ride: { height: 245, arrival: 1135 },
  needs: { stepFree: true, assist: true, by: 1140 },
  desk: { start: 1080, end: 1150, staff: true },
};
for (const h of [245, 260, 261, null])
  for (const lift of [true, false, null])
    for (const staff of [true, false, null])
      for (const arrival of [1135, 1141]) {
        test(JSON.stringify({ h, lift, staff, arrival }), () => {
          const input = structuredClone(base);
          input.ride = { height: h, arrival };
          input.door.stepFree = lift;
          input.desk.staff = staff;
          const expected =
            arrival > 1140 || staff === false || lift === false || h > 260
              ? "incompatible"
              : [h, staff, lift].includes(null)
                ? "unknown"
                : "compatible";
          assert.equal(assess(input).status, expected);
        });
      }
for (const [key, obj] of Object.entries(base))
  for (const field of Object.keys(obj))
    test("Missing " + key + "." + field, () => {
      const input = structuredClone(base);
      delete input[key][field];
      assert.equal(assess(input).status, "unknown");
    });
