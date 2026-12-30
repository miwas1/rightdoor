export { assess } from "./index.js";
export { validate, schema } from "./contracts.js";
export { solve, access } from "./planner.js";
export { negotiate } from "./negotiate.js";
export { commit } from "./commit.js";
export { affected, repairs } from "./recover.js";
export function inspect(doc, issuer, role) {
  const h = doc?.handoff;
  return (
    h?.version === 1 &&
    h.issuer === issuer &&
    h.role === role &&
    Array.isArray(doc.networks) &&
    doc.networks.some(
      (n) =>
        n.name === role &&
        n.front_man &&
        n.hocon === "./" + role + ".network.json",
    ) &&
    doc.actions?.agentTools?.includes("read_" + role) === true
  );
}
export { freight } from "./freight.js";
