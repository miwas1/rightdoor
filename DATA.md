# Data sources

## Worldwide outings

[Transitous](https://transitous.org/api/) finds places and wheelchair trips from open timetables and OpenStreetMap paths. RightDoor searches with mapped changes first. Where few results exist, it adds a wider search and trips from the nearest rail station, and labels every unmapped stretch unconfirmed. The router reports a timetable with no wheelchair field as not accessible, so RightDoor calls that unconfirmed too. Attribution links appear on the page.

The way home is searched backwards from the time to be home, or from 3 am when none is given. It keeps trips that leave after the rider arrives. A trip with a reported problem counts as suitable only when nothing better was found. The last suitable trip is the last one the open timetable showed, not proof that it is the last that runs. If a search does not answer, the page says that trips may be missing.

Venue access comes from OpenStreetMap tags through the Overpass API. Volunteers maintain them, so a record can be missing or old. The page shows the date when one is recorded.

The router does not check whether a station is accessible. For MBTA stops RightDoor reads the official wheelchair_boarding record. A 2 blocks the trip. A missing record, and every stop outside the MBTA, is unconfirmed.

Lift reports cover six cities.

| City | Report | Station access record |
| --- | --- | --- |
| Boston | MBTA alerts, with dates | MBTA boarding record for each stop |
| New York subway | MTA elevator feed, with planned work | MTA Subway Stations list, by platform |
| Chicago ‘L’ | CTA alerts | CTA list of accessible stations |
| Philadelphia, L and B lines | SEPTA elevator feed, undated | SEPTA station pages |
| Vienna U-Bahn | Wiener Linien elevator feed | Wiener Linien states every station is step-free |
| London Underground and DLR | TfL lift disruptions, undated | None connected |

A quiet report counts as clear only where the station is recorded as step-free. Otherwise RightDoor says the feed does not show which stations have lifts. A repair estimate that has passed is ignored while the operator still lists the lift. New York reports for other lines are skipped, unless the lift is shared.

`workers/nyc-access.js` holds the MTA list published as data.ny.gov dataset 39hk-dx4f, pulled 2026-12-25 through [BetaNYC’s public copy](https://github.com/BetaNYC/mta-mcp/blob/main/data/station_ada.json). It was compared with the MTA elevator feed. They disagree on Woodhaven Blvd, which stays unconfirmed. `workers/cta-access.js` follows [the CTA page](https://www.transitchicago.com/accessibility/accessibleservices) read on 2026-12-31. For Philadelphia, SEPTA’s pages confirmed all 11 stations marked not accessible. The step-free names were checked on a sample. Refresh these lists when stations are rebuilt. The feeds need no key.

 London’s National Rail stations are outside that feed and stay unconfirmed. Elsewhere no lift source is connected. MBTA closures are compared with the time of the trip, including planned ones. TfL’s feed has no dates and lists current outages only, so a later London trip says to check again. To add an operator, extend `cities` in workers/cities.js.

# Boston station status data

The live planner queries the [MBTA v3 API](https://www.mbta.com/developers/v3-api) for stops, elevator facilities, alerts and predictions including trip details. All 124 parent stations on the Red, Blue, Orange, Mattapan and Green B/C/D/E patterns are included. Framingham remains a separate direct-service option. The Silver Line is bus rapid transit. The directory was checked against V3 stops for route types 0 and 1. Matching requires a common trip and route, increasing stop order, future departure and later arrival. Times are shown in Boston local time. V3 schedules cover a three-hour window with an early morning start during the overnight gap. The service day extends past midnight. The app labels timetable times and platforms separately and suppresses scheduled copies of trips seen in predictions, including cancellations. A missing prediction feed is flagged. Fare comparisons and reservations are outside this feed. A train flag alone cannot establish a usable station path.

## Transfer screening

Regenerate the directory and topology with `python3 scripts/subway.py MBTA_GTFS.zip` using the [official GTFS archive](https://cdn.mbta.com/MBTA_GTFS.zip). Recheck the station count and tests at each feed change. This release uses Winter 2027 version D through April 3, 2027. Transfer search stops after the feed end date until refreshed.

For non-direct pairs the planner considers up to three candidate sequences of up to three changes at shared stations. It checks each actual arrival and departure platform against directional MBTA transfers.txt rows with wheelchair_transfer equal to 1. The minimum is the greater of min_transfer_time and min_wheelchair_time plus suggested_buffer_time. Gaps over an hour are excluded. Connections require station boarding code 1, complete current alert coverage and no reported wheelchair disruption, elevator closure or blocking service alert there. This conservative station-wide rule can exclude a usable alternative. Alerts are current snapshots and cannot predict future outages. The train filter checks equipment, with endpoint access shown separately. This is a bounded search and cannot guarantee the fastest route or a usable exit.

Each station query is supplemented with the systemwide USING_WHEELCHAIR feed. A false alertsComplete field means at least one source could not be verified. The Worker requests up to 15 seconds of prediction caching, 120 seconds for schedules, 45 seconds for alerts and one hour for station directories, with a 30 second freshness tolerance. The browser removes results after 90 seconds or refreshes every minute if selected. Map links share station coordinates with Google only when opened.

## Attribution and earlier single-station adapter

MassDOT provides the [MBTA v3 alerts](https://api-v3.mbta.com/alerts?filter%5Bactivity%5D=USING_WHEELCHAIR) under its [Developers License Agreement](https://cdn.mbta.com/sites/default/files/2023-08/mbta-massdot-develop-license-agreement.pdf). Sections 3–5 grant limited revocable reproduction and redistribution, require credit, and prohibit misrepresentation, ownership claims and logo use. The Apache license on our code excludes these data. RightDoor is independent, with no agency affiliation or warranty.

On December 30, 2026 the public response identified Framingham stop WML-0214, facility 51, Waverly Street to the pedestrian bridge. Only an ELEVATOR_CLOSURE matching both identifiers and an active period can indicate a reported outage. The mapped resource belongs to a separate station example. It has no effect on Alder Hall or freight. An absent alert never proves a usable path.

One on-demand request via the Worker, with up to 60 seconds of caching. No key, rider information or room code is sent. Observe HTTP 429 as unavailable. No source publication interval is assumed. Treat retrievals older than five minutes as stale and show the source update time separately. Old active alerts may remain effective for days. Recheck terms and mapping before adding facilities. The replay uses synthetic facts.

## Trip-level platform evidence

Each departure or arrival prediction references a stop ID. Match that exact ID to the included stop record in the same response and read platform_name. A missing name produces null. The trip headsign, line, elevator directory and direction never substitute for a platform. An elevator notice describes a station condition. RightDoor lacks an authoritative indoor pathway graph linking a specific rider to a required exit.

The public GET journey endpoint permits credential-free CORS reads. The Claude endpoint remains same-origin. StepFree accepts a station identifier and checks only the facility directory and alert feeds. It does not receive the original chat transcript or the Anthropic credential.
