import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compare,
  easiest,
  fits,
  limit,
  meets,
  newProblems,
  pretend,
  uses,
  withProblems,
} from "../live/recover.js";
const day = "2027-01-08T";
const trip = (leave, arrive, ride = "Red", more) => ({
  status: "clear",
  leave: day + leave,
  arrive: day + arrive,
  minutes: 30,
  changes: 0,
  streetMetres: 100,
  legs: [
    { ride: null, from: "the start", to: "State", leave, arrive, metres: 100 },
    { ride, from: "State", to: "Park Street Station", leave, arrive },
  ],
  checks: [
    { status: "clear", text: "No lift outage reported at State." },
    { status: "clear", text: "No lift outage reported at Park Street." },
  ],
  ...more,
});
const seen = (o, ...problems) => ({
  leave: o.leave,
  arrive: o.arrive,
  rides: o.legs.filter((l) => l.ride).map((l) => l.ride + "|" + l.leave),
  problems,
});
const lift = { status: "warning", text: "Lift out at State", station: "State" };
test("Only a new report on the chosen departure is a problem", () => {
  const mine = trip("13:00", "13:30");
  const other = trip("13:10", "13:40", "Bus 1");
  assert.deepEqual(newProblems(mine, { known: [seen(mine)] }), []);
  assert.deepEqual(
    newProblems(mine, { known: [seen(mine), seen(other, lift)] }),
    [],
  );
  assert.deepEqual(newProblems(mine, { known: [seen(mine, lift)] }), [lift]);
  // Already on the card, so the rider knows.
  const told = withProblems(mine, [lift]);
  assert.deepEqual(newProblems(told, { known: [seen(mine, lift)] }), []);
  // A live time that moves by two minutes is still the same departure.
  const live = trip("13:02", "13:32");
  assert.deepEqual(newProblems(mine, { known: [seen(live)] }), []);
});
test("A trip that has gone is reported, but not when a search failed", () => {
  const mine = trip("13:00", "13:30");
  const known = [seen(trip("13:20", "13:50")), seen(trip("14:00", "14:30"))];
  assert.match(
    newProblems(mine, { known })[0].text,
    /13:00 departure is no longer listed.*now leaves at 13:20/,
  );
  assert.match(newProblems(mine, { known: [] })[0].text, /no longer listed/);
  assert.equal(newProblems(mine, { known, partial: true }), null);
});
test("An alternative keeps every limit and the rest of the outing", () => {
  const original = trip("13:00", "13:30");
  const rule = {
    original,
    request: { by: "arrive", time: day + "14:00" },
    now: day + "12:30",
    next: trip("17:00", "17:30"),
  };
  const ok = (o, more) => fits(o, { ...rule, ...more });
  const bus = trip("13:10", "13:55", "Bus 1");
  assert(ok(bus));
  assert(!ok(original));
  assert(!ok(trip("13:20", "14:05", "Bus 1")), "late");
  assert(!ok(trip("12:20", "12:50", "Bus 1")), "gone");
  assert(!ok({ ...bus, status: "warning" }), "has a problem");
  assert(!ok(bus, { station: "Park Street" }), "uses the failed stop");
  assert(ok(bus, { station: "Park" }), "a different stop");
  assert(!ok(bus, { next: trip("13:50", "14:20") }), "misses the way home");
  const home = { home: true, home_by: day + "18:00", after: day + "13:30" };
  const back = (a, b) => ok(trip(a, b, "Bus 1"), { request: home, next: null });
  assert(back("17:00", "17:40"));
  assert(!back("17:30", "18:10"));
  assert(!back("13:20", "13:50"));
});
test("Limits are named, and a search without one has none", () => {
  assert.equal(limit({ home: true }), null);
  assert.equal(limit({}), null);
  const from = { by: "depart", time: day + "10:00" };
  assert.equal(limit(from).label, "Leave from");
  assert(!meets(trip("09:50", "10:20"), from));
  assert(meets(trip("10:10", "10:40"), from));
});
test("The comparison says exactly what changes", () => {
  const before = withProblems(trip("13:00", "13:30"), [lift]);
  const after = trip("12:50", "13:42", "Bus 1", {
    changes: 1,
    streetMetres: 160,
    status: "unknown",
  });
  const { rows, changes } = compare(
    before,
    after,
    { by: "arrive", time: day + "14:00" },
    "State",
  );
  assert.deepEqual(changes, [
    "Leaves 10 min earlier",
    "Arrives 12 min later",
    "1 more change",
    "60 m more outside vehicles",
    "Does not use State",
  ]);
  const cell = (name) => rows.find((r) => r.name === name);
  assert.equal(cell("Reported problem").before, "Yes");
  assert.match(cell("Reported problem").after, /unconfirmed/);
  assert.equal(cell("Arrive by 14:00").after, "Met");
});
test("A failed stop replaces its all clear line and keeps the others", () => {
  const o = withProblems(trip("13:00", "13:30"), [pretend("State")]);
  assert.equal(o.status, "blocked");
  assert.match(o.checks[0].text, /^Replay, not a real report/);
  assert.equal(o.checks.length, 2);
  assert.match(o.checks[1].text, /Park Street/);
  assert(uses(o, "Park Street"));
  assert(!uses(o, "the start"));
});
test("The easiest alternative weighs time, changes and street travel", () => {
  const far = trip("13:00", "13:30", "A", { streetMetres: 1500 });
  const near = trip("13:00", "13:40", "B", { minutes: 40 });
  assert.equal(easiest([far, near]), near);
});
