# RightDoor

**Elevator pitch**

Will I get there, and get home? RightDoor plans accessible outings by public transit, checks each step and finds another way when something is blocked.

## Inspiration

For someone who uses a wheelchair, a route is only the start. The venue may have a step. The change may have no lift. The way home may break after they arrive. Trip planners answer one piece at a time and rarely say what they don’t know.

I built this in Nigeria. Lagos, its largest city, has no open timetable for apps to use. That shaped the main rule here. When nobody has confirmed something, RightDoor says so.

## What it does

Ask for a whole outing in plain words, such as “Harvard Square to the aquarium by 2 pm tomorrow, and home by 6.” RightDoor finds the places, reads the venue’s access record, searches wheelchair trips in both directions and checks them. If a step is blocked, it searches again another way. The chosen trips appear on the page with times, distances outside vehicles and every check.

It works in any city whose timetables are in the open Transitous network. I tested trips in Boston, New York, Chicago, Philadelphia, London, Vienna, Paris, Nairobi and Tokyo. In Lagos it reports that no open data covers the trip.

Every check has one of four labels. Blocked is a reported problem. Warning needs judgement. Unconfirmed means nobody has said. No report means a source that covers the station lists nothing, which is not proof.

You can also fill in a trip by hand without AI, and ask the page to check your trips again every five minutes.

## Why this needs agents

The rider’s request has several parts, and the right next step depends on what each one finds. The guide decides which places to look up, how to split the outing and which trips to compare. When a trip is blocked, it passes the exact problem to an access advisor, which changes one thing at a time. It can avoid a station, use only buses and trams, or shift the time. A fixed form cannot do that.

The video shows a real example. In Chicago, the lift at Argyle station was out of service. The advisor tried to avoid the station and found no route. It then tried buses only and found one, and the guide explained why the train was set aside.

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

Testing with a real model caught a dangerous answer. The general router sent a wheelchair user to Boylston, a Boston station the MBTA lists as not accessible. RightDoor had only checked it for lift outages, found none and passed the trip. It now reads the official boarding record for every MBTA stop. New York, Chicago, Philadelphia and Vienna stations are checked against their operators’ access records too. Everything else is marked unconfirmed.

Silence was the hardest data to handle. Some timetables leave out wheelchair access, and the router reports that gap the same way it reports a refusal. London’s lift feed does not cover every National Rail station. I label both unconfirmed. “No lift outage” also means little at a station that has no lift, so it only counts as clear where the station is recorded as step-free.

An earlier version also explained a Boston detour with too much confidence. It looked only at transfers inside one station and missed a route through a concourse to the next. That taught me to state what the records show and stop there.

## Accomplishments

The same build plans trips in several countries and says plainly where it cannot. More than 160 unit tests cover time zones, planned closures, blocked transfers, failed feeds and missing coverage. The organizer’s Stage 1 checker passes on the live site with a real model.

## What’s next

I want wheelchair users to test it. Then I want to add indoor paths, lift reports for Germany, Britain’s railways and Paris, and transfers between neighbouring stations. I would also like to help publish an open timetable for Lagos.

## Tools for other builders

Any open agentic website can add RightDoor as a partner with two manifest entries. The [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) shows them. The bridge shares place search, trip planning with access checks and the detailed Boston subway journey. The [source code](https://github.com/miwas1/rightdoor) is available under Apache 2.0.

Route data from [Transitous and its sources](https://transitous.org/sources/). Places © OpenStreetMap contributors. Boston data provided by MassDOT. Powered by TfL Open Data. New York lift data obtained from the MTA. Data provided by CTA and SEPTA. Datenquelle: Wiener Linien, CC BY. RightDoor is independent. Confirm with the operator before traveling.

## Built with

JavaScript, Cognizant Agentic Web, Claude Sonnet 4.6, Anthropic Messages API, Cloudflare Workers, Transitous, OpenStreetMap, GTFS, MBTA V3 API, MTA, CTA, SEPTA, TfL and Wiener Linien feeds, Playwright, axe-core, GitHub Actions.

## Try it

- [Live website](https://rightdoor.grimp.workers.dev/)
- [Boston subway detail](https://rightdoor.grimp.workers.dev/boston.html)
- [Public repository](https://github.com/miwas1/rightdoor)

---

# RightDoor · Submission pack

Everything above this line is the project description for Devpost. Paste it from “Inspiration” down. The pitch goes in its own field.

**Deadline** January 11, 2027 at 8 AM Pacific, 4 PM UTC, 5 PM in Nigeria.

## Files

| File | Use |
| --- | --- |
| submission/RightDoor.mp4 | The video, 1:43, 1080p. Kept out of git because of its size |
| [submission/RightDoor.srt](submission/RightDoor.srt) | Captions for YouTube |
| [submission/thumbnail.png](submission/thumbnail.png) | YouTube and Devpost thumbnail |
| [submission/gallery](submission/gallery) | Seven screenshots, 1920 by 1280 |

## YouTube

Set visibility to **Public** and audience to **Not made for kids**. Upload the SRT as English captions.

**Title**

RightDoor | Will I get there, and get home?

**Description**

RightDoor plans accessible outings by public transit. Two AI agents check the venue, the route and the lifts, and find another way when a step is blocked.

Recorded on the live site on January 1, 2027. These are real runs. Waiting is shortened where the screen says so. Results change, so confirm with the operator before you travel. The narration uses an AI voice made with ElevenLabs.

Try it https://rightdoor.grimp.workers.dev/
Source https://github.com/miwas1/rightdoor
Handoff Kit https://rightdoor.grimp.workers.dev/kit.html

Made for the Open Agentic Web Challenge.

Route data from Transitous and its sources. Places © OpenStreetMap contributors. Boston data provided by MassDOT. Powered by TfL Open Data. New York lift data obtained from the MTA. Data provided by CTA and SEPTA. Datenquelle: Wiener Linien, CC BY. RightDoor is independent of every operator.

## Devpost form

| Field | Answer |
| --- | --- |
| Project name | RightDoor |
| Elevator pitch | The pitch at the top of this page |
| About the project | “Inspiration” to “Tools for other builders” |
| Built with | The “Built with” list |
| Try it out links | https://rightdoor.grimp.workers.dev/ and https://github.com/miwas1/rightdoor |
| Agent network file | https://rightdoor.grimp.workers.dev/rightdoor.network.json |
| Manifest | https://rightdoor.grimp.workers.dev/agent-manifest.json |
| Video | Your public YouTube link |
| Gallery | The seven screenshots with the captions below |
| Tools shared with the community | Handoff Kit, https://rightdoor.grimp.workers.dev/kit.html |

**If the form asks about Mozilla Otari.** RightDoor pays for its own Claude model and does not use Otari for that. A visitor may choose Otari with their own key. Answer that the project does not use Otari, unless you add credit and run a trip through it. One true problem to report: a valid key returned HTTP 402 with no credit, and the model list did not show which models were free to try.

## Testing instructions for judges

1. Open https://rightdoor.grimp.workers.dev/ in a fresh browser. No account or key is required.
2. Choose the first example, an outing in Boston with a trip home. Watch the agents work, then compare the answer with the trip cards. An outing takes about a minute.
3. Select Developer above the chat to see the agent graph and a log of each step.
4. Ask for a trip in your own city, with the date. If no open timetable covers it, RightDoor says so.
5. Open “Fill in one trip yourself, without AI” to use the same checks with no model.
6. Ask “Ask StepFree to check the elevators at Framingham.” Nothing is sent to that second site until you agree. I host StepFree as a separate network to show the exchange.
7. To use your own model, open AI model settings under the chat. Any OpenAI-compatible provider that supports tool calls should work.

## Gallery captions

1. Ask for a trip in plain words. No account or key.
2. The guide hands a blocked step to the access advisor.
3. The plan shows times, distance on the street and what nobody has confirmed.
4. The answer explains why the train was set aside.
5. MBTA records block a change that a route planner suggested.
6. New York’s planned lift closures are matched to the night of travel.
7. The browser asks before contacting another agentic site.

## Before you press submit

- Watch the whole video once with sound.
- Open the YouTube link in a private window to confirm that it is public.
- Set a spending limit with Anthropic and leave enough credit for judging, through January 18 at 5 PM Pacific.
- Keep both sites online until then.

# Narration

The voice is “Olu”, a Nigerian English voice in ElevenLabs. Times are where each scene starts.

| Start | Scene | Words |
| --- | --- | --- |
| 0:00 | The question | If you use a wheelchair, the question isn’t which train to take. It’s: will I get there, and get home? One broken lift can end the day. |
| 0:11 | Ask | This is RightDoor. I’ll ask for a trip in Chicago, in plain words. No login, and no key. |
| 0:19 | Two agents | Two agents run right here in my browser. The guide finds both places and searches for trips. But the lift at my station is out of service. So it hands that problem to a second agent, the access advisor. |
| 0:33 | Another way | The advisor tries avoiding that station, and finds nothing. It tries buses only, and finds a way. |
| 0:42 | The plan | I get the plan, the distance I’d travel on the street, and what nobody has confirmed. RightDoor never turns silence into a promise. |
| 0:52 | Boston | It also catches what route planners miss. In Boston, this quick trip needs a change that the transit agency doesn’t list for wheelchairs. So RightDoor blocks it, and says why. |
| 1:05 | New York | In New York, it already knows that this lift is due to close on the night I’d travel. |
| 1:12 | Coverage | Lift reports cover six cities so far. Trips work wherever timetables are open. Where they’re not, like Lagos, it says so. |
| 1:22 | Other sites | It can ask another agentic website for a second opinion, but only if I agree. And any site can add RightDoor the same way, with the Handoff Kit. |
| 1:33 | Close | I built this in Nigeria, for everyone who has to ask: will I get there, and back? It’s open source. Try your own trip. |
