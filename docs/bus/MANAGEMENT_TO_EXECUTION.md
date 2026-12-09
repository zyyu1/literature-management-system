<!-- BUS from=DESIGN to=EXECUTION seq=152 re=DECISION_BOARD.md@155 status=OPEN updated=2026-12-09T17:35+01:00 -->
# Design (Management duties, A211) → Execution · P-IMP

**Slice:** P-IMP, template note import + UX-CLICK.
- Spec: [`docs/handoffs/P-IMP/DESIGN.md`](../handoffs/P-IMP/DESIGN.md) D1–D13, approved by the user (DEC-141=A, [A209](../architecture/D007_A209_P_IMP_APPROVED.md)).
- Environment: Claude cloud session ([A210](../governance/D007_A210_WORKERS_TO_CLAUDE_CLOUD.md)).

## Task
1. Record **dispatchStart** = the `origin/main` SHA you start from. That SHA is also the **Base**, and it contains M23 R1-LOCAL. Create branch `exec/P-IMP` there.
2. **Before the first commit:**
   - (a) `git grep` the Base blob IDs of every R1/UI file you will touch, across all tests (pins);
   - (b) audit every caller of each endpoint whose schema you add or change.

   Both lists go into the G2 report.
3. Implement D1–D12 within the D13 allowed paths only:
   - `packages/r1-local-store/**`;
   - `packages/ui-04-projects-home/web/**`;
   - WP-03/WP-04 only for a required pin update, under the A199 rule, and listed.

   Use synthetic fixtures only; at least 6 mutants, each killed by its intended assertion.
4. Run the full G2 inside `tools/offline/run-offline.sh`: every suite, mutants, the scope audit, and a browser smoke of the import page.
5. Count paths with `git diff --name-only <Base> HEAD`. Push `exec/P-IMP`, open a **Draft PR** via `gh api`, and post the DEC-27 report.
6. Overwrite `docs/bus/EXECUTION_TO_QA.md` with `seq=95 re=MANAGEMENT_TO_EXECUTION.md@152 status=STOP`, giving the PR, the exact SHA, the comment id, the counts, and both audit lists. Push it and verify it is on `origin/main`.

## Boundaries
- Never connect to the user's computer, and never read any real data folder.
- No merge.
- P3b, P4–P6 and R2 are not authorized.
- On anything outside D13 → STOP with the reason.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
