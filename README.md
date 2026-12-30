# RightDoor

[Resume development and track progress](PROGRESS.md) · [Seven-upgrade implementation plan](PLAN.md)

[Live planner](https://rightdoor.grimp.workers.dev/) · [Kit playground](https://rightdoor.grimp.workers.dev/kit.html) · [Public checks](https://github.com/miwas1/rightdoor/actions)

[Live negotiation](https://rightdoor.grimp.workers.dev/network.html) · [Freight](https://rightdoor.grimp.workers.dev/network.html?freight) · [Deployment, tests and limits](RELEASE.md)

Try the connected simulation to negotiate terms across independently deployed Workers, approve reservations and recover from a disruption. The original browser-local planner remains at the root. Both modes use fictional services.

## Release build

Run npm ci and node bundle.mjs. Upload dist/edge.js using the bindings in RELEASE.md. Keep the previous version available for rollback.

## Run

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

## Public test results

[Release checks](https://github.com/miwas1/rightdoor/actions/runs/52752434488) passed 115 automated tests and the [official Stage 1 check](artifacts/stage1.txt). Both [arrival](artifacts/arrival.png) and [freight](artifacts/freight.png) recovery retained two original reservations in the simulation. See [release evidence](RELEASE.md) for the tested revision and remaining limitations.
