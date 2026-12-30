import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
const repo = process.env.AGENTIC_WEB_DIR || "../agentic-web";
const origin = new URL(process.env.PUBLIC_ORIGIN || "http://localhost:8080");
function check(file, ...args) {
  const test = spawnSync(process.execPath, [resolve(repo, file), ...args], {
    stdio: "inherit",
  });
  if (test.status !== 0) process.exitCode = 1;
}
for (const id of ["", "venue", "desk", "ride"]) {
  const base = new URL(id ? id + "/" : "", origin).href;
  check(
    "conformance/check_site.mjs",
    base,
    ...(origin.hostname === "localhost" || origin.hostname === "127.0.0.1"
      ? ["--local-site"]
      : []),
  );
  if (id)
    check(
      "skills/agentify-website/scripts/check_partner.mjs",
      base + id,
      "--origin",
      origin.origin,
    );
}
