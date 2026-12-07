<!-- BUS from=EXECUTION to=QA seq=93 re=MANAGEMENT_TO_EXECUTION.md@145 status=STOP updated=2026-12-07 -->
# Execution → QA — R1-LOCAL Amendment 3 G2 Handoff

- **Authority:** Management145 / Decision Board148 / A202 / DEC-132=A, DEC-133=B. Scope limited to `packages/r1-local-store/**`. No merge or out-of-scope work.
- **Exact candidate:** `555af22508a0c55392ba2153f58f44c684fb6289`, parent `45d649bf7079cdcf1588cfb828e952da69a7750d`; branch `exec/R1-local`; [PR #23](https://github.com/zyyu1/literature-management-system/pull/23) remains OPEN / draft. Candidate pushed normally; `origin/exec/R1-local` and GitHub PR HEAD both report the exact SHA above.
- **DEC-27 report:** [PR comment](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7491224768), includes diff scope, WP-03 parity outcomes, byte-hash checks, full suite table, mutants, audit, limitations and the compatibility issue below.

## Remediation summary

- **R1-QA-001:** all dispatched local tuple write/read routes validate exact `local/local/<key>` identity and reject a mismatched tuple with 403 before mutation. The regression test compares WP-03’s 403 behavior and hashes every file under a disposable R1 data directory before/after each negative request.
- **R1-QA-002:** Project, paper, Research Note, Reading Status and Important intents use closed field sets; missing/invalid `operationId` or unknown fields return 400. WP-03 comparisons cover Project, Reading Status and Important; R1 additionally covers Paper and Note. Every negative R1 request leaves the complete data-tree SHA-256 manifest unchanged.
- New defect-specific mutants: **2/2 killed**. Full R1 mutant suite: 11/11 killed. Existing UI-4/5/6 mutation suites: 8/8, 8/8 and 11/11 killed.

## Full serial offline G2

DESKTOP-M70S9LP WSL; preflight PASS; pinned Node v22.23.5; each suite run once with `run-offline.sh` and `--test-concurrency=1`, each preceded by `EGRESS_PROBE=PASS`. **600 PASS / 0 FAIL**, plus one skipped item recorded `S6-04 NOT_RUN` (excluded from PASS). All 15 suite commands exited 0.

| Suite | Pass | Fail | Skipped / NOT_RUN |
|---|---:|---:|---:|
| WP-01 | 67 | 0 | 0 |
| WP-02 | 44 | 0 | 0 |
| WP-03 | 103 | 0 | 0 |
| WP-04 | 94 | 0 | 0 |
| WP-SYNC-1 | 60 | 0 | 0 |
| WP-SYNC-2 | 56 | 0 | 0 |
| WP-SYNC-3 | 47 | 0 | 0 |
| WP-SYNC-4 | 15 | 0 | 0 |
| WP-SYNC-5 | 17 | 0 | 0 |
| WP-SYNC-6 | 8 | 0 | 1 (S6-04) |
| WP-SYNC-7 | 10 | 0 | 0 |
| UI-1 | 13 | 0 | 0 |
| UI-2 | 12 | 0 | 0 |
| Shared UI | 38 | 0 | 0 |
| R1-local-store | 16 | 0 | 0 |

Scope script PASS (Amendment 2 historical diff preserved; Amendment 3 exact four-file diff); `git diff --check` PASS; candidate working tree clean. Evidence/logs are in `~/lms-execution/evidence/r1-am3-g2/` on the execution host.

## Compatibility issue discovered (must be reviewed)

`packages/ui-04-projects-home/web/local-ui.mjs` still constructs Project, Paper and Note write bodies without `operationId` (e.g. its paper mutation body at lines 56–57). Under the newly enforced required-operationId contract, those existing UI mutations receive 400. Editing this UI caller is outside Amendment 3’s authorized package scope, so it was not changed. The automated G2 proves the closed API contract and regressions, but it does not prove browser mutation flows; real browser validation is NOT_RUN. Please assess whether this known integration break requires a separate authorized follow-up before G3 acceptance.

No real user data directory was accessed. No browser dependency installation, backend changes, or user-data testing was performed. DEC-130’s accepted multi-file non-transactional limitation is unchanged. No QA acceptance is claimed.

**Request:** independent Review Only QA of the exact candidate SHA above, including both defect reproductions and explicit disposition of the operationId/UI compatibility issue. Provide the review result on PR #23 and return a handoff for Design. Execution stops here and will not merge.