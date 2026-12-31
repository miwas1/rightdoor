// What an agent may see of a journey. Used by this page and by other sites.
export function forAgent(data) {
  // The directory lists every elevator. Never turn it into a trip-specific exit.
  for (const stop of [data.from, data.to, ...(data.transferStations || [])]) {
    stop.elevatorCount = stop.elevators?.length ?? null;
    delete stop.elevators;
    for (const a of stop.alerts) delete a.guidance;
  }
  // Keep planned platform labels on the timetable card, outside Claude's
  // prediction evidence. A later live refresh can establish the platform.
  for (const t of data.trips || []) {
    for (const segment of [t, ...(t.legs || [])]) {
      if (segment.source === "schedule" || segment.source === "mixed") {
        segment.arrivalPlatform = null;
        segment.departurePlatform = null;
      }
    }
  }
  const time = (t) =>
    new Date(t).toLocaleString("en-US", { timeZone: "America/New_York" });
  return {
    ...data,
    caution:
      "No reported closure does not mean an elevator is working. Never say one is available.",
    checked: time(data.checked),
    trips:
      data.trips?.slice(0, data.requiresTransfer ? 1 : 4).map((t) => ({
        ...t,
        legs: t.legs?.map((l) => ({
          ...l,
          leave: time(l.leave),
          reach: time(l.reach),
        })),
        leave: time(t.leave),
        reach: time(t.reach),
      })) ?? null,
  };
}
