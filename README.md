# RightDoor

[Resume development and track progress](PROGRESS.md) · [Seven-upgrade implementation plan](PLAN.md)

[Live planner](https://rightdoor.grimp.workers.dev/) · [Handoff Kit](https://rightdoor.grimp.workers.dev/kit.html) · [Public checks](https://github.com/miwas1/rightdoor/actions)

Choose any of the 124 MBTA subway stations. RightDoor compares direct trains and connections with up to three wheelchair-screened changes, shows wheelchair boarding information and checks both service alerts and accessibility disruptions. Use the automatic refresh option to follow changes while the tab is visible. The app never books a journey or guarantees an accessible path.

## Live service

Run `npm ci`, `npm test` and `node build-live.mjs` with Node 24. Upload `dist/live.mjs` as the coordinator Worker. This standalone entry point excludes the simulation, its model endpoint and its test providers. The browser calls the same-origin journey API. See [data coverage](DATA.md) and [deployment](RELEASE.md).

The assistant uses the organizer runtime and Claude Sonnet 4.6 through a publisher-funded Worker. Visitors can ask questions immediately. RightDoor sends the conversation and public station facts to Anthropic. Avoid personal details. The planner also works independently of AI. Run `PUBLIC_ORIGIN=https://rightdoor.grimp.workers.dev node tests/live.cjs` for the production browser checks. Run `node tests/hosted.cjs` for an explicit paid four-request accessibility smoke test. See RELEASE.md for Worker secrets and rate limits.

## Accessibility and consent

Ask about a trip from Harvard to Kendall/MIT. The guide delegates accessibility questions to access_advisor, which reads the journey and updates the planner. The arrival platform comes from the exact stop record for each leg. Scheduled times and platforms are labeled separately from predictions. Try [Harvard to Airport](https://rightdoor.grimp.workers.dev/?from=place-harsq&to=place-aport) or [Mattapan to Wonderland](https://rightdoor.grimp.workers.dev/?from=place-matt&to=place-wondl). If no trip matches, the planner leaves the platform unverified. An alert cannot determine a required exit.

Try [North Station to South Station](https://rightdoor.grimp.workers.dev/?from=place-north&to=place-sstat). When a trip rides past a station and comes back, RightDoor explains why from MBTA transfer records. Other agentic sites can call the RightDoor network after their visitor approves. See the Handoff Kit page for the two manifest entries.

For a second-origin check, expand **Check your destination with StepFree** in chat. Send the prepared request and review the station before allowing contact. StepFree is a separate RightDoor network hosted on Cloudflare. The public journey API supports cross-origin reads without credentials. See [the live walkthrough](SUBMISSION.md).

Run `node tests/access.cjs --journey` and `node tests/access.cjs` separately for the real Claude delegation and consent scenarios. Both consume publisher credits. The regular browser suite also verifies a credential-free cross-origin read, skip link, labeled input, live region and automated accessibility scans.

## Separate staging simulation

[Negotiation](https://rightdoor-stage.grimp.workers.dev/network.html) · [Freight](https://rightdoor-stage.grimp.workers.dev/network.html?freight) · [Handoff Kit lab](https://rightdoor-stage.grimp.workers.dev/kit.html)

The seven-upgrade prototype uses fictional providers. Build with node bundle.mjs and upload dist/edge.js only to staging and provider Workers with the bindings in RELEASE.md.

## Local simulation

Run `npm start` and open http://localhost:8080/ using that exact hostname. For another hostname set PUBLIC_ORIGIN to the canonical origin without a path. Never put keys in that value. Use a clean browser profile with local storage enabled. Partner pages must share one origin and browser profile. Switch profiles to simulate a second visitor.

1. Choose Check my journey and allow the three operating-data reads. Inspect Main's failed loading-zone check. Approve West.
2. Open Alder Hall from Partner sites and switch off the West elevator. Save and return to the original tab. Recheck to see Garden.
3. Disable the Welcome Desk escort. Recheck to see no verified match. Reset demo restores all defaults and clears the plan.
4. Open /kit.html to exercise the library. Ask agent reads the active site's facts. In model settings select a trusted OpenAI-compatible CORS-enabled provider and its tool-capable model for conversational AI. The planner always uses the scripted router for reproducibility.

## Standalone hosting for the local simulation

Deploy the Dockerfile on a Node/container host with TLS at the edge, public port mapped to 8080, NODE_ENV=production and PUBLIC_ORIGIN=https://your-host.example. Redirect aliases to the canonical hostname. Preserve CORS and same-origin bridge framing. Avoid authentication, redirects to a login page, stale caches or browser challenges. Set edge rate limits on /model/chat/completions. A static file host alone cannot serve the manifests and scripted endpoint.

```sh
docker build -t rightdoor .
docker run --rm -p 8080:8080 -e PUBLIC_ORIGIN=https://your-host.example rightdoor
```

## Verification

Install development dependencies with npm ci. Run npm test. With the website running, set CHROME to the Chrome executable and run npm run browser. Screenshots go to artifacts. The browser suite uses a clean profile and fictional data. Clone https://github.com/cognizant-ai-labs/agentic-web as ../agentic-web or set AGENTIC_WEB_DIR to that checkout. Run npm run conformance with a sandbox-capable Chrome. Set PUBLIC_ORIGIN for the public rerun. Check the exit status and individual reports. Local file checks alone cannot yield a Stage 1 pass. The included GitHub Actions workflow runs once pushed to a GitHub repo with Actions enabled. No credentials required for scripted testing.

## Local simulation boundaries

Fictional sites with separate manifests, networks and operating records under /venue/, /ride/ and /desk/. The shared approved plan is a single browser-local record, not a remote transaction. All same-origin scripts share a trust boundary. Do not enter real personal data. Chat sends messages and tool results to the active provider. The scripted endpoint processes requests in memory. Site state and receipts can be cleared with Reset demo. Use runtime settings to clear any saved provider profile. Foreign sites can read public artifacts but the action bridge only permits this origin. This demo checks selected constraints only. It cannot certify accessibility, reserve a vehicle or dispatch staff. Real deployment for transit operations would require authenticated partner APIs, verified data, freshness guarantees, reliable transactional writes, user research and a privacy review.

See SUBMISSION.md and NOTICE. Apache-2.0.

## Production verification

The organizer’s checker identifies two agents and one partner network. See the [partner report](artifacts/stepfree.txt), [planner](artifacts/live-planner.png), [Claude response](artifacts/live-chat.png), [updated trip](artifacts/live-journey.png), [transfer timing](artifacts/live-transfers.png), [outage evidence](artifacts/live-outage.png), [permission prompt](artifacts/live-approval.png), [StepFree report](artifacts/live-peer.png), [Mattapan to Wonderland](artifacts/live-connections.png) and [Handoff Kit](artifacts/live-kit.png).


The [production transit run](https://github.com/miwas1/rightdoor/actions/runs/52918176292) passed [Stage 1](artifacts/stage1.txt) with a real model request and 129 tests. Both [arrival](artifacts/arrival.png) and [freight](artifacts/freight.png) recovery retained two original reservations in the simulation. See [release evidence](RELEASE.md) for the tested revision and remaining limitations.
