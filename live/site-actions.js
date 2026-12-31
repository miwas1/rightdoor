import { stations } from "/stations.js";
export function registerActions(actions) {
  actions.register({
    name: "read_journey",
    description:
      "Get current MBTA direct and connecting trains, predictions, timetables, stop accessibility and station alerts. With no arguments use the selected stations. Supported names are " +
      Object.values(stations).join(", "),
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", enum: Object.values(stations) },
        to: { type: "string", enum: Object.values(stations) },
      },
      additionalProperties: false,
    },
    async execute(input = {}) {
      const key = (name, field) =>
        name
          ? Object.keys(stations).find((k) => stations[k] === name)
          : document.getElementById(field)?.value;
      const from = key(input.from, "from"),
        to = key(input.to, "to");
      if (!from || !to || from === to)
        return { error: "Choose two different supported stations." };
      const { check } = await import("/live.js");
      document.getElementById("from").value = from;
      document.getElementById("to").value = to;
      const data = await check();
      if (!data)
        return {
          error:
            "Journey unavailable or superseded. Do not infer any conditions.",
        };
      // The directory lists every elevator. Never turn it into a trip-specific exit.
      for (const stop of [
        data.from,
        data.to,
        ...(data.transferStations || []),
      ]) {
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
    },
  });
}
