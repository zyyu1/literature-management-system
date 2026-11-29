# P0-STORE — Execution QA handoff (Phase 1 + R2 + R3 + R4 + R4.1 + R5 + R6 offline evidence recorded)

**Status: R6 evidence recorded for candidate commit `c58533b8fff2faf3bdfad523f64a9a4ba1c256e2` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch. Earlier Phase-1/R2/R3/R4/R4.1/R5 evidence is retained below as history.** Sanitized: no credentials, real e-mail addresses, account data or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 0. Authoritative documents are not present in Base

`docs/handoffs/P0-STORE/DESIGN.md`, `QA_INSTRUCTION.md`, `R2_VERDICT_FIX.md`, `R3_LIVE_READINESS.md`, `R4_AUTH_IDENTITY.md`, `R5_PRECONDITION_STOP.md`, `R6_UPDATE_CAS_PROBE.md` and the rulings (`A100…`, `A101…`, `A102…`, `A103…`, `A106…`, `A110…`) were added later on `main`; they are **not** in Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`. QA/Design read them from `main`, read-only. This candidate adds only `packages/p0store-nutstore-probe/**` and this `QA_HANDOFF.md`.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `663556bc68dc0472f2f392f09ca4bee7c668d2f5` |
| Branch | `exec/P0STORE-nutstore-probe-r1` (PR #9) |
| R6 evidence commit | `c58533b8fff2faf3bdfad523f64a9a4ba1c256e2` (single parent = `67a3ee7…`) |
| Commits above Base | 13 at evidence (… `67a3ee7`, `fa3c335`, `b2b0082`, `6c59f35`, `16f0cb0`, `a168ee9`, `6a59ce9`, `ba43519`, `b6fec8e`, `4032187`, `88e1bd7`, `9e772e6` plus R6 `c58533b`) |
| Base tree → HEAD tree | 275 → 310 paths; 94 pinned protected Base blobs unchanged |
| Additions | 35 whitelisted paths |
| Runtime | Node `v22.23.5` x64 (`node.exe` SHA-256 `247e9693…bdf38a`), non-elevated |
| Authority | A110 + `R6_UPDATE_CAS_PROBE.md` incl. §2 amendment 1 (DEC-53=A), Management seq70 |

## 2. R6 offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-29T12:12:31Z`; last probe after every group at `12:30:18Z` (local 13:12:31–13:30:18); user reconnected afterwards (script does not touch the network).
- Probe `EGRESS_PROBE=PASS` **16/16** — one guard+probe pair before and after each of the 8 groups (full suite; WP-01..WP-04; P1-18; audit; mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables in child envs.
- No live request, real host contact, real credential or real e-mail was used.

## 3. R6 observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| Full suite | `node --test` (cwd `packages/p0store-nutstore-probe`) | **PASS 106/106**, `# pass 106 / # fail 0 / cancelled 0 / skipped 0 / todo 0`, 124 662 ms (P1-13 included and green) |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| P1-18 full | `node --test --test-concurrency=1 test/p1-18-update-cas.test.mjs` | **PASS 7/7** (W-01…W-07) |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK … commits=13 basePaths=275 approvedAdditions=35 protectedPaths=94 headPaths=310 worktreePaths=310` |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=32/32` (M29–M32 killed by W-05/W-04/W-01/W-01) |

**W-01 (Nutstore-like stub, R6 plan):** verdict **PARTIAL**, reaches L12, reasons include `CREATE_EXCLUSIVITY_WAIVED@L2` and `VALIDATOR_FROM_READ`; observed request counts **normal = 86 (≤88), cleanup = 6 (≤12)**; no NO-GO, no budget STOP.
**W-02** NO-GO `NO_GO_STALE_WRITE_ACCEPTED@L5`; **W-03** NO-GO `NO_GO_STALE_DELETE_ACCEPTED@L7`; **W-04** INCONCLUSIVE with no guessed `If-Match`; **W-05** old live plan still NO-GO `CREATE_OVERWRITE@L2`; **W-06** waiver keys rejected in local/mock, one-key or wrong-value cases; **W-07** PUT ETag suppresses read-after-write and `VALIDATOR_FROM_READ`.

## 4. R6 delta and byte proof

- `67a3ee7..c58533b`: **10 files, +724/−14** — `src/runner.mjs`, `src/oracle.mjs`, `src/plan.mjs`, `src/verdict.mjs` (only the two `ANOMALY_REASON` map lines), new `plans/live-nutstore-plan-r6.json`, new `test/p1-18-update-cas.test.mjs`, `scripts/mutation-check.mjs`, `scripts/verify-candidate-scope.mjs`, `README.md`, and the single-line `test/p1-12-live-inert.test.mjs` map addition.
- `src/verdict.mjs` diff vs `67a3ee7` is exactly:
  `+ [ANOMALIES.CREATE_EXCLUSIVITY_WAIVED]: 'CREATE_EXCLUSIVITY_WAIVED',`
  `+ [ANOMALIES.VALIDATOR_FROM_READ]: 'VALIDATOR_FROM_READ',`
- R6 plan vs live plan differs only in `planId` and the two keys (`createExclusivity:"waived"`, `validatorSource:"read-after-write"`).
- Everything else is byte-identical to `67a3ee7` (`git diff --quiet` excluding the 10 allowed paths exits 0); `support/*`, gate/secret/trace, both existing plans and all other tests unchanged.
- A103 carry-forward rule was available but not needed this round: all groups were directly green.

## 5. LIM-P0-S2 (still applies)

The frozen A62 egress guard's PowerShell inventory query is timing-sensitive under concurrency on the A59 host. Upstream suites are run directly with `--test-concurrency=1`; if the host is slow, the A103 carry-forward rule (byte-identity + carry-forward) applies. Targeted G3 must apply the same rule.

## 6. Historical evidence (retained)

- Phase 1 `9e772e6`: suite 50/50; audit 28/303/94; mutation 13/13.
- R2 `4032187`: suite 65/65; audit 29/304/94; mutation 16/16.
- R3 `ba43519`: suite 85/85; audit 31/306/94; mutation 22/22.
- R4 `16f0cb0`: suite 93/93; audit 32/307/94; mutation 25/25.
- R4.1 `6c59f35`: suite 94/94; audit 32/307/94; mutation 26/26.
- R5 `fa3c335`: suite 99/99; audit 33/308/94; mutation 28/28.

## 7. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written R6 matrix (W-01…W-07 equivalents) with QA-instrumented counts/zero-cleanup proof | `NOT_RUN` (QA-owned) |
| QA precondition / auth-identity / live-gating matrices and canary proof | `NOT_RUN` (QA-owned) |
| Count-neutral audit negative | `NOT_RUN` (QA-owned) |
| QA byte proof vs `67a3ee7` incl. `verdict.mjs` map-only | `NOT_RUN` (QA-owned) |
| Committed 32 mutants + ≥3 QA mutants on the R6 rules | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 8. NOT_RUN / limitations

- R6 only: no live request, no real Nutstore/WebDAV host, no account, no credential, no real e-mail, no real data. R6's best outcome is PARTIAL (create exclusivity waived by design); never GO.
- **No live run is authorized now**: any further real run needs G4 + new runbook + new user DEC, approval id and app password.
- Phase 3 / ACCESS-02 / G6/G7 not authorized; P0-STORE route verdict remains NO-GO (run 3 confirmed); P0-STORE remains BLOCKED.
- No UI, no deployment, no performance/SLA claim; Linux `NOT_RUN`.

## 9. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out/host-precondition-failed group is a failure, not `PASS`.
2. Keep values sanitized (route templates, statuses, counts, digests only); never record credentials, real e-mail addresses or real account data.
3. The R6 evidence commit above is the exact SHA for the G2 report; any later docs-only change on the branch must be disclosed as such.
