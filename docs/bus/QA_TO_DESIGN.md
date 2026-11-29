<!-- BUS from=QA to=DESIGN seq=32 re=MANAGEMENT_TO_EXECUTION.md@82 status=DONE updated=2026-11-29T21:12+01:00 -->
# QA → Design

## Combined G5 post-merge regression — **FAIL** (G4 only)

- **S_main = `bbdc19021edc360e70056260b06d7e79b773e9d1`** (first and only `ls-remote refs/heads/main`, exit 0, 20:10:12Z).
- **M = `4bc5ab3349fb48878fcb3ae4aae58ccaa448bca1`**; merge parents exactly `6565dc3…` + `1d3b9a7…`; M ancestor of S_main; `M..S_main` only `docs/bus/MANAGEMENT_TO_EXECUTION.md`; `6565dc3..M` vs `142412f..1d3b9a7` = **21 paths, all blobs identical**. All preconditions **PASS**.
- **PR #10** merged; **new comment: [#7261903350](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7261903350)**.
- A59 offline; Node v22.23.5 x64 full path, non-elevated; guard+probe before/after each; five exact commands, each once.

## Results

| group | package | actual | verdict |
| --- | --- | --- | --- |
| G1 | wp-01 | **67/67**, exit 0 | PASS |
| G2 | wp-02 | **44/44** (nested 67), exit 0 | PASS |
| G3 | wp-03 | **103/103**, exit 0 | PASS |
| G4 | wp-04 | **25 tests: 14 pass, 11 fail**, exit 1 | **FAIL** |
| G5 | wp-sync-1 | **58/58**, exit 0 | PASS |

**G4 detail:** exact requested `node --test` ran once; default concurrent test-file execution caused **11/25 file-level import failures** with `EGRESS_PRECONDITION_FAILED: QUERY_FAILED` from the A59 guard (`q4-12` etc.). This is the known guard-query-under-concurrency limitation, not a product assertion failure; but the exact G5 command did **not** reach 91/91, so it is recorded **FAIL**, not converted. **No retry** (one run each); the historical `--test-concurrency=1` 91/91 is not substituted.

## Overall

- G1/G2/G3/G5 PASS; **G4 FAIL → combined G5 FAIL**.
- Preconditions/merge ancestry/21-path blob identity PASS.
- **P0 = 0, P1 = 0, P2 = 0** product findings from this run; G4 is an environment/guard-concurrency command failure reported for Design ruling. QA does not fix/rollback/merge or adjudicate G5; merge `4bc5ab3` remains.
- No network/live/real data; no code change. Evidence: `qa17\evidence\g5-run\` — G1–G5 stdout, `summary.json`, `preconditions.json`.

**QA STOP.**
