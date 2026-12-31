const { chromium, expect } = require("@playwright/test"),
  { default: Axe } = require("@axe-core/playwright");
const root = process.env.PUBLIC_ORIGIN || "https://rightdoor.grimp.workers.dev";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 960 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (!r.ok()) console.log(r.status(), r.url());
    });
    await page.goto(root);
    await expect(page.locator("#notice")).toContainText("Checked", {
      timeout: 20000,
    });
    await expect(page.locator(".skip")).toHaveAttribute("href", "#plan");
    await expect(page.locator("#ns-input")).toHaveAccessibleName(
      "Ask a question about your trip",
      { timeout: 15000 },
    );
    await expect(
      page.getByRole("log", { name: "Trip conversation" }),
    ).toHaveAttribute("aria-live", "polite");
    // Exercise actual cross-origin browser reads from an isolated consumer.
    const consumer = await ctx.newPage();
    await consumer.route("https://consumer.invalid/", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>API consumer</title>",
      }),
    );
    await consumer.goto("https://consumer.invalid/");
    const pair = await consumer.evaluate(async (origin) => {
      const r = await fetch(
        origin + "/api/journey?from=place-harsq&to=place-knncl",
        { credentials: "omit" },
      );
      const data = await r.json();
      return [data.from.name, data.to.name];
    }, root);
    expect(pair).toEqual(["Harvard", "Kendall/MIT"]);
    await consumer.close();
    await page.screenshot({ path: "/tmp/transit.png" });

    await expect(page.locator("#ns-input")).toBeEnabled({ timeout: 15000 });
    await expect(page.locator("body")).not.toContainText("API key required");
    await expect(page.locator("#ns-router")).toHaveValue(root + "/model");
    await expect(page.locator("#stations h3")).toHaveText([
      "Park Street",
      "South Station",
    ]);
    await expect(page.locator("body")).not.toContainText(
      /Alder Hall|fictional|scripted demo|Fleetline/i,
    );
    await page.selectOption("#to", "place-pktrm");
    await expect(page.locator("#notice")).toContainText("different stations");
    await page.selectOption("#to", "place-harsq");
    await expect(page.locator("#notice")).toContainText("Checked", {
      timeout: 20000,
    });
    await expect(page.locator("#from option")).toHaveCount(125);
    await page.goto(root + "/?from=place-matt&to=place-wondl");
    await expect(page.locator("#notice")).toContainText("Checked", {
      timeout: 20000,
    });
    await expect(page.locator("#results h2")).toHaveText("Connecting trains");
    if (await page.locator("#results article").count()) {
      await expect(
        page.locator("#results article").first().locator(".change"),
      ).toHaveCount(3);
    }
    await page.locator("#watch").check();
    const messages = page.locator("#ns-msgs");
    await expect(messages).toHaveAttribute("tabindex", "0");
    expect(
      await page.evaluate(
        () =>
          document.querySelector(".ns-chat").getBoundingClientRect().bottom <=
          document
            .querySelector('[data-ns-slot="settings"]')
            .getBoundingClientRect().top +
            1,
      ),
    ).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["", "/kit.html"]) {
      if (path) await page.goto(root + path);
      const issues = (await new Axe({ page }).analyze()).violations;
      console.log(issues.map((x) => [x.id, x.nodes[0].target]));
      expect(issues).toHaveLength(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
    }
    expect(errors).toEqual([]);
    console.log("Live transit browser checks passed");
  } finally {
    await b.close();
  }
})();
