import { terms } from "./offers.js";
import { reserve } from "./lifecycle.js";
import { coordinators } from "../kit/providers.js";
export async function exchange(req, db, issuer) {
  const here = new URL(req.url).origin,
    caller = req.headers.get("Origin") || here;
  if (![...coordinators, here].includes(caller))
    return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": caller,
    "Access-Control-Allow-Headers": "Content-Type,X-Room",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const send = (out, status = 200) => Response.json(out, { status, headers });
  if (req.method === "OPTIONS") return send({});
  const key = req.headers.get("X-Room");
  if (
    !/^[a-f0-9-]{36}$/.test(key || "") ||
    req.method !== "POST" ||
    Number(req.headers.get("content-length")) > 8192
  )
    return send({}, 403);
  const data = await req.json();
  if (!["arrival", "freight"].includes(data.domain)) return send({}, 400);
  const id = data.domain + key,
    now = Date.now();
  const row = await db
    .prepare("SELECT * FROM rooms WHERE id=?")
    .bind(id)
    .first();
  if (row && row.expires <= now) return send({}, 410);
  const state = row
    ? JSON.parse(row.state)
    : { down: false, revision: 0, records: {} };
  if (
    data.op === "offers" &&
    [1, 2].includes(data.round) &&
    /^[a-f0-9-]{36}$/.test(data.correlationId)
  )
    return send(
      terms(
        issuer,
        state,
        data.domain,
        data.correlationId,
        data.round,
        data.coverage === true,
        now,
      ),
    );
  if (data.op === "read") return send(state);
  if (
    data.op === "toggle" &&
    typeof data.down === "boolean" &&
    state.revision === data.revision
  ) {
    state.down = data.down;
    state.revision++;
  } else {
    const allowed = terms(issuer, state, data.domain, "check", 2, true, now)
      .filter((x) => x.facts.available)
      .map((x) => x.resource);
    const error = reserve(state, data, allowed, now);
    if (error) return send({ error });
  }
  const write = row
    ? db
        .prepare(
          "UPDATE rooms SET state=?,version=version+1 WHERE id=? AND version=?",
        )
        .bind(JSON.stringify(state), id, row.version)
    : db
        .prepare("INSERT OR IGNORE INTO rooms(id,state,expires) VALUES (?,?,?)")
        .bind(id, JSON.stringify(state), now + 86400000);
  if (!(await write.run()).meta.changes)
    return send({ error: "Concurrent change. Check status." });
  return send(state);
}
