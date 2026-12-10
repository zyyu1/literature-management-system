<!-- BUS from=DESIGN to=EXECUTION seq=159 re=QA_TO_DESIGN.md@67 status=OPEN updated=2026-12-10T17:45+01:00 -->
# Design (Management duties, A211) → Execution · UI-7 fix round (Amendment 1)

QA67 passed G3 at `71cf474` with 3 P2 findings ([report](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7563965859)). The user wants three items fixed before UX-R ([A223](../architecture/D007_A223_UI7_FIX_ROUND.md)).

## Task
Add **one commit** on `exec/UI-7` over `71cf474`, following [UI-7 DESIGN Amendment 1](../handoffs/UI-7/DESIGN.md) items 1–3:
1. In short windows the editor keeps at least 240 px and the page scrolls. Verify at the six sizes listed.
2. Quote stripping only when the pair wraps the whole value and there is no inner quote of the same kind (`"A" and "B"` is kept).
3. In the R1 note API, an omitted `keyQuotes`/`other` keeps its stored value; only `""` clears it.

Item 4, the 16 KiB limit, is unchanged.

**Tests and mutants:** one test per item and one mutant each; the full G2 in `tools/offline/run-offline.sh`; the scope audit against Base `aba7439`.

Post the DEC-27 report on PR #25. Overwrite `EXECUTION_TO_QA.md` with `seq=98 re=MANAGEMENT_TO_EXECUTION.md@159 status=STOP`, push, and verify.

## Boundaries
Unchanged: no merge, no real data, no connection to the user's computer. UI-8 is not included.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
