# RightDoor

**Elevator pitch**

Will I get there, and get home? RightDoor plans accessible outings by public transit, checks each step and finds another way when something is blocked.

## Inspiration

For someone who uses a wheelchair, a route is only the start. The venue may have a step. The change may have no lift. The way home may break after they arrive. Trip planners answer one piece at a time and rarely say what they don’t know.

I live in Lagos, which has no open timetable for apps to use. That shaped the main rule here. When nobody has confirmed something, RightDoor says so.

## What it does

Ask for a whole outing in plain words, such as “Harvard Square to the aquarium by 2 pm tomorrow, and home by 6.” RightDoor finds the places, reads the venue’s access record, searches wheelchair trips in both directions and checks them. If a step is blocked, it searches again another way. The chosen trips appear on the page with times, distances outside vehicles and every check.

It works in any city whose timetables are in the open Transitous network. I tested London, Nairobi, New York, Paris, Tokyo and Boston. In Lagos it reports that no open data covers the trip.

Every check has one of four labels. Blocked is a reported problem. Warning needs judgement. Unconfirmed means nobody has said. No report means a source that covers the station lists nothing, which is not proof.

You can also fill in a trip by hand without AI, and ask the page to check your trips again every five minutes.

## Why this needs agents

The rider’s request has several parts, and the right next step depends on what each one finds. The guide decides which places to look up, how to split the outing and which trips to compare. When a trip is blocked, it passes the exact problem to an access advisor, which changes one thing at a time. It can avoid a station, use only buses and trams, or shift the time. A fixed form cannot do that.

The agents choose. Ordinary code finds routes and applies the checks, so a model never invents a train or decides that a lift works.

## How I built it

The Cognizant Agentic Web runtime runs both agents in the visitor’s browser. They call actions on the page to find places, plan trips and show the result. A Cloudflare Worker reads Transitous, OpenStreetMap, and lift reports from six cities’ transit operators.

A general router can be wrong about access. In Boston it proposed a change at Downtown Crossing between two platforms where MBTA records list no wheelchair transfer. RightDoor compares each Boston change with those records and marks it blocked. Lift reports are connected for Boston, New York, Chicago, Philadelphia, Vienna and London’s Underground and DLR. In New York it reads planned closures too, and knows when a station is step-free in one direction only. Elsewhere it says nobody has confirmed the lifts.

For a second opinion near Boston, the guide can ask StepFree, a separate network I host on another origin. Other agentic sites can call RightDoor through its action bridge. Each first contact needs the visitor’s approval.

## Security and privacy

- The Anthropic key stays encrypted on the Worker, with per-visitor and site-wide rate limits. A visitor’s own key goes straight from their browser to the provider they chose.
- The Worker rebuilds every hosted request. It accepts only the published agents, and each agent only gets its own tools and declared fields. A page visitor cannot turn it into a general chatbot.
- Tool results are treated as data. A filter removes any claim that an elevator is working before the answer appears, on RightDoor’s model and on a visitor’s own.
- Nothing contacts a partner site before the visitor agrees. StepFree receives a station name, never the conversation.
- The bridge shares public transit data and cannot see the calling page.

## Challenges I ran into

Testing with a real model caught a dangerous answer. The general router sent a wheelchair user to Boylston, a Boston station the MBTA lists as not accessible. RightDoor had only checked it for lift outages, found none and passed the trip. It now reads the official boarding record for every MBTA stop, and marks stops elsewhere unconfirmed.

Silence was the hardest data to handle. Some timetables leave out wheelchair access, and the router reports that gap the same way it reports a refusal. London’s lift feed does not cover every National Rail station. I label both unconfirmed.

An earlier version also explained a Boston detour with too much confidence. It looked only at transfers inside one station and missed a route through a concourse to the next. That taught me to state what the records show and stop there.

## Accomplishments

The same build plans trips in several countries and says plainly where it cannot. Unit tests cover time zones, blocked transfers, failed feeds and missing coverage. The organizer’s Stage 1 checker passes.

## What’s next

I want wheelchair users to test it. Then I want to add indoor paths, lift reports for Germany, Britain’s railways and Paris, and transfers between neighbouring stations. I would also like to help publish an open timetable for Lagos.

## Tools for other builders

Any open agentic website can add RightDoor as a partner with two manifest entries. The [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) shows them. The bridge shares place search, trip planning with access checks and the detailed Boston subway journey. The [source code](https://github.com/miwas1/rightdoor) is available under Apache 2.0.

Route data from [Transitous and its sources](https://transitous.org/sources/). Places © OpenStreetMap contributors. Boston data provided by MassDOT. Powered by TfL Open Data. New York lift data obtained from the MTA. Data provided by CTA and SEPTA. Datenquelle: Wiener Linien, CC BY. RightDoor is independent. Confirm with the operator before traveling.

## Built with

JavaScript, Cognizant Agentic Web, Claude Sonnet 4.6, Anthropic Messages API, Cloudflare Workers, Transitous, OpenStreetMap, MBTA V3 API, GTFS, TfL Unified API, Playwright, axe-core, GitHub Actions.

## Try it

- [Live website](https://rightdoor.grimp.workers.dev/)
- [Boston subway detail](https://rightdoor.grimp.workers.dev/boston.html)
- [Public repository](https://github.com/miwas1/rightdoor)

---

# Entrant narration

About 212 words over 1:46. The headings are cues only. Use this script after the outing planner is live and you have tried the same questions yourself. If a result differs, describe what the page shows.

**Before recording.** For the Downtown Crossing scene, ask for North Station to South Station in Boston and find the option marked Blocked. Say so on screen if you speed up a wait. To show the access advisor, pick a station with a lift out that day. On December 31 this worked: “I use a wheelchair. Argyle station to Clark/Lake in Chicago tomorrow, arriving by 2 pm.” Check the CTA report first, because the lift may be repaired.

## 00:00–00:12  The question

If you use a wheelchair, the question isn’t which train to take. It’s whether you’ll get there, and get home. One broken lift can end the day.

## 00:12–00:24  Ask

I ask RightDoor for a whole outing, there and back, in plain words. It works in cities around the world that publish open timetables. No login and no key.

## 00:24–00:42  Watch it work

Two agents run in my browser. The guide finds the places, reads the venue’s access record and compares trips. When a step is blocked, it hands the problem to an access advisor, which looks for another way.

## 00:42–00:58  Why checking matters

Here’s why that matters. In Boston, a worldwide route planner suggests a quick change at Downtown Crossing. The transit agency’s own records list no wheelchair transfer between those platforms. RightDoor marks it blocked.

## 00:58–01:12  The plan

Each trip shows its times, the distance outside vehicles and every check. Unconfirmed means nobody has confirmed it. RightDoor never turns silence into a promise.

## 01:12–01:22  Another city

Same question, another city. Here’s Nairobi, with what the timetable confirms and what it doesn’t.

## 01:22–01:34  Open to other sites

Other agentic websites can call RightDoor for their own visitors, once they agree. The shared actions only read public data.

## 01:34–01:46  Close

I built this from Lagos, where no open timetable exists yet. When one is published, RightDoor can use it. It’s open source. Try your own trip.

---

# RightDoor · Submission notes

## Video

Record the current site in a browser and narrate it with the script above. A voice-over tool is allowed. Keep it under two minutes, export at 1080p, publish it publicly on YouTube and paste its URL into Devpost. [RightDoor.srt](artifacts/RightDoor.srt) follows the planned timing. Adjust it to the final cut. The [rules](https://cognizant-agenticweb.devpost.com/rules) ask the entrant to explain the project.

**Suggested video title**

RightDoor | Will I get there, and get home?

**Suggested YouTube description**

RightDoor plans accessible outings by public transit. It checks the venue, the route and the lifts, and finds another way when a step is blocked. Results were current at recording and can change.

Try it https://rightdoor.grimp.workers.dev/
Source https://github.com/miwas1/rightdoor
Handoff Kit https://rightdoor.grimp.workers.dev/kit.html

Route data from Transitous and its sources. Places © OpenStreetMap contributors. Boston data provided by MassDOT. Powered by TfL Open Data. New York lift data obtained from the MTA. Data provided by CTA and SEPTA. Datenquelle: Wiener Linien, CC BY.

## Testing instructions for judges

1. Open https://rightdoor.grimp.workers.dev/ in a fresh browser. No account or key is required.
2. Choose the first example, an outing in Boston with a trip home. Watch the agents work, then compare the answer with the trip cards.
3. Ask for a trip in your own city. If no open timetable covers it, RightDoor says so.
4. Ask for North Station to South Station in Boston. Look for a change marked Blocked by MBTA records.
5. Open “Fill in one trip yourself, without AI” to use the same checks with no model.
6. To use your own model, open AI model settings under the chat. Any OpenAI-compatible provider that supports tool calls should work.

## Gallery captions

Take new captures from the outing planner. The files in artifacts show the earlier Boston-only version.

1. Ask for a whole outing, or fill in one trip by hand.
2. Each trip shows times, distance outside vehicles and every check.
3. MBTA records block a change that a general route planner suggested.
4. The access advisor looks for another way.
5. The same planner in another city, with unconfirmed parts labelled.
6. The browser asks before contacting another site.

Submit before January 11, 2027 at 8 AM Pacific, 5 PM Lagos. Keep both sites and Claude funding available through January 18 at 5 PM Pacific.
