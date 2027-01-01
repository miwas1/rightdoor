// Will I get home? A scripted model makes the mistake a real one once made and
// plans "home by 6" as leaving at 6. Routes are fixed, so nothing is charged.
const { chromium, expect } = require("@playwright/test"),
  { default: Axe } = require("@axe-core/playwright");
const root = process.env.PUBLIC_ORIGIN || "https://rightdoor.grimp.workers.dev";
const day = "2027-01-08T";
const trip = (leave, arrive, status = "clear") => ({
  status,
  leave: day + leave,
  arrive: day + arrive,
  minutes: 30,
  changes: 0,
  streetMetres: 120,
  legs: [{ ride: "24", toward: "Town", from: "A", to: "B", leave, arrive }],
  checks:
    status === "clear"
      ? [{ status, text: "No lift outage reported at A." }]
      : [{ status, text: "Lift out of service at A." }],
});
const common = { zone: "Europe/London", localNow: day + "09:00" };
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  const run = async (leave, title) => {
    const view = { viewport: { width: 390, height: 844 } };
    const page = await (await b.newContext(view)).newPage();
    const errors = [],
      returns = [],
      heard = [];
    let broken = false,
      moved = false;
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/places?*", (r) => {
      const museum = /museum/i.test(r.request().url());
      return r.fulfill({
        json: {
          places: [
            museum
              ? { id: "51.5,-0.1", name: "Museum", area: "London" }
              : { id: "51.6,-0.2", name: "Home Street", area: "London" },
          ],
        },
      });
    });
    const listed = (options) =>
      options.map((o) => ({
        leave: o.leave,
        arrive: o.arrive,
        rides: ["24|" + o.leave.slice(11)],
        problems: o.checks.filter((c) => c.status !== "clear"),
      }));
    await page.route("**/api/trip?*", (r) => {
      const options = [
        r.request().url().includes("by=arrive")
          ? trip("13:10", "13:45")
          : leave === "18:00"
            ? trip("18:00", "18:30")
            : trip("17:05", "17:35"),
      ];
      return r.fulfill({
        json: { ...common, options, known: listed(options) },
      });
    });
    await page.route("**/api/return?*", (r) => {
      const q = new URL(r.request().url()).searchParams;
      returns.push(q);
      const status = broken ? "warning" : "clear";
      const options = [
        trip("17:00", "17:30", status),
        trip("17:20", "17:50", status),
      ];
      const pool = options.toReversed().map((o) => ({
        leave: o.leave,
        arrive: o.arrive,
        status,
        route: 0,
        rides: ["24|" + o.leave.slice(11)],
      }));
      // The server lists every departure it checked, not only the best ones.
      const known = listed([...options, trip("17:05", "17:35", status)]);
      if (moved) options[0].legs[0].ride = options[1].legs[0].ride = "36";
      return r.fulfill({
        json: {
          ...common,
          options,
          known,
          check: {
            homeBy: q.get("homeBy"),
            given: true,
            pool,
            ruledOut: [],
          },
        },
      });
    });
    const call = (id, name, args) => ({
      index: id,
      id: "toolu_" + Math.random().toString(36).slice(2),
      type: "function",
      function: { name: "website_" + name, arguments: JSON.stringify(args) },
    });
    const there = { from: "51.6,-0.2", to: "51.5,-0.1" },
      back = { from: "51.5,-0.1", to: "51.6,-0.2" };
    const steps = [
      () => [
        call(0, "find_place", { name: "Home Street" }),
        call(1, "find_place", { name: "Museum" }),
      ],
      () => [
        call(0, "plan_trip", { ...there, time: day + "14:00", by: "arrive" }),
      ],
      () => [
        call(0, "plan_trip", { ...back, time: day + leave, by: "depart" }),
      ],
      () => [
        call(0, "show_outing", { title: "Museum day", options: ["1A", "2A"] }),
      ],
    ];
    await page.route("**/model/chat/completions", (r) => {
      const { messages, tools } = r.request().postDataJSON();
      heard.push(...messages.filter((m) => m.role === "tool"));
      expect(tools.map((t) => t.function.name)).toContain(
        "website_check_return",
      );
      const step = steps[messages.filter((m) => m.tool_calls).length];
      const delta = step
        ? { role: "assistant", tool_calls: step() }
        : { role: "assistant", content: "Leave the museum at 17:00." };
      const chunk = (delta, finish_reason) =>
        "data: " +
        JSON.stringify({
          id: "x",
          object: "chat.completion.chunk",
          choices: [{ index: 0, delta, finish_reason }],
        }) +
        "\n\n";
      return r.fulfill({
        contentType: "text/event-stream",
        body:
          chunk(delta, null) +
          chunk({}, step ? "tool_calls" : "stop") +
          "data: [DONE]\n\n",
      });
    });
    await page.clock.install();
    await page.goto(root);
    await expect(page.locator(".advisor")).toBeVisible({ timeout: 25000 });
    await page.fill(
      "#question",
      "Home Street to the museum by 2 pm, home by 6",
    );
    await page.locator("#plan button.primary").click();
    const panel = page.locator(".home");
    await expect(panel).toBeVisible({ timeout: 30000 });
    // The mistake was turned into a search that arrives by 18:00.
    expect(returns[0].get("homeBy")).toBe(day + "18:00");
    await expect(panel).toContainText("Getting home by 18:00 looks possible");
    await expect(panel).toContainText(title);
    await expect(page.locator(".way")).toHaveText(["Way there", "Way home"]);
    await expect(page.locator(".trip")).toHaveCount(2);
    await expect(page.locator("#ns-msgs .bot").last()).toContainText("17:00");
    // The model hears the finding, not the page's list of departures.
    const told = JSON.stringify(heard);
    expect(told).toMatch(/wayHome/);
    expect(told).not.toMatch(/ruledOut/);
    const issues = (await new Axe({ page }).analyze()).violations;
    expect(issues.map((x) => [x.id, x.nodes[0].target])).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
    // A lift breaks after planning. The next check says the way home is at risk.
    await page.check("#watch");
    // A better trip home appears. The chosen one still runs, so nothing is wrong.
    moved = true;
    await page.clock.runFor(301000);
    await expect(page.locator("#notice")).toContainText("No new problems");
    moved = false;
    broken = true;
    await page.clock.runFor(301000);
    await expect(page.locator("#notice")).toContainText(
      "Your way home needs attention",
    );
    await expect(panel).toContainText("Your way home is at risk");
    await expect(page.locator(".recover")).toContainText(
      "Your way there is not affected",
    );
    expect(errors).toEqual([]);
  };
  try {
    // The mistake is corrected. A trip chosen in time is kept and still checked.
    await Promise.all([run("18:00", "3 h 15 min"), run("17:00", "3 h 20 min")]);
    console.log("Way home checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
