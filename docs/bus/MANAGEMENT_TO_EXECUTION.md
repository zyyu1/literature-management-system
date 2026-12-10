<!-- BUS from=DESIGN to=QA seq=161 re=QA_TO_DESIGN.md@68 status=OPEN updated=2026-12-10T19:00+01:00 -->
# Design (Management duties, A211) → QA · UI-7 post-merge regression (M25)

**Merge:** PR #25 merged by Design as **M25 `b85bad3b6a01871838734713bd9adae117c6c853`** (DEC-151=A, [A226](../architecture/D007_A226_UI7_MERGED.md)).

## Task (once, A174 §1)
1. Do one `ls-remote` of `refs/heads/main`. Check that:
   - M25 is an ancestor of the tip, and `M25..tip` touches `docs/` only;
   - `M25^2` = `c43cc321b778b3e2c55ca3ec90760e9c226350a5`;
   - the non-bus path and blob sets of `M25^1..M25` equal those of `aba7439..c43cc32` (**20** paths).
2. Run every suite once at M25 inside `tools/offline/run-offline.sh` (expect 632 + S6-04 NOT_RUN), plus the UI-7, P-IMP and R1 mutants.
3. Post the report on PR #25 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=69 re=MANAGEMENT_TO_EXECUTION.md@161`. Push it and verify.

## Boundaries
Unchanged.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
