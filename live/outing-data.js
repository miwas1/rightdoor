// Places and trips this page has looked up. Agents refer to them by short ids, so
// a model never has to copy a route or a time.
const places = new Map(),
  options = new Map();
let count = 0,
  show = () => {};
export const onShow = (fn) => (show = fn);
async function get(path, params) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v),
  );
  try {
    const r = await fetch(path + "?" + query, {
      signal: AbortSignal.timeout(40000),
    });
    return await r.json();
  } catch {
    return { error: "The search did not answer. Try again." };
  }
}
export async function findPlace({ name, near }) {
  const data = await get("/api/places", { q: name, near });
  for (const p of data.places || []) places.set(p.id, p);
  return data;
}
export async function planTrip(request) {
  const trip = await get("/api/trip", request);
  if (trip.error) return trip;
  const known = (id) => places.get(id) || { name: "Selected place" };
  count++;
  trip.options.forEach((o, i) => {
    o.id = count + "ABCDE"[i];
    options.set(o.id, {
      trip,
      request,
      option: o,
      from: known(request.from),
      to: known(request.to),
    });
  });
  return trip;
}
export const option = (id) => options.get(id);
export function showOuting({ title, options: ids }) {
  const entries = ids.map((id) => options.get(id.toUpperCase()));
  if (!entries.length || entries.some((e) => !e))
    return { error: "Unknown option id. Use ids from website_plan_trip." };
  show(title, entries);
  return { shown: entries.length };
}
