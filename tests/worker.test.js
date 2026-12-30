import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
execFileSync(process.execPath, ["build-worker.js"]);
const { default: worker } = await import("../dist/worker.mjs");
const origin = "https://rightdoor.example";
const call = (path, options) =>
  worker.fetch(new Request(origin + path, options));
for (const id of ["rightdoor", "venue", "ride", "desk"]) {
  test(id + " Worker routes, manifest, network and action bridge", async () => {
    const base = id === "rightdoor" ? "/" : "/" + id + "/";
    const response = await call(base + "agent-manifest.json");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    const manifest = await response.json();
    assert.equal(manifest.llm_router.base_url, origin + "/model");
    const network = await (await call(base + id + ".network.json")).json();
    assert.equal(network.tools[0].name, manifest.networks[0].front_man);
    for (const file of [
      "index.html",
      "design.js",
      "style.css",
      "type.css",
      "panorama.svg",
      "mark.svg",
      "runtime/index.js",
      "runtime/generated/validation.gen.mjs",
      "bridge/action-bridge.html",
      "site-actions.js",
    ]) {
      const r = await call(base + file);
      assert.equal(r.status, 200);
      assert.equal(await r.text(), readFileSync("public/" + file, "utf8"));
    }
  });
}
test("scripted endpoint returns tool calls and rejects supplied authorization", async () => {
  const path = "/model/chat/completions";
  const body = JSON.stringify({
    messages: [{ role: "user", content: "conditions" }],
    tools: [{ function: { name: "website_read_venue" } }],
    stream: true,
  });
  const response = await call(path, { method: "POST", body });
  assert.match(
    await response.text(),
    /website_read_venue.*\n.*\n[\s\S]*\[DONE\]/,
  );
  assert.equal(
    (
      await call(path, {
        method: "POST",
        body,
        headers: { authorization: "Bearer example" },
      })
    ).status,
    403,
  );
});
