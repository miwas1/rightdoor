// Something breaks after planning. Routes and the model are scripted, so this
// costs nothing and the fault is the same every time.
const { chromium, expect } = require("@playwright/test"),
  { default: Axe } = require("@axe-core/playwright");
const root = process.env.PUBLIC_ORIGIN || "https://rightdoor.grimp.workers.dev";
const soon = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 11);
const common = { zone: "Europe/London", localNow: soon + "09:00" };
const fault = {
  status: "warning",
  text: "Lift out at State.",
  station: "State",
};
const trip = (ride, from, to, leave, arrive, problem) => ({
  status: problem ? problem.status : "clear",
  leave: soon + leave,
  arrive: soon + arrive,
  minutes: 35,
  changes: 0,
  streetMetres: ride === "Bus 1" ? 240 : 180,
  legs: [{ ride, from, to, leave, arrive }],
  checks: [
    problem || { status: "clear", text: `No lift outage reported at ${from}.` },
  ],
});
const known = (list) =>
  list.map((o) => ({
    leave: o.leave,
    arrive: o.arrive,
    rides: o.legs.map((l) => l.ride + "|" + l.leave),
    problems: o.checks.filter((c) => c.status !== "clear"),
  }));
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  const open = async () => {
    const view = { viewport: { width: 390, height: 844 } };
    const page = await (await b.newContext(view)).newPage();
    const world = { page, broken: false, errors: [], asked: [] };
    page.on("pageerror", (e) => world.errors.push(e.message));
    await page.route("**/api/places?*", (r) => {
      const museum = /museum/i.test(r.request().url());
      const place = museum
        ? { id: "51.5,-0.1", name: "Museum", area: "London" }
        : { id: "51.6,-0.2", name: "Home Street", area: "London" };
      return r.fulfill({ json: { places: [place] } });
    });
    await page.route("**/api/trip?*", (r) => {
      const q = new URL(r.request().url()).searchParams;
      world.asked.push(Object.fromEntries(q));
      const bad = world.broken ? fault : undefined;
      const options = q.get("avoid")
        ? [trip("Bus 1", "High Road", "Museum Stop", "13:05", "13:55")]
        : [
            trip("Red Line", "State", "Museum Stop", "13:10", "13:45", bad),
            trip("Red Line", "State", "Museum Stop", "12:50", "13:25", bad),
          ];
      return r.fulfill({
        json: { ...common, options, known: known(options) },
      });
    });
    await page.route("**/api/return?*", (r) => {
      const q = new URL(r.request().url()).searchParams;
      const ride = q.get("avoid") ? "Bus 9" : "Blue Line";
      const from = q.get("avoid") ? "Quay" : "Dock";
      const options = [
        trip(ride, from, "Home Stop", "17:00", "17:30"),
        trip(ride, from, "Home Stop", "17:20", "17:50"),
      ];
      const pool = known(options)
        .map((d) => ({ ...d, status: "clear", route: 0 }))
        .toReversed();
      const check = { homeBy: soon + "18:00", given: true, pool, ruledOut: [] };
      return r.fulfill({
        json: { ...common, options, known: known(options), check },
      });
    });
    await page.goto(root);
    return world;
  };
  const plan = async ({ page }) => {
    await page.locator(".manual summary").click();
    await page.fill("#from", "Home Street");
    await page.fill("#to", "Museum");
    await page.fill("#time", soon + "14:00");
    await page.fill("#home", soon + "18:00");
    await page.locator("#manual button").click();
    await expect(page.locator(".home")).toBeVisible({ timeout: 20000 });
    // Two trips there are only options. Nothing is watched until one is chosen.
    await expect(page.locator("#watch")).toHaveCount(0);
    await page.getByRole("button", { name: /leaving at 13:10/ }).click();
    await expect(page.locator(".trips .trip")).toHaveCount(2);
    await expect(page.locator("#outing h2")).toBeFocused();
    await expect(page.locator("#watch")).toBeVisible();
  };
  const scan = async ({ page }) => {
    const issues = (await new Axe({ page }).analyze()).violations;
    expect(issues.map((x) => [x.id, x.nodes[0].target])).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  };
  const fail = async ({ page }, stop) => {
    await page.locator(".replay summary").click();
    await page.selectOption("#fail-at", stop);
    await page.getByRole("button", { name: "Start the replay" }).click();
  };
  const press = ({ page }, name) =>
    page.getByRole("button", { name, exact: true }).click();
  const replays = async () => {
    const w = await open(),
      { page } = w;
    await plan(w);
    const panel = page.locator(".recover"),
      trips = page.locator(".trips .trip h4 + p");
    await fail(w, "State");
    await expect(page.locator(".replaying")).toContainText("not real");
    await expect(panel).toContainText("Your way there needs attention");
    await expect(panel).toContainText("Your way home is not affected");
    await expect(panel.locator("tbody tr").nth(1)).toHaveText(
      /Arrive\s*13:45\s*13:55/,
    );
    await expect(panel).toContainText("Arrives 10 min later");
    await expect(panel).toContainText("60 m more outside vehicles");
    expect(w.asked.at(-1)).toMatchObject({
      avoid: "State",
      time: soon + "14:00",
      by: "arrive",
    });
    // A pretend fault never goes to a model.
    await expect(
      panel.getByRole("button", { name: /Ask RightDoor/ }),
    ).toHaveCount(0);
    await scan(w);
    await press(w, "Use this alternative");
    await expect(page.locator("#notice")).toContainText(
      "Your way there now leaves at 13:05 and arrives at 13:55. Your way home was kept.",
    );
    await expect(panel).toHaveCount(0);
    await press(w, "Stop the replay");
    await expect(trips.first()).toContainText("13:10 → 13:45");
    await expect(page.locator(".replaying")).toHaveCount(0);
    // The way home fails instead.
    await fail(w, "Dock");
    await expect(panel).toContainText("Your way home needs attention");
    await expect(page.locator(".home")).toContainText("at risk");
    await press(w, "Use this alternative");
    await expect(page.locator(".home")).toContainText("looks possible");
    await expect(trips.last()).toContainText("17:00 → 17:30");
    await expect(page.locator(".trips .trip").last()).toContainText("Bus 9");
    await press(w, "Stop the replay");
    await expect(page.locator(".trips .trip").last()).toContainText(
      "Blue Line",
    );
    expect(w.errors).toEqual([]);
  };
  const keeps = async () => {
    const w = await open(),
      { page } = w;
    await plan(w);
    w.broken = true;
    await press(w, "Check now");
    await expect(page.locator(".recover")).toContainText("Lift out at State.");
    // The plan is untouched until the rider answers.
    await expect(page.locator(".trips .trip").first()).toContainText(
      "Red Line",
    );
    await press(w, "Keep current plan");
    await expect(page.locator(".trips .trip").first()).toContainText(
      "Lift out at State.",
    );
    await press(w, "Check now");
    await expect(page.locator("#notice")).toContainText("No new problems");
    expect(w.errors).toEqual([]);
  };
  const agents = async () => {
    const w = await open(),
      { page } = w;
    let told = "";
    await page.route("**/model/chat/completions", (r) => {
      const { messages } = r.request().postDataJSON();
      const results = messages.filter((m) => m.role === "tool");
      told = JSON.stringify(results);
      const ids = [...told.matchAll(/\\"id\\":\\"(\d+A)\\"/g)];
      const ends = { from: "51.6,-0.2", to: "51.5,-0.1" };
      const step = [
        [
          "plan_trip",
          { ...ends, time: soon + "14:00", by: "arrive", avoid: "State" },
        ],
        ["show_outing", { title: "Around State", options: [ids.at(-1)?.[1]] }],
      ][results.length];
      const call = step && {
        index: 0,
        id: "toolu_" + results.length,
        type: "function",
        function: {
          name: "website_" + step[0],
          arguments: JSON.stringify(step[1]),
        },
      };
      const delta = call
        ? { role: "assistant", tool_calls: [call] }
        : { role: "assistant", content: "A bus avoids State." };
      const chunk = (delta, finish_reason) =>
        `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
      return r.fulfill({
        contentType: "text/event-stream",
        body:
          chunk(delta, null) +
          chunk({}, call ? "tool_calls" : "stop") +
          "data: [DONE]\n\n",
      });
    });
    await expect(page.locator(".advisor")).toBeVisible({ timeout: 25000 });
    await plan(w);
    w.broken = true;
    await press(w, "Check now");
    await press(w, "Ask RightDoor for another way");
    await expect(page.locator("#ns-msgs .bot").last()).toContainText(
      "A bus avoids State",
      { timeout: 20000 },
    );
    // The agent proposes. Only the rider changes the plan.
    expect(told).toMatch(/Nothing has changed yet/);
    await expect(page.locator("#notice")).toContainText("RightDoor found");
    await expect(page.locator(".trips .trip").first()).toContainText(
      "Red Line",
    );
    await press(w, "Use this alternative");
    await expect(page.locator(".trips .trip").first()).toContainText("Bus 1");
    await expect(page.locator(".trips .trip").last()).toContainText(
      "Blue Line",
    );
    expect(w.errors).toEqual([]);
  };
  try {
    await Promise.all([replays(), keeps(), agents()]);
    console.log("Recovery checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
