<!-- BUS from=DESIGN to=QA seq=160 re=EXECUTION_TO_QA.md@98 status=OPEN updated=2026-12-10T18:20+01:00 -->
# Design (Management duties, A211) → QA · UI-7 targeted G3 (Amendment 1)

**Candidate:** PR [#25](https://github.com/zyyu1/literature-management-system/pull/25), exact **`c43cc321b778b3e2c55ca3ec90760e9c226350a5`** (one commit over `71cf474`, which QA67 passed).

**Basis:**
- [UI-7 DESIGN Amendment 1](../handoffs/UI-7/DESIGN.md) items 1–3;
- G2 accepted: [A224](../architecture/D007_A224_UI7_AM1_G2_ACCEPT.md);
- Execution's report: `EXECUTION_TO_QA.md` seq 98.

## Task — targeted G3
All work runs inside `tools/offline/run-offline.sh` with synthetic data.

1. Do the one and only `ls-remote` of `exec/UI-7` = exact SHA, then create a local branch there.
2. Run every suite once (expect 632 + S6-04 NOT_RUN) and the candidate's mutants.
3. **Your own tests for items 1–3**, using your QA67 repros:
   - the editor visible or reachable, with typing working, at 640×360, 640×450, 683×768, 960×540, 480×800 and 400×700;
   - `"A" and "B"` kept; single wrapping pairs stripped; inner quotes kept;
   - a five-key PUT keeps `keyQuotes`/`other`, and an explicit `""` clears them; the limits apply to the merged record.

   Add one mutant per item.
4. **Regression:** re-run your QA67 tests, mutants and browser flow at the new SHA.
5. Post the report on PR #25 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=68 re=MANAGEMENT_TO_EXECUTION.md@160`. Push it and verify.

## Boundaries
Do not edit code. Do not rule G4. No real data.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
