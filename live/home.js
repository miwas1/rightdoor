// Will I get home? Plain rules, no model. The Worker and the page share them.
// Times are local strings like 2027-01-08T18:00, which sort in time order.
const words =
  "one two three four five six seven eight nine ten eleven twelve".split(" ");
const clock =
  "(noon|midnight|" +
  words.join("|") +
  "|\\d{1,2}(?:[:.]\\d{2})?)(?![\\d:])\\s*(am|pm|a\\.m\\.?|p\\.m\\.?)?" +
  "(?!\\s*(?:st|nd|rd|th|min|hour|day|bus|train|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))";
// Leaving home by a time, or going from home to a place, is not a deadline to
// be home. "Go home at 6" is a departure, so "at" needs "be" or "get".
const deadlines = [
  "(?<!\\b(?:from|leave|leaving|left) )(?<!\\b(?:from|leave|leaving) my )\\b(?:home|back)(?: again| safely| tonight| tomorrow| that day| in time)*,? (?:by|before|no later than|not later than)(?: about| around)? ",
  "\\b(?:be|get|getting|arrive|arriving)(?: me| us)?(?: back)? home (?:at|around) ",
].map((start) => new RegExp(start + clock, "i"));
// The time a rider says they must be home, or null. half means that they did
// not say morning or afternoon.
export function homeDeadline(text) {
  const m = deadlines.map((r) => r.exec(text || "")).find(Boolean);
  if (!m) return null;
  const said = m[1].toLowerCase();
  if (said === "noon") return { hour: 12, minute: 0, half: false };
  if (said === "midnight") return { hour: 0, minute: 0, half: false };
  const n = words.indexOf(said) + 1;
  let [hour, minute = 0] = n ? [n] : said.split(/[:.]/).map(Number);
  if (hour > 23 || minute > 59) return null;
  const part = m[2]?.[0].toLowerCase();
  if (part && hour <= 12) hour = (hour % 12) + (part === "p" ? 12 : 0);
  return { hour, minute, half: !part && !/^0/.test(said) && hour <= 12 };
}
// True when new words replace an earlier deadline without giving another.
export const dropsDeadline = (text) =>
  /\b(?:home|back|return)\b/i.test(text || "") &&
  /\b(?:at \d|any ?time|no (?:deadline|rush|hurry))/i.test(text);
const shift = (local, minutes) =>
  new Date(Date.parse(local + "Z") + minutes * 60000)
    .toISOString()
    .slice(0, 16);
export const minutesBetween = (a, b) =>
  Math.round((Date.parse(b + "Z") - Date.parse(a + "Z")) / 60000);
// The first time that clock comes round after the rider gets there.
export function deadlineAfter({ hour, minute, half }, after) {
  const day = after.slice(0, 10) + "T00:00";
  const at = hour * 60 + minute;
  return (half ? [at, (at + 720) % 1440] : [at])
    .flatMap((m) => [shift(day, m), shift(day, m + 1440)])
    .filter((t) => t > after)
    .sort()[0];
}
// Without a deadline, look at everything that gets home by 3 am.
export const nightEnd = (after) => deadlineAfter({ hour: 3, minute: 0 }, after);
// Each vehicle, by line and departure. Missing one ends every trip that uses it.
export const vehicles = (d) =>
  d.rides || d.legs.filter((l) => l.ride).map((l) => l.ride + "|" + l.leave);
const apart = (a, b) => !vehicles(a).some((r) => vehicles(b).includes(r));
const usable = (d) => d.status !== "blocked";
const sound = (d) => d.status === "clear" || d.status === "unknown";
const latest = (a, b) =>
  b.leave.localeCompare(a.leave) || a.arrive.localeCompare(b.arrive);
// From every departure that gets home in time, choose the last suitable one and
// one to aim for. The one to aim for shares no vehicle with the last, so a
// missed bus still leaves a way home. A reported problem counts as suitable
// only when nothing better exists.
export function chooseHome(departures) {
  const free = departures.filter(sound);
  const pool = (free.length ? free : departures.filter(usable)).sort(latest);
  const last = pool[0];
  const early = pool.filter((d) => last && apart(d, last));
  const gap = (d) => minutesBetween(d.leave, last.leave);
  const aim =
    early.find((d) => gap(d) >= 10 && gap(d) <= 45) ||
    early.find((d) => gap(d) > 0 && gap(d) <= 45) ||
    last;
  return {
    aim,
    last,
    pool,
    other: pool.find((d) => d.route !== aim.route && d.route !== last.route),
    ruledOut: departures
      .filter((d) => !pool.includes(d) && (!last || d.leave > last.leave))
      .sort(latest),
  };
}
const hm = (t) => t.slice(11);
const span = (n) =>
  [n >= 60 && Math.floor(n / 60) + " h", (n % 60 || !n) && (n % 60) + " min"]
    .filter(Boolean)
    .join(" ");
// Judge the trip home that the rider is about to rely on. reach is when they
// get to the destination, when that is known.
export function judgeHome(check, chosen, reach) {
  const { homeBy, given, pool, ruledOut = [] } = check;
  const last = pool[0];
  const by = given ? " by " + hm(homeBy) : "";
  const reasons = [];
  const skipped = ruledOut
    .filter((d, i) => ruledOut.findIndex((x) => x.why === d.why) === i)
    .map(
      (d) =>
        `A later trip at ${hm(d.leave)} ${d.status === "blocked" ? "is blocked" : "has a reported problem"}: ${d.why}`,
    );
  if (check.partial)
    skipped.push(
      "One route search did not answer, so some trips may be missing.",
    );
  if (!last || !chosen)
    return {
      verdict: "none",
      title: `No suitable way home${by} was found`,
      reasons: [check.reason, ...skipped].filter(Boolean),
      facts: {},
    };
  const late = given && chosen.arrive > homeBy;
  const early = reach && chosen.leave < reach;
  const later = pool.filter((d) => d.leave > chosen.leave && apart(d, chosen));
  const there = reach ? minutesBetween(reach, chosen.leave) : undefined;
  if (late)
    reasons.push(
      `This trip gets home at ${hm(chosen.arrive)}, after your ${hm(homeBy)} deadline.`,
    );
  if (early) reasons.push("This trip leaves before you get there.");
  if (!sound(chosen))
    reasons.push(
      chosen.status === "blocked"
        ? "This trip home is blocked."
        : "This trip home has a reported problem. Read its warnings.",
    );
  if (!sound(last))
    reasons.push("Every trip home found has a reported problem.");
  const risk = reasons.length > 0;
  if (!later.length && !late)
    reasons.push(
      given
        ? "If you miss it, no later suitable trip was found that gets you home in time."
        : "No later suitable trip home was found that night.",
    );
  if (there >= 0 && there < 30)
    reasons.push(`You would have only ${span(there)} there.`);
  const verdict = risk ? "risk" : reasons.length ? "tight" : "good";
  return {
    verdict,
    title: {
      risk: "Your way home is at risk",
      tight: given
        ? `Getting home${by} is possible, but tight`
        : "Your way home has no spare trip",
      good: given
        ? `Getting home${by} looks possible`
        : "A way home was found, with a later one to spare",
    }[verdict],
    reasons: [...reasons, ...skipped],
    facts: {
      leaveBy: chosen.leave,
      home: chosen.arrive,
      lastLeave: last.leave,
      lastHome: last.arrive,
      spare: Math.max(0, minutesBetween(chosen.leave, last.leave)),
      there: there >= 0 ? there : undefined,
      later: later.length,
      routes: new Set(pool.map((d) => d.route)).size,
    },
  };
}
export const spell = span;
