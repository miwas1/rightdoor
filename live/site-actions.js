import { stations } from "/stations.js";
import { forAgent } from "/journey-result.js";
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
      return forAgent(data);
    },
  });
}
