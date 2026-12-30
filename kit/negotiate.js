import { solve } from "./planner.js";
import { validate } from "./contracts.js";
export async function negotiate(ids, ask, options) {
  const correlationId = crypto.randomUUID(),
    trace = [],
    deadline = Date.now() + 45000;
  let coverage = false;
  for (const round of [1, 2]) {
    const replies = await Promise.all(
      ids.map(async (id) => {
        const items = await ask(id, "offers", {
          round,
          correlationId,
          coverage,
        });
        if (
          !Array.isArray(items) ||
          !items.length ||
          items.length > 8 ||
          !items.every(
            (x) =>
              validate(x) &&
              x.issuer === id &&
              x.role === (id === "shuttle" ? "ride" : id) &&
              x.correlationId === correlationId,
          )
        )
          throw Error("Invalid offer from " + id);
        return items;
      }),
    );
    if (Date.now() > deadline) throw Error("Negotiation deadline exceeded");
    const offers = replies.flat();
    trace.push(offers);
    coverage = offers.some(
      (x) => x.role === "desk" && x.facts.available && x.facts.staff,
    );
    if (round === 2) return { ...solve(offers, options), trace };
  }
}
