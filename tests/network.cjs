const { chromium, expect } = require("@playwright/test");
const { default: Axe } = require("@axe-core/playwright");
const root =
  process.env.PUBLIC_ORIGIN || "https://rightdoor-stage.grimp.workers.dev";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    for (const freight of [false, true]) {
      const ctx = await b.newContext(),
        p = await ctx.newPage();
      const operator = await b.newPage();
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") console.log(m.text().slice(0, 250));
      });
      p.on("response", (r) => {
        if (!r.ok()) console.log(r.status(), r.url());
      });
      const check = async (t) =>
        expect(p.locator("#status")).toContainText(t, { timeout: 70000 });
      await p.goto(root + "/network.html" + (freight ? "?freight" : ""));
      await p.click("#start");
      await p.keyboard.press("Escape");
      await p.click("#start");
      await p.click("[value=yes]");
      await check("feasible plans");
      const choose = async () => {
        await p.locator("article button").first().click();
        await p.click("[value=yes]");
        await check("Confirmed by");
      };
      await choose();
      const records = () =>
        p.evaluate(() =>
          JSON.parse(
            localStorage.getItem(document.getElementById("key").textContent),
          ),
        );
      const before = await records();
      const who = freight ? "desk" : "venue";
      await operator.goto(
        "https://rightdoor-" +
          who +
          ".grimp.workers.dev/operator.html?" +
          (freight ? "freight" : "arrival"),
      );
      await operator.fill("#room", await p.locator("#key").textContent());
      await operator.click("#open");
      await expect(operator.locator("pre")).toContainText("confirmed", {
        timeout: 15000,
      });
      await operator.click("#toggle");
      await expect(operator.locator("#status")).toContainText("unavailable", {
        timeout: 15000,
      });
      await p.bringToFront();
      await expect(p.locator("#results")).toContainText("Replace · " + who, {
        timeout: 80000,
      });
      await choose();
      const after = await records();
      expect(
        before.filter((x) => after.some((y) => x.token === y.token)),
      ).toHaveLength(2);
      expect(
        after.some((x) => x.resource === (freight ? "BackupLift" : "Garden")),
      ).toBeTruthy();
      console.log(
        freight ? "Freight" : "Arrival",
        "repaired with two original confirmations",
      );
      const issues = (await new Axe({ page: p }).analyze()).violations;
      expect(issues.map((x) => x.id)).toEqual([]);
      await p.setViewportSize({ width: 390, height: 844 });
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
        390,
      );
      expect(errors).toEqual([]);
      await operator.close();
      await ctx.close();
    }
    const p = await b.newPage();
    await p.goto(root + "/kit.html");
    await p.click("#validate");
    await p.click("#register");
    await expect(p.locator("#extra")).toBeChecked();
    await p.click("#start");
    await p.click("[value=yes]");
    await expect(p.locator("#results")).toContainText("shuttle / Early", {
      timeout: 60000,
    });
    console.log("Fourth provider registered");
  } finally {
    await b.close();
  }
})();
