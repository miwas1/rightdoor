# RightDoor progress and session handoff

**2026-12-31 UTC · Subway network and accessible transfers**

The public site uses the live transit build. All seven earlier simulation upgrades remain in the separate staging project. Use node build-live.mjs for production. Never deploy the simulator bundle to the production coordinator. Claude is funded by RightDoor. Read RELEASE.md before deploying to retain the encrypted secret and rate limits. Final submission and entrant video remain open.

## Active work · Disruption recovery

Branch recovery, built on return-check. Neither is pushed or deployed. live/recover.js holds the rules. live/outing.js holds the panel, the choice of a trip and the replay. /api/trip and /api/return now list every departure they checked, so a recheck can tell a trip that has gone from one that ranks lower. A rider must choose one trip each way before RightDoor watches it. A trip that has started is not rechecked.

Verified on a local copy of the Worker: 184 unit tests, tests/live.cjs, tests/return.cjs and tests/recover.cjs. A replayed fault at State station found real alternatives both ways on live Boston data, within 14:00 and 18:00. **Real Claude has not run on this build.** If both directions break, each is replaced separately and no alternative may overlap the other.

Next action: the same approval as below. Deploying recovery also ships return-check.

## Earlier on this branch · Will I get home?

Branch return-check, built and not deployed. Production still runs 129913db. /api/return and the check_return action work back from the time to be home. live/home.js holds the rules. live/outing-data.js reads the deadline from the rider's own words and corrects a trip home planned as leaving at that time. The planner also dropped the latest departures when given a deadline, because the router lists early trips first. That is fixed for all arrive-by trips.

Verified on a local copy of the Worker: 176 unit tests, tests/live.cjs on live London, Nairobi and Boston data, tests/return.cjs with a scripted model that makes the “leave at 6” mistake, and the organizer's partner check. The organizer's site check had no failures, but P2 needs the production key. **Real Claude has not run on this build.** On a slow connection start a local server with `node --network-family-autoselection-attempt-timeout=3000`, or route searches fail.

Next action: with the entrant's approval, deploy with the steps in RELEASE.md, run tests/live.cjs, tests/return.cjs, tests/hosted.cjs and the official checker on production, then merge. Merge after deploying, because main's workflow tests the deployed site.

## Last known state

- **Deployed and merged** · [all checks passed](https://github.com/miwas1/rightdoor/actions/runs/52979747582) · worldwide outing planner · version 129913db-93c7-4416-90b5-d458388729cc. The linked run tested fb9a98a3-effe-4f8f-87cf-20aae5b0e189, an earlier build of this release. Production passed the organizer checker including P2, the browser suite, both partner checks and StepFree decline and allow. 162 unit tests passed. Real Claude outings passed on production and on a preview of this exact build. Preview URLs are off. Roll back to 7b29ade9-c9be-4660-a7d6-838c2105e662 or, for the old Boston planner, ecd064b7-53f0-4377-9532-125f8f21cd36. Next action: entrant sets an Anthropic spending limit, watches the video, uploads it to YouTube and submits on Devpost.
- Submission pack is ready. SUBMISSION.md holds the Devpost text, YouTube text and checklist. submission/ holds the video, captions, thumbnail and seven screenshots. The video is 1:43 and uses real runs from 2027-01-01 with an ElevenLabs voice. The MP4 is not in git.
- Weekdays fixed. find_place returns 14 dated weekdays and trips name their day. Real Claude chose the right date in six of six requests on production. CI run 53093520046 failed once in the public browser check. The same check then passed six of six times against the same deployment, and the cause was not seen because the log needs a GitHub sign-in. In one of nine round trips Claude treated “home by 6” as leaving at 6.
- Lift reports now cover Boston, New York, Chicago, Philadelphia, Vienna and London. The four new feeds need no key and answered 16 of 16 requests from the production Worker. Real Claude planned a trip in each new city. In Chicago it saw the Argyle outage, asked the access advisor and chose buses. Station access lists were read on 2026-12-31 and need refreshing when stations are rebuilt. See DATA.md. Germany, Network Rail and Paris need an account.
- Lift closures are matched to the time of travel. TfL lists current outages only, so later London trips say so. TfL refused about seven in eight requests from the Worker. With retries, eight of ten London searches got lift reports, and the others say none are connected. Next: the entrant registers a free TfL key and sets TFL_KEY. Trips more than six hours from the requested time are dropped, because the router returned the previous night's Tube trains where its timetable ends.
- Known gap in Boston · scripts/subway.py keeps only transfers inside one station. The Winter Street concourse route to Park Street elevator 808 is missing. Import transfers between stations from MBTA_GTFS.zip to fix it.

- Previous release · [all checks passed](https://github.com/miwas1/rightdoor/actions/runs/52941415101) · version ecd064b7-53f0-4377-9532-125f8f21cd36. Detour reasons, mid-answer messages, a public read-only bridge, the ask box and the elevator guard on visitor-key answers. Production passed the organizer checker including P2, the browser suite, both partner checks, a second-origin call and real Claude answers. Roll back to e970197a-053c-4ad3-9725-bd8968996f5f. No real model has run through the visitor-key path because the Otari account has no credit. Next action: record the new narration while Park Street elevator 979 is out, retake the gallery, publish on YouTube and submit on Devpost.

- Subway release covers all 124 MBTA subway stations and retains Framingham direct service. See DATA.md for GTFS renewal and transfer screening. [Release checks](https://github.com/miwas1/rightdoor/actions/workflows/check.yml?query=branch%3Amain). The new walkthrough covers Harvard to Airport and Mattapan to Wonderland. See SUBMISSION.md for Devpost copy, narration and gallery captions. Record the entrant voice track before uploading.

- [Production verification](https://github.com/miwas1/rightdoor/actions/runs/52918176292) passed 129 tests, real inference, the two-agent public network and the separate StepFree check. Deployment ae34d0f2aa754ddb9d9809140d85168f. See [current report](artifacts/stage1.txt) and [narration and submission](SUBMISSION.md). Next steps are entrant narration, public YouTube upload, Devpost submission and keeping access funded through judging.

## Earlier deployments

- [Hosted Claude verification](https://github.com/miwas1/rightdoor/actions/runs/52806343118) · 125 tests, production browser checks and [official Stage 1 including P2](artifacts/stage1.txt) passed. Production version 2f440f00-91bf-4d87-bc42-f8719701a4b2. The key is encrypted on the production Worker. Earlier keyless reports are historical.

- [Live transit production check](https://github.com/miwas1/rightdoor/actions/runs/52802294647) passed Stage 1 with the paid probe skipped. Follow-up deployment 43f8ead12bca4e909f4fc108effbbb90 corrected the Framingham facilities ID and chat panel sizing. Check GitHub Actions for the latest public run. The following visual and simulation notes are historical.

- [Visual release 49b1528](https://github.com/miwas1/rightdoor/commit/49b1528) · [Stage 1 and full production run](https://github.com/miwas1/rightdoor/actions/runs/52799236733) · [Current report](artifacts/stage1.txt). Deployment ab29fa8042554c469ac9ea7ddd090e3f.

- [Public repository](https://github.com/miwas1/rightdoor) on main. Planning commit b6eb5e4. Read the latest history for the tracker commit.
- [Pre-redesign implementation](https://github.com/miwas1/rightdoor/commit/7aeb2fd) · [Stage 1 and live browser checks](https://github.com/miwas1/rightdoor/actions/runs/52752434488). 115 tests. See RELEASE.md for versions, rollback and limits.
- The local simulation remains available. Connected mode uses separate D1 stores and scripted, two-round negotiation. No real bookings. Human accessibility review and external model testing remain outstanding.
- GitHub Actions currently checks committed code with npm test and the **already deployed** site with the official checker and browser suite. A green run alone cannot prove a new commit is deployed.

## Checkpoints

Use Ready, Waiting, Active, Blocked, Built and Verified. Waiting means dependencies are open. Built means merged code with deployment or proof outstanding. Verified requires the acceptance evidence in [the plan](PLAN.md). Replace the final column with a commit and test or deployment link as work lands.

| ID | Upgrade and deliverable | Needs | State | Evidence or next proof |
| --- | --- | --- | --- | --- |
| K1 | 6 · Versioned contracts | — | Verified | [999f2fe](https://github.com/miwas1/rightdoor/commit/999f2fe) · Versioned messages and expiry fixtures in kit/contracts.js |
| S1 | 2 · Feasible plans | K1 | Verified | [636faf5](https://github.com/miwas1/rightdoor/commit/636faf5) · Hard constraints and boundary tests in kit/planner.js |
| S2 | 2 · Ranked alternatives | S1 | Verified | [93f2d74](https://github.com/miwas1/rightdoor/commit/93f2d74) · Stable ranking, preference and search limit tests |
| P1 | 4 · Separate partner stores | K1 | Verified | [1b7ddfa](https://github.com/miwas1/rightdoor/commit/1b7ddfa) · Four D1 rooms tested via tests/paired.mjs and three staging partner checks passed |
| P2 | 4 · Holds and confirmation | P1 | Verified | [7b2b367](https://github.com/miwas1/rightdoor/commit/7b2b367) · Hold, release, replay, expiry and capacity tested in tests/lifecycle.test.js |
| N1 | 1 · Counteroffers | S1, P1 | Verified | [2f7342a](https://github.com/miwas1/rightdoor/commit/2f7342a) · Two round offer negotiation and private budget test in tests/negotiate.test.js |
| N2 | 1 · Approved agreement | N1, P2, S2 | Verified | [a5b560f](https://github.com/miwas1/rightdoor/commit/a5b560f) · Live capacity race passed and approval flow with reconciliation tests |
| R1 | 3 · Dependency tracking | N2 | Verified | [a8ac6f2](https://github.com/miwas1/rightdoor/commit/a8ac6f2) · Revision monitoring on focus, reconnect and twenty second polls |
| R2 | 3 · Replanning | R1 | Verified | [bb35723](https://github.com/miwas1/rightdoor/commit/bb35723) · Two original receipts retained in both recovery scenarios |
| D1 | 5 · Authorized source | — | Verified | [17bfdfb](https://github.com/miwas1/rightdoor/commit/17bfdfb) · Qualified MassDOT alerts for Framingham elevator 51 in DATA.md |
| D2 | 5 · Live adapter | D1, R1 | Verified | [d78cb42](https://github.com/miwas1/rightdoor/commit/d78cb42) · Station adapter, source credit and mapping tests. Fixed partner JSON array parsing |
| K2 | 6 · SDK and onboarding | N2 | Verified | [ee5abbe](https://github.com/miwas1/rightdoor/commit/ee5abbe) · SDK 1.1 clean tarball install, shuttle wizard and fourth provider test |
| F1 | 7 · Freight rules | S2, N2 | Verified | [73b2b1f](https://github.com/miwas1/rightdoor/commit/73b2b1f) · Freight policy rejects low dock and prices alternate lift in shared solver |
| F2 | 7 · Freight workflow | F1, R2 | Verified | [0bc58ca](https://github.com/miwas1/rightdoor/commit/0bc58ca) · Freight scenario wired to shared agreement flow at /network.html?freight |
| V1 | Release · Staging | R2, D2, K2, F2 | Automated checks passed | [7aeb2fd](https://github.com/miwas1/rightdoor/commit/7aeb2fd) · Staging regression and two-context network suite passed. Versions in RELEASE.md |
| V2 | Release · Public | V1 | Deployment verified | [Public workflow](https://github.com/miwas1/rightdoor/actions/runs/52752434488), screenshots in artifacts, entrant recording pending |

## Resume in a fresh session

1. If needed, clone https://github.com/miwas1/rightdoor.git. From the repository root run the checks below. Inspect any local changes and remote branches before pulling. Preserve unfinished work.
2. Read this file, the current checkpoint in PLAN.md and the latest commit diff. If they disagree, reconcile the tracker with code and test evidence before continuing. Prefer an Active checkpoint over Ready. Start K1 when neither code nor tracker indicates later work.
3. Use Node 24. Run npm ci on a clean checkout and npm test. For browser work run npm start in a second terminal and use the exact localhost origin from README.md. Set CHROME to the Chrome binary if needed.

```sh
git fetch origin
git status -sb
git branch -avv
git log -5 --oneline --decorate
git diff --stat
gh run list --limit 3
```

## Save progress while working

- Mark a checkpoint Active when starting. After each testable change, commit code and this tracker together. Push to GitHub and verify the remote SHA. Keep incomplete or failing work on a named feature branch and record its name in the handoff. Never push secrets, raw personal data or unredacted credentials.
- Update the top resume paragraph and the affected rows before switching tasks or ending the session. Record the latest verified code commit, changed paths, commands, outcome, unresolved issue, branch and one concrete next action. Use a follow-up documentation commit for links known only after the push.
- Record deployed Worker IDs separately. For a new public release, rerun the RightDoor checks workflow on the deployed version and inspect the official-stage1 artifact or job log for Result: PASS. Check the live URL, not just the workflow status.
- If interrupted mid-task, compare the latest branch with origin/main, run the smallest relevant test and resume from the first missing acceptance check. Do not repeat writes whose outcome is unknown.

## Session log

| Date UTC | Branch / checkpoint | Outcome | Next action |
| --- | --- | --- | --- |
| 2026-12-30 | main · baseline c65bc8a | Public MVP passed official Stage 1 and live journey tests | Preserve baseline |
| 2026-12-30 | main · plan b6eb5e4 | Seven upgrades mapped to 14 implementation checkpoints and two release checks | K1 ride offer fixtures |
| 2026-12-30 | upgrades · K1 | Versioned messages and expiry fixtures in kit/contracts.js · npm test passed | S1 |
| 2026-12-30 | upgrades · S1 | Hard constraints and boundary tests in kit/planner.js · npm test passed | S2 |
| 2026-12-30 | upgrades · S2 | Stable ranking, preference and search limit tests · npm test passed | P1 |
| 2026-12-30 | upgrades · P1 | Four D1 rooms tested via tests/paired.mjs and three staging partner checks passed · npm test passed | P2 |
| 2026-12-30 | upgrades · P2 | Hold, release, replay, expiry and capacity tested in tests/lifecycle.test.js · npm test passed | N1 |
| 2026-12-30 | upgrades · N1 | Two round offer negotiation and private budget test in tests/negotiate.test.js · npm test passed | N2 |
| 2026-12-30 | upgrades · N2 | Live capacity race passed and approval flow with reconciliation tests · npm test passed | R1 |
| 2026-12-30 | upgrades · R1 | Revision monitoring on focus, reconnect and twenty second polls · npm test passed | R2 |
| 2026-12-30 | upgrades · R2 | Filtered repairs preserve unaffected receipts and release old records after confirmation · npm test passed | D1 |
| 2026-12-30 | upgrades · R2 | Two original receipts retained in both recovery scenarios · npm test passed | D1 |
| 2026-12-30 | upgrades · D1 | Qualified MassDOT alerts for Framingham elevator 51 in DATA.md · npm test passed | D2 |
| 2026-12-30 | upgrades · D2 | Station adapter, source credit and mapping tests. Fixed partner JSON array parsing · npm test passed | K2 |
| 2026-12-30 | upgrades · K2 | SDK 1.1 clean tarball install, shuttle wizard and fourth provider test · npm test passed | F1 |
| 2026-12-30 | upgrades · F1 | Freight policy rejects low dock and prices alternate lift in shared solver · npm test passed | F2 |
| 2026-12-30 | upgrades · F2 | Freight scenario wired to shared agreement flow at /network.html?freight · npm test passed | V1 |
| 2026-12-30 | upgrades · V1 | Staging regression and two-context network suite passed. Versions in RELEASE.md · npm test passed | V2 |
| 2026-12-30 | main · V2 | Production 4344f45db84e41abb87bdb0b70fc5d01 · live tests and official Stage 1 passed | Entrant recording and Devpost |
| 2026-12-30 | visual-release · UI | Illustrated planner, shared navigation, arrival and freight comparisons, ranked cards and provider consoles. 115 tests and local browser passed. Staging 84b19a7025374795ac184e3cb8a1ed3a assets matched. | Verify connected flows and publish |
| 2026-12-30 | visual-release · production | All six deployments in RELEASE.md. Staging passed both browser suites. Production files matched and both scenarios rendered ranked results. | Verify main Actions run |
| 2026-12-30 | main · visual release verified | [Run 52799236733](https://github.com/miwas1/rightdoor/actions/runs/52799236733) passed Stage 1, 115 tests, both recovery scenarios, fourth provider, race and isolation. All four check_partner runs passed separately. | Entrant recording and Devpost |
| 2026-12-30 | live-transit · preview | Separate public build with direct Claude BYOK, 20 MBTA stations, prediction matching and alert feeds. 120 tests passed. No operator credentials or hosted Claude key supplied. | Verify preview and Stage 1 |
| 2026-12-30 | live-transit · production | 121 tests passed. Matched deployed live files and verified Framingham elevator 50 and 51 disruptions, Park Street train predictions and six elevator locations. Deployment 0d830a7c6b1346568ba6b62bbff17cbd. | Main workflow verification |
| 2026-12-30 | main · transit follow-up | [Initial live pass](https://github.com/miwas1/rightdoor/actions/runs/52802294647). Verified both elevators in the parent station directory, keyboard chat and panel sizing. 122 tests passed. | Verify paid Claude inference when authorized credentials are available |
| 2026-12-30 | hosted-claude · production | Converted the Worker binding to encrypted secret_text in place. Rate limits active. Local two-step browser adapter passed, 125 tests passed. First live request returned 502. | Diagnose provider response and verify P2 |
| 2026-12-30 | hosted-claude · 2f440f0091bf4d87bc42f8719701a4b2 | Manual redirect handling fixed upstream fetch. Both anonymous smoke test requests returned 200 and Claude described the live elevator outages. | Verify official P2 and overall PASS |
| 2026-12-30 | hosted-claude · verified | [Official PASS](https://github.com/miwas1/rightdoor/actions/runs/52806343118) including P2 and P3. The main workflow now requires an explicit model pass. | Entrant review and recording |
| 2026-12-30 | access-review | Deployed e9a30d1c47674f4fbf156497ae2c749a and separate StepFree network e43c32564814462d890e87c5cf51b7b8. Official peer checker passed. MBTA Harvard → Kendall/MIT stop 70071 verified as Ashmont/Braintree. | Verify approval, chat and official public run |
| 2026-12-31 | access-review · live | 129 tests passed. Verified StepFree with check_partner.mjs. A real browser read journey data cross-origin. Production ae34d0f2aa754ddb9d9809140d85168f guards elevator status claims and normalizes agent arguments. | Verify full Stage 1 with production and record evidence |
| 2026-12-31 | access-review · verified | [Run 52918176292](https://github.com/miwas1/rightdoor/actions/runs/52918176292) passed 129 tests and full Stage 1 with real Claude, two agents and StepFree. Captured five live screenshots and silent walkthrough. | Entrant narration, YouTube and Devpost |
| 2026-12-31 | subway · topology | Imported MBTA winter GTFS and cross-checked 124 parent stations against V3. Found structural paths for 15,252 ordered pairs. Four routing tests passed. | Integrate live journeys and transfer screening |
| 2026-12-31 | subway · deployed | 134 local tests passed. Preview verified direct, branch, two- and three-transfer journeys. Coordinator ae469d65e51b4219a0e1c11367a19088 and StepFree 5ba4c57b468c479ba2564bef3a195305 deployed. | Check live Claude, production browsers and full Stage 1 |
| 2026-12-31 | subway · platform evidence | [Stage 1 and partner checks](https://github.com/miwas1/rightdoor/actions/runs/52925724081) passed. Restricted chat platform evidence to predictions after Claude overstated timetable certainty. Coordinator e5e5340a1efc4840b86c373ca29b5440 and StepFree c9381569cd164142bc00bfef4a9c548b. 134 local tests passed. | Verify release workflow and refresh submission recording |
| 2026-12-31 | main · subway release | [Production checker](https://github.com/miwas1/rightdoor/actions/runs/52926013960) passed P2 and StepFree. Fixed a separate advisor token limit by providing the leading connection and allowing longer answers. Verified 4 Claude HTTP 200s and both changes against the live planner. Coordinator e970197a053c4ad39725bd8968996f5f. | See latest main run for final results. Refresh recording before submission. |
| 2026-12-31 | main · competition materials | Captured 9 production screens and 8 successful Sonnet responses. Checked the Park Street and Haymarket exclusions, transfer margins and StepFree consent. Updated Devpost copy, timed narration and captions. | Record entrant voice, publish narrated video on YouTube, complete Devpost |
| 2026-12-31 | judge-fixes · local | North Station to South Station now explains riding past Downtown Crossing. Local Worker passed 138 tests, scripted Stage 1 and a second-origin call to RightDoor. The Otari key authenticated but returned HTTP 402 with no credit, so no real model ran on this build. | Deploy from the owning Cloudflare account, verify with real Claude, merge |
| 2026-12-31 | main · detour release | Deployed ecd064b753f043779532125f8f21cd36 from the owning account. Claude explained the Tufts turn correctly, unprompted and on follow-up. A mid-answer message returned five HTTP 200s. The first partner check, seconds after the deploy, failed. Five later runs passed. Preview URLs are off. | Record, retake gallery, submit |
| 2026-12-31 | outing-agent · local | Tested live routes in Boston, London, Nairobi, New York, Paris and Tokyo. Lagos correctly reports no open data. MBTA records block a Downtown Crossing change that the worldwide router proposed. | Real Claude test, deploy, merge |
| 2026-12-31 | outing-agent · preview | Real Claude exposed a trip to Boylston, which is not accessible. Added MBTA boarding records, several departures per route, the least street travel option, landmark over street matching and stricter wording. The access advisor ran in real use when no option met the rider's limit. | Approval to go live |
| 2026-12-31 | main · outing release | Deployed 7c9fe5485a074848beef3dce47245984, then fb9a98a3effe4f8f87cf20aae5b0e189. On the first, Claude skipped StepFree in two of four direct requests and once said Framingham was not covered. The tool now states its coverage. Ten of ten preview requests and the production consent check then reached StepFree. | Entrant video, gallery and Devpost submission |
| 2027-01-01 | return-check · local | “Will I get home?” built with a deterministic deadline, a panel, a form field and a shared bridge action. Found and fixed missing late departures. 176 unit tests and both browser suites passed locally. | Approval to deploy, then real Claude checks |
| 2027-01-01 | recovery · local | Disruption recovery with a before and after table, kept legs, rider approval, agent proposals and a labelled replay. 184 unit tests and three browser suites passed locally. | Approval to deploy, then real Claude checks |
