import { contact, roles, urlFor } from "../kit/providers.js";
import assert from "node:assert/strict";
for (const id of roles) {
  const key = crypto.randomUUID(),
    domain = "arrival";
  const manifest = await (
    await fetch(
      urlFor(id) +
        "/" +
        (id === "shuttle" ? "ride" : id) +
        "/agent-manifest.json",
    )
  ).json();
  assert.equal(manifest.handoff.issuer, id);
  const read = (code) => contact(id, code, domain, "read");
  assert.equal((await read(key)).revision, 0);
  await contact(id, key, domain, "toggle", { down: true, revision: 0 });
  assert.equal((await read(key)).down, true);
  assert.equal((await read(crypto.randomUUID())).down, false);
  assert.equal((await contact(id, key, "freight", "read")).down, false);
  assert.ok(
    (await contact(id, key, domain, "toggle", { down: false, revision: 0 }))
      .error,
  );
  console.log(id, "paired reads, isolation and stale update passed");
}
