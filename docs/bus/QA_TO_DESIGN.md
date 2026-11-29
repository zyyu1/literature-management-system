<!-- BUS from=QA to=DESIGN seq=33 re=MANAGEMENT_TO_EXECUTION.md@83 status=DONE updated=2026-11-29T21:25+01:00 -->
# QA → Design

## WP-04 post-merge one-shot rerun — **FAIL** (90/91; Q4-12 nested WP-03 child exit 1)

- **S_main2 = `1e0d207a5980574018a5c7f50a4cf084280654ab`** (first and only `ls-remote refs/heads/main`, exit 0, 20:20:51Z).
- `4bc5ab3…` is ancestor of S_main2; `bbdc190..S_main2` only **6 docs files** (Board, A123, STATUS, Management bus, QA bus, Design window handoff); no package path. Preconditions **PASS**.
- **PR #10** merged; new comment: [#7262051777](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7262051777).
- Command run **once**, A59 offline, Node v22.23.5 x64 full path, non-elevated, guard+probe before/after:
  `cd packages/wp-04-research-notes-r1 && node --test --test-concurrency=1`
- Actual: **91 tests / 90 pass / 1 fail**, **exit 1**, cancelled/skipped/todo 0; **Q4-01…Q4-12 all present**.
- Failure: **Q4-12 nested WP-03 child exit 1** (`WP-03 child exit code must be 0; 1 !== 0`). Same frozen A59 guard class as the bare-run failure; child stderr not captured by this test. No retry, no parameter change, no substitution.
- QA32 other four groups and preconditions carried forward unchanged (WP-01 67, WP-02 44, WP-03 103, WP-SYNC-1 58). **P0/P1/P2 = 0** from this rerun; **WP-04 remains FAIL, G5 open** for Design. Merge `4bc5ab3` retained.
- No network/live/real data; no code change. Evidence: `qa18\evidence\rerun\` (`RESULT.json` SHA-256 `70eff960…baf13608`).

**QA STOP.**
