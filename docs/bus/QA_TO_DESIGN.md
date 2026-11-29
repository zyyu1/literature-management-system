<!-- BUS from=QA to=DESIGN seq=36 re=MANAGEMENT_TO_EXECUTION.md@88 status=DONE updated=2026-11-29T23:28+01:00 -->
# QA → Design

## Combined G5 post-merge regression (WP-SYNC-2) — **PASS**

- **S_main = `f4683b2963c413394d9c39ea35174e79c8246325`** (first and only `ls-remote refs/heads/main`, exit 0, `22:25:01Z–22:25:03Z`; stderr empty).
- **M = `e52a60ce9d4cb44196cd30f1fe31663982732f22`**; parents exactly `ce7a0d652f64cba505a1df4848450896fb02f44e` + `584a3858e4b71fa42788c277f578ad294699d4ed`.
- M ancestor of S_main; `M..S_main` only `docs/bus/MANAGEMENT_TO_EXECUTION.md`; `ce7a0d6..M` = `513168d..584a385` = **20 paths, 20/20 blobs identical, 0 mismatch**. All preconditions **PASS**.
- **PR #11** merged; new comment: [#7263715348](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263715348).

## Six suites (A59 offline; Node v22.23.5 x64 full path, non-elevated; guard+probe pre/post; each once, all `--test-concurrency=1`)

| group | actual | verdict |
| --- | --- | --- |
| WP-01 | **67/67**, exit 0 | PASS |
| WP-02 | **44/44**, exit 0 | PASS |
| WP-03 | **103/103**, exit 0 | PASS |
| WP-04 | **90/91**, exit 1 — only Q4-12 nested WP-03 | **A103 carry** |
| WP-SYNC-1 | **60/60**, exit 0 | PASS |
| WP-SYNC-2 | **56/56**, exit 0 | PASS |

- WP-04 Q4-12 is the known nested WP-03 guard; **A103 carry + byte proof:** all WP-01..04 package trees are unchanged between previous accepted `1e0d207` and S_main (`git diff --quiet` exit 0 each); WP-03 direct 103/103.
- No retry, no parameter change, no substitution; six commands each once.

## Overall

- **PASS** (5 exact + WP-04 A103 carry).
- **P0 = 0, P1 = 0, P2 = 0** new product findings from this post-merge run.
- No network/live/real data; no code change; merge `e52a60c` retained; QA does not rule G5/final judgment.
- Evidence: `qa21\evidence\g5-run\` — preconditions, six TAP stdout files, `summary.json`.

**QA STOP.**
