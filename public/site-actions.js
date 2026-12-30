import { snapshot } from "/data.js";
const id =
  new URL(import.meta.url).pathname
    .split("/")
    .filter(Boolean)
    .slice(0, -1)[0] || "rightdoor";
export function registerActions(actions) {
  actions.register({
    name: "read_" + id,
    description:
      "Read current fictional " +
      id +
      " operating conditions and facts. Time values in minutes after midnight, clearance in cm.",
    effect: "read",
    ...(location.pathname.includes("/bridge/")
      ? {
          availability: "bridge",
          callerOrigins: [
            location.origin,
            "https://rightdoor.grimp.workers.dev",
            "https://rightdoor-stage.grimp.workers.dev",
          ],
        }
      : {}),
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({ facts: snapshot(id) }),
  });
}
