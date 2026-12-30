import { inspect } from "./sdk.js";
const issuer = "shuttle";
const remote =
  "https://rightdoor-shuttle.grimp.workers.dev/ride/agent-manifest.json";
const doc = await (
  await fetch(remote, { redirect: "error", credentials: "omit" })
).json();
console.log(issuer, inspect(doc, issuer, "ride"));
