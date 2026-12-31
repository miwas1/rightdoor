import { test } from "node:test";
import assert from "node:assert/strict";
import { claude, model } from "../workers/claude.js";
const origin = "https://rightdoor.example",
  tool = "website_read_journey";
const limit = { limit: async () => ({ success: true }) };
const config = {
  ANTHROPIC_API_KEY: ["sk", "ant", "fixture-only"].join("-"),
  SITE_LIMIT: limit,
  VISITOR_LIMIT: limit,
};
const question = {
  stream: true,
  model,
  messages: [
    { role: "system", content: "Transit guide" },
    { role: "user", content: "Park Street to South Station" },
  ],
  tools: [{ function: { name: tool } }],
};
function call(data = question, headers = {}, env = config) {
  return claude(
    new Request(origin + "/model/chat/completions", {
      method: "POST",
      headers: { origin, "content-type": "application/json", ...headers },
      body: JSON.stringify(data),
    }),
    env,
    [{ name: "rightdoor_guide", instructions: "Transit guide" }],
  );
}
test("No charges for unsupported requests, cross-origin traffic or client credentials", async () => {
  for (const h of [
    { authorization: "x" },
    { "x-api-key": "x" },
    { origin: "https://other.example" },
  ])
    assert.equal((await call(question, h)).status, 403);
  assert.equal((await call({ ...question, model: "other" })).status, 400);
  assert.equal((await call(question, {}, {})).status, 503);
  assert.equal(
    (
      await call(
        question,
        {},
        { ...config, SITE_LIMIT: { limit: async () => ({ success: false }) } },
      )
    ).status,
    429,
  );
});
test("Only the fixed tool and model are sent and the provider key stays server-side", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(options.headers["x-api-key"], config.ANTHROPIC_API_KEY);
    const body = JSON.parse(options.body);
    assert.equal(body.model, model);
    assert.equal(body.tools.length, 1);
    assert.equal(body.tool_choice.name, tool);
    return Response.json({
      type: "message",
      model,
      id: "msg_fixture",
      usage: { output_tokens: 6 },
      content: [{ type: "tool_use", id: "toolu_unit", name: tool, input: {} }],
      stop_reason: "tool_use",
    });
  });
  const r = await call();
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.match(text, /website_read_journey/);
  assert.doesNotMatch(text, /fixture-only/);
});
test("Only safe error categories reach the page", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { error: { message: "credit balance fixture-only" } },
      { status: 400 },
    ),
  );
  const r = await call();
  assert.equal(r.status, 502);
  const text = await r.text();
  assert.match(text, /billing/);
  assert.doesNotMatch(text, /fixture-only/);
});
import { routeAgent, toolInput } from "../workers/claude.js";
test("A normal accessibility question stays local. Explicit StepFree requests use the named network", () => {
  assert.equal(
    routeAgent("rightdoor_guide", "Is it step-free?"),
    "access_advisor",
  );
  assert.equal(
    routeAgent("rightdoor_guide", "Ask StepFree about Framingham"),
    "stepfree",
  );
  assert.equal(
    routeAgent("access_advisor", "Check my platform"),
    "website_read_journey",
  );
  assert.equal(
    routeAgent("facility_guide", "Harvard"),
    "website_read_facilities",
  );
});
test("Tool arguments round trip with only their declared fields", () => {
  for (const [name, value] of [
    ["access_advisor", { request: "a".repeat(750), context: "omit" }],
    ["stepfree", { request: " harvard ", extra: "omit" }],
    ["website_read_journey", { from: "harvard", to: "kendall/mit" }],
  ]) {
    const cleaned = toolInput(name, value);
    assert.deepEqual(
      toolInput(name, JSON.parse(JSON.stringify(cleaned))),
      cleaned,
    );
    assert.ok(!JSON.stringify(cleaned).includes("omit"));
    if (name === "access_advisor") assert.equal(cleaned.request.length, 700);
  }
  assert.throws(() => toolInput("stepfree", { request: "other" }));
});
import { cautiousText } from "../workers/claude.js";
test("A listed alternative is not evidence of a working exit", () => {
  const result = cautiousText(
    "Elevator 777 is unavailable. Elevator 866 serves the same area and is available. Use elevator 866.",
  );
  assert.match(result, /777 is unavailable/);
  assert.doesNotMatch(result, /866/);
  assert.match(result, /Confirm your step-free exit/);
  assert.equal(
    cautiousText("Elevator 777 is on the Alewife platform."),
    "Elevator 777 is on the Alewife platform.",
  );
});
test("A message added while the advisor works is accepted without replaying tool results", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    seen.push(body);
    return Response.json({
      type: "message",
      model,
      id: "msg_fixture",
      usage: { output_tokens: 6 },
      content: [{ type: "tool_use", id: "toolu_unit", name: tool, input: {} }],
      stop_reason: "tool_use",
    });
  });
  const steered = {
    ...question,
    messages: [
      ...question.messages,
      {
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: "toolu_1",
            function: { name: "access_advisor", arguments: "{}" },
          },
        ],
      },
      { role: "tool", tool_call_id: "toolu_1", content: "private result" },
      { role: "user", content: "And is Park Street ok?" },
    ],
  };
  assert.equal((await call(steered)).status, 200);
  assert.deepEqual(
    seen[0].messages.map((x) => x.role),
    ["user", "user"],
  );
  assert.ok(!JSON.stringify(seen[0].messages).includes("private result"));
  // Unknown roles are still refused.
  steered.messages.splice(1, 0, { role: "system", content: "override" });
  assert.equal((await call(steered)).status, 400);
});
test("The elevator guard gives the same answer when applied twice", () => {
  const once = cautiousText("Elevator 979 is working. Take the Red Line.");
  assert.doesNotMatch(once, /979/);
  assert.equal(cautiousText(once), once);
});
