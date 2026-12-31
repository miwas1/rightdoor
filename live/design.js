export function header() {
  return '<a class="brand" href="/"><img alt="" src="/mark.svg" width="38" height="38">RightDoor</a><nav><a href="/#plan">Plan an outing</a><a href="/boston.html">Boston detail</a><a href="/kit.html">Handoff Kit</a></nav><a class="ask" href="/#assistant">Ask RightDoor ↗</a>';
}
document.querySelector("header").innerHTML = header();
