# RightDoor · Check the whole journey

[Public app](https://rightdoor.grimp.workers.dev/) · [Code](https://github.com/miwas1/rightdoor)

A station can be listed as accessible while the elevator you need is out of service. RightDoor checks live MBTA predictions at both ends of a journey and joins station alerts with the separate wheelchair activity feed. The agent can read current journey details using Claude through the RightDoor Worker without requiring a visitor key. Travelers can compare direct trips, examine elevator locations, follow service changes and open their trip in Google Maps.

For the video, check Park Street to South Station, inspect the stations and change the origin to Framingham. Describe only the alerts that appear at recording time. Show how missing coverage is flagged. Show Claude reading current station details. Data provided by MassDOT. RightDoor cannot guarantee a step-free route or reserve transportation.

## Historical staging walkthrough

This section describes the separate fictional prototype. Do not present these features as live reservations or as part of the public transit build.

# RightDoor — Can your ride reach the right door?

Your ride arrives at 7:05. The accessible entrance closes at 7. Can three independent services agree on a way in?

A step-free entrance may lack a passenger loading zone, as the [American Museum of Natural History](https://www.amnh.org/plan-your-visit/accessibility) documents. [Lincoln Center](https://www.lincolncenter.org/visit/accessibility) also publishes different arrival instructions by destination. Neither institution participates in this fictional demo.

## Try it

Open [RightDoor](https://rightdoor-stage.grimp.workers.dev/) and select Try live negotiation. Approve the three named partner reads. Compare a West entrance extension, a $5 Garden arrival and an earlier $8 van. Approve West. Under Operations, copy your private room code to the venue console, open the room and take the elevator offline. Return to the planner and approve the replacement. The existing ride and staff receipts survive.

Four independently hosted providers publish browser-executable networks. The planner runs their capability checks through the reference runtime. Deterministic partner rules generate offers and counteroffers. The browser checks time, clearance, loading access, staff and a private spending ceiling. Separate D1 stores handle holds, confirmations and revision checks. Human approval controls consequential writes. All reservations are simulations. No LLM key is required.

[Handoff Kit](https://rightdoor-stage.grimp.workers.dev/kit.html) lets a developer check and enable a preapproved fourth provider. [Freight](https://rightdoor-stage.grimp.workers.dev/network.html?freight) uses the same machinery to handle an oversized trailer and unavailable forklift. A separate panel uses MassDOT data to check one real station elevator. The feed never controls a fictional venue.

## Validation

The public release passed the official Stage 1 checker and 115 automated tests. In separate live browser tests, each recovery retained two existing confirmation IDs. These results cover simulated partner workflows. We have not measured outcomes for real riders. [Verification report](https://github.com/miwas1/rightdoor/blob/main/RELEASE.md)

## Recording outline for the entrant

- 0–12 seconds. Show the 7:05 problem and the published sites.
- 12–35. Approve reads, expand the two rounds and compare the three offers.
- 35–55. Approve West, pair the venue and disable the elevator.
- 55–82. Show the Garden replacement and the preserved commitments.
- 82–102. Show the fourth provider and freight examples.
- 102–110. Show the public SDK and explain what other developers can reuse.

Record the real browser with your own voice. Label any sped-up waits, conceal room codes, avoid unlicensed content and upload publicly to YouTube. Include the public root URL, source and kit links, a screenshot and description. If using Otari include the requested account and feedback. Check the latest [rules](https://cognizant-agenticweb.devpost.com/rules). Submit before January 11, 2027 at 16:00 UTC. Keep access free through at least January 18 at 5 PM Pacific.
