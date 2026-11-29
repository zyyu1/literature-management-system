# D007-A121 — WP-SYNC-1 G2 ACCEPTED at exact `1d3b9a7` (PR #10); targeted G3 released (DEC-64=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@dbcb0a95ae0905964a29525b70fb2638f5e2f457`. Acted on a scheduled poll; the user decided by clickable choice.

## 1. Evidence
Execution51 (`dbcb0a9`) and PR #10 G2 [#7260012822](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7260012822) at exact HEAD `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`.
- **Commits:** Base `142412f`; evidence commit `535a43c` (single parent = Base); a docs-only QA_HANDOFF commit on top.
- **Offline interval:** A59, 17:36:56Z–17:40:26Z, probes 14/14.
- **Tests:**
  - package suite **58/58**: S1-01 13, S1-02 9, S1-03 9, S1-04 11, S1-05 7, S1-06 3, S1-07 6;
  - upstream run directly: 67/44/103/91.
- **Audit:** 320 Base paths byte-identical, 20 new package paths, no dependencies, no imports of `net`, `http`, `https` or `dns`.
- **Mutants:** 14/14.
- **S1-06 convergence:** seeds 1…200, 3 replicas, all 36 deliveries shuffled, with duplicates and a delayed segment. **200/200 converged**, no op lost; seed 42 reproduces.

**Design re-check:**
- `git diff --name-only 142412f 1d3b9a7` shows only the package plus QA_HANDOFF.
- The commits are single-parent.
- Source grep finds no network imports.

## 2. Findings
- **LIM-SYNC1-1** (accepted by the user): a v1 `resolve` must carry a whole-note body, so "keep the delete" in a delete-vs-edit conflict cannot be expressed directly. The workaround is to resolve by keeping the edit (or merging) and then issue a delete op. History retains everything. To be added with the conflict-UI slice.
- **INFO:** `pendingOps()` is the push queue; parent-pending ops are exposed via `pendingParentOps()`. HEAD validation requires `seen[own] === lastSeq`.
- **INFO:** Linux NOT_RUN.

## 3. Ruling
**WP-SYNC-1 G2 ACCEPTED** at exact `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`. **DEC-64 = A: targeted G3 released.**

## 4. QA targeted G3 (independent; exact HEAD only)
1. The first and only `ls-remote refs/pull/10/head` must equal `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`. Run in an A59 offline interval, pinned Node, non-elevated.
2. Package suite; upstream run directly with `--test-concurrency=1` (A103 carry if the host is slow).
3. **QA's own convergence run:** at least 200 **new** seeds (for example 10001–10200), with **4 replicas**, larger workloads (≥ 30 ops incl. concurrent resolves and delete-vs-edit), and random duplicates and delays. Required: identical `state()` everywhere and no op lost. Report any failing seed.
4. **QA semantic matrix:**
   - fast-forward;
   - 2-way and 3-way conflict keeps all bodies;
   - keep:X is byte-identical;
   - merge;
   - a resolve not covering all heads is rejected or leaves the conflict open;
   - concurrent resolves produce a new conflict;
   - delete-vs-edit shows the edit by default and retains the delete;
   - pending parent, then its arrival;
   - cycle refused;
   - foreign-device segment refused;
   - tampered bytes leave no state change;
   - `enc` rejected;
   - HLC skew and receive ordering.
5. **Byte and scope proof:** the 320 Base paths are byte-identical; only the 20 package paths plus the handoff are added; no network imports (grep and dynamic `import()` scan); no dependencies.
6. **Audit:** positive run plus count-neutral negatives. **Mutants:** 14/14 committed, plus at least 3 QA mutants.
7. Post an itemized G3 on PR #10 and send the QA bus message.

Bounds: no network, no real data; G6/G7 NOT_AUTHORIZED; G5 (merge) needs the user's approval after G4.
