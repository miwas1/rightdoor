import { stations } from "/stations.js";
export function registerActions(actions) {
  actions.register({
    name: "read_facilities",
    description:
      "Read elevator inventory and active station disruptions for one MBTA station.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["https://rightdoor.grimp.workers.dev"],
    inputSchema: {
      type: "object",
      properties: {
        station: { type: "string", enum: Object.values(stations) },
      },
      additionalProperties: false,
      required: ["station"],
    },
    async execute({ station }) {
      const id = Object.keys(stations).find((k) => stations[k] === station);
      if (!id) return { error: "Station not supported" };
      const r = await fetch(
        "/api/facilities?station=" + encodeURIComponent(id),
        { credentials: "omit" },
      );
      if (!r.ok) return { error: "Facility data unavailable" };
      return r.json();
    },
  });
}
