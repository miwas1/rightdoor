export function header() {
  return '<a class="brand" href="/"><img alt="" src="/mark.svg" width="38" height="38">RightDoor</a><nav><a href="#plan">Plan a trip</a><a href="#access">Station access</a><a href="/kit.html">Handoff Kit</a></nav><a class="ask" href="#assistant">Ask Claude ↗</a>';
}
document.querySelector("header").innerHTML =
  location.pathname === "/kit.html"
    ? header().replaceAll('href="#', 'href="/#')
    : header();
