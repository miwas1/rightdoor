// Starts the browser runtime and adds this site's own safeguards around it.
import { cautiousText } from "./caution.js";
import { heard } from "./outing-data.js";
const $ = (id) => document.getElementById(id);
// Answers from a visitor's own model skip our Worker, so apply the same
// elevator guard here before the page shows them.
function guard(engine) {
  const streamTurn = engine.streamTurn.bind(engine);
  engine.streamTurn = (...args) => {
    heard(args[0]);
    const stream = streamTurn(...args);
    return {
      steer: (text) => {
        heard(text, { steer: true });
        return stream.steer(text);
      },
      async *[Symbol.asyncIterator]() {
        for await (const event of stream)
          yield event.type === "turn.completed" && event.result?.text
            ? {
                ...event,
                result: {
                  ...event.result,
                  text: cautiousText(event.result.text),
                },
              }
            : event;
      },
    };
  };
}
// The runtime's panel lists sites. Show the second agent on this one too.
function showAdvisor(trace) {
  const node = document.createElement("div");
  node.className = "ns-anode idle advisor";
  node.innerHTML =
    '<span class="ns-aicon" aria-hidden="true">♿</span><div class="ns-ameta"><div class="ns-aname">Access advisor</div><div class="ns-arole">checks transfers and elevators</div></div><span class="ns-adot"></span>';
  $("ns-anodes").after(node);
  trace.addEventListener("event", ({ detail: e }) => {
    const state =
      e.phase === "start" && e.kind === "run"
        ? "idle"
        : e.kind === "agent" && e.agent === "access_advisor"
          ? { start: "active", end: "done" }[e.phase]
          : null;
    if (state) node.className = "ns-anode advisor " + state;
  });
}
export const ready = import("/runtime/index.js")
  .then(({ boot }) => boot("#agent-app", { originUrl: location.origin + "/" }))
  .then(({ engine, trace }) => {
    guard(engine);
    showAdvisor(trace);
    const log = $("ns-msgs");
    log.tabIndex = 0;
    log.setAttribute("role", "log");
    log.setAttribute("aria-label", "Trip conversation");
    log.setAttribute("aria-live", "polite");
    log.setAttribute("aria-relevant", "additions text");
    $("ns-input").setAttribute("aria-label", "Ask a question about your trip");
    $("ns-send").setAttribute("aria-label", "Send trip question");
    return true;
  })
  .catch(() => {
    $("agent-app").textContent =
      "The assistant could not load. Reload to reconnect. The form above still works.";
  });
export async function ask(text) {
  $("assistant").scrollIntoView();
  if (!(await ready)) return;
  const input = $("ns-input");
  input.value = text;
  $("ns-send").click();
  $("agent-app").scrollIntoView();
  input.focus({ preventScroll: true });
}
