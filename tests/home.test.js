import { test } from "node:test";
import assert from "node:assert/strict";
import {
  homeDeadline,
  dropsDeadline,
  deadlineAfter,
  nightEnd,
  chooseHome,
  judgeHome,
} from "../live/home.js";
const day = "2027-01-08T";
const by = (text, after = day + "14:00") => {
  const c = homeDeadline(text);
  return c && deadlineAfter(c, after);
};
test("Home by 6 is when the rider is home, in the words people use", () => {
  for (const [text, time] of [
    ["Harvard to the aquarium by 2 pm tomorrow, and home by 6", "18:00"],
    ["Home by 6 pm.", "18:00"],
    ["I need to be back home by 18:30", "18:30"],
    ["be home at six", "18:00"],
    ["get me home no later than 5.45pm", "17:45"],
    ["and back by 9", "21:00"],
  ])
    assert.equal(by(text), day + time, text);
  assert.equal(by("home before midnight"), "2027-01-09T00:00");
  assert.equal(by("home by 1", day + "10:00"), day + "13:00");
  assert.equal(by("home by 06:00"), "2027-01-09T06:00");
  assert.equal(nightEnd(day + "14:00"), "2027-01-09T03:00");
  assert.equal(nightEnd(day + "01:00"), day + "03:00");
});
test("Leaving home and other times are not a deadline to be home", () => {
  for (const text of [
    "leave home by 9 and reach the museum by 11",
    "from home to the museum by 2 pm",
    "leaving from my home by 10",
    "go home at 6",
    "home by bus at 6",
    "home by 6 January",
    "home by 25",
    "",
    undefined,
  ])
    assert.equal(homeDeadline(text), null, text);
  assert(dropsDeadline("I will go home at 8 instead"));
  assert(!dropsDeadline("Is the way home step-free?"));
});
const go = (leave, arrive, rides, status = "clear", route = rides) => ({
  leave: day + leave,
  arrive: day + arrive,
  rides: [rides],
  route,
  status,
  why: status === "clear" ? undefined : "Lift out at " + rides,
});
const check = (list, more) => ({
  homeBy: day + "18:00",
  given: true,
  ...chooseHome(list),
  ...more,
});
test("The trip to aim for leaves a later one that does not share a vehicle", () => {
  const list = [
    go("17:00", "17:40", "bus|17:05"),
    go("17:20", "17:55", "train|17:30"),
    go("17:12", "17:55", "train|17:30"),
    go("16:00", "16:40", "bus|16:05"),
  ];
  const c = check(list);
  assert.equal(c.last.leave, day + "17:20");
  assert.equal(c.aim.leave, day + "17:00");
  const j = judgeHome(c, c.aim, day + "14:00");
  assert.equal(j.verdict, "good");
  assert.deepEqual([j.facts.spare, j.facts.there, j.facts.later], [20, 180, 2]);
});
test("A reported problem is used only when nothing better exists", () => {
  const list = [
    go("17:00", "17:40", "bus|1"),
    go("17:20", "17:55", "train|2", "warning"),
    go("17:30", "17:58", "train|3", "blocked"),
  ];
  const c = check(list);
  assert.equal(c.last.leave, day + "17:00");
  assert.equal(c.ruledOut.length, 2);
  const j = judgeHome(c, c.aim);
  assert.equal(j.verdict, "tight");
  assert.match(j.reasons.join(" "), /no later suitable trip/);
  assert.match(j.reasons.join(" "), /17:30 is blocked: Lift out/);
  const only = check(list.slice(1));
  assert.equal(only.last.leave, day + "17:20");
  assert.equal(judgeHome(only, only.aim).verdict, "risk");
});
test("A late trip, a missing trip and a failed search are never passed as fine", () => {
  const c = check([go("17:00", "17:40", "bus|1")]);
  const late = judgeHome(c, go("18:00", "18:40", "bus|9"), day + "14:00");
  assert.equal(late.verdict, "risk");
  assert.match(late.reasons[0], /home at 18:40, after your 18:00 deadline/);
  const early = judgeHome(c, c.aim, day + "17:30");
  assert.equal(early.verdict, "risk");
  const none = check([go("17:00", "17:40", "bus|1", "blocked")]);
  const j = judgeHome(none, undefined);
  assert.equal(j.verdict, "none");
  assert.match(j.reasons[0], /blocked/);
  const gap = judgeHome({ ...c, partial: true }, c.aim);
  assert.match(gap.reasons.join(" "), /some trips may be missing/);
  assert.match(judgeHome(c, c.aim, day + "16:45").reasons.join(" "), /15 min/);
});
