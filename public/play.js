import { assess } from "/kit/index.js";
const $ = (s) => document.querySelector("#" + s);
function render() {
  const input = {
    door: {
      name: "West",
      loading: $("load").checked,
      clearance: $("door").valueAsNumber,
      stepFree: [true, false, null][$("step").selectedIndex],
    },
    ride: { height: $("van").valueAsNumber, arrival: 1135 },
    needs: { by: 1140, assist: false, stepFree: true },
  };
  const result = assess(input);
  $("status").textContent = result.status.toUpperCase();
  $("checks").innerHTML = result.checks
    .map((c) => "<p>" + c.label + " — <b>" + c.status + "</b></p>")
    .join("");
  $("snippet").textContent =
    "import { assess } from './index.js'\nconsole.log(assess(" +
    JSON.stringify(input, null, 2) +
    "))";
  $("copy").textContent = "Copy example";
}
document.oninput = render;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("snippet").textContent);
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Select and copy the example above";
  }
};
render();
import { inspect } from "/kit/sdk.js";
$("validate").onclick = async () => {
  $("register").hidden = true;
  try {
    const doc = await (
      await fetch($("partner").value, {
        credentials: "omit",
        redirect: "error",
      })
    ).json();
    if (!inspect(doc, "shuttle", "ride")) throw Error();
    $("register").hidden = false;
    $("validation").textContent =
      "Shuttle · v1 ride agent · Offers, holds and confirmation. The planner requests approval before sending your room code.";
  } catch {
    $("validation").textContent = "Unable to verify this provider.";
  }
};
$("register").onclick = () => {
  localStorage.setItem("extraProvider", "shuttle");
  location.assign("/network.html");
};
