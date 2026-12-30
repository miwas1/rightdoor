const drawings = {
  planner: "M3 19V6l6-3 6 3 6-3v13l-6 3-6-3zM9 3v13m6-10v13",
  live: "M2 12h5l3-8 4 16 3-8h5",
  freight:
    "M2 17V5h13v12H8m7-9h4l3 5v4h-2M4 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  chat: "M20 15a4 4 0 0 1-4 4H9l-5 3v-7a9 9 0 1 1 16 0M8 11h8m-8 3h5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2",
  venue: "M3 21h18M5 18v-8m5 8v-8m4 8v-8m5 8v-8M2 7l10-5 10 5z",
  desk: "M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M4 21v-3a8 5 0 0 1 16 0v3",
  route:
    "M6 9a3 3 0 1 0 0-6 3 3 0 1 0 0 6zm12 12a3 3 0 1 0 0-6 3 3 0 1 0 0 6zM9 6h8a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h8",
  arrow: "M4 12h16m-6-6 6 6-6 6",
};
export const icon = (k) =>
  '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="' +
  drawings[k] +
  '"/></svg>';
export function header() {
  const path = location.pathname + location.search,
    root = location.pathname === "/" || document.querySelector("#assistant");
  const items = [
    ["/", "planner", "Planner"],
    ["/network.html", "live", "Live network"],
    ["/network.html?freight", "freight", "Freight"],
    ["/kit.html", "code", "Handoff Kit"],
  ];
  return (
    '<a class="brand" href="/"><img alt="" src="/mark.svg" width="38" height="38">RightDoor</a><nav>' +
    items
      .map(
        ([url, key, label]) =>
          '<a href="' +
          url +
          '" ' +
          (url === path ? 'aria-current="page"' : "") +
          ">" +
          icon(key) +
          label +
          "</a>",
      )
      .join("") +
    '</nav><a class="ask" href="' +
    (root ? "" : "/") +
    '#assistant">' +
    icon("chat") +
    "Ask agent</a>"
  );
}
if (!document.querySelector("#assistant")) {
  const bar = document.querySelector("header");
  if (bar) bar.innerHTML = header();
}
