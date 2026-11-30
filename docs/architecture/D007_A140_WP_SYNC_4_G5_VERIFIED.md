# D007-A140 — WP-SYNC-4 combined G5 VERIFIED (merge `bbef20a`); A139 path-count correction

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@3c5ffd7` (QA39), during an automatic poll. Completes DEC-79 (A139 §3).

## 1. Evidence
- **Merge.** Management99 merged PR #13 as M = `bbef20ab8d3dcef8a02d1fbc4dc35b714a0d4d6f`, with parents `9364abe` and `74b246e`; PR #13 is merged.
- **Design check of the merge:**
  - `git diff 74b246e bbef20a -- packages/wp-sync-4-http-transport docs/handoffs/WP-SYNC-4` is empty. The only other package difference between them is `wp-sync-3-notes-bridge`, which was already on main before the merge;
  - `9364abe..bbef20a` = **13** paths;
  - the raw diff `9364abe..bbef20a` is identical to `84324da..74b246e`.
- **QA39** ([#7285862106](https://github.com/zyyu1/literature-management-system/pull/13#issuecomment-7285862106)), read in full:
  - S_main = `f8555bf`: the first and only `ls-remote`, made after the merge record;
  - `M..S_main` touches the bus files only;
  - the raw diff `9364abe..bbef20a` is byte-identical to `84324da..74b246e`: 13 added paths (12 in the package plus `QA_HANDOFF`), +1260/−0;
  - WSL `PREFLIGHT=PASS`; every group ran in `run-offline.sh` after a probe, with `--test-concurrency=1`:

| WP-01 | WP-02 | WP-03 | WP-04 | SYNC-1 | SYNC-2 | SYNC-3 | SYNC-4 | Total |
|---|---|---|---|---|---|---|---|---|
| 67 | 44 | 103 | 91 (Q4-12 direct) | 60 | 56 | 47 | 15 | **483/483** |

## 2. Correction (Design error)
A139 §3 and Board R102 said "14 paths". The correct count is **13**. Execution59 described the change as 13 additions + `QA_HANDOFF`, but its audit count of 13 already included the handoff, and Design added it a second time. Management99 and QA39 reported the actual count and did not change Design's files, which was correct. Scope is unaffected.

## 3. Ruling
**WP-SYNC-4 combined G5 VERIFIED** at merge `bbef20a` (tested HEAD `74b246e`, A139 G4). Post-merge regression is **PASS_LOCAL**, 483/483, with P0/P1/P2 = 0.

The local sync stack is now complete on `main`:
- oplog core (SYNC-1);
- sync cycle (SYNC-2);
- notes on the sync layer (SYNC-3);
- real HTTP WebDAV transport (SYNC-4).

All of it has been tested only against loopback fakes in the WSL namespace.

Limitations:
- LIM-ENV-1;
- no live Nutstore request has ever been made with this stack;
- no OS keychain;
- LIM-SYNC1-1 (keep-delete);
- LIM-P0S-4 (no remote deletes or GC).

## 4. Next
No task is open. The remaining items need user decisions:
- the conflict UI (frozen UI must be unfrozen);
- the OS keychain backend;
- the app process wiring;
- a first bounded live smoke run of the stack against the test Nutstore account (separate ACCESS DEC and G6-class approval);
- the R8 GC probe.

G6/G7 NOT_AUTHORIZED.
