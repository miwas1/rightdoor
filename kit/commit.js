import { validate } from "./contracts.js";
export async function commit(plan, call, keep = [], journal = () => {}) {
  const fresh = plan.items.filter(
    (x) =>
      !keep.some((k) => k.issuer === x.issuer && k.resource === x.resource),
  );
  const tokens = fresh.map((x) => ({ ...x, token: crypto.randomUUID() }));
  const records = [...keep, ...tokens];
  if (!plan.items.every((x) => validate(x)))
    throw Error("Offers expired. Recheck.");
  const states = await Promise.all(
    plan.items.map((x) => call(x.issuer, "read")),
  );
  if (states.some((s, i) => s.revision !== plan.items[i].revision))
    throw Error("Availability changed. Recheck.");
  for (const k of keep)
    if (
      states[plan.items.findIndex((x) => x.issuer === k.issuer)].records[
        k.token
      ]?.status !== "confirmed"
    )
      throw Error("Existing booking changed");
  async function write(x, op) {
    const { issuer, token, revision, resource } = x;
    journal(records, op);
    let result;
    try {
      result = await call(issuer, op, { token, revision, resource });
    } catch {
      result = await call(issuer, "read");
    }
    const status = result.records?.[token]?.status;
    if (
      status !== { hold: "held", confirm: "confirmed", release: "released" }[op]
    )
      throw Error(result.error || "Unverified write");
    x.status = status;
    journal(records, op);
  }
  try {
    for (const x of tokens) await write(x, "hold");
    for (const x of tokens) await write(x, "confirm");
    return records;
  } catch {
    for (const x of tokens.filter((t) => t.status === "held"))
      try {
        await write(x, "release");
      } catch {}
    journal(records, "uncertain");
    throw Error(
      "Incomplete agreement. Inspect partner records before starting another request. Unused holds expire after two minutes.",
    );
  }
}
