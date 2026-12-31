// Lift reports and station access for more cities. Each operator says which
// stops it covers, which of them are step-free on paper, and what is broken.
import * as nyc from "./nyc-access.js";
import * as cta from "./cta-access.js";
const set = (text) => new Set(text.split(" "));
const names = (text) => new Set(text.split("|"));
// Read on SEPTA's station pages, 2026-12-31. 15th St/City Hall has some
// platforms without a lift, so it stays unconfirmed.
const septaNo = names(
  "34thst|springgarden|logan|wyoming|huntingpark|erie|fairmount|lombardsouth|ellsworthfederal|snyder|chinatown",
);
const septaYes = names(
  "69thstreettransitcenter|63rdst|millbourne|60thst|56thst|52ndst|46thst|40thst|drexelstationat30thst|13thst|8thmarket|5thstindependencehall|2ndst|frontgirard|berks|yorkdauphin|huntingdon|somerset|kensingtonallegheny|tioga|erietorresdale|church|arrotttransitcenter|frankfordtransitcenter|fernrocktransitcenter|olneytransitcenter|broadallegheny|northphiladelphia|susquehannadauphin|cecilbmoore|broadgirard|broadspringgarden|racevine|walnutlocust|taskermorris|oregon|nrg",
);
const both = set(nyc.accessible),
  north = set(nyc.northOnly),
  south = set(nyc.southOnly),
  stairs = set(nyc.notAccessible),
  ctaYes = set(cta.accessible),
  ctaNo = set(cta.notAccessible);
// "us-ny-MTA-NYCSubway_D11N" is the northbound platform of station D11.
const subway = (s) =>
  /NYCSubway_([A-Z]?\d+)([NS])?$/.exec(s.stopId || "")?.slice(1);
const loop = (s) => /us-il-CTA_(4\d{4})$/.exec(s.parentId || s.stopId)?.[1];
const token = /^[A-Z0-9]{1,2}$/;
export const cities = ({ read, cut, plain, toUtc }) => {
  const septa = (name) => plain((name || "").replace(/\s*-\s*BSL$/, ""));
  const vienna = (name) => plain((name || "").replace(/^Wien /, ""));
  const iso = (text, zone) => {
    const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d):\d\d ([AP])M$/.exec(
      text || "",
    );
    if (!m) return null;
    const hour = (Number(m[4]) % 12) + (m[6] === "P" ? 12 : 0);
    const ms = toUtc(
      `${m[3]}-${m[1]}-${m[2]}T${String(hour).padStart(2, "0")}:${m[5]}`,
      zone,
    );
    return ms === null ? null : new Date(ms).toISOString();
  };
  return [
    {
      name: "MTA",
      zone: "America/New_York",
      covers: (s) => !!subway(s),
      // Some stations are step-free in one direction only.
      access(s) {
        const [id, side] = subway(s);
        if (both.has(id)) return "yes";
        if (stairs.has(id)) return "no";
        const one = north.has(id) ? "N" : south.has(id) ? "S" : null;
        return one && side ? (one === side ? "yes" : "platform") : undefined;
      },
      async load(env) {
        const root =
          "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2F";
        const [out, lifts] = await Promise.all([
          read(root + "nyct_ene.json", 60, env),
          read(root + "nyct_ene_equipments.json", 21600, env, 20000),
        ]);
        if (!Array.isArray(out) || !Array.isArray(lifts)) return null;
        const about = new Map(lifts.map((x) => [x.equipmentno, x]));
        return out
          .filter((x) => x.equipmenttype === "EL" && x.ADA === "Y")
          .map((x) => {
            const lift = about.get(x.equipment),
              start = iso(x.outagedate, this.zone);
            let end = iso(x.estimatedreturntoservice, this.zone);
            // An estimate that has passed is not a repair. It is still listed.
            if (!end || Date.parse(end) <= Date.now()) end = null;
            return {
              periods: [{ start, end }],
              stops: (lift?.elevatorsgtfsstopid || "").split("/"),
              station: plain(x.station),
              lines: (lift?.linesservedbyelevator || "").split("/"),
              text: cut(
                `${x.station} lift ${x.equipment} is out of service. It links ${(x.serving || "").replace(/\.+\s*$/, "")}.`,
                300,
              ),
              // Such a lift can be the way in for every line.
              shared: /complex|all lines|transfer/i.test(x.serving),
              alternative: cut(lift?.alternativeroute, 420),
            };
          });
      },
      match(report, s, lines) {
        // An unknown lift still counts at every station with its name.
        if (!report.stops[0]) return report.station === plain(s.name);
        if (!report.stops.includes(subway(s)[0])) return false;
        // Big stations list many lifts. Skip those for other lines only.
        const mine = [...lines].map((x) => x.replace(/X$/, ""));
        return (
          report.shared ||
          !mine.every((x) => token.test(x)) ||
          !report.lines.every((x) => token.test(x)) ||
          mine.some((x) => report.lines.includes(x))
        );
      },
    },
    {
      name: "CTA",
      zone: "America/Chicago",
      covers: (s) => !!loop(s),
      access: (s) =>
        ctaYes.has(loop(s)) ? "yes" : ctaNo.has(loop(s)) ? "no" : undefined,
      async load(env) {
        const doc = await read(
          "https://www.transitchicago.com/api/1.0/alerts.aspx?outputType=JSON&accessibility=true",
          60,
          env,
        );
        const list = doc?.CTAAlerts;
        if (!list || list.ErrorCode !== "0") return null;
        const time = (t) => {
          const ms = t ? toUtc(t.slice(0, 16), this.zone) : null;
          return ms === null ? null : new Date(ms).toISOString();
        };
        return [list.Alert || []]
          .flat()
          .filter((a) => /elevator/i.test(a.Impact + " " + a.Headline))
          .map((a) => ({
            periods: [{ start: time(a.EventStart), end: time(a.EventEnd) }],
            stops: [a.ImpactedService?.Service || []]
              .flat()
              .filter((x) => x.ServiceType === "T")
              .map((x) => x.ServiceId),
            text: cut(a.ShortDescription, 300) || cut(a.Headline, 300),
          }));
      },
      match: (report, s) => report.stops.includes(loop(s)),
    },
    {
      name: "SEPTA",
      todayOnly: true,
      covers: (s, mode) =>
        /us-pa-SEPTA-Bus_/.test(s.stopId) && mode === "SUBWAY",
      access: (s) =>
        septaYes.has(septa(s.name))
          ? "yes"
          : septaNo.has(septa(s.name))
            ? "no"
            : undefined,
      async load(env) {
        const doc = await read(
          "https://www3.septa.org/api/elevator/index.php",
          60,
          env,
        );
        return Array.isArray(doc?.results)
          ? doc.results.map((x) => ({
              station: septa(x.station),
              blocked: /no access to\/from station/i.test(x.message),
              text: cut(
                `${x.station} lift out (${x.elevator}, ${x.line}). SEPTA says: ${x.message}.`,
                300,
              ),
            }))
          : null;
      },
      match: (report, s) => report.station === septa(s.name),
    },
    {
      name: "Wiener Linien",
      // Dates are sometimes given for a second outage, so every report counts.
      todayOnly: true,
      covers: (s, mode) =>
        /_at:49:/.test(s.stopId) && /^Wien /.test(s.name) && mode === "SUBWAY",
      // "Alle U-Bahn-Stationen sind barrierefrei erreichbar."
      // https://www.wienerlinien.at/barrierefreiheit, read 2026-12-31.
      access: () => "yes",
      async load(env) {
        const doc = await read(
          "https://www.wienerlinien.at/ogd_realtime/trafficInfoList?name=aufzugsinfo",
          60,
          env,
        );
        // With nothing to report, the list is left out.
        if (!doc?.data && doc?.message?.value !== "OK") return null;
        return (doc.data?.trafficInfos || []).map((x) => ({
          station: vienna(x.attributes?.station || x.title),
          text: cut(
            `${x.title}: a lift is out of service (${x.description}). Wiener Linien says: ${x.attributes?.reason || "no reason given"}`,
            340,
          ),
        }));
      },
      match: (report, s) => report.station === vienna(s.name),
    },
  ];
};
