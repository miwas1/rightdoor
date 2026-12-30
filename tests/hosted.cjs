// Paid smoke test. Run explicitly with a fresh anonymous browser on production.
const { chromium, expect } = require("@playwright/test");
(async () => {
  const root = "https://rightdoor.grimp.workers.dev";
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage();
    const calls = [];
    p.on("response", (r) => {
      if (r.url().endsWith("/chat/completions")) calls.push(r);
    });
    await p.goto(root);
    await expect(p.locator("#ns-input")).toBeEnabled({ timeout: 20000 });
    await expect(p.locator("#ns-router")).toHaveValue(root + "/model");
    await p.fill(
      "#ns-input",
      "What are the current elevator alerts at Framingham for a trip to South Station? Please name both stations.",
    );
    await p.click("#ns-send");
    for (let i = 0; i < 4; i++) {
      await expect
        .poll(() => calls.length, { timeout: 48000 })
        .toBeGreaterThan(i);
      const r = calls[i];
      expect(r.url()).toBe(root + "/model/chat/completions");
      expect(r.request().headers().authorization).toBeUndefined();
      console.log("Claude request", i + 1, r.status());
      if (!r.ok()) console.log((await r.text()).slice(0, 95));
      expect(r.status()).toBe(200);
      const text = await r.text();
      expect(text).toContain("claude-sonnet-4-6");
      expect(text).toContain("msg_");
      if (!i) expect(text).toContain("access_advisor");
      else if (i === 1) expect(text).toContain("website_read_journey");
      else expect(r.request().postDataJSON().messages.at(-1).role).toBe("tool");
    }
    await expect(p.locator("#ns-msgs .bot").last()).toContainText(
      /Framingham/i,
      { timeout: 15000 },
    );
    console.log(
      "Claude answer:",
      (await p.locator("#ns-msgs .bot").last().innerText()).slice(0, 460),
    );
  } finally {
    await b.close();
  }
})();
