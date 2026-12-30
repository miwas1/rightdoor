import { station } from "../kit/alerts.js";
export async function alerts() {
  try {
    const r = await fetch(
      "https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR",
      {
        cf: { cacheTtl: 60, cacheEverything: true },
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!r.ok) throw Error();
    return Response.json(
      station((await r.json()).data, Date.parse(r.headers.get("date"))),
      { headers: { "Cache-Control": "public,max-age=60" } },
    );
  } catch {
    return Response.json({ status: "Unavailable" });
  }
}
