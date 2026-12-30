const { chromium, expect } = require("@playwright/test"),
  { default: AxeBuilder } = require("@axe-core/playwright");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }),
      p = await ctx.newPage();
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 300));
    });
    const root = process.env.PUBLIC_ORIGIN || "http://localhost:8080";
    await p.goto(root);
    await p.screenshot({ path: "artifacts/planner.png" });
    await p
      .locator("#ns-input")
      .fill("What are the current arrival arrangements?");
    await p.locator("#ns-send").click();
    await expect(p.locator("#ns-msgs")).toContainText("Use Check my journey", {
      timeout: 10000,
    });
    const click = (s) => p.locator("#" + s).click(),
      verify = async (t) =>
        await expect(p.locator("#result")).toContainText(t, { timeout: 17000 });
    await click("go");
    await click("cancel");
    await click("go");
    await click("accept");
    await verify("Use the West");
    await click("review");
    await click("accept");
    await verify("saved");
    const v = await ctx.newPage();
    await v.goto(root + "/venue/");
    await expect(v.locator("#receipt")).toContainText("West");
    await v.locator("#lift").uncheck();
    await v.locator("#save").click();
    await verify("changed");
    await click("go");
    await click("accept");
    await verify("Use the Garden");
    await p.screenshot({ path: "artifacts/recovery.png" });
    await click("review");
    await click("cancel");
    await expect(v.locator("#receipt")).toContainText("West");
    const d = await ctx.newPage();
    await d.goto(root + "/desk/");
    await d.locator("#staff").uncheck();
    await d.locator("#save").click();
    await click("go");
    await click("accept");
    await verify("No verified");
    await p.locator("#help").uncheck();
    await click("go");
    await click("accept");
    await verify("Garden");
    const a = await new AxeBuilder({ page: p }).analyze();
    console.log(a.violations.map((x) => [x.id, x.impact, x.nodes[0].target]));
    await p.setViewportSize({ width: 390, height: 844 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      390,
    );
    expect(a.violations).toHaveLength(0);
    await p.goto(root + "/kit.html");
    await expect(p.locator("#status")).toHaveText("COMPATIBLE");
    await p.locator("#step").selectOption("Unknown");
    await expect(p.locator("#status")).toHaveText("UNKNOWN");
    await p.locator("#van").fill("300");
    await expect(p.locator("#status")).toHaveText("INCOMPATIBLE");
    console.log("Browser checks passed");
  } finally {
    await b.close();
  }
})();
