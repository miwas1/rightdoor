import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
const files = {};
function add(
  path,
  name = path.replace(/^public\//, "").replace(/^live\//, ""),
) {
  const data = readFileSync(path);
  files[name] = path.endsWith(".bundle.js")
    ? [gzipSync(data).toString("base64")]
    : data.toString();
}
for (const name of readdirSync("public/runtime", { recursive: true }))
  if (/\.m?js$/.test(name)) add("public/runtime/" + name);
for (const name of [
  "public/bridge/action-bridge.html",
  "public/style.css",
  "public/assistant.css",
  "public/type.css",
  "public/mark.svg",
  "public/DM-Sans-License.txt",
  "kit/index.js",
  "kit/schema.json",
])
  add(name);
for (const name of readdirSync("live")) add("live/" + name);
files["style.css"] += "\n" + files["live.css"];
mkdirSync("dist", { recursive: true });
writeFileSync("dist/live-assets.json", JSON.stringify(files));
await build({
  entryPoints: ["workers/live.js"],
  bundle: true,
  format: "esm",
  outfile: "dist/live.mjs",
  minify: true,
});
