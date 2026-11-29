# P0-STORE — Execution QA handoff (Phase 1 + R2 + R3 + R4 + R4.1 + R5 offline evidence recorded)

**Status: R5 evidence recorded for candidate commit `fa3c33570d216b5c5b89acfb654c75c9fc6fbb42` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch. Earlier Phase-1/R2/R3/R4/R4.1 evidence is retained below as history.** Sanitized: no credentials, real e-mail addresses, account data or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 0. Authoritative documents are not present in Base

`docs/handoffs/P0-STORE/DESIGN.md`, `QA_INSTRUCTION.md`, `R2_VERDICT_FIX.md`, `R3_LIVE_READINESS.md`, `R4_AUTH_IDENTITY.md`, `R5_PRECONDITION_STOP.md` and the R4.1/R5 rulings (`A100…`, `A101…`, `A102…`, `A103…`, `A106…`) were added later on `main`; they are **not** in Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`. QA/Design read them from `main`, read-only. This candidate adds only `packages/p0store-nutstore-probe/**` and this `QA_HANDOFF.md`.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `663556bc68dc0472f2f392f09ca4bee7c668d2f5` |
| Branch | `exec/P0STORE-nutstore-probe-r1` (PR #9) |
| R5 evidence commit | `fa3c33570d216b5c5b89acfb654c75c9fc6fbb42` (single parent = `b2b0082…`) |
| Commits above Base | 11 at evidence (`9e772e6`, `88e1bd7`, `4032187`, `b6fec8e`, `ba43519`, `6a59ce9`, `16f0cb0`, `a168ee9`, `6c59f35`, `b2b0082`, `fa3c335`) |
| Base tree → HEAD tree | 275 → 308 paths; 94 pinned protected Base blobs unchanged |
| Additions | 33 whitelisted paths |
| Runtime | Node `v22.23.5` x64 (`node.exe` SHA-256 `247e9693…bdf38a`), non-elevated |
| Authority | A106 + `R5_PRECONDITION_STOP.md` incl. §2 amendment 1 (DEC-49=A) |

## 2. R5 offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-29T10:08:25Z`; last probe after every group at `2026-11-29T10:23:18Z` (local 11:08:25–11:23:18); user reconnected afterwards (script does not touch the network).
- Probe `EGRESS_PROBE=PASS` **16/16** — one guard+probe pair before and after each of the 8 groups (full suite; WP-01..WP-04; P1-17; audit; mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables in child envs.
- No live request, real host contact, real credential or real e-mail was used.

## 3. R5 observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| Full suite | `node --test` (cwd `packages/p0store-nutstore-probe`) | **PASS 99/99**, `# pass 99 / # fail 0 / cancelled 0 / skipped 0 / todo 0`, 124 605 ms (P1-13 included and green) |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| P1-17 full | `node --test --test-concurrency=1 test/p1-17-precondition.test.mjs` | **PASS 5/5** (V-01…V-05) |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK … commits=11 basePaths=275 approvedAdditions=33 protectedPaths=94 headPaths=308 worktreePaths=308` |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=28/28` (M27 killed by V-01, M28 by V-02) |

R5 behaviour observed/verified: in live mode the authenticated parent `PROPFIND` returning non-207 and not 401/403 stops at L0 with `PRECONDITION_PARENT_MISSING` (no further request, no cleanup; 401/403 still `UNEXPECTED_401`); `MKCOL` of the run directory returning non-201/200 stops at L1 with `PRECONDITION_RUN_DIR` (no further request, no cleanup); the frozen R2 engine yields INCONCLUSIVE with `STOP_PRECONDITION_PARENT_MISSING@L0` / `STOP_PRECONDITION_RUN_DIR@L1`. Local/mock behaviour unchanged; `src/verdict.mjs` untouched.

Audit note: `scripts/verify-candidate-scope.mjs` changed in exactly the three authorized places (append P1-17; count 32→33; head paths 307→308). Its in-file comments still say 32/307 because that text was outside the three authorized edits; the executable counts are 33/308 and the count-neutral negative machinery is untouched.

## 4. R5 delta and byte proof

- `b2b0082..fa3c335`: **5 files, +241/−18** — `src/runner.mjs`, new `test/p1-17-precondition.test.mjs`, `scripts/mutation-check.mjs`, `scripts/verify-candidate-scope.mjs` (exactly 3 edits), `README.md`; `QA_HANDOFF.md` docs-only at the next commit.
- Everything else is byte-identical to `b2b0082` (`git diff --quiet b2b0082 fa3c335 -- .` excluding the 5 allowed paths exits 0; frozen `verdict.mjs`, guard/support/plans unchanged). A103 carry-forward rule was available but not needed this round: the current run re-proved suite, upstream, audit, P1-17 and mutants directly.

## 5. LIM-P0-S2 (still applies)

The frozen A62 egress guard's PowerShell inventory query is timing-sensitive under concurrency on the A59 host (measured 3738 ms body / 4016 ms total on 2026-11-27). This run was green with `--test-concurrency=1` for the direct upstream suites; targeted G3 must apply the same carry-forward rule if the host is slow.

## 6. Run-2 redacted artifacts (user-provided, attached separately)

`C:\lms-p0store-live2\p0store-live-console.txt` (console 906 chars) and `p0store-live-trace.jsonl` (11 249 B, 40 lines) were independently re-scanned immediately before attachment: keyword `Authorization|Basic |password|PASSWORD=|secret` = **0 hits**; e-mail regex = **0 hits**; only synthetic public identifiers and redacted trace fields. They are attached to PR #9 in a separate comment alongside this G2.

## 7. Historical evidence (retained)

- Phase 1 `9e772e6`: suite 50/50; upstream 67/44/103/91; audit 28/303/94; mutation 13/13.
- R2 `4032187`: suite 65/65; audit 29/304/94; mutation 16/16.
- R3 `ba43519`: suite 85/85; audit 31/306/94; mutation 22/22.
- R4 `16f0cb0`: suite 93/93; audit 32/307/94; mutation 25/25.
- R4.1 `6c59f35` (A103 run): suite 94/94 incl. P1-13; upstream 67/44/103/91; audit 32/307/94; mutation 26/26; probes 16/16.

## 8. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written precondition matrix (V-01…V-05 equivalents) with QA-instrumented zero transport/cleanup proof | `NOT_RUN` (QA-owned) |
| QA auth-identity/live-gating matrix and canary/Authorization proof | `NOT_RUN` (QA-owned) |
| Count-neutral audit negative (and its own dedicated reason) | `NOT_RUN` (QA-owned) |
| QA byte proof vs `b2b0082` and QA isolated P1-13/upstream | `NOT_RUN` (QA-owned) |
| Committed 28 mutants + ≥3 QA mutants on the new rules | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 9. NOT_RUN / limitations

- R5 only: no live request, no real Nutstore/WebDAV host, no account, no credential, no real e-mail, no real data.
- **No live run is authorized now**: live run 2 is INCONCLUSIVE (`ENV_PRECONDITION_PARENT_MISSING`); run 3 needs G4, runbook rev 3, a new user DEC and a new approval id and app password.
- Phase 3 / ACCESS-02 / G6/G7 not authorized; P0-STORE route verdict remains open; P0-STORE remains BLOCKED.
- No UI, no deployment, no performance/SLA claim; Linux `NOT_RUN`.

## 10. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out/host-precondition-failed group is a failure, not `PASS`.
2. Keep values sanitized (route templates, statuses, counts, digests only); never record credentials, real e-mail addresses or real account data.
3. The R5 evidence commit above is the exact SHA for the G2 report; any later docs-only change on the branch must be disclosed as such.
