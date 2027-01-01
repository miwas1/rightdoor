// Paid checks with real Claude. Run explicitly. Usage: node tests/hosted.cjs [origin]
const { chromium, expect } = require("@playwright/test");
const root = process.argv[2] || "https://rightdoor.grimp.workers.dev";
const outings = [
  {
    ask: "I use a wheelchair. North Station to South Station in Boston by 2 pm tomorrow. Avoid Chinatown station. Home by 6 pm.",
    trips: 2,
    homeBy: "18:00",
    answer: /South Station/,
  },
  {
    ask: "Yaba to the National Arts Theatre in Lagos, Nigeria, tomorrow at 10 am. I use a wheelchair.",
    trips: 0,
    answer: /no (?:open )?(?:transit|timetable)|not (?:available|cover)/i,
  },
];
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    await Promise.all(
      outings.map(async ({ ask, trips, answer, homeBy }) => {
        const p = await (await b.newContext()).newPage();
        const steps = [];
        p.on("response", async (r) => {
          if (!r.url().endsWith("/chat/completions")) return;
          const text = await r.text().catch(() => "");
          const names = [...text.matchAll(/"name":"([a-z_]+)"/g)];
          steps.push(r.status() + " " + names.map((x) => x[1]).join("+"));
        });
        await p.goto(root);
        await expect(p.locator(".advisor")).toBeVisible({ timeout: 25000 });
        await p.fill("#question", ask);
        await p.locator("#plan button.primary").click();
        const bar = p.locator(".ns-inputbar");
        await expect(bar).toHaveAttribute("data-turn-active", "true");
        await expect(bar).toHaveAttribute("data-turn-active", "false", {
          timeout: 95000,
        });
        const said = await p.locator("#ns-msgs .bot").last().innerText();
        console.log(ask + "\n" + steps.join("\n") + "\n" + said + "\n");
        expect(steps.every((s) => s.startsWith("200"))).toBe(true);
        expect(said).toMatch(answer);
        await expect(p.locator(".trip")).toHaveCount(trips);
        if (!homeBy) return;
        // Home by 6 means being home at 18:00, whatever the model planned.
        const home = await p.locator(".home").innerText();
        console.log(home + "\n");
        expect(home).toContain("by " + homeBy);
        const [, arrive] = /home at (\d\d:\d\d)/.exec(home);
        expect(arrive <= homeBy).toBe(true);
      }),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
