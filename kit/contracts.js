const id = { type: "string", pattern: "^[a-zA-Z0-9_-]{1,100}$" },
  instant = { type: "string", format: "date-time" },
  integer = { type: "integer", minimum: 0 };
const properties = {
  version: { const: 1 },
  type: { enum: ["offer", "counteroffer", "hold", "commitment", "disruption"] },
  messageId: id,
  correlationId: id,
  issuer: id,
  resource: id,
  revision: integer,
  issued: instant,
  expires: instant,
  zone: { type: "string" },
  start: instant,
  end: instant,
  cents: integer,
  currency: { const: "USD" },
  units: { const: "cm/m" },
  point: id,
  role: { enum: ["ride", "venue", "desk"] },
  facts: { type: "object" },
};
export const schema = {
  type: "object",
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
};
function utc(s) {
  return (
    typeof s === "string" &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString() === s
  );
}
export function validate(x, now = Date.now()) {
  if (
    !x ||
    typeof x !== "object" ||
    Object.keys(x).length !== schema.required.length
  )
    return false;
  for (const [k, r] of Object.entries(properties)) {
    const v = x[k];
    if (
      !Object.hasOwn(x, k) ||
      (r.enum && !r.enum.includes(v)) ||
      ("const" in r && r.const !== v) ||
      (r.pattern &&
        !(typeof v === "string" && new RegExp(r.pattern).test(v))) ||
      (r.format && !utc(v)) ||
      (r.type === "integer" && (!Number.isSafeInteger(v) || v < 0)) ||
      (r.type === "object" && (!v || typeof v !== "object" || Array.isArray(v)))
    )
      return false;
  }
  try {
    if (typeof x.zone !== "string") return false;
    new Intl.DateTimeFormat("en", { timeZone: x.zone });
  } catch {
    return false;
  }
  return (
    Date.parse(x.issued) <= now &&
    now < Date.parse(x.expires) &&
    x.start <= x.end
  );
}
