import { contact } from "../kit/providers.js";
import assert from "node:assert/strict";
const room = crypto.randomUUID(),
  call = (op, token) =>
    contact("venue", room, "arrival", op, {
      token,
      revision: 0,
      resource: "West",
    });
const keys = [crypto.randomUUID(), crypto.randomUUID()];
const out = await Promise.all(keys.map((k) => call("hold", k)));
assert.equal(out.filter((x) => x.error).length, 1);
const key = keys[out.findIndex((x) => !x.error)];
await call("confirm", key);
assert.equal((await call("read", key)).records[key].status, "confirmed");
assert.equal((await call("release", key)).records[key].status, "released");
console.log("Live capacity race and reconciliation passed");
