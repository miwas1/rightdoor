# RightDoor progress and session handoff

**2026-12-30 UTC · upgrades branch · V2**

**Resume at V2.** Staging regression and two-context network suite passed. Versions in RELEASE.md. See PLAN.md. Keep the MVP available until release.

## Last known state

- [Public repository](https://github.com/miwas1/rightdoor) on main. Planning commit b6eb5e4. Read the latest history for the tracker commit.
- [Live planner](https://rightdoor.grimp.workers.dev/) and [playground](https://rightdoor.grimp.workers.dev/kit.html). Cloudflare Worker rightdoor. No infrastructure changes in the planning session.
- [Baseline source and tests](https://github.com/miwas1/rightdoor/commit/c65bc8a116ce817300813c41f0aad915e054de5b) and [public Stage 1 PASS](https://github.com/miwas1/rightdoor/actions/runs/52747497396). 89 automated tests passed, including 5 Worker tests. The live browser suite passed using scripted inference. External Otari inference remains unverified.
- Known limits include same-origin partners, browser-local state, manual recheck, first compatible match and synthetic facts. No real reservations. No blocker for K1.
- GitHub Actions currently checks committed code with npm test and the **already deployed** site with the official checker and browser suite. A green run alone cannot prove a new commit is deployed.

## Checkpoints

Use Ready, Waiting, Active, Blocked, Built and Verified. Waiting means dependencies are open. Built means merged code with deployment or proof outstanding. Verified requires the acceptance evidence in [the plan](PLAN.md). Replace the final column with a commit and test or deployment link as work lands.

| ID | Upgrade and deliverable | Needs | State | Evidence or next proof |
| --- | --- | --- | --- | --- |
| K1 | 6 · Versioned contracts | — | Built | Versioned messages and expiry fixtures in kit/contracts.js |
| S1 | 2 · Feasible plans | K1 | Built | Hard constraints and boundary tests in kit/planner.js |
| S2 | 2 · Ranked alternatives | S1 | Built | Stable ranking, preference and search limit tests |
| P1 | 4 · Separate partner stores | K1 | Built | Four D1 rooms tested via tests/paired.mjs and three staging partner checks passed |
| P2 | 4 · Holds and confirmation | P1 | Built | Hold, release, replay, expiry and capacity tested in tests/lifecycle.test.js |
| N1 | 1 · Counteroffers | S1, P1 | Built | Two round offer negotiation and private budget test in tests/negotiate.test.js |
| N2 | 1 · Approved agreement | N1, P2, S2 | Built | Live capacity race passed and approval flow with reconciliation tests |
| R1 | 3 · Dependency tracking | N2 | Built | Revision monitoring on focus, reconnect and twenty second polls |
| R2 | 3 · Replanning | R1 | Built | Repaired render declaration and added syntax checks before checkpoint pushes |
| D1 | 5 · Authorized source | — | Built | Qualified MassDOT alerts for Framingham elevator 51 in DATA.md |
| D2 | 5 · Live adapter | D1, R1 | Built | Station adapter, source credit and mapping tests. Fixed partner JSON array parsing |
| K2 | 6 · SDK and onboarding | N2 | Built | SDK 1.1 clean tarball install, shuttle wizard and fourth provider test |
| F1 | 7 · Freight rules | S2, N2 | Built | Freight policy rejects low dock and prices alternate lift in shared solver |
| F2 | 7 · Freight workflow | F1, R2 | Built | Freight scenario wired to shared agreement flow at /network.html?freight |
| V1 | Release · Staging | R2, D2, K2, F2 | Built | Staging regression and two-context network suite passed. Versions in RELEASE.md |
| V2 | Release · Public | V1 | Active | Deployment ID, public PASS and submission assets |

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
| 2026-12-30 | upgrades · R2 | Repaired render declaration and added syntax checks before checkpoint pushes · npm test passed | D1 |
| 2026-12-30 | upgrades · D1 | Qualified MassDOT alerts for Framingham elevator 51 in DATA.md · npm test passed | D2 |
| 2026-12-30 | upgrades · D2 | Station adapter, source credit and mapping tests. Fixed partner JSON array parsing · npm test passed | K2 |
| 2026-12-30 | upgrades · K2 | SDK 1.1 clean tarball install, shuttle wizard and fourth provider test · npm test passed | F1 |
| 2026-12-30 | upgrades · F1 | Freight policy rejects low dock and prices alternate lift in shared solver · npm test passed | F2 |
| 2026-12-30 | upgrades · F2 | Freight scenario wired to shared agreement flow at /network.html?freight · npm test passed | V1 |
| 2026-12-30 | upgrades · V1 | Staging regression and two-context network suite passed. Versions in RELEASE.md · npm test passed | V2 |
