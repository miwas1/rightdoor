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
