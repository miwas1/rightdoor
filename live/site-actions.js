import * as data from "/outing-data.js";
import { findPlace, planTrip, checkReturn } from "/action-types.js";
export function registerActions(actions) {
  actions.register({ ...findPlace, execute: (input) => data.findPlace(input) });
  actions.register({ ...planTrip, execute: (input) => data.planTrip(input) });
  actions.register({
    ...checkReturn,
    execute: (input) => data.checkReturn(input),
  });
  actions.register({
    name: "show_outing",
    description:
      "Show the chosen trips on the page, by option id. Call once, before the final answer.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", maxLength: 80 },
        options: {
          type: "array",
          minItems: 1,
          maxItems: 4,
          items: { type: "string", maxLength: 12 },
        },
      },
      required: ["title", "options"],
      additionalProperties: false,
    },
    execute: (input) => data.showOuting(input),
  });
}
