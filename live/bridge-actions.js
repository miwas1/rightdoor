// Actions other agentic sites may call. They read public data and never touch the
// visitor's planner.
import { stations } from "/stations.js";
import { forAgent } from "/journey-result.js";
import * as data from "/outing-data.js";
import { findPlace, planTrip, checkReturn } from "/action-types.js";
const shared = { availability: "bridge", callerOrigins: ["*"] };
const names = Object.values(stations);
export function registerActions(actions) {
  actions.register({
    ...findPlace,
    ...shared,
    execute: (input) => data.findPlace(input),
  });
  actions.register({
    ...planTrip,
    ...shared,
    execute: (input) => data.planTrip(input),
  });
  actions.register({
    ...checkReturn,
    ...shared,
    execute: (input) => data.checkReturn(input),
  });
  actions.register({
    name: "read_journey",
    description:
      "Read MBTA trains between two stations with wheelchair transfer times, elevator closures and the reason for any detour. Give both official station names.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", enum: names },
        to: { type: "string", enum: names },
      },
      required: ["from", "to"],
      additionalProperties: false,
    },
    async execute({ from, to }) {
      const key = (name) =>
        Object.keys(stations).find((k) => stations[k] === name);
      if (from === to) return { error: "Choose two different stations." };
      const r = await fetch(
        "/api/journey?" + new URLSearchParams({ from: key(from), to: key(to) }),
        { credentials: "omit" },
      );
      if (!r.ok) return { error: "Journey unavailable. Do not infer it." };
      return forAgent(await r.json());
    },
  });
}
