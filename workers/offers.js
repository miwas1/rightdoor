export function terms(
  issuer,
  state,
  domain,
  correlationId,
  round,
  coverage,
  now = Date.now(),
) {
  const date = new Date(now + 86400000).toISOString().slice(0, 10);
  const time = (t) => date + "T" + t + ":00.000Z";
  const freight = domain === "freight",
    secondary = issuer === "shuttle";
  const role = secondary ? "ride" : issuer;
  function offer(resource, start, end, cents, point, facts) {
    return {
      version: 1,
      type: round === 1 ? "offer" : "counteroffer",
      issuer,
      role,
      resource,
      revision: state.revision,
      correlationId,
      messageId: issuer + "-" + resource,
      issued: new Date(now).toISOString(),
      expires: new Date(now + 300000).toISOString(),
      zone: "UTC",
      start: time(start),
      end: time(end),
      units: "cm/m",
      currency: "USD",
      cents,
      point,
      facts: {
        ...facts,
        available:
          !state.down || resource === "Garden" || resource === "BackupLift",
      },
    };
  }
  if (freight && role === "desk")
    return state.down && round === 2
      ? [
          offer("BackupLift", "18:55", "19:15", 200, "Garden", {
            equipment: true,
          }),
        ]
      : [
          offer("Forklift", "18:40", "19:15", 0, "any", {
            equipment: !state.down,
          }),
        ];
  if (role === "desk")
    return [
      offer("Escort", "18:40", "19:15", 0, "any", {
        staff: true,
        equipment: !state.down,
      }),
    ];
  if (role === "ride") {
    const facts = { height: freight ? 410 : 245, transfers: 0 };
    const list = [offer("Standard", "19:05", "19:05", 0, "any", facts)];
    if (round === 2)
      list.push(
        offer("Early", "18:55", "18:55", secondary ? 300 : 800, "any", facts),
      );
    return list;
  }
  const facts = {
    stepFree: true,
    loading: true,
    distance: 42,
    clearance: freight ? 380 : 260,
  };
  const doors = [
    offer("West", "18:00", "19:00", 0, "West", facts),
    offer("Garden", "18:00", "19:15", 500, "Garden", {
      ...facts,
      distance: 78,
      clearance: 450,
    }),
  ];
  if (round === 2 && coverage)
    doors.push(offer("Extension", "19:01", "19:15", 0, "West", facts));
  return doors;
}
