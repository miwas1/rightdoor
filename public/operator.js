import { contact } from "/kit/providers.js";
const $ = (s) => document.querySelector(s),
  id = location.hostname.split(".")[0].slice(10);
$("h1").textContent = id;
let state;
async function run(op) {
  $("#toggle").hidden = true;
  try {
    const next = await contact(
      id,
      $("#room").value,
      $("select").value,
      op,
      op === "toggle" ? { revision: state.revision, down: !state.down } : {},
    );
    if (next.error) throw Error();
    state = next;
    const item =
      id === "venue"
        ? $("select").value === "arrival"
          ? "West elevator"
          : "West dock"
        : id === "desk"
          ? "Staff / equipment"
          : "Vehicle";
    $("#status").textContent =
      item + (state.down ? " unavailable" : " available");
    $("#toggle").textContent = state.down
      ? "Restore service"
      : "Take out of service";
    $("#toggle").hidden = false;
    $("pre").textContent = JSON.stringify(state.records, null, 2);
  } catch {
    $("#status").textContent = "Could not verify state. Open room again.";
  }
}
document.oninput = () => {
  $("#toggle").hidden = true;
};
$("#open").onclick = () => run("read");
$("#toggle").onclick = () => run("toggle");
if (location.search.includes("freight"))
  document.querySelector("select").value = "freight";
