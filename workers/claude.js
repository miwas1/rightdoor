import { stations } from "../live/stations.js";
export const model = "claude-sonnet-4-6";
const tool = "website_read_journey";
const station = { type: "string", enum: Object.values(stations) };
const tools = [
  {
    name: tool,
    description:
      "Read MBTA predictions and accessibility alerts. Omit station names to use the current selection.",
    input_schema: {
      type: "object",
      properties: { from: station, to: station },
      additionalProperties: false,
    },
  },
];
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
  validate(length <= 48000);
  let size = 0;
  const reader = req.body.getReader(),
    decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    validate(size <= 48000);
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
// Rebuild the Anthropic request from the browser conversation. Only the
// published transit capability is enabled. No client provider options survive.
function build(payload, instructions) {
  const m = payload.messages;
  validate(
    payload.model === model &&
      payload.stream === true &&
      Array.isArray(m) &&
      m[0]?.role === "system" &&
      m[0].content.startsWith(instructions),
  );
  validate(payload.tools?.some((t) => t.function?.name === tool));
  const last = m.at(-1),
    answer = last.role === "tool";
  const userIndex = m.findLastIndex((x) => x.role === "user");
  validate(userIndex > 0 && userIndex === m.length - (answer ? 3 : 1));
  const messages = m
    .slice(Math.max(1, userIndex - 4), userIndex + 1)
    .map((x) => {
      validate(
        ["user", "assistant"].includes(x.role) &&
          typeof x.content === "string" &&
          x.content.length <= 4000,
      );
      return { role: x.role, content: x.content };
    });
  if (messages[0].role !== "user") messages.shift();
  if (answer) {
    const prev = m.at(-2),
      call = prev.tool_calls?.[0];
    validate(
      prev.role === "assistant" &&
        prev.tool_calls.length === 1 &&
        call.function.name === tool &&
        call.id === last.tool_call_id &&
        /^toolu_[a-zA-Z0-9_-]{1,120}$/.test(call.id) &&
        typeof last.content === "string",
    );
    const input = JSON.parse(call.function.arguments);
    validate(
      Object.entries(input).every(
        ([key, val]) =>
          ["from", "to"].includes(key) && station.enum.includes(val),
      ),
    );
    messages.push(
      {
        role: "assistant",
        content: [{ type: "tool_use", id: call.id, name: tool, input }],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: call.id, content: last.content },
        ],
      },
    );
  }
  return {
    model,
    system:
      instructions +
      " Only answer Greater Boston transit and accessibility questions. Decline unrelated requests. Keep answers concise.",
    max_tokens: answer ? 600 : 160,
    messages,
    tools,
    tool_choice: answer
      ? { type: "none" }
      : { type: "tool", name: tool, disable_parallel_tool_use: true },
  };
}
function completion(data, expectTool) {
  validate(
    data.model === model &&
      data.type === "message" &&
      data.id?.startsWith("msg_") &&
      data.usage?.output_tokens > 0,
  );
  const call = data.content.find((x) => x.type === "tool_use");
  const delta = { role: "assistant" };
  if (expectTool) {
    validate(
      data.stop_reason === "tool_use" &&
        call?.name === tool &&
        call.id.startsWith("toolu_"),
    );
    delta.tool_calls = [
      {
        index: 0,
        id: call.id,
        type: "function",
        function: { name: tool, arguments: JSON.stringify(call.input) },
      },
    ];
  } else {
    validate(!call && data.stop_reason === "end_turn");
    delta.content = data.content
      .filter((x) => x.type === "text")
      .map((x) => x.text)
      .join("\n");
    validate(delta.content.length);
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
    chunk(delta) + chunk({}, call ? "tool_calls" : "stop") + "data: [DONE]\n\n",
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
    return failure(400, "Start a new chat and ask a short transit question.");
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
      return failure(429, "Claude is busy. Try again in one minute.");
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
        "Claude is unavailable (" + category + "). Please try again later.",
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
    return completion(data, body.tool_choice.type === "tool");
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
