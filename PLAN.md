# RightDoor implementation plan

[Progress and session handoff](PROGRESS.md) · [Current demo](https://rightdoor.grimp.workers.dev/) · [Organizer specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)

## The outcome to demonstrate

A rider wants a step-free arrival and an escort by 7:10 PM. The ride arrives at 7:05, five minutes after the accessible entrance closes. The venue offers to extend access if staff can cover it. The carrier offers an earlier ride for $8. The browser compares both against a private $10 cap. The rider approves a plan. An elevator then fails. The system finds a different entrance, keeps every unaffected commitment and explains what needs fresh approval.

This is a proposed test scenario with fictional providers. Today the planner picks the first compatible entrance, reads same-origin partner records and saves one local receipt. Keep that no-key demonstration available throughout development. Show the active mode and the source and age of each fact. Never present a simulation as a reservation or a guarantee of access.

## Delivery order

The numbers refer to the seven requested upgrades. The dates are planning targets in UTC, subject to the release checks below. Each checkpoint has a matching row in [the tracker](PROGRESS.md).

| Target | Checkpoints | Working outcome |
| --- | --- | --- |
| Dec 30–31 | K1 → S1 → S2 | Versioned inputs, ranked alternatives and reasons |
| Jan 1–3 | P1 → P2, N1 | Independently hosted offers, holds and counteroffers |
| Jan 4–5 | N2 → R1 → R2 | Approved multi-party plan and recovery after disruption |
| Jan 6–7 | D1 → D2, K2 | One verified live source and an independently integrated provider |
| Jan 8 | F1 → F2 | Freight demo using the same engine |
| Jan 9–10 | V1 → V2 | Public verification, recording and submission package |

Target submission on January 10, ahead of the [January 11, 2027 16:00 UTC deadline](https://cognizant-agenticweb.devpost.com/rules). If time slips, prioritize the complete arrival scenario, then the external provider, data and freight examples. Keep unfinished capabilities out of the video. Retain the working release during judging through at least January 18 at 5 PM Pacific.

## 6. Handoff Kit and developer adoption

**K1 · Contracts first.** Keep the current kit/index.js assess export and kit/schema.json working. Add versioned schemas and browser-compatible validation in kit/ for offers, counteroffers, holds, commitments and disruption events. Define a shared envelope with schema version, message ID, correlation ID, issuer, resource ID, revision, issue time and expiry. Use UTC instants, explicit venue time zone, integer cents with currency and explicit units. Provide valid and invalid JSON fixtures and round-trip tests. Reject malformed or expired input. Preserve unknowns for missing physical evidence.

**K2 · Integration proof.** Extend public/kit.html and public/play.js with a manifest validator, a provider setup wizard and a downloadable example. Support adding a new approved origin through configuration. Show identity, capabilities and requested fields before contact. Require explicit operator authorization for new write destinations. Package the SDK with documentation, license, sample site and contract tests. Install the npm pack tarball into an empty example and register a fourth provider without changing planner code. Verify the new provider offers a viable alternative. Record setup time and any manual steps.

## 2. Constraint solving

**S1 · Feasibility.** Build a pure planner in kit/ using the K1 fixtures. Join offers by physical transfer point and overlapping time window. Check step-free continuity, loading, dimensions, arrival deadline, staffing and private budget. Exclude unavailable, stale and unknown mandatory facts from confirmed plans. Return per-rule evidence and explain why a plan failed. Test exact boundaries, time zones, missing data, conflicting units and impossible trips.

**S2 · Ranking.** Rank feasible combinations by cost, time margin, distance, transfers and documented reliability when available. Keep hard requirements separate from preferences. Show the trade-offs and stable tie-break order in public/app.js. Compare small cases against exhaustive enumeration, shuffle inputs and test that changing preferences never relaxes a hard constraint. Bound the search and disclose truncation.

## 4. Independent partner systems

**P1 · Read path.** Extract reusable routes from server.js and build-worker.js before splitting deployments. Give venue, ride and assistance separate staging Workers, origins, manifests, action bridges and D1 databases with migrations. Preserve the original public paths during rollout. Use authenticated operator controls, scoped demo sessions and explicit pairing for a second device. Keep unrelated visitors isolated. Configure CORS, frame policies and peer consent for intended callers. Test with two browser contexts and the official partner checker on each origin.

**P2 · Writes.** Each provider owns availability and exposes offer, hold, status, confirm and release operations. Enforce scoped authorization, expiry, revision checks, idempotency and atomic capacity updates at the provider. Keep identifiers opaque. Test two users racing for the final slot, duplicate confirmation, an expired hold, unauthorized access and lost responses. A timeout after a write means unknown until status reconciliation. Never blindly replay the write.

## 1. Multi-agent negotiation

**N1 · Offers.** Extend the published networks and site actions in server.js and public/site-actions.js. Use the browser runtime for delegation. Partners independently decide whether to offer, counter or decline based on their own rules. Ask for an entrance extension and an earlier ride in the reference scenario. Limit negotiation to three rounds with a deadline. Keep the budget, diagnosis, provider keys and unrelated conversation out of partner requests and traces. Test both deterministic no-key execution and a configurable tool-capable model when available.

**N2 · Approval.** Feed validated offers to S2. Display participants, round history, exact changes, costs, hold deadlines and rejected options. Obtain consent before external contact and explicit approval for consequential writes, including holds. Revalidate revisions before confirmation. Persist individual receipts. If a provider fails, show the partial result, release eligible unused holds and reconcile uncertain outcomes. Test denial, stale approval and inability to agree.

## 3. Recovery after a disruption

**R1 · Detection.** Store dependencies from each commitment to its resource and revision. While the page is open, subscribe or poll with consent. Recheck on reconnect and tab resume. Deduplicate events and ignore older revisions. Mark an affected plan stale immediately. Test elevator closure, staff loss, missed events and an unrelated change. Make no background monitoring promise after tab closure.

**R2 · Repair.** Lock unaffected commitments, negotiate replacements for affected ones and present a before-and-after view. Keep the old booking until replacement is confirmed where possible. Explain any unavoidable cancellation risk before approval. Test denial, no alternative, two simultaneous changes and failure halfway through repair. Verify unaffected receipt IDs remain unchanged.

## 5. Real-world operational information

**D1 · Source qualification.** Start with one elevator-status source and one mapped station pathway. Verify license, attribution, redistribution, update cadence, coverage and access terms before ingestion. Record the source URL, retrieval time, observation time, resource mapping and freshness threshold. Use clearly labelled fixtures where access or reuse is unavailable.

**D2 · Adapter.** Normalize events into K1, cache within source limits and isolate provider credentials in Worker secrets. Show live, stale, unavailable and replay states. Test missing timestamps, outage recovery, feed failure and an unmapped lift. A real station outage must only affect a verified mapped path. Never infer conditions at fictional Alder Hall from an unrelated live feed.

## 7. Freight demonstration

**F1 · Domain adapter.** Model a carrier, dock and equipment provider using the same contracts, planner, consent and commitment lifecycle. Add freight-specific predicates for trailer height, loading slot and lift equipment. Keep rider-specific rules outside shared orchestration.

**F2 · Demonstration.** Add a separate freight route with fictional data. Show a dock rejecting an oversized vehicle, an alternate dock negotiation and recovery after equipment loss. Run both domain suites together. Document which modules were reused and which rules changed.

## Release checks

**V1 · Verification.** Test each candidate on staging before promoting it. Run unit, Worker, browser, accessibility and partner tests. Exercise keyboard navigation, screen reader announcements, mobile layouts, two-device isolation and partial failures. Verify no private fields leave the browser in the scripted scenarios. Record outcomes and known limits. Save the prior Worker version and migration compatibility notes. Roll back application changes on regression without discarding partner records.

**V2 · Public evidence.** Deploy the tested release separately from Git push. Verify the served revision. Run the unmodified [organizer checker](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) on the exact public submission URL. Keep the report, upstream revision and workflow link. Update README.md and SUBMISSION.md with measured results and limitations. Capture screenshots and prepare a sub-two-minute browser recording narrated by the entrant. Keep final submission and public posting decisions with the entrant.
