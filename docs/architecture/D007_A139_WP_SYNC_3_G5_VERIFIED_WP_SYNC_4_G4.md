# D007-A139 — WP-SYNC-3 G5 VERIFIED; WP-SYNC-4 G4 PASS_LOCAL + combined G5 (DEC-79=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@27e4e2a` (QA38). This ruling was made during an automatic 15-minute poll. The user decided DEC-79 by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. WP-SYNC-3 combined G5 — VERIFIED
- **Merge.** Management98 merged as M = `5d216d2b8c52820df43111f7590295f9cc49ab71`. Its parents are `54fd2f5` and `4d670ea` (the tested HEAD). Design checked that `git diff 4d670ea 5d216d2 -- packages` is empty and that `54fd2f5..5d216d2` is 20 paths.
- **QA38 A** ([#7285466550](https://github.com/zyyu1/literature-management-system/pull/12#issuecomment-7285466550)): ran in WSL against S_main = `ebb80c7` (the first and only `ls-remote` after the merge record).
  - `M..S_main` touches the bus files only.
  - The raw diff of `54fd2f5..5d216d2` is byte-identical to `6fc4a71..4d670ea`.
  - Every group ran in `run-offline.sh` after a probe, with `--test-concurrency=1`.
  - Results: **67/44/103/91 (Q4-12 direct)/60/56/47**.
  - P0/P1/P2 = 0.
- **Ruling: WP-SYNC-3 G5 VERIFIED.** Research notes run on the sync layer at the local-synthetic level. Limitations: LIM-SYNC3-1, LIM-SYNC1-1, LIM-P0S-4, LIM-ENV-1.

## 2. WP-SYNC-4 — G4 PASS_LOCAL
**QA38 B** ([#7285466996](https://github.com/zyyu1/literature-management-system/pull/13#issuecomment-7285466996)) ran at exact `74b246e`. It made the first and only `ls-remote` and used the local branch of the same name, in WSL, with 19 probed groups.

**Suites.**
- WP-SYNC-4 15/15.
- Upstream 67/44/103/91/60/56.
- WP-SYNC-3 47/47 on the merged main.

**Audit.**
- 383 base paths, 13 additions, 0 replacements.
- 6/6 count-neutral negatives.
- The import scan passes.

**QA semantic file: 43/43.**
- SHA-256 `e0fbdb15…cb97`. The file and QA's own loopback fixture import only `src/`.
- Rows Q01–Q11 cover:
  - origin rules, including other loopback addresses;
  - the path rule, including `MKCOL /LMS` and its neighbours, such as a trailing slash on the parent;
  - redirects refused with zero connections to the destination;
  - proxy environment variables ignored;
  - the secret absent in raw, percent-encoded and Basic-encoded forms;
  - 401 handling;
  - TIMEOUT, RESET, 5XX and BODY_TOO_LARGE;
  - PROPFIND parsing;
  - ETag forms;
  - no delete method;
  - the credential store.

**QA end-to-end run.** QA wrote its own scenario and loopback HTTP server and reused WP-SYNC-2's public mock store; no candidate `support/` or `test/` code was used.
- Seeds 6151–6200: **50/50**.
- 200 ops, 5575 HTTP requests, 0 DELETE.
- Each seed injected one 502 or reset. Even-numbered seeds also restarted a device.
- This answers LIM-SYNC2-1 and LIM-SYNC3-1 for this slice.

**Mutants.** The candidate set killed 13/13. QA's own three each changed only one `src/` file, with recorded patch hashes, and were each killed by a named assertion: 3/3.

**Result.** P0/P1/P2 = 0.

**Ruling.** **WP-SYNC-4 G4 PASS_LOCAL** at exact `74b246ebac4534d3c41e5e1786500cae722cb42f`. Limitations:
- LIM-ENV-1;
- no live request; the production origin was checked at construction only;
- no OS keychain yet.

## 3. DEC-79 = A — WP-SYNC-4 combined G5
1. **Management merge.**
   - Check that `refs/pull/13/head` is exact `74b246e`, the PR is open, and `84324da` is an ancestor of main.
   - Use a normal merge commit, non-force. WP-SYNC-3 is already on main, and the packages are disjoint.
   - If HEAD moved or the merge conflicts → STOP.
2. **QA post-merge regression in WSL.**
   - The first and only `ls-remote refs/heads/main`, after the merge record.
   - Check the merge parents, and that `main-before..M` equals `84324da..74b246e` (14 paths, blob-identical).
   - Run each group in `run-offline.sh` with a probe and `--test-concurrency=1`, once each: WP-01 67, WP-02 44, WP-03 103, WP-04 91, WP-SYNC-1 60, WP-SYNC-2 56, WP-SYNC-3 47, WP-SYNC-4 15.
3. Design then rules G5.

**Bounds:** no live request, no real data or credentials; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
