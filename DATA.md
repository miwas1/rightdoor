# Station status data

The live planner queries the [MBTA v3 API](https://www.mbta.com/developers/v3-api) for stops, elevator facilities, alerts and predictions including trip details. The directory in live/stations.js contains 20 MBTA station IDs and names. Matching requires a common trip and route, increasing stop order, future departure and later arrival. Times are shown in Boston local time. Transfers, fare comparisons and reservations are outside this feed. A train flag alone cannot establish a usable station path.

Each station query is supplemented with the systemwide USING_WHEELCHAIR feed. A false alertsComplete field means at least one source could not be verified. The Worker requests up to 15 seconds of prediction caching, 45 seconds for alerts and one hour for station directories, with a 30 second freshness tolerance. The browser removes results after 90 seconds or refreshes every minute if selected. Map links share station coordinates with Google only when opened.

## Attribution and earlier single-station adapter

MassDOT provides the [MBTA v3 alerts](https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR) under its [Developers License Agreement](https://cdn.mbta.com/sites/default/files/2023-08/mbta-massdot-develop-license-agreement.pdf). Sections 3–5 grant limited revocable reproduction and redistribution, require credit, and prohibit misrepresentation, ownership claims and logo use. The Apache license on our code excludes these data. RightDoor is independent, with no agency affiliation or warranty.

On December 30, 2026 the public response identified Framingham stop WML-0214, facility 51, Waverly Street to the pedestrian bridge. Only an ELEVATOR_CLOSURE matching both identifiers and an active period can indicate a reported outage. The mapped resource belongs to a separate station example. It has no effect on Alder Hall or freight. An absent alert never proves a usable path.

One on-demand request via the Worker, with up to 60 seconds of caching. No key, rider information or room code is sent. Observe HTTP 429 as unavailable. No source publication interval is assumed. Treat retrievals older than five minutes as stale and show the source update time separately. Old active alerts may remain effective for days. Recheck terms and mapping before adding facilities. The replay uses synthetic facts.

## Trip-level platform evidence

Each departure or arrival prediction references a stop ID. Match that exact ID to the included stop record in the same response and read platform_name. A missing name produces null. The trip headsign, line, elevator directory and direction never substitute for a platform. An elevator notice describes a station condition. RightDoor lacks an authoritative indoor pathway graph linking a specific rider to a required exit.

The public GET journey endpoint permits credential-free CORS reads. The Claude endpoint remains same-origin. StepFree accepts a station identifier and checks only the facility directory and alert feeds. It does not receive the original chat transcript or the Anthropic credential.
