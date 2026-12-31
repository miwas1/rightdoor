# RightDoor · Can I get out at my stop?

[Try RightDoor](https://rightdoor.grimp.workers.dev/) · [Source code](https://github.com/miwas1/rightdoor) · [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html)

## Devpost description

A wheelchair user traveling from Harvard to Kendall/MIT sees a notice that elevator 777 is down. Does that mean they can’t get out at their stop? A station-wide alert alone can’t answer that question.

RightDoor matches live MBTA predictions for the same train at both ends of the journey. It checks stop order, boarding accessibility and the platform attached to each prediction. Separately, it combines station advisories with wheelchair-accessibility alerts. When the agency doesn’t identify a platform, RightDoor leaves it unverified.

Ask the guide a question in plain English. It can delegate to an accessibility advisor that updates the trip planner in your browser. You can also ask StepFree, a separately hosted RightDoor network, to check a station’s elevators. The browser shows the destination and request for approval before contacting that site. Decline and the planner still works.

The planner covers all 124 MBTA subway stations. For connections it checks the actual platform pair against MBTA wheelchair transfer times and buffers, and excludes interchanges with incomplete alerts or elevator closures. Each leg distinguishes timetable times from live predictions. It offers optional refresh, links to official service information and a map handoff. The open-source Handoff Kit lets other sites read the public journey API. No sign-in or visitor API key is required.

Data provided by MassDOT. RightDoor is independent. It cannot guarantee a step-free route or reserve transport. Verify conditions with the MBTA before travel.

## Judge walkthrough

1. Open the [public planner](https://rightdoor.grimp.workers.dev/) in a fresh browser. No setup is needed.
2. Choose **Ask Claude**. Ask “From Harvard to Kendall/MIT, which platform will I arrive on? Do I need elevator 777?”
3. Follow **View the selected trip**. Compare the updated stations, prediction times and station alerts. If trains are outside the prediction window, expect an unverified platform. Try Harvard to Airport for a connection. Check each change, the available minutes and any excluded transfer stations.
4. Expand **Check your destination with StepFree**. Choose **Prepare destination check**, then send the prepared question. Inspect the requested station and host before choosing **Allow** or **Decline**. Both are valid paths.
5. Open [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) for the public JSON endpoint, schema and code.

## Entrant narration for the browser recording

**Opening.** “I built RightDoor to answer a question that a station accessibility symbol can’t answer. If an elevator is down, can I still get out at my stop?”

**Ask the guide.** “I’m going from Harvard to Kendall/MIT. I want to know where I’ll arrive and whether I need elevator 777. The guide delegates that question to an accessibility advisor running in the browser.”

**Inspect the evidence.** “Watch the planner change to match my question. RightDoor checks both ends of the same train trip. If a departure is scheduled, I can see that it’s a timetable time. It shows the elevator warning separately.”

**Review the handoff.** “Now I can ask StepFree, a second network I host on another site. Before the browser contacts it, I see the request and choose whether to share the station. If I approve, the browser loads that network and reads its live elevator report.”

**Close.** “The result helps me decide what I still need to confirm. Other developers can reuse this work through the open-source Handoff Kit.”

## Entrant checklist

Record your own explanation over the matching browser footage. Review the final cut, keep it under two minutes, and publish it publicly on YouTube. Add the video URL, production link, repository and screenshots to Devpost. Submit before January 11, 2027 at 8 AM Pacific, 5 PM Lagos. Keep both sites and Anthropic funding available through January 18 at 5 PM Pacific. [Official rules](https://cognizant-agenticweb.devpost.com/rules)
