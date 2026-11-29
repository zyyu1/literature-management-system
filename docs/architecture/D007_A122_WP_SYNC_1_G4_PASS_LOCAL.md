# D007-A122 — WP-SYNC-1 G4 PASS_LOCAL at exact `1d3b9a7` (PR #10); combined G5 approved (DEC-66=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@0282cab` (QA31). Acted on an explicit user poll; the user decided by clickable choice in the Design window. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
QA31 (`0282cab`) and PR #10 G3 [#7261744372](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7261744372) at exact HEAD `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`, Base `142412f`. Both read in full; they agree.
- First and only `ls-remote refs/pull/10/head` = exact HEAD. Windows x64, Node v22.23.5 full path, non-elevated, A59 offline interval with guard + probe around every group.
- Package suite **58/58**; upstream run directly **67/44/103/91**; syntax 18/18.
- **QA convergence:** seeds 10001–10200 (200 new), **4 replicas, 31 ops**, random duplicates and a delayed segment: **200/200 converged**, identical canonical `state()`, `appliedOps=31`, nothing pending, 0 failing seeds.
- **QA semantics 14/14** (A121 §4 item 4 in full).
- Scope: 21 paths (20 package + QA_HANDOFF), no dependencies, grep + dynamic `import()` scan shows no `net/http/https/dns`.
- Mutants: committed **14/14**, QA **3/3** (drop losing heads, delete beats edit, foreign segment).
- P0/P1/P2 = 0.

## 2. Audit-group process deviation (disclosed by QA; DEC-65=A)
QA's first G3 driver run (`qa16\evidence\g3-run\`, verdict FAIL, G4-audit 2/4) ran the scope audit on a **detached** clone. `verify-candidate-scope.mjs` requires branch `exec/WP-SYNC-1-oplog-core`, so both positives exited on `BRANCH`, and the negative "passed" for the wrong reason. Design read the raw files of that run: the other six groups passed. The user chose **DEC-65 = re-run only the audit group** on a local branch of that name at the exact SHA, carrying the other six groups forward (A103). QA had already done exactly this (`audit-retry.json`) and disclosed it.

**Design independent re-check** (cloud Linux, Node v22.23.5, local branch `exec/WP-SYNC-1-oplog-core` at exact `1d3b9a7`):
- positive `CANDIDATE_SCOPE_OK` basePaths=320 approvedAdditions=20 optionalPresent=1/1 worktreePaths=341;
- untracked extra file → `UNEXPECTED_STATUS_PATH` (exit 1);
- clean positive after removal;
- `git diff --name-only 142412f 1d3b9a7` = 21 paths, the only non-package path is `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`.

**INFO (QA):** README and A121 cite `docs/handoffs/WP-SYNC-1/DESIGN.md`, which lives on main, not in PR #10; after merge the link resolves. No action.

## 3. Ruling
**WP-SYNC-1 G4 PASS_LOCAL** at exact `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`. Limitations: LIM-SYNC1-1 (keep-delete resolve), Linux NOT_RUN for the full G3 (audit re-checked on Linux by Design). Local synthetic only.

## 4. DEC-66 = A — combined G5 (approved by the user)
1. **Management merge:** precheck that `refs/pull/10/head` is still exact `1d3b9a7`, PR open, and `142412f` is an ancestor of main. Normal merge commit (no squash, no rebase), non-force push; keep the branch. If PR #10 HEAD moved or the merge conflicts: STOP.
2. **Independent QA post-merge regression** on the new main tip S_main (first and only `ls-remote refs/heads/main`, after the Management merge record): A59 offline interval, pinned Node, non-elevated; WP-01 67, WP-02 44, WP-03 103, WP-04 91 and WP-SYNC-1 58/58, each one run, itemized (DEC-27). Verify the merge commit's parents and that `main-before..M` equals `142412f..1d3b9a7` (21 paths, blob-identical).
3. Design then rules G5.

Bounds: no network, no real data, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
