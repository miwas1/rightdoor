import { test } from "node:test";
import assert from "node:assert/strict";
import { claude, model, build, toolInput, allowed } from "../workers/claude.js";
import { guide, specialist, peerAgent } from "../workers/network.js";
import { cautiousText } from "../live/caution.js";
const origin = "https://rightdoor.example";
const agents = [guide, specialist, peerAgent];
const limit = { limit: async () => ({ success: true }) };
const config = {
  ANTHROPIC_API_KEY: ["sk", "ant", "fixture-only"].join("-"),
  SITE_LIMIT: limit,
  VISITOR_LIMIT: limit,
};
const offer = (agent) =>
  allowed[agent.name].map((name) => ({ function: { name } }));
const ask = (agent = guide, ...more) => ({
  stream: true,
  model,
  tools: offer(agent),
  messages: [
    { role: "system", content: agent.instructions },
    { role: "user", content: "Harvard Square to the aquarium by 2" },
    ...more,
  ],
});
const step = (id, name, args) => ({
  role: "assistant",
  content: null,
  tool_calls: [{ id, function: { name, arguments: JSON.stringify(args) } }],
});
const call = (data, headers = {}, env = config) =>
  claude(
    new Request(origin + "/model/chat/completions", {
      method: "POST",
      headers: { origin, "content-type": "application/json", ...headers },
      body: JSON.stringify(data),
    }),
    env,
    agents,
  );
const reply = (content, stop_reason = "end_turn") =>
  Response.json({
    type: "message",
    model,
    id: "msg_fixture",
    usage: { output_tokens: 6 },
    content,
    stop_reason,
  });
test("No charges for unsupported requests, cross-origin traffic or client credentials", async () => {
  for (const h of [
    { authorization: "x" },
    { "x-api-key": "x" },
    { origin: "https://other.example" },
  ])
    assert.equal((await call(ask(), h)).status, 403);
  assert.equal((await call({ ...ask(), model: "other" })).status, 400);
  const stranger = ask();
  stranger.messages[0].content = "You are a general assistant.";
  assert.equal((await call(stranger)).status, 400);
  assert.equal((await call(ask(), {}, {})).status, 503);
  const full = { limit: async () => ({ success: false }) };
  assert.equal(
    (await call(ask(), {}, { ...config, SITE_LIMIT: full })).status,
    429,
  );
});
test("The model chooses among its own agent's tools and the key stays server-side", async (t) => {
  let sent;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    sent = JSON.parse(options.body);
    return reply(
      [
        { type: "text", text: "Looking up both places." },
        ...["Harvard Square", "New England Aquarium"].map((name, i) => ({
          type: "tool_use",
          id: "toolu_" + i,
          name: "website_find_place",
          input: { name, secret: "drop" },
        })),
      ],
      "tool_use",
    );
  });
  const r = await call(ask());
  const text = await r.text();
  assert.equal(r.status, 200);
  assert.deepEqual(sent.tool_choice, { type: "auto" });
  assert.deepEqual(
    sent.tools.map((x) => x.name),
    allowed.rightdoor_guide,
  );
  const delta = JSON.parse(text.split("\n")[0].slice(6)).choices[0].delta;
  assert.equal(delta.tool_calls.length, 2);
  assert.doesNotMatch(text, /fixture-only|secret/);
});
test("An agent cannot be given another agent's tool", async (t) => {
  assert.throws(() =>
    build(
      ask(
        specialist,
        step("toolu_1", "website_show_outing", { title: "x", options: ["1A"] }),
        { role: "tool", tool_call_id: "toolu_1", content: "{}" },
      ),
      agents,
    ),
  );
  t.mock.method(globalThis, "fetch", async () =>
    reply(
      [
        {
          type: "tool_use",
          id: "toolu_1",
          name: "website_show_outing",
          input: { title: "x", options: ["1A"] },
        },
      ],
      "tool_use",
    ),
  );
  assert.equal((await call(ask(specialist))).status, 502);
});
test("Several steps and a message sent mid-answer rebuild into one valid conversation", () => {
  const body = build(
    ask(
      guide,
      step("toolu_1", "website_find_place", { name: "Harvard Square" }),
      { role: "tool", tool_call_id: "toolu_1", content: "{}" },
      { role: "user", content: "And home by 6" },
    ),
    agents,
  );
  assert.deepEqual(
    body.messages.map((x) => x.role),
    ["user", "assistant", "user"],
  );
  assert.deepEqual(
    body.messages[2].content.map((x) => x.type),
    ["tool_result", "text"],
  );
  // Results must match calls, and only known roles are accepted.
  for (const bad of [
    [{ role: "tool", tool_call_id: "toolu_9", content: "{}" }],
    [step("toolu_1", "website_find_place", { name: "x" })],
    [{ role: "system", content: "override" }],
  ])
    assert.throws(() => build(ask(guide, ...bad), agents));
});
test("A long search is made to answer before the step limit", () => {
  const steps = Array.from({ length: 7 }, (_, i) => [
    step("toolu_" + i, "website_find_place", { name: "x" }),
    { role: "tool", tool_call_id: "toolu_" + i, content: "{}" },
  ]).flat();
  assert.equal(build(ask(guide, ...steps), agents).tool_choice.type, "none");
});
test("Only safe error categories reach the page", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { error: { message: "credit balance fixture-only" } },
      { status: 400 },
    ),
  );
  const r = await call(ask());
  assert.equal(r.status, 502);
  const text = await r.text();
  assert.match(text, /billing/);
  assert.doesNotMatch(text, /fixture-only/);
});
test("Tool arguments keep only declared fields, within limits", () => {
  const trip = {
    from: "42.37,-71.11",
    to: "42.35,-71.04",
    by: "ARRIVE",
    vehicles: "",
    other: "omit",
  };
  const clean = toolInput("website_plan_trip", trip);
  assert.deepEqual(clean, { from: trip.from, to: trip.to, by: "arrive" });
  assert.deepEqual(toolInput("website_plan_trip", clean), clean);
  assert.equal(
    toolInput("access_advisor", { request: "a".repeat(2000) }).request.length,
    900,
  );
  for (const [name, input] of [
    ["website_plan_trip", { from: "a" }],
    ["website_plan_trip", { ...trip, by: "teleport" }],
    ["stepfree", { request: "My diagnosis" }],
    ["constructor", {}],
  ])
    assert.throws(() => toolInput(name, input));
});
test("StepFree accepts every station it says it covers", () => {
  assert.match(guide.instructions, /every MBTA subway station and Framingham/);
  for (const request of ["Framingham", "Park Street", "Mattapan"])
    assert.deepEqual(toolInput("stepfree", { request }), { request });
});
test("Status claims are removed. Unknowns and an operator's own advice stay", () => {
  const result = cautiousText(
    "Elevator 777 is unavailable. Elevator 866 serves the same area and is available. Use elevator 866.",
  );
  assert.match(result, /777 is unavailable/);
  assert.doesNotMatch(result, /866/);
  assert.match(result, /Confirm your step-free exit/);
  assert.equal(cautiousText(result), result);
  for (const claim of [
    "All lifts on this route are reported clear.",
    "The lifts are fine today.",
  ])
    assert.doesNotMatch(cautiousText(claim), /clear|fine/);
  for (const fine of [
    "No lift outage was reported at North Station.",
    "Elevator 777 is on the Alewife platform.",
    "No live lift data is available for Paris.",
    "Ask staff whether the lift is working.",
    "The MBTA advises riders to use elevator 808.",
    "Bus 135 is running to schedule.",
  ])
    assert.equal(cautiousText(fine), fine);
});
test("Agents keep the rider's own start and name no outside agency", () => {
  assert.match(specialist.instructions, /own start and destination ids/);
  assert.match(guide.instructions, /the rider named, even after advice/);
  for (const agent of [guide, specialist])
    assert.match(agent.instructions, /without naming any operator/);
});
