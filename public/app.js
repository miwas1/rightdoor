import { Engine, boot } from "/runtime/index.js";
import { brands, defaults, snapshot } from "/data.js";
import { assess } from "/kit/index.js";
const $ = (s) => document.querySelector(s),
  page = $("#page"),
  modal = $("dialog");
const site = location.pathname.split("/")[1] || "rightdoor",
  ids = Object.keys(defaults);
const clock = (m) =>
  new Date(2026, 1, 1, 0, m).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const store = (key) => JSON.parse(localStorage.getItem("rd:" + key) || "null");
const save = (key, value) =>
  localStorage.setItem("rd:" + key, JSON.stringify(value));
const links =
  '<div class="links">' +
  ids
    .map(
      (id, i) =>
        '<a href="/' +
        id +
        '/" target="_blank" rel="noopener"><span>→</span>' +
        brands[id] +
        "<small>" +
        ["Entrances & lifts", "Vehicle & arrival", "Staff availability"][i] +
        "</small></a>",
    )
    .join("") +
  "</div>";
$("header").innerHTML =
  '<a class="brand" href="/"><i>R</i>RightDoor</a><nav><a href="/network.html">Live network</a><a href="/#partners">Partners</a><a href="/kit.html">Handoff Kit</a><a href="#assistant">Ask agent</a></nav>';
const pill = (text) => '<div class="pill">' + text + "</div>";
const check = (id, text, val) =>
  '<label><input type="checkbox" id="' +
  id +
  '" ' +
  (val ? "checked" : "") +
  ">" +
  text +
  "</label>";
const select = (id, text, choices, value) =>
  "<label>" +
  text +
  '<select id="' +
  id +
  '">' +
  choices
    .map(
      ([k, v]) =>
        '<option value="' +
        k +
        '" ' +
        (k === value ? "selected" : "") +
        ">" +
        v +
        "</option>",
    )
    .join("") +
  "</select></label>";
const primary = (id, title) =>
  '<button class="primary" id="' +
  id +
  '">' +
  title +
  ' <span aria-hidden="true">→</span></button>';
function ask(title, body, approve) {
  modal.innerHTML =
    '<form method="dialog"><h2>' +
    title +
    "</h2>" +
    body +
    primary("accept", approve) +
    '<br><button value="cancel" type="button" id="cancel">Cancel</button></form>';
  modal.returnValue = "";
  $("#cancel").onclick = () => modal.close("cancel");
  $("#accept").value = "yes";
  modal.showModal();
  return new Promise(
    (resolve) => (modal.onclose = () => resolve(modal.returnValue === "yes")),
  );
}
function showReceipt() {
  const r = store("plan"),
    el = $("#receipt");
  el.textContent = "";
  if (!r) {
    if (site !== "rightdoor") el.textContent = "No plan saved yet.";
    return;
  }
  const current = ids.every(
    (id) => JSON.stringify(snapshot(id)) === JSON.stringify(r.facts[id]),
  );
  el.textContent =
    (current ? "Saved demo" : "Conditions changed • Recheck before using") +
    " — " +
    r.door +
    " entrance · " +
    clock(r.facts.ride.arrival) +
    (r.assist ? " · Meet staff" : " · No escort") +
    " · " +
    r.height +
    " cm · " +
    r.code;
}
function partner() {
  const v = store(site) ?? defaults[site];
  document.title = brands[site] + " · RightDoor";
  page.innerHTML =
    pill("Partner console / Fictional data") +
    "<h1>" +
    brands[site] +
    '</h1><p>Change conditions in this browser, then recheck in RightDoor.</p><div class="grid"><div class="box"><h2>Operations</h2>' +
    {
      venue:
        check("lift", "West elevator in service", v.lift) +
        check("west", "Garden ramp open", v.west),
      ride:
        select(
          "height",
          "Vehicle height",
          [
            [245, "Standard · 245 cm"],
            [275, "Tall · 275 cm"],
            [310, "Oversize · 310 cm"],
          ],
          v.height,
        ) +
        select(
          "arrival",
          "Arrival time",
          [1125, 1135, 1152, 1170].map((m) => [m, clock(m)]),
          v.arrival,
        ),
      desk: check("staff", "Escort available from 6 to 7:10 PM", v.staff),
    }[site] +
    primary("save", "Save conditions") +
    '<p role="status" id="notice"></p></div><div class="box"><h2>Arrival record</h2><p>No real reservations. Changes stay on this device.</p><p id="receipt"></p><a href="/">Return to planner →</a></div></div><details><summary>Published facts</summary><pre></pre></details>';
  const update = () => {
    $("pre").textContent = JSON.stringify(snapshot(site), null, 2);
    showReceipt();
  };
  $("#save").onclick = () => {
    save(
      site,
      Object.fromEntries(
        Object.keys(defaults[site]).map((k) => [
          k,
          typeof defaults[site][k] === "boolean"
            ? $("#" + k).checked
            : Number($("#" + k).value),
        ]),
      ),
    );
    update();
    $("#notice").textContent = "Saved. Recheck your journey.";
  };
  update();
}
function home() {
  page.innerHTML =
    pill("Accessible arrival planner") +
    '<h1>Find the right entrance.</h1><p>Check your ride, the path to your seat and on-site assistance together.</p><p><a href="/network.html"><strong>Try live negotiation →</strong></a> &nbsp; Compare offers across independent demo providers or use the local planner below.</p><div class="grid"><div class="box"><h2>Your journey</h2>' +
    select(
      "by",
      "Arrive at Alder Hall by",
      [1130, 1140, 1160].map((m) => [m, clock(m)]),
      1140,
    ) +
    select(
      "mode",
      "Getting there",
      [
        ["van", "Assigned accessible van"],
        ["tall", "Tall van · at least 275 cm"],
      ],
      "van",
    ) +
    check("step", "I need a step-free path", true) +
    check("help", "Meet me at the entrance", true) +
    primary("go", "Check my journey") +
    '</div><div class="box map"><img src="/hall.svg" alt="Illustration of a van and a side entrance at Alder Hall"><div class="caption">' +
    pill("Fictional venue · Demo only") +
    '<h2>Alder Hall</h2><p>Evening performance · 7:30 PM &nbsp; / &nbsp; 3 entrances</p></div></div></div><p id="receipt"></p><div role="status" tabindex="-1" id="result"></div><div class="row" id="partners"><h2>Partner sites</h2><button id="reset">Reset demo</button></div><p>Try switching off the West elevator at Alder Hall, then recheck your journey. Each site opens in a new tab.</p>' +
    links;
  showReceipt();
  $("#go").onclick = run;
  $("#reset").onclick = async () => {
    if (
      await ask(
        "Reset this demo?",
        "<p>Remove the saved plan and restore all three partners on this browser.</p>",
        "Reset demo",
      )
    ) {
      for (const id of [...ids, "plan"]) localStorage.removeItem("rd:" + id);
      home();
    }
  };
  page.onchange = () => {
    $("#result").replaceChildren();
  };
}
function present(html) {
  const el = $("#result");
  el.innerHTML = html;
  el.focus();
}
const needs = () => ({
  by: +$("#by").value,
  stepFree: $("#step").checked,
  assist: $("#help").checked,
  mode: $("#mode").value,
});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function readPeers() {
  const engine = new Engine({ originUrl: location.origin });
  await engine.loadTop();
  const entries = await Promise.all(
    ids.map(async (id) => {
      const ref = location.origin + "/" + id + "/" + id;
      const session = await engine.resolveRemote(
        ref,
        [],
        null,
        engine.top.manifest,
      );
      const { result } = await session.invoke(
        { user_message: { text: "Read current facts" } },
        {},
      );
      const record = JSON.parse(result.text);
      if (!same(record, snapshot(id))) throw Error("State changed");
      return [id, record];
    }),
  );
  return Object.fromEntries(entries);
}
async function run() {
  if (
    !(await ask(
      "Check three partner sites?",
      "<p>Read entrances, van dimensions and staff availability at " +
        location.origin +
        " using /venue/, /ride/ and /desk/.</p><p>The demo model receives public operating facts. Your preferences stay in this browser. No booking will change.</p>",
      "Allow once",
    ))
  )
    return;
  const request = needs();
  const controls = page.querySelectorAll("input,select,button");
  controls.forEach((el) => (el.disabled = true));
  present("Checking Alder Hall, Fleetline and Welcome Desk…");
  try {
    const facts = await Promise.race([
      readPeers(),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("Timed out")), 15000),
      ),
    ]);
    const { venue, ride, desk } = facts;
    const vehicle = {
      ...ride,
      height:
        request.mode === "tall" ? Math.max(275, ride.height) : ride.height,
    };
    const rows = venue.entrances.map((door) => ({
      door,
      ...assess({ door, ride: vehicle, desk, needs: request }),
    }));
    const best = rows.find((r) => r.status === "compatible");
    const valid = () =>
      same(request, needs()) &&
      ids.every((id) => same(snapshot(id), facts[id]));
    if (!valid()) throw Error("Stale");
    present(
      "<h2>" +
        (best
          ? "Use the " + best.door.name + " entrance"
          : "No verified entrance") +
        "</h2><p>Main has no passenger loading zone. " +
        (!venue.entrances[1].stepFree ? "The West elevator is offline. " : "") +
        (best
          ? best.door.distance +
            " m to the hall · " +
            clock(ride.arrival) +
            " · " +
            vehicle.height +
            " cm vehicle" +
            (request.assist ? " · Escort available" : "")
          : "Review the checks below or change partner conditions.") +
        "</p>" +
        rows
          .map(
            (r) =>
              "<details><summary>" +
              r.door.name +
              " · " +
              r.status +
              "</summary>" +
              r.checks
                .map((c) => "<div>" + c.label + " — " + c.status + "</div>")
                .join("") +
              "</details>",
          )
          .join("") +
        "<details><summary>Evidence from 3 agents · " +
        new Date().toLocaleTimeString() +
        '</summary><pre id="facts"></pre></details>' +
        (best ? primary("review", "Review changes") : ""),
    );
    $("#facts").textContent = JSON.stringify(facts, null, 2);
    if (best)
      $("#review").onclick = async () => {
        if (
          !(await ask(
            "Approve this demo plan?",
            "<p>Fleetline will use a " +
              vehicle.height +
              " cm van and drop you at " +
              best.door.name +
              " at " +
              clock(ride.arrival) +
              ". Welcome Desk will " +
              (request.assist ? "meet you there" : "record no assistance") +
              ".</p><p>Replace the shared demo record on this browser. No real booking or charge.</p>",
            "Approve plan",
          ))
        )
          return;
        if (!valid())
          return present("Conditions changed. Recheck your journey.");
        try {
          save("plan", {
            facts,
            door: best.door.name,
            assist: request.assist,
            height: vehicle.height,
            code: crypto.randomUUID().slice(0, 8),
          });
          showReceipt();
          present(
            "<h2>Demo plan saved</h2>Open a partner site below to see the updated arrival record.",
          );
        } catch {
          present("Unable to confirm the save. Check the partner records.");
        }
      };
  } catch (e) {
    console.error(e);
    present(
      "Needs confirmation. A partner did not return matching current facts. Please recheck.",
    );
  } finally {
    controls.forEach((el) => (el.disabled = false));
    $("#go").firstChild.textContent = "Recheck journey ";
  }
}
if (site === "rightdoor") home();
else partner();
window.addEventListener("storage", (e) => {
  if (e.key?.startsWith("rd:")) {
    showReceipt();
    if (site === "rightdoor")
      present("Partner records changed. Recheck your journey.");
    else partner();
  }
});
boot("#agent-app", { originUrl: location.origin + location.pathname }).catch(
  () => {
    $("#agent-app").textContent = "Agent unavailable. Reload to retry.";
  },
);
