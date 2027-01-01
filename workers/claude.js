import { stations } from "../live/stations.js";
import { specialist, model } from "./network.js";
export { model };
import { cautiousText } from "../live/caution.js";
export { cautiousText };
const station = { type: "string", enum: Object.values(stations) };
const text = (maxLength, description) => ({
  type: "string",
  maxLength,
  description,
});
const object = (properties, required) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const spot = text(120, "A place id from website_find_place");
const catalog = {
  website_find_place: {
    description:
      "Find a venue, address, area or station anywhere. Returns ids, the area it is in, its local time and recorded wheelchair access.",
    input_schema: object(
      {
        name: text(120, "Place and city"),
        near: text(120, "Id of a place found earlier, to stay in that area"),
      },
      ["name"],
    ),
  },
  website_plan_trip: {
    description:
      "Search wheelchair transit trips between two place ids. Every option carries access checks.",
    input_schema: object(
      {
        from: spot,
        to: spot,
        time: text(16, "Local time as YYYY-MM-DDTHH:MM. Leave out for now."),
        by: { type: "string", enum: ["arrive", "depart"] },
        avoid: text(80, "Station name to avoid"),
        vehicles: {
          type: "string",
          enum: ["any", "surface"],
          description: "surface uses buses and trams only",
        },
      },
      ["from", "to"],
    ),
  },
  website_check_return: {
    description:
      "Will the rider get home? Searches the way home and returns when to leave, the last suitable departure, spare time and any risk. Use it for every trip home.",
    input_schema: object(
      {
        from: text(120, "Place id of the destination they come home from"),
        to: text(120, "Place id of home, usually the start"),
        home_by: text(
          16,
          "Local time they must be home, as YYYY-MM-DDTHH:MM. Never the time they leave. Leave out if none was given.",
        ),
        after: text(16, "Local time they reach the destination"),
        avoid: text(80, "Station name to avoid"),
        vehicles: { type: "string", enum: ["any", "surface"] },
      },
      ["from", "to"],
    ),
  },
  website_show_outing: {
    description:
      "Show the chosen trips on the page. Call once, before the final answer.",
    input_schema: object(
      {
        title: text(80, "Short name for the outing"),
        options: {
          type: "array",
          minItems: 1,
          maxItems: 4,
          items: text(12, "Option id"),
        },
      },
      ["title", "options"],
    ),
  },
  website_read_facilities: {
    description:
      "Check the requested station's elevator directory and outages.",
    input_schema: object({ station }, ["station"]),
  },
  access_advisor: {
    description: specialist.function.description,
    input_schema: object({ request: text(900) }, ["request"]),
  },
  stepfree: {
    description:
      "Ask a separate network for one station's elevator report. It covers every MBTA subway station and Framingham. Send only the official station name. The page asks the rider first.",
    input_schema: object({ request: station }, ["request"]),
  },
};
const planning = [
  "website_find_place",
  "website_plan_trip",
  "website_check_return",
];
export const allowed = {
  rightdoor_guide: [
    ...planning,
    "website_show_outing",
    "access_advisor",
    "stepfree",
  ],
  access_advisor: planning,
  facility_guide: ["website_read_facilities"],
};
const noStore = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const failure = (status, text) =>
  new Response(text, { status, headers: noStore });
function validate(ok) {
  if (!ok) throw new Error("Unsupported request");
}
async function requestBody(req) {
  const length = Number(req.headers.get("content-length"));
  validate(length <= 160000);
  let size = 0;
  const reader = req.body.getReader(),
    decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    validate(size <= 160000);
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
// Keep only declared fields, within their limits. The same rules apply to what
// the model asks for and to what the browser sends back on the next step.
export function toolInput(tool, raw) {
  const schema = Object.hasOwn(catalog, tool) && catalog[tool].input_schema;
  validate(schema && raw && typeof raw === "object" && !Array.isArray(raw));
  const result = {};
  for (const [key, rule] of Object.entries(schema.properties)) {
    const value = raw[key];
    if (value === undefined || value === null || value === "") {
      validate(!schema.required.includes(key));
      continue;
    }
    if (rule.type === "array") {
      validate(Array.isArray(value) && value.length <= rule.maxItems);
      result[key] = value.map((x) =>
        String(x).trim().slice(0, rule.items.maxLength),
      );
    } else if (rule.enum) {
      const match = rule.enum.find(
        (x) => x.toLowerCase() === String(value).trim().toLowerCase(),
      );
      validate(match);
      result[key] = match;
    } else {
      validate(typeof value === "string" && value.trim());
      result[key] = value.trim().slice(0, rule.maxLength);
    }
  }
  return result;
}
// Rebuild the Anthropic request from the browser conversation. Only a published
// agent, its own tools and this model are accepted. The model chooses the next
// step. Nothing else the client sends survives.
export function build(payload, agents) {
  const m = payload.messages;
  validate(
    payload.model === model &&
      payload.stream === true &&
      Array.isArray(m) &&
      m.length <= 80 &&
      m[0]?.role === "system",
  );
  const agent = agents.find((a) => m[0].content?.startsWith(a.instructions));
  validate(agent);
  const offered = new Set((payload.tools || []).map((t) => t.function?.name));
  const names = (allowed[agent.name] || []).filter((n) => offered.has(n));
  const messages = [];
  // A message sent while agents work follows tool results, so join neighbours.
  const push = (role, blocks) => {
    const last = messages.at(-1);
    if (last?.role === role) last.content.push(...blocks);
    else messages.push({ role, content: blocks });
  };
  let waiting = new Set(),
    steps = 0;
  for (const x of m.slice(1)) {
    if (x.role === "tool") {
      validate(waiting.delete(x.tool_call_id) && typeof x.content === "string");
      push("user", [
        {
          type: "tool_result",
          tool_use_id: x.tool_call_id,
          content: x.content.slice(0, 24000),
        },
      ]);
      continue;
    }
    validate(["user", "assistant"].includes(x.role) && !waiting.size);
    validate(!x.content || typeof x.content === "string");
    const blocks = x.content?.trim()
      ? [{ type: "text", text: x.content.slice(0, 4000) }]
      : [];
    if (x.tool_calls) {
      validate(x.role === "assistant" && x.tool_calls.length <= 6);
      steps++;
      for (const call of x.tool_calls) {
        const name = call.function?.name;
        validate(
          allowed[agent.name].includes(name) &&
            /^toolu_[a-zA-Z0-9_-]{1,120}$/.test(call.id),
        );
        waiting.add(call.id);
        blocks.push({
          type: "tool_use",
          id: call.id,
          name,
          input: toolInput(name, JSON.parse(call.function.arguments || "{}")),
        });
      }
    }
    if (blocks.length) push(x.role, blocks);
  }
  validate(!waiting.size && steps <= 10);
  if (messages[0]?.role === "assistant") messages.shift();
  validate(messages.at(-1)?.role === "user");
  return {
    model,
    system:
      agent.instructions +
      " Only help with accessible travel, transit and venue access. Decline anything else briefly. The current time is " +
      new Date().toISOString().slice(0, 16) +
      " UTC. Each place result gives its local time.",
    max_tokens: 1200,
    messages,
    ...(names.length && {
      tools: names.map((name) => ({ name, ...catalog[name] })),
      // Leave room for an answer before the browser's step limit.
      tool_choice: { type: steps >= 7 ? "none" : "auto" },
    }),
  };
}
function completion(data, names) {
  validate(
    data.model === model &&
      data.type === "message" &&
      data.id?.startsWith("msg_") &&
      data.usage?.output_tokens > 0,
  );
  const calls = data.content.filter((x) => x.type === "tool_use");
  const delta = { role: "assistant" };
  const said = data.content
    .filter((x) => x.type === "text")
    .map((x) => x.text)
    .join("\n")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .replace(/\*\*|^#{1,5} |^> /gm, "");
  if (said.trim()) delta.content = cautiousText(said);
  if (calls.length) {
    validate(data.stop_reason === "tool_use" && calls.length <= 6);
    delta.tool_calls = calls.map((call, index) => {
      validate(names.includes(call.name) && call.id.startsWith("toolu_"));
      return {
        index,
        id: call.id,
        type: "function",
        function: {
          name: call.name,
          arguments: JSON.stringify(toolInput(call.name, call.input)),
        },
      };
    });
  } else {
    validate(["end_turn", "max_tokens"].includes(data.stop_reason));
    validate(delta.content?.length);
  }
  const chunk = (delta, finish_reason = null) =>
    "data: " +
    JSON.stringify({
      id: data.id,
      object: "chat.completion.chunk",
      model: data.model,
      choices: [{ index: 0, delta, finish_reason }],
    }) +
    "\n\n";
  return new Response(
    chunk(delta) +
      chunk({}, calls.length ? "tool_calls" : "stop") +
      "data: [DONE]\n\n",
    {
      headers: {
        ...noStore,
        "content-type": "text/event-stream; charset=utf-8",
      },
    },
  );
}
export async function claude(req, env, instructions) {
  if (req.method !== "POST") return failure(405, "POST required.");
  if (
    req.headers.has("authorization") ||
    req.headers.has("x-api-key") ||
    req.headers.get("origin") !== new URL(req.url).origin
  )
    return failure(403, "Use the RightDoor assistant.");
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return failure(415, "JSON required.");
  if (!env.ANTHROPIC_API_KEY || !env.VISITOR_LIMIT || !env.SITE_LIMIT)
    return failure(
      503,
      "Claude is not connected. You can still check trains above.",
    );
  let body;
  try {
    body = build(await requestBody(req), instructions);
  } catch {
    return failure(400, "Start a new chat and ask about one outing.");
  }
  let stage = "rate control";
  try {
    if (
      !(
        await env.VISITOR_LIMIT.limit({
          key: req.headers.get("CF-Connecting-IP") || "unknown",
        })
      ).success ||
      !(await env.SITE_LIMIT.limit({ key: "rightdoor" })).success
    )
      return failure(
        429,
        "Claude is busy. Try again in one minute, or add your own key under AI model settings.",
      );
    if (!/^sk-ant-[!-~]+$/.test(env.ANTHROPIC_API_KEY))
      return failure(503, "Claude key format needs review.");
    stage = "provider connection";
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "anthropic-version": "2023-06-01",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(35000),
      redirect: "manual",
    });
    stage = "response format";
    if (!r.ok) {
      const message = (await r.json().catch(() => null))?.error?.message || "";
      const category =
        /credit balance|billing|purchase credits|payment method/i.test(message)
          ? "billing"
          : r.status === 401
            ? "authentication"
            : r.status === 403
              ? "permission"
              : r.status === 404
                ? "model"
                : r.status === 400
                  ? "request"
                  : r.status === 429
                    ? "rate limit"
                    : "service";
      console.warn("Anthropic status", r.status, category);
      return failure(
        r.status === 429 ? 429 : 502,
        "Claude is unavailable (" +
          category +
          "). Add your own key under AI model settings, or use the planner above.",
      );
    }
    const data = await r.json();
    stage =
      data.model !== model
        ? "model mismatch"
        : data.type !== "message"
          ? "response type"
          : !data.id?.startsWith("msg_")
            ? "message identifier"
            : !data.usage?.output_tokens
              ? "usage"
              : data.stop_reason === "max_tokens"
                ? "token limit"
                : data.stop_reason === "tool_use"
                  ? "unexpected tool"
                  : data.stop_reason === "end_turn"
                    ? "unexpected answer"
                    : "stop reason";
    return completion(data, body.tools?.map((t) => t.name) || []);
  } catch (error) {
    if (stage === "provider connection") {
      if (error.name === "TimeoutError") stage = "timeout";
      else if (/header/i.test(error.message)) stage = "header format";
      else if (error instanceof TypeError) stage = "request format";
    }
    return failure(
      502,
      "Claude could not finish this request (" + stage + "). Please retry.",
    );
  }
}
