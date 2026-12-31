// Explicit, paid production checks. Run after deployment.
const { chromium, expect } = require("@playwright/test");
const root = "https://rightdoor.grimp.workers.dev",
  peer = "https://rightdoor-stepfree.grimp.workers.dev";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1080 } });
    const p = await ctx.newPage();
    let peers = [],
      calls = [];
    ctx.on("request", (r) => {
      if (r.url().startsWith(peer)) peers.push(new URL(r.url()).pathname);
    });
    p.on("response", (r) => {
      if (r.url().endsWith("/chat/completions")) {
        const m = r.request().postDataJSON().messages;
        calls.push(r.status());
        console.log(
          r.status(),
          m[0].content.slice(0, 38),
          m.at(-1).role,
          m.at(-1).role === "tool" ? m.at(-1).content.slice(0, 120) : "",
        );
      }
      if (!r.ok()) console.log(r.status(), r.url().split("?")[0]);
    });
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(root);
    const ask = async (text) => {
      await p.fill("#ns-input", text);
      await p.click("#ns-send");
    };
    const finish = async () => {
      await expect(p.locator(".ns-inputbar")).toHaveAttribute(
        "data-turn-active",
        "false",
        { timeout: 85000 },
      );
      const msg = await p.locator("#ns-msgs .bot").last().innerText();
      console.log(msg.slice(0, 950));
      return msg;
    };
    await expect(p.getByRole("log", { name: "Trip conversation" })).toBeVisible(
      { timeout: 20000 },
    );
    if (process.argv.includes("--transfer")) {
      await ask(
        "I use a wheelchair. From Harvard to Airport, what accessible transfers can I take? Tell me each change and whether times are scheduled.",
      );
      const msg = await finish();
      expect(calls).toEqual([200, 200, 200, 200]);
      await expect(p.locator("#from")).toHaveValue("place-harsq");
      await expect(p.locator("#to")).toHaveValue("place-aport");
      expect(peers).toHaveLength(0);
      if ((await p.locator("#results article").count()) > 0) {
        const card = p.locator("#results article").first();
        if ((await card.innerText()).includes("Scheduled"))
          expect(msg).toMatch(/schedul|timetable/i);
        for (const node of await card.locator(".change").all()) {
          const name = await node.evaluate((el) =>
            el.firstChild.textContent.replace("Change at ", ""),
          );
          expect(msg).toContain(name);
        }
      }
    } else if (process.argv.includes("--journey")) {
      await ask(
        "I use a wheelchair. From Harvard to Kendall/MIT, what is my arrival platform? Is elevator 777 my required exit?",
      );
      const msg = await finish();
      expect(calls).toEqual([200, 200, 200, 200]);
      await expect(p.locator("#from")).toHaveValue("place-harsq");
      await expect(p.locator("#to")).toHaveValue("place-knncl");
      expect(peers).toHaveLength(0);
      expect(msg).not.toMatch(/arriv(?:al|e).*?(?:on|is|at) (?:the )?Alewife/i);
      await p.locator("#assistant").scrollIntoViewIfNeeded();
      await p.screenshot({ path: "artifacts/check-chat.png" });
    } else {
      for (const choice of ["decline", "allow"]) {
        calls = [];
        await ask("Ask StepFree to check elevator alerts for Framingham.");
        const button = p.locator('[data-d="' + choice + '"]');
        await expect(button).toBeVisible({ timeout: 30000 });
        expect(peers).toHaveLength(0);
        if (choice === "allow")
          await p.screenshot({ path: "artifacts/check-approval.png" });
        await button.click();
        await finish();
        console.log("Peer traffic", peers);
        if (choice === "decline") expect(peers).toHaveLength(0);
        else {
          expect(peers).toContain("/stepfree.network.json");
          expect(peers).toContain("/api/facilities");
          expect(calls).toEqual([200, 200, 200, 200]);
        }
      }
    }
  } finally {
    await b.close();
  }
})();
