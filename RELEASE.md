# Live transit release

The production coordinator is rightdoor.grimp.workers.dev. Deployment b139912272be45fd9a613a0932c3c929 is the worldwide outing planner with the way home check and recovery. It uses the Anthropic Messages API. Roll back to 129913db93c7441690b5d458388729cc, the planner before those two features, to 7b29ade9c9be4660a7d6838c2105e662, before the weekday list, or to ecd064b753f043779532125f8f21cd36, the earlier Boston planner. The earlier production version 43f8ead12bca4e909f4fc108effbbb90 required a visitor key. The transit preview and separate simulation Workers have no publisher credential.

Run node build-live.mjs and upload dist/live.mjs as a Worker module with compatibility date 2025-09-01. Preserve the encrypted ANTHROPIC_API_KEY binding on rightdoor. Retain all three ratelimit bindings with 60-second windows. VISITOR_LIMIT uses namespace 82736101 and 40 requests per IP. SITE_LIMIT uses namespace 82736102 and 120 requests total per Cloudflare location. TRIP_LIMIT uses namespace 82736103 and 40 trip searches per IP. These limits are approximate. Set a workspace spending limit with Anthropic for cost control. Requests require the same origin, a supported model, the transit tool and no client authorization. Errors are sanitized. The Worker rejects redirects and never sends the server key to the browser.

To deploy, run `node build-live.mjs` and then `npx wrangler deploy -c wrangler.live.json --keep-vars`. The config names all three rate limits. Wrangler keeps the existing ANTHROPIC_API_KEY secret. First confirm that `npx wrangler secret list --name rightdoor` shows it. An error that the Worker does not exist means Wrangler is signed in to the wrong account, and deploying would create a second Worker.

The outing planner adds the TRIP_LIMIT binding, 40 searches a minute per visitor. An outing takes about six to twelve model calls, so VISITOR_LIMIT is 40 a minute and SITE_LIMIT 120. Both were lower before and the change raises the most this site can spend. Set a spending limit with Anthropic.

Transitous is free for open-source, non-commercial use. It asks each app to send a contact in its User-Agent and to get in touch before exceeding about 720 trip searches a day. APP_CONTACT in wrangler.live.json holds the public site address, as the entrant approved. Only the route service receives it. Other sources get a generic name. TfL often answers 429 to Cloudflare apps without a key. The Worker retries and keeps a good answer for ten minutes. A free TfL key set with `npx wrangler secret put TFL_KEY -c wrangler.live.json` gives RightDoor its own allowance. The Worker logs the name and status of any source that fails, never the trip. Search results are cached for a minute, places for a day.

Run `node tests/hosted.cjs` for two paid outings with real Claude. It accepts another origin as its argument.

Other agentic sites call RightDoor through bridge/action-bridge.html. It shares four reads, find_place, plan_trip, check_return and read_journey, and any origin may frame it. After deploying, run the organizer's check_partner.mjs on https://rightdoor.grimp.workers.dev/rightdoor with `--origin https://example.org`. StepFree does not need a redeploy for this release.

Verify with npm test, tests/live.cjs, tests/return.cjs, tests/recover.cjs and tests/hosted.cjs. tests/return.cjs and tests/recover.cjs use a scripted model and fixed routes, so they cost nothing. The official checker makes its paid probe through the production Worker. No GitHub credential for Anthropic is necessary. Require PASS for P2 as well as the overall result.

StepFree runs as rightdoor-stepfree.grimp.workers.dev with deployment c9381569cd164142bc00bfef4a9c548b. Its named network is /stepfree. The same bundle uses the request origin to serve the peer manifest and action bridge. Preserve the production origin allowlist. Never copy the coordinator secret or bindings to the peer. Use the official check_partner.mjs with the coordinator origin after changes. Verify both decline and approval using tests/access.cjs. Browser consent precedes every first contact, with an optional always-allow choice.

Before judging, check available Anthropic credits and workspace spend limits. Keep the coordinator, separate facility network and Claude access funded through January 18, 2027 at 5 PM Pacific. A successful run verifies only the time of testing. Automated accessibility checks do not replace phone and screen reader testing.

The following notes cover the separate staging simulation and its release history. Keep that build off the production coordinator.

## Staging simulation

## Workflows

Open [Live negotiation](https://rightdoor-stage.grimp.workers.dev/network.html). Approve the named partner reads. The coordinator runs three published networks in the visitor's browser using the official runtime. Each action bridge identifies its provider, exchange endpoint, supported scenarios and round limit. The coordinator checks this against its approved destinations. Separate Worker endpoints generate deterministic terms from provider state. The second round requests alternate terms with a staff coverage flag. Neither private budget nor preferences leave the solver. No paid model is necessary. Optional conversational AI on the home page is separate.

Select an offer to approve temporary holds and confirmation. Pair the venue console using the code under Operations in a different browser. Take West offline. On focus, reconnect or the next 20-second poll, the planner offers a replacement. Approve Garden. The carrier and escort records stay in place. If no replacement is possible, the user can inspect the checks. Start a fresh room for a different trip. Closing the page stops monitoring.

For [freight](https://rightdoor-stage.grimp.workers.dev/network.html?freight) use the desk console instead. A 410 cm trailer needs Garden and an active forklift. On loss of equipment the second round offers a $2 backup. The only domain-specific feasibility policy is kit/freight.js. Both scenarios share validation, ranking, holds, approval and recovery. In [Handoff Kit](https://rightdoor-stage.grimp.workers.dev/kit.html), check and add the preapproved shuttle to see an extra $3 offer. For the separate station panel see [data terms](DATA.md).

## Deployment

Use Node 24, npm ci and node bundle.mjs. The upload is dist/edge.js as a Worker ES module with compatibility date 2025-09-01. The Node server and Dockerfile serve the original local simulation. Connected mode requires Workers. Deploying only dist/worker.mjs omits provider routes and cross-origin policies.

The coordinator is rightdoor on grimp.workers.dev. Staging is rightdoor-stage. Each provider rightdoor-{ride,venue,desk,shuttle} has a separate D1 database of the same name. Apply workers/001.sql once per DB. Bind it as DB and set ROLE to the suffix. Coordinators have neither binding. For other hostnames, update kit/providers.js, public/site-actions.js and browser tests. Ship providers first, then staging, then the coordinator. No schema changes to the baseline are required. Restore the earlier Worker version if a release fails. Keep D1 tables intact.

## Verification

Run npm test, node tests/paired.mjs, node tests/race.mjs and node tests/network.cjs. The last three use disposable live simulations. The browser test defaults to staging and accepts PUBLIC_ORIGIN and CHROME. It uses isolated contexts, Escape cancellation, receipt identity checks, mobile width assertions, axe scans and a fourth-provider registration. Use npm run browser for the original demo. The public workflow uses the unmodified upstream checker against the submission root. A release passes only when the intended deployment was served.

## Operational limits

All provider transactions are fictional. Pairing is by possession of a random room code. Treat it as private. It permits simulation edits, not access to a real organization. The same room code goes to each selected provider. Rooms expire for access 24 hours after the first provider write. Expired data may remain in D1 until maintenance. Browser records remain until site storage is cleared. Never supply personal details. Concurrency control uses conditional D1 writes. Provider confirmations are separate transactions. A network loss can leave partial results. Check consoles before trying again. Capacity is per room. No background service runs after closing the page.

The solver assumes tomorrow UTC and USD, ranks feasible options lexicographically with a 500-combination cap, and only considers published prices and terms. Privacy and accessibility testing with real users, screen-reader testing by a human and live external LLM testing remain outstanding. Automated checks alone cannot establish real-world safety or full accessibility.

## Release evidence, December 30

- Previous production version 5943f4ce-7529-41f9-8cc4-1d0e4ef610a7. It uses local state and ignores the new tables. Roll back the coordinator to that version if necessary.
- Staging deployment 58bdb5ea839e47a49932a3c026be9298. Provider deployments ride 62a65ed1b0b4427cadd5003db3faf523, venue ac66ae03d7224d3ca3acb17a7aa2c5de, desk da90d839bdbc4717878f618ae54ba244, shuttle 3e937c961d4a4e589bbb44d50a4614c3.
- All four provider networks passed the official check_partner.mjs with the public coordinator origin. The fourth network is /ride/ride on rightdoor-shuttle. The live feed returned a mapped disruption for WML-0214 facility 51. This result varies with alerts.
- Staging browser checks retained two of three original confirmation IDs in each recovery. Capacity race testing produced exactly one successful hold. See tests/network.cjs, tests/race.mjs and tests/paired.mjs for the reproducible scenarios.

## Previous production verification

Cloudflare deployment 4344f45db84e41abb87bdb0b70fc5d01 served [RightDoor](https://rightdoor.grimp.workers.dev/). The published network.js matched the checkout byte for byte. [Run 52752434488](https://github.com/miwas1/rightdoor/actions/runs/52752434488) tested commit 7aeb2fdb1f98ac788d6d88ee615ef96e76c0080b using [the organizer checker at 7d00d2b](https://github.com/cognizant-ai-labs/agentic-web/tree/7d00d2bb923befe3646601a513a8fcd0c816bb74/conformance). The [report](artifacts/stage1.txt) is the conformance section of the GitHub job log with timestamps removed.

The official verdict covers the submission root with scripted inference. Its partner check exercised the consent boundary. Separate connected browser tests exercised actual provider calls, approval, disruption recovery and registration of the fourth provider. Both scenarios preserved two original confirmations. The room isolation checks and concurrent capacity race passed. The screenshots show [arrival](artifacts/arrival.png) and [freight](artifacts/freight.png) with fictional data.

## Visual release

Production ab29fa8042554c469ac9ea7ddd090e3f and staging 84b19a7025374795ac184e3cb8a1ed3a use the illustrated planner from 5f8acf8. Provider deployments are ride b6f1a73f38a9416dac0b6c3f4d65aa19, venue aa329f6c7ec146b6b6faf99eb2b48c1b, desk 0731a1f43c844782b7d7a9aab5e3e11c and shuttle ae2522c1de7142c9a2199061f248a986. No data migrations. All five public stylesheets matched the checkout. The previous production coordinator is the rollback target.

Review the [planner](artifacts/planner.png), [arrival comparison](artifacts/arrival.png) and [freight comparison](artifacts/freight.png). The bundled DM Sans font uses the [SIL Open Font License](public/DM-Sans-License.txt).

[Production run 52799236733](https://github.com/miwas1/rightdoor/actions/runs/52799236733) passed the full [official Stage 1 check](artifacts/stage1.txt), 115 tests and both public browser suites on commit 49b1528. Each repair kept two confirmations. All four partner checks passed separately. The operator console requires a provider hostname to identify its role. Opening operator.html directly on localhost leaves the role heading empty.
