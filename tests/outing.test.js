import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  heard,
  planTrip,
  checkReturn,
  showOuting,
  onShow,
} from "../live/outing-data.js";
const day = "2027-01-08T";
const trip = (leave, arrive, ride = "24") => ({
  status: "clear",
  leave: day + leave,
  arrive: day + arrive,
  legs: [{ ride, leave, arrive }],
  checks: [],
});
let asked, shown;
onShow((title, entries, home) => (shown = { title, entries, home }));
beforeEach((t) => {
  asked = [];
  shown = null;
  t.mock.method(globalThis, "fetch", async (path) => {
    const u = new URL(path, "https://x");
    const q = Object.fromEntries(u.searchParams);
    asked.push([u.pathname, q]);
    if (u.pathname === "/api/return") {
      const pool = [trip("17:20", "17:50"), trip("17:00", "17:30")].map(
        (o, i) => ({ ...o, rides: ["24|" + o.leave], route: 0 }),
      );
      return Response.json({
        zone: "Europe/London",
        options: [trip("17:00", "17:30"), trip("17:20", "17:50")],
        check: {
          homeBy: q.homeBy || "2027-01-09T03:00",
          given: !!q.homeBy,
          pool,
          ruledOut: [],
        },
      });
    }
    return Response.json({
      zone: "Europe/London",
      options: [
        q.by === "arrive" ? trip("13:00", "13:50") : trip("18:00", "18:30"),
      ],
    });
  });
});
const out = { from: "A", to: "B", time: day + "14:00", by: "arrive" };
const home = { from: "B", to: "A" };
test("Home by 6 planned as leaving at 6 becomes arriving by 6", async () => {
  heard("A to B by 2 pm, and home by 6", { fresh: true });
  await planTrip(out);
  const back = await planTrip({ ...home, time: day + "18:00", by: "depart" });
  assert.deepEqual(asked[1], [
    "/api/return",
    { from: "B", to: "A", homeBy: day + "18:00", after: day + "14:00" },
  ]);
  assert.match(back.note, /home by 18:00/);
  assert.equal(back.wayHome.verdict, "good");
  // The full list of departures is not sent to a model.
  assert.equal(JSON.parse(JSON.stringify(back)).check, undefined);
});
test("An earlier search for the trip home is left alone", async () => {
  heard("A to B by 2 pm, and home by 6", { fresh: true });
  await planTrip(out);
  await planTrip({ ...home, time: day + "17:00", by: "depart" });
  assert.equal(asked[1][0], "/api/trip");
});
test("The rider's deadline beats a later one from the model, until they change it", async () => {
  heard("A to B by 2 pm, home by 6", { fresh: true });
  await planTrip(out);
  await checkReturn({ ...home, home_by: day + "19:00" });
  assert.equal(asked.at(-1)[1].homeBy, day + "18:00");
  await checkReturn(home);
  assert.equal(asked.at(-1)[1].homeBy, day + "18:00");
  heard("Actually, make it 8");
  await checkReturn({ ...home, home_by: day + "20:00" });
  assert.equal(asked.at(-1)[1].homeBy, day + "20:00");
  heard("Same trip, home by 5", { fresh: true });
  await planTrip(out);
  heard("and avoid the tram", { steer: true });
  await checkReturn({ ...home, home_by: day + "20:00" });
  assert.equal(asked.at(-1)[1].homeBy, day + "17:00");
});
test("A late trip home is refused once, with a better one, then shown as at risk", async () => {
  heard("A to B by 2 pm, and home by 6", { fresh: true });
  const a = (await planTrip(out)).options[0].id;
  const b = (await planTrip({ ...home, time: day + "17:59", by: "depart" }))
    .options[0].id;
  const first = await showOuting({ title: "Out", options: [a, b] });
  assert.match(first.error, /home at 18:30, after the 18:00 deadline/);
  assert.equal(shown, null);
  const better = /Show option (\w+)/.exec(first.error)[1];
  const second = await showOuting({ title: "Out", options: [a, better] });
  assert.equal(shown.home.verdict, "good");
  assert.equal(second.wayHome.there, 190);
  const insisted = await showOuting({ title: "Out", options: [a, b] });
  assert.equal(insisted.shown, 2);
  assert.equal(shown.home.verdict, "risk");
});
test("A trip home without a deadline is checked, and a one-way trip is not", async () => {
  heard("A to B by 2 pm and back", { fresh: true });
  const a = (await planTrip(out)).options[0].id;
  await showOuting({ title: "Out", options: [a] });
  assert.equal(shown.home, null);
  const b = (await planTrip({ ...home, time: day + "17:59", by: "depart" }))
    .options[0].id;
  await showOuting({ title: "Out", options: [a, b] });
  assert.equal(asked.at(-1)[1].homeBy, undefined);
  assert.equal(shown.home.verdict, "tight");
});
