// Free production checks. No model is called.
const { chromium, expect } = require("@playwright/test"),
  { default: Axe } = require("@axe-core/playwright");
const root = process.env.PUBLIC_ORIGIN || "https://rightdoor.grimp.workers.dev";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  const errors = [];
  const open = async (path, viewport = { width: 1400, height: 960 }) => {
    const page = await (await b.newContext({ viewport })).newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(root + path);
    return page;
  };
  const scan = async (page) => {
    const issues = (await new Axe({ page }).analyze()).violations;
    expect(issues.map((x) => [x.id, x.nodes[0].target])).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  };
  const outing = async (from, to, zone) => {
    const page = await open("/", { width: 390, height: 844 });
    await page.locator(".manual summary").click();
    await page.fill("#from", from);
    await page.fill("#to", to);
    await page.locator("#manual button").click();
    await expect(page.locator(".trip").first()).toBeVisible({ timeout: 45000 });
    await expect(page.locator(".trip").first()).toContainText(zone);
    await scan(page);
  };
  const home = async () => {
    const page = await open("/");
    await expect(page.locator(".skip")).toHaveAttribute("href", "#plan");
    await expect(page.locator("#ns-input")).toHaveAccessibleName(
      "Ask a question about your trip",
      { timeout: 20000 },
    );
    await expect(
      page.getByRole("log", { name: "Trip conversation" }),
    ).toHaveAttribute("aria-live", "polite");
    await expect(page.locator("#ns-router")).toHaveValue(root + "/model");
    await expect(page.locator(".advisor")).toBeVisible();
    // The question box keeps its width beside the button.
    const box = await page.locator("#question").boundingBox();
    expect(box.width).toBeGreaterThan(600);
    await scan(page);
  };
  const uncovered = async () => {
    const r = await fetch(
      root + "/api/trip?from=6.4965,3.3841&to=6.4748,3.3688",
    );
    const body = await r.json();
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
    expect(body.options).toEqual([]);
    expect(body.reason).toMatch(/open transit data|wheelchair route/);
  };
  const boston = async () => {
    const page = await open("/?from=place-matt&to=place-wondl");
    await expect(page).toHaveURL(/boston\.html\?from=place-matt/);
    await expect(page.locator("#notice")).toContainText("Checked", {
      timeout: 25000,
    });
    await expect(page.locator("#from option")).toHaveCount(125);
    await expect(page.locator("#results h2")).toHaveText("Connecting trains");
    await scan(page);
    await scan(await open("/kit.html", { width: 390, height: 844 }));
  };
  try {
    await Promise.all([
      home(),
      uncovered(),
      boston(),
      outing(
        "King's Cross and St Pancras London",
        "Cutty Sark Greenwich",
        "London",
      ),
      outing("Sarit Centre Nairobi", "Nairobi National Museum", "Nairobi"),
    ]);
    expect(errors).toEqual([]);
    console.log("Public outing checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
