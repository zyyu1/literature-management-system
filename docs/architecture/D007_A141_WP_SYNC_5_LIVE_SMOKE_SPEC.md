# D007-A141 — WP-SYNC-5 first live smoke run: spec and offline G1 dispatch (DEC-80)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@1e9eaf1`. Decided by the user's clickable choice. The sync stack SYNC-1..4 is complete on loopback (A140). This is the first step towards running it against the real test Nutstore account.

## DEC-80 = A — write the smoke-run spec
Spec: [WP-SYNC-5/DESIGN](../handoffs/WP-SYNC-5/DESIGN.md). It adds a new package `packages/wp-sync-5-live-smoke/` and a WSL run script.

- **Live gate.** These checks happen before any socket:
  - an approval id bound to the exact sha7;
  - a clean tree;
  - the fixed Nutstore origin;
  - a fresh vault id;
  - credentials taken only from the environment.
- **Scenario.** Two simulated devices over WP-SYNC-4 HTTP. They exercise create, propagation with byte identity, a concurrent conflict, a resolve and convergence.
- **Limits and records.** Hard budget: ≤ 400 requests, ≤ 10 min, ≤ 256 KiB. The trace is secret-free. Verdicts: GO / PARTIAL / INCONCLUSIVE / NO-GO.
- **Run script.** A one-run marker, hidden prompts, `unset` on exit and a leak scan.

**Who does what now.** Execution builds and tests only offline, in WSL inside `run-offline.sh`, against the loopback fake. **Neither Execution nor QA ever makes a live request.**

**Later.** After G4, Design issues the ACCESS-03 packet. The user decides by a separate DEC, then performs the single live run.

**User preparation (can be done anytime before the run):**
- U-S1: create the top-level folder `LMS` in the **test** account;
- U-S2: exclude it from desktop sync;
- U-S3: create a new app password right before the run and revoke it right after.

**Boundaries:**
- no live request until the ACCESS DEC;
- no real data;
- zero changes to existing packages;
- the PR is not merged before the verdict;
- G6/G7 NOT_AUTHORIZED;
- A70/A71 suspended; PR #2/#4 untouched; PR #9 stays open.
