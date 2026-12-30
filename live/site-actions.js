import { stations } from "/stations.js";
export function registerActions(actions) {
  actions.register({
    name: "read_journey",
    description:
      "Get current MBTA direct trip predictions, stop accessibility and station alerts. With no arguments use the selected stations. Supported names are " +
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
      const from = key(input.from, "from") || "place-pktrm",
        to = key(input.to, "to") || "place-sstat";
      const r = await fetch(
        "/api/journey?" + new URLSearchParams({ from, to }),
      );
      if (!r.ok) return { error: "Choose two different listed stations." };
      const data = await r.json();
      const time = (t) =>
        new Date(t).toLocaleString("en-US", { timeZone: "America/New_York" });
      return {
        ...data,
        checked: time(data.checked),
        trips:
          data.trips
            ?.slice(0, 5)
            .map((t) => ({
              ...t,
              leave: time(t.leave),
              reach: time(t.reach),
            })) ?? null,
      };
    },
  });
}
