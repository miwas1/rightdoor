export function station(data, observed, now = Date.now()) {
  if (!Array.isArray(data) || !Number.isFinite(observed) || observed > now)
    return { status: "Unavailable" };
  if (now - observed > 300000) return { status: "Stale", observed };
  const a = data.find(
    (a) =>
      a.attributes?.effect === "ELEVATOR_CLOSURE" &&
      a.attributes.informed_entity?.some(
        (x) => x.stop === "WML-0214" && x.facility === "51",
      ) &&
      a.attributes.active_period?.some(
        (p) =>
          Date.parse(p.start) <= now &&
          (p.end === null || Date.parse(p.end) > now),
      ),
  );
  if (!a)
    return {
      status: "No matching active outage. Access unverified.",
      observed,
    };
  const updated = Date.parse(a.attributes.updated_at);
  if (!Number.isFinite(updated)) return { status: "Unavailable" };
  return {
    status: "Outage reported",
    observed,
    updated,
    event: {
      version: 1,
      type: "disruption",
      issuer: "MassDOT",
      role: "venue",
      resource: "WML-0214-51",
      point: "Framingham",
      revision: updated,
      issued: new Date(observed).toISOString(),
      expires: new Date(observed + 300000).toISOString(),
      start: new Date(observed).toISOString(),
      end: new Date(observed + 300000).toISOString(),
      zone: "America/New_York",
      units: "cm/m",
      currency: "USD",
      cents: 0,
      correlationId: "station",
      messageId: "alert-" + updated,
      facts: { available: false },
    },
  };
}
