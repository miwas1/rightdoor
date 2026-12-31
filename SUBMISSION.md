# RightDoor

**Elevator pitch**

One broken elevator can send a wheelchair user past their stop and back. RightDoor finds the subway transfers that still work in Boston and explains why.

## Inspiration

When an elevator breaks, a rider needs more than a list of outages. Can I still get to Airport from Harvard? Where should I change trains? Will I have enough time to get from one platform to the next?

I built RightDoor to put those answers together before someone leaves home.

## What it does

Ask a question or choose any two of the MBTA’s 124 subway stations. RightDoor checks direct service and connections with up to three changes across the Red, Orange, Blue, Green B/C/D/E and Mattapan lines. Each leg tells you whether the time comes from a live prediction or a published schedule.

Take North Station to South Station. The simple change is at Park Street. When an elevator there is out of service, RightDoor sends a wheelchair user past Downtown Crossing to Tufts Medical Center, then back to Downtown Crossing for the Red Line. That looks like a mistake until you know the reason. MBTA transfer records list no wheelchair transfer from the southbound Orange Line platform to the Red Line. Coming back puts the rider on the platform that has one. RightDoor says so in plain words on the trip card and in chat.

Each change also shows the minutes between trains beside the time a wheelchair transfer needs. Riders can see the math, compare alternatives and check the underlying alerts.

## Why this needs agents

A list of outages says what is broken. A rider wants to know what that does to their trip. The guide turns an everyday question into a station pair, the accessibility advisor runs the planner and explains the result, and a partner network on another site can check the destination. Each step uses the same evidence the rider sees on the page. Other agentic websites can put the same question to RightDoor for their own visitors.

## How I built it

I used the Cognizant Agentic Web browser runtime to connect a trip guide and an accessibility advisor. Claude Sonnet 4.6 interprets the question and the advisor calls the website’s journey action. The action changes the station selectors, runs the planner and returns the same evidence the rider can inspect. The Cloudflare Worker keeps the Anthropic key server-side. Visitors need neither a login nor a key.

The routing code matches trains by trip, route, stop order and time. It checks the actual platform pair in MBTA transfer records, applies the wheelchair timing and buffer, and screens each interchange against current alerts. The model explains the result. The planner also works on its own.

For a second check, the rider can ask StepFree, a separate network I host on another origin, to read the destination’s elevator records. The browser asks before first contact. The request shares the station name with StepFree, leaving the conversation behind.

Other sites can call RightDoor too. Its action bridge shares one read-only action, and the calling site’s visitor approves the first contact.

## Security and privacy

- The Anthropic key stays encrypted on the Worker, with per-visitor and site-wide rate limits. A visitor’s own key goes straight from their browser to the provider they chose.
- The Worker rebuilds every hosted request. It accepts only the published agents, tools and station names, so a page visitor cannot turn it into a general chatbot.
- Tool results are treated as data. A filter removes any claim that an elevator is working before the answer appears, on RightDoor’s model and on a visitor’s own.
- Nothing contacts a partner site before the visitor agrees. StepFree receives a station name, never the conversation.
- The bridge shares public transit data and cannot see the calling page.

## Challenges I ran into

An alert for one elevator cannot establish which exit a rider needs. A scheduled platform can also change. I separated timetable information from predictions and restricted the assistant’s platform evidence to live predictions. RightDoor excludes interchanges with reported elevator closures or incomplete alert coverage. That conservative choice can rule out a usable path. No result guarantees a step-free trip.

## Accomplishments

I checked structural connectivity for all 15,252 ordered pairs of distinct subway stations. That measures network coverage, not service at a particular time. The [release checks](https://github.com/miwas1/rightdoor/actions/runs/52941415101) passed 138 automated tests and the organizer’s full Stage 1 checker, including real model inference and partner consent.

## What I learned

Showing the minutes between trains matters as much as naming the station. A rider can use the margin to decide whether to take that connection or look for a later one.

## What’s next

I want to test the experience with wheelchair users and screen-reader users, then add verified indoor paths so the planner can distinguish an affected transfer from an unaffected one in the same station.

## Tools for other builders

Any open agentic website can add RightDoor as a partner with two manifest entries. The [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) shows them. It also includes a credential-free, cross-origin journey API, a JavaScript download and a schema. Another website can show transfer timing and station warnings without rebuilding the planner. The [source code](https://github.com/miwas1/rightdoor) is available under Apache 2.0.

Data provided by MassDOT. RightDoor is independent. Check current MBTA conditions before traveling.

## Built with

JavaScript, Cognizant Agentic Web, Claude Sonnet 4.6, Anthropic Messages API, Cloudflare Workers, MBTA V3 API, GTFS, Playwright, axe-core, GitHub Actions.

## Try it

- [Live website](https://rightdoor.grimp.workers.dev/)
- [North Station to South Station](https://rightdoor.grimp.workers.dev/?from=place-north&to=place-sstat)
- [Harvard to Airport](https://rightdoor.grimp.workers.dev/?from=place-harsq&to=place-aport)
- [Mattapan to Wonderland](https://rightdoor.grimp.workers.dev/?from=place-matt&to=place-wondl)
- [Public repository](https://github.com/miwas1/rightdoor)

---

# Entrant narration

About 226 words over 1:46. Start with the first frame. The headings are cues only. Say “M B T A”. This script replaces the earlier Harvard to Airport cut, so record new footage of the current site.

**Before recording.** Open [North Station to South Station](https://rightdoor.grimp.workers.dev/?from=place-north&to=place-sstat) and check that the first trip shows “Why pass Downtown Crossing?”. It appears while Park Street is excluded from transfers. Elevator 979 there went out of service on December 30, 2026 with no published end date. If it has reopened, the direct change at Park Street is the right answer. Use Harvard to Airport and describe whatever the page shows that day. Record in the daytime in Boston so the trains show live predictions. Say so on screen if you speed up a wait.

## 00:00–00:13  The problem

One elevator is out at Park Street in Boston. If you use a wheelchair, that can send you past your stop and back again. An outage list tells you what’s broken. RightDoor tells you what it does to your trip.

## 00:13–00:26  Ask

I ask how to get from North Station to South Station. Two agents run in my browser, a guide and an accessibility advisor. No login and no key.

## 00:26–00:46  The surprise

The answer looks wrong at first. Ride the Orange Line past Downtown Crossing to Tufts Medical Center, then turn around and come back. Here’s why. MBTA records list no wheelchair transfer from this platform to the Red Line. Coming back puts me on the platform that has one.

## 00:46–00:57  The timing

Each change shows the minutes between trains and how long the wheelchair transfer needs. Every time is marked predicted or scheduled.

## 00:57–01:07  The evidence

Park Street would be the simple change. Here’s the live elevator alert that rules it out.

## 01:07–01:22  Ask permission

For a second check, my assistant can ask StepFree, a separate network I host on another site. My browser waits for my permission, and shares only the station name.

## 01:22–01:36  Open to other sites

It works the other way too. Any agentic website can call RightDoor for its own visitors, once they agree. The action is read-only and can’t see their page.

## 01:36–01:46  Close

RightDoor covers all one hundred twenty-four subway stations, and it’s open source. Try your own trip.

---

# RightDoor · Submission notes

## Video

Record the current site in a browser and narrate it with the script above. A voice-over tool is allowed. Keep it under two minutes, export at 1080p, publish it publicly on YouTube and paste its URL into Devpost. [RightDoor.srt](artifacts/RightDoor.srt) follows the planned timing. Adjust it to the final cut. The [rules](https://cognizant-agenticweb.devpost.com/rules) ask the entrant to explain the project.

**Suggested video title**

RightDoor | Why a wheelchair user rides past their stop

**Suggested YouTube description**

One elevator closure can send a wheelchair user past their stop and back. RightDoor finds the transfers that still work across all 124 MBTA subway stations and explains why. Alerts and train times were current at recording and can change.

Try it https://rightdoor.grimp.workers.dev/
Source https://github.com/miwas1/rightdoor
Handoff Kit https://rightdoor.grimp.workers.dev/kit.html

Data provided by MassDOT. RightDoor is independent. Confirm station conditions with the MBTA before travel.

## Testing instructions for judges

1. Open https://rightdoor.grimp.workers.dev/ in a fresh browser. No account or API key is required.
2. Under the planner, choose **North Station to South Station by wheelchair. Why that route?** Watch the access advisor work in the agent panel.
3. Compare the answer with the trip card, transfer times and station alerts above it. While Park Street is excluded, the card explains the turn at Tufts Medical Center. Conditions change. If the elevator has reopened, expect the simpler change at Park Street. Send another message while an answer is loading to steer it.
4. Expand **Check your destination with StepFree**, choose **Prepare destination check**, send the request and inspect the approval card. Allow it to read Airport records, or decline to keep the planner local to RightDoor.
5. Try https://rightdoor.grimp.workers.dev/?from=place-matt&to=place-wondl for a longer trip. Open https://rightdoor.grimp.workers.dev/kit.html to inspect the public API and Handoff Kit.

## Gallery captions

These captures show the earlier layout. Retake them with the new video, and lead with the North Station trip card that explains the detour.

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
