# D007-A145 — WP-SYNC-5 combined G5 VERIFIED (merge `27ec27c`)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@2bdc837` (QA41). Acted on the user's poll. Completes DEC-83 (A144 §4).

## 1. Evidence
**Merge.** Management103 merged PR #14 as M = `27ec27c94c86bd0bf2216501dae2431bc7a18f05`, with parents `88b2b5d` and `08eb1f3` (the tested HEAD). PR #14 is merged.

**Design check.**
- `88b2b5d..27ec27c` is **16** paths.
- `git diff --raw --no-abbrev 88b2b5d 27ec27c` is identical to `7e94a74..08eb1f3`.

**QA41** ([#7288899013](https://github.com/zyyu1/literature-management-system/pull/14#issuecomment-7288899013)), read in full.
- The OpenSSL backend failed in WSL git, so QA used `http.sslBackend=gnutls` for the fetch. This is disclosed and has no effect on content.
- S_main = `3595d2e`: the first and only `ls-remote`, taken after the merge record. `M..S_main` touches the Management bus only.
- The raw diff is byte-identical: 16 paths, +1076/−0.
- `PREFLIGHT=PASS`. Every suite ran in `run-offline.sh`, with a probe before it and `--test-concurrency=1`:

| WP-01 | WP-02 | WP-03 | WP-04 | SYNC-1 | SYNC-2 | SYNC-3 | SYNC-4 | SYNC-5 | Total |
|---|---|---|---|---|---|---|---|---|---|
| 67 | 44 | 103 | 91 | 60 | 56 | 47 | 15 | 17 | **500/500** |

P0/P1/P2 = 0.

## 2. Ruling
**WP-SYNC-5 combined G5 VERIFIED** at merge `27ec27c`, tested HEAD `08eb1f3`. The live smoke run gave GO (A144). The live gate stays in the merged code, and any further live run needs a new approval.

The sync milestone is complete. SYNC-1..5 are on `main`, and the stack has run once against the real Nutstore test account.

Open limitations:
- LIM-ENV-1;
- Q6 per-device passwords not exercised;
- no OS keychain;
- LIM-SYNC1-1;
- LIM-P0S-4/5.

No task is open.
