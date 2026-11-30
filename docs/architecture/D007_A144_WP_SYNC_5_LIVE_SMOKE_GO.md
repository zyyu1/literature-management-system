# D007-A144 — WP-SYNC-5 live smoke run (ACCESS-03): **GO**; PR #14 merge approved (DEC-83=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@3fce9df`. The user ran the single approved run (A143) and pasted the result block in the Design window at 19:34 local. No secret appeared in chat.

## 1. Pre-run checks (reported by the user)
- Node sha256 `2f822d54…69bd`: match.
- `~/lms-live/smoke-01.marker`: absent before the run.
- `run-smoke.sh` fetched at the exact SHA: sha256 `69b740ae…ca3c`, matching A143.
- U-S1/U-S2: the top-level folder `LMS` was created in the test account with "默认不同步到电脑" checked (screenshot).
- U-S3: a new app password was created for this run.

## 2. Result block (verbatim content summarised)
- Leak scan `{"raw":0,"urlEncoded":0,"base64":0}`, so the output was not withheld.
- `head` = `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`; `vaultId` = `smoke-20261130-9f1aee10`.
- **verdict `GO`**: S0, S1, S2, S3, S4, S5, S6 and S7 all PASS.
- Budget: **61 requests** (cap 400), **7,123 bytes uploaded** (cap 262,144), **51,273 ms** (cap 600,000).
- `runner_exit=0`.

The request and upload counts equal the QA40 loopback dry run (61 / 7,123). This is consistent: the scenario is deterministic in shape, and visibility was immediate enough that no extra polling was needed.

## 3. Verdict
**WP-SYNC-5 live smoke: GO.** For the first time, the complete sync stack (SYNC-1..4, plus the SYNC-5 driver) ran against the real Nutstore test account. It covered:
- bootstrap under an existing parent;
- per-device segments and HEADs;
- create;
- propagation, with byte identity (TAB, CRLF, CJK, emoji, Markdown) and the same revision;
- a concurrent edit conflict visible on both devices;
- resolve;
- convergence.

The run made no DELETE requests and stayed within budget.

**Limitations still open:**
- LIM-ENV-1 (Windows-native NOT_RUN);
- Q6 per-device app passwords were not exercised (one shared password in this smoke);
- LIM-P0S-4 (no remote deletes or GC; the vault folder stays until the user removes it);
- LIM-P0S-5 (visibility timing is not measured);
- no OS keychain;
- LIM-SYNC1-1.

**User follow-up:**
- **revoke the app password** used for this run (required);
- optionally delete `/LMS/smoke-20261130-9f1aee10/` in the web UI.

ACCESS-03 is consumed. Any further live run needs a new approval.

## 4. DEC-83 = A — merge PR #14 + post-merge regression
1. **Management merge:**
   - check that `refs/pull/14/head` is exact `08eb1f3`, the PR is open, and `7e94a74` is an ancestor of main;
   - use a normal merge commit, non-force;
   - if anything does not match or the merge conflicts → STOP.
2. **QA post-merge regression (WSL):**
   - the first and only `ls-remote refs/heads/main`, after the merge record;
   - check the merge parents, and that `main-before..M` equals `7e94a74..08eb1f3` (**16** paths, blob-identical; counted by Design with `git diff --name-only 7e94a74 08eb1f3`);
   - run each suite in `run-offline.sh`, with a probe and `--test-concurrency=1`, once each: 67/44/103/91/60/56/47/15 and WP-SYNC-5 17.
3. Design then rules G5.

The merged code keeps its live gate. Every future live run needs a new user-approved approval id bound to the SHA.

G6/G7 NOT_AUTHORIZED (real user data). A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
