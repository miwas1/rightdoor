export function reserve(state, data, allowed, now) {
  const { op, token, resource, revision } = data;
  if (!/^[a-f0-9-]{36}$/.test(token) || state.revision !== revision)
    return "Invalid request or revision";
  const old = state.records[token];
  if (op === "release") {
    if (!old) return "Missing reservation";
    old.status = "released";
    return;
  }
  if (!allowed.includes(resource) || (old && old.resource !== resource))
    return "Unavailable";
  if (
    old?.status === "released" ||
    (old?.status === "held" && old.until <= now)
  )
    return "Expired or released";
  if (op === "hold") {
    if (old) return;
    if (Object.keys(state.records).length >= 100) return "Start a fresh room";
    if (
      Object.values(state.records).some(
        (r) =>
          r.resource === resource &&
          (r.status === "confirmed" || (r.status === "held" && r.until > now)),
      )
    )
      return "Occupied";
    state.records[token] = {
      resource,
      status: "held",
      until: now + 120000,
      revision,
    };
  } else if (op === "confirm" && old && old.revision === revision)
    old.status = "confirmed";
  else return "Invalid transition";
}
