import assert from "node:assert/strict";
const r = await fetch(
  "https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR",
);
assert.ok(r.ok);
const { data } = await r.json();
assert.ok(Array.isArray(data));
console.log(
  data
    .filter((a) =>
      a.attributes.informed_entity.some(
        (x) => x.stop === "WML-0214" && x.facility === "51",
      ),
    )
    .map((a) => a.attributes.header),
);
