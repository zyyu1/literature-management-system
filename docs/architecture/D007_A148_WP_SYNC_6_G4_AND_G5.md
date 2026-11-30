# D007-A148 — WP-SYNC-6 G4 PASS_LOCAL; combined G5 approved (DEC-87=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@63a308e` (QA42). Made during an automatic poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. QA42 targeted G3 — accepted
Read in full: [#7289914575](https://github.com/zyyu1/literature-management-system/pull/15#issuecomment-7289914575), at exact `bc4f2b5`, after the first and only `ls-remote` on the local branch of the same name.

QA disclosed that the self-reported time in the Management106 header (20:55) differs from the git commit time (20:38:57). QA read the order from git, which is correct. This is information only.

**Environment.** WSL with 21 probes.

**Suites and checks.**
- Candidate: 8/8 (S6-04 is NOT_RUN on Linux).
- Upstream: 500/500.
- Audit: 6 negatives.
- Imports: `child_process` only in the Windows backend and in `support/`.
- Candidate mutants: 10/10.

**QA semantic file: 25/25** (sha256 `0fb4ceb3…ce1d`). It imports `src/` only and uses QA's own PowerShell pipe stub. It covers:
- target separation and every refused form;
- the cross-scope refusals;
- the exact path, argv and minimal environment of the PowerShell call, with no secret in argv, the environment or the script source;
- the timeout, exit, bad-output and oversize error codes, with clean error surfaces;
- the not-found mapping;
- the unsupported-platform error on Linux;
- the Q6 flow.

**QA's own two-device integration: 1/1.**
- A is revoked: only A gets 401 and `AUTH_REQUIRED`, with zero retries. B commits normally.
- A is rotated and resumes.
- In total: 48 loopback requests, 3 ops, states equal, 0 DELETE.

**QA's own S6-04 on native Windows: 1/1.**
- Environment: build 10.0.19045, QA's own pinned Node, sha256 `247e9693…f38a`. The source matched the exact HEAD byte for byte.
- Run in a random namespace: 0 entries before and 0 after.
- Forced-failure run: 0 → 1 → 0.
- All `LMS-TEST/` entries: 0 before and 0 after.
- Temp scan: 0 leftover files.

**QA mutants: 3/3**, each killed by a named assertion.

## 2. Ruling
**WP-SYNC-6 G4 PASS_LOCAL** at exact `bc4f2b53683be826f32a0626c8aee5bc68af3513`.

Limitations:
- LIM-ENV-1 for the non-keychain parts;
- Q6 has not been exercised live (it would need a new ACCESS DEC);
- no Linux or macOS keychain.

## 3. DEC-87 = A — combined G5
1. **Management merge.**
   - Check that `refs/pull/15/head` is exact `bc4f2b5`, the PR is open, and `f7aece4` is an ancestor of `main`.
   - Use a normal merge commit, non-force.
   - If anything differs → STOP.
2. **QA post-merge regression (WSL).**
   - Do the first and only `ls-remote refs/heads/main` after the merge record.
   - Check the merge parents, and that `main-before..M` equals `f7aece4..bc4f2b5`: **16** paths, counted by Design, blob-identical.
   - Inside `run-offline.sh`, with a probe and `--test-concurrency=1`, run each once: 67, 44, 103, 91, 60, 56, 47, 15, 17, and WP-SYNC-6 8/8 with S6-04 NOT_RUN.
3. Design then rules G5.

**Bounds.** No live request; no real credentials or data; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
