# P0-STORE — Execution QA handoff (Phase 1 + R2 + R3 + R4 + R4.1 + R5 + R6 + R7 offline evidence recorded)

**Status: R7 evidence recorded for candidate commit `0cc980f0ef215a05efdbda03ae4340f14965d1ee` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch. Earlier Phase-1/R2/R3/R4/R4.1/R5/R6 evidence is retained below as history.** Sanitized: no credentials, real e-mail addresses, account data or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 0. Authoritative documents are not present in Base

`docs/handoffs/P0-STORE/DESIGN.md`, `QA_INSTRUCTION.md`, `R2_VERDICT_FIX.md`, `R3_LIVE_READINESS.md`, `R4_AUTH_IDENTITY.md`, `R5_PRECONDITION_STOP.md`, `R6_UPDATE_CAS_PROBE.md`, `R7_PER_DEVICE_PROBE.md` and the rulings (`A100…`–`A115…`) were added later on `main`; they are **not** in Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`. QA/Design read them from `main`, read-only. This candidate adds only `packages/p0store-nutstore-probe/**` and this `QA_HANDOFF.md`.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `663556bc68dc0472f2f392f09ca4bee7c668d2f5` |
| Branch | `exec/P0STORE-nutstore-probe-r1` (PR #9) |
| R7 evidence commit | `0cc980f0ef215a05efdbda03ae4340f14965d1ee` (single parent = `6fdbb45…`) |
| Commits above Base | 15 at evidence |
| Base tree → HEAD tree | 275 → 314 paths; 94 pinned protected Base blobs unchanged |
| Additions | 39 whitelisted paths |
| Runtime | Node `v22.23.5` x64 (`node.exe` SHA-256 `247e9693…bdf38a`), non-elevated |
| Authority | A115 + `R7_PER_DEVICE_PROBE.md` incl. §5 amendment 1 (DEC-58), Management seq76 |

## 2. R7 offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-29T15:22:13Z`; last probe after every group at `15:42:25Z` (local 16:22:13–16:42:25); user reconnected afterwards (script does not touch the network).
- Probe `EGRESS_PROBE=PASS` **16/16** — one guard+probe pair before and after each of 8 groups (full suite; WP-01..WP-04; P1-19; audit; mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables.
- No live request, real host contact, real credential or real e-mail was used.

## 3. R7 observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| Full suite | `node --test` (cwd `packages/p0store-nutstore-probe`) | **PASS 118/118**, `# pass 118 / # fail 0 / cancelled 0 / skipped 0 / todo 0`, 120 971 ms (P1-13 included and green) |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| P1-19 full | `node --test --test-concurrency=1 test/p1-19-per-device.test.mjs` | **PASS 12/12** (X-01…X-10 + 2 regressions) |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK … commits=15 basePaths=275 approvedAdditions=39 protectedPaths=94 headPaths=314 worktreePaths=314` |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=36/36` (M33–M36 killed by X-09/X-05/X-03/X-08) |

**X-01 exact counts (ideal per-device stub):** verdict **GO**, **normal = 54**, **cleanup = 13**, total 67; plan worst case 60 normal / 13 cleanup / 73 — both within 84/16, no budget STOP.
**X-02** PARTIAL with 2 s listing delay recorded; **X-03** NO-GO missing-after-10 s; **X-04** NO-GO bytes changed; **X-05** NO-GO torn N5 read; **X-06** NO-GO accepted stale HEAD write; **X-07** 409 on `devices/A/` → N0 `PRECONDITION_RUN_DIR`, no PUT, INCONCLUSIVE; **X-08** merged trace contains every writer request with writer/pid/status and still rejects any other new field; **X-09** gate negatives refused (unlisted dirs, non-cleanup collection DELETE, old plans beyond run dir); **X-10** cleanup leaves run dir empty; regressions: old live `CREATE_OVERWRITE@L2`, R6 PARTIAL 86/6.

## 4. R7 delta and byte proof

- `6fdbb45..0cc980f`: **12 files, +2093/−36** — `src/runner.mjs` (N0–N7 + writer trace merge), new `src/oracle-r7.mjs`, new `src/verdict-r7.mjs`, `src/plan.mjs` (R7 schema/budget), `src/gate.mjs`, `src/trace.mjs`, new `plans/live-nutstore-plan-r7.json`, new `test/p1-19-per-device.test.mjs`, `scripts/mutation-check.mjs`, `scripts/verify-candidate-scope.mjs`, `test/p1-12-live-inert.test.mjs` (one map line), `README.md`.
- **gate.mjs diff is additive-only: +47 / −0** (R7 MKCOL of the run dir + 5 listed dirs, PROPFIND Depth 1 on them, cleanup-only deepest-first collection DELETE; no PUT rule added).
- **trace.mjs diff is additive-only: +7 / −0** (`writer`, `pid` optional request-event fields plus their type guards).
- **Byte proof:** everything outside the 12 paths is byte-identical to `6fdbb45`; `support/*`, `secret.mjs`, `oracle.mjs`, `verdict.mjs`, all old plans and all other tests unchanged. `src/verdict.mjs` is untouched by R7.
- Writer processes each wrote their own trace file with real pids; the main process merged 67 request events (38 main + 29 writer: writer 1 = 16, writer 2 = 13). This closes **LIM-P0-S3** for R7.
- A103 carry-forward rule was available but not needed: all groups were directly green.

## 5. LIM-P0-S2 / LIM-P0-S3

- **LIM-P0-S2** still applies: the frozen A62 guard's PowerShell inventory query is timing-sensitive under concurrency; upstream suites run directly with `--test-concurrency=1`, and the A103 carry-forward rule applies if the host is slow.
- **LIM-P0-S3** (run-4 writer statuses not traced) is addressed by R7: every writer process writes its own traced request events with writer/pid/status, merged into the main trace.

## 6. Historical evidence (retained)

- Phase 1 `9e772e6`: suite 50/50; audit 28/303/94; mutation 13/13.
- R2 `4032187`: suite 65/65; audit 29/304/94; mutation 16/16.
- R3 `ba43519`: suite 85/85; audit 31/306/94; mutation 22/22.
- R4 `16f0cb0`: suite 93/93; audit 32/307/94; mutation 25/25.
- R4.1 `6c59f35`: suite 94/94; audit 32/307/94; mutation 26/26.
- R5 `fa3c335`: suite 99/99; audit 33/308/94; mutation 28/28.
- R6 `c58533b`: suite 106/106; audit 35/310/94; mutation 32/32.

## 7. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written R7 matrix (X-01…X-10 equivalents) with QA-instrumented counts/zero-cleanup proof | `NOT_RUN` (QA-owned) |
| QA R6/R5/R4/R3 matrices and canary proof | `NOT_RUN` (QA-owned) |
| Count-neutral audit negative | `NOT_RUN` (QA-owned) |
| QA byte proof vs `6fdbb45` incl. gate additive-only and trace two-field | `NOT_RUN` (QA-owned) |
| Committed 36 mutants + ≥3 QA mutants on the R7 rules | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 8. NOT_RUN / limitations

- R7 only: no live request, no real Nutstore/WebDAV host, no account, no credential, no real e-mail, no real data.
- The shared-file + server-side CAS route is **NO-GO final** (A114); R7 measures the per-device single-writer model only.
- **No live run is authorized now**: any real run needs G4 + a new runbook + a new user DEC, approval id and app password.
- Phase 3 / ACCESS-02 / G6/G7 not authorized; P0-STORE-2 route conclusion remains open; P0-STORE remains BLOCKED.
- No UI, no deployment, no performance/SLA claim; Linux `NOT_RUN`.

## 9. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out/host-precondition-failed group is a failure, not `PASS`.
2. Keep values sanitized (route templates, statuses, counts, digests only); never record credentials, real e-mail addresses or real account data.
3. The R7 evidence commit above is the exact SHA for the G2 report; any later docs-only change on the branch must be disclosed as such.
