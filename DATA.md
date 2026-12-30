# Station status data

MassDOT provides the [MBTA v3 alerts](https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR) under its [Developers License Agreement](https://cdn.mbta.com/sites/default/files/2023-08/mbta-massdot-develop-license-agreement.pdf). Sections 3–5 grant limited revocable reproduction and redistribution, require credit, and prohibit misrepresentation, ownership claims and logo use. The Apache license on our code excludes these data. RightDoor is independent, with no agency affiliation or warranty.

On December 30, 2026 the public response identified Framingham stop WML-0214, facility 51, Waverly Street to the pedestrian bridge. Only an ELEVATOR_CLOSURE matching both identifiers and an active period can indicate a reported outage. The mapped resource belongs to a separate station example. It has no effect on Alder Hall or freight. An absent alert never proves a usable path.

One on-demand request via the Worker, with up to 60 seconds of caching. No key, rider information or room code is sent. Observe HTTP 429 as unavailable. No source publication interval is assumed. Treat retrievals older than five minutes as stale and show the source update time separately. Old active alerts may remain effective for days. Recheck terms and mapping before adding facilities. The replay uses synthetic facts.
