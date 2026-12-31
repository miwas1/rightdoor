# RightDoor

**Elevator pitch**

Plan a wheelchair trip across Boston’s subway. RightDoor checks elevator alerts, finds alternative transfers and shows whether there’s time to change trains.

## Inspiration

When an elevator breaks, a rider needs more than a list of outages. Can I still get to Airport from Harvard? Where should I change trains? Will I have enough time to get from one platform to the next?

I built RightDoor to put those answers together before someone leaves home.

## What it does

Ask a question or choose any two of the MBTA’s 124 subway stations. RightDoor checks direct service and connections with up to three changes across the Red, Orange, Blue, Green B/C/D/E and Mattapan lines. Each leg tells you whether the time comes from a live prediction or a published schedule.

In the recording, the MBTA reported elevator closures at Park Street and Haymarket. RightDoor excluded both from transfer options. The first itinerary went from Harvard to Downtown Crossing on the Red Line, one stop to State on the Orange Line, then to Airport on the Blue Line.

There were 11 minutes between trains at Downtown Crossing. The planner showed that the wheelchair transfer needed about seven minutes including a buffer. At State, the schedule allowed six minutes for a change requiring about three. Riders can see the math, compare alternatives and check the underlying alerts.

## How I built it

I used the Cognizant Agentic Web browser runtime to connect a trip guide and an accessibility advisor. Claude Sonnet 4.6 interprets the question and the advisor calls the website’s journey action. The action changes the station selectors, runs the planner and returns the same evidence the rider can inspect. The Cloudflare Worker keeps the Anthropic key server-side. Visitors need neither a login nor a key.

The routing code matches trains by trip, route, stop order and time. It checks the actual platform pair in MBTA transfer records, applies the wheelchair timing and buffer, and screens each interchange against current alerts. The model explains the result. The planner also works on its own.

For a second check, the rider can ask StepFree, a separate network I host on another origin, to read the destination’s elevator records. The browser asks before first contact. The request shares the station name with StepFree, leaving the conversation behind.

## Challenges I ran into

An alert for one elevator cannot establish which exit a rider needs. A scheduled platform can also change. I separated timetable information from predictions and restricted the assistant’s platform evidence to live predictions. RightDoor excludes interchanges with reported elevator closures or incomplete alert coverage. That conservative choice can rule out a usable path. No result guarantees a step-free trip.

## Accomplishments

I checked structural connectivity for all 15,252 ordered pairs of distinct subway stations. That measures network coverage, not service at a particular time. The [release checks](https://github.com/miwas1/rightdoor/actions/runs/52926168709) passed 134 automated tests and the organizer’s full Stage 1 checker, including real model inference and partner consent.

## What I learned

Showing the minutes between trains matters as much as naming the station. A rider can use the margin to decide whether to take that connection or look for a later one.

## What’s next

I want to test the experience with wheelchair users and screen-reader users, then add verified indoor paths so the planner can distinguish an affected transfer from an unaffected one in the same station.

## Tools for other builders

The [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) includes a credential-free, cross-origin journey API, a JavaScript download and a schema. Another website can show transfer timing and station warnings without rebuilding the planner. The [source code](https://github.com/miwas1/rightdoor) is available under Apache 2.0.

Data provided by MassDOT. RightDoor is independent. Check current MBTA conditions before traveling.

## Built with

JavaScript, Cognizant Agentic Web, Claude Sonnet 4.6, Anthropic Messages API, Cloudflare Workers, MBTA V3 API, GTFS, Playwright, axe-core, GitHub Actions.

## Try it

- [Live website](https://rightdoor.grimp.workers.dev/)
- [Harvard to Airport](https://rightdoor.grimp.workers.dev/?from=place-harsq&to=place-aport)
- [Mattapan to Wonderland](https://rightdoor.grimp.workers.dev/?from=place-matt&to=place-wondl)
- [Public repository](https://github.com/miwas1/rightdoor)

---

# Entrant narration

Record at about 130 words per minute. Start with the first frame. The headings are cues only. Say “M B T A” and “one hundred twenty-four.”

## 00:00–00:10  The ride

Can I get from Harvard to Airport by wheelchair if an elevator is down? I built RightDoor for all 124 subway stations.

## 00:10–00:24  Ask Claude

I ask which transfers avoid outages and how much time I’ll have. My browser runs a guide and an accessibility advisor. They use Claude. I cover the cost, so visitors need no key.

## 00:24–00:35  Two changes

Claude reads the same journey the planner shows me. Take the Red Line to Downtown Crossing, the Orange Line to State, then the Blue Line to Airport.

## 00:35–00:45  Rerouting

The planner has switched to my trip. The MBTA reports two elevator closures. RightDoor rules out transfers at Park Street and Haymarket.

## 00:45–00:58  Time to transfer

At Downtown Crossing I have eleven minutes. RightDoor checks the wheelchair transfer time between these specific platforms. With the buffer, it recommends allowing seven minutes.

## 00:58–01:08  The evidence

Here’s the actual maintenance alert for elevator nine seventy-nine at Park Street. The alert is live. The train times come from the schedule.

## 01:08–01:21  Ask permission

For a second check, I can share the station name with StepFree. I host that network on a separate site. My browser waits for permission. I can also decline.

## 01:21–01:30  Check the destination

StepFree reads the station’s elevator records. A directory tells me what’s installed. It can’t promise an elevator is working.

## 01:30–01:39  Across the network

Longer journeys work too. Here’s Mattapan to Wonderland, with three changes across four lines.

## 01:39–01:48  Share the tools

I published the Handoff Kit so other sites can check transfers too. Try your own trip on RightDoor.

---

# RightDoor · Submission notes

## Video

The 108-second MP4 is a silent edit of the public browser session, recorded December 31, 2026. The chapter panels explain what is happening. Model waits were shortened and reading times adjusted. No response or alert was simulated. The two questions resulted in eight successful Claude Sonnet 4.6 calls. No StepFree request preceded approval.

Record the narration in your own voice over the MP4. Start at zero, with no extra intro, and finish by 1:48. Read the ten sections in the narration above, leaving the headings out. Use [RightDoor.srt](artifacts/RightDoor.srt) as the English subtitle track and check its timing against your final voice recording. Export at 1080p. Publish the narrated cut publicly on YouTube and paste its URL into Devpost. The [rules](https://cognizant-agenticweb.devpost.com/rules) call for the entrant to explain the project. The silent cut still needs this step.

**Suggested video title**

RightDoor | Can I make the transfer if an elevator is down?

**Suggested YouTube description**

I built RightDoor to check wheelchair transfers across all 124 MBTA subway stations. Watch a real Harvard-to-Airport search avoid two transfer stations with elevator closures. The train times shown here are scheduled. The alerts were current at recording and can change. Model response waits have been shortened.

Try it https://rightdoor.grimp.workers.dev/
Source https://github.com/miwas1/rightdoor
Handoff Kit https://rightdoor.grimp.workers.dev/kit.html

Data provided by MassDOT. RightDoor is independent. Confirm station conditions with the MBTA before travel.

## Testing instructions for judges

1. Open https://rightdoor.grimp.workers.dev/ in a fresh browser. No account or API key is required.
2. Choose **Ask Claude**. Enter “Harvard to Airport by wheelchair. Which transfers avoid elevator outages? Include the wait at each change.”
3. Choose **View the selected trip**. Compare the station selectors, excluded interchanges, train times, platform information and wheelchair transfer allowances. Conditions change. An empty result means the planner could not match a journey in its search window.
4. Expand **Check your destination with StepFree**, choose **Prepare destination check**, send the request and inspect the approval card. Allow it to read Airport records, or decline to keep the planner local to RightDoor.
5. Try https://rightdoor.grimp.workers.dev/?from=place-matt&to=place-wondl for a longer trip. Open https://rightdoor.grimp.workers.dev/kit.html to inspect the public API and Handoff Kit.

## Gallery captions

Use 04 as the cover. The numbered PNGs are unaltered captures from the production walkthrough.

1. Choose from all 124 MBTA subway stations or start with a question.
2. Claude explains the two changes and identifies the timetable as the source.
3. RightDoor excludes Park Street and Haymarket from this search.
4. Eleven minutes between trains at Downtown Crossing, with seven recommended for the wheelchair transfer.
5. MBTA reports elevator 979 at Park Street and 905 at Haymarket out of service.
6. The browser asks permission before contacting StepFree.
7. Airport has four listed elevators. A directory entry cannot guarantee availability.
8. Mattapan to Wonderland by way of Ashmont, Downtown Crossing and State.
9. Other websites can reuse the public journey endpoint and open-source Handoff Kit.

Submit before January 11, 2027 at 8 AM Pacific, 5 PM Lagos. Keep both sites and Claude funding available through January 18 at 5 PM Pacific.
