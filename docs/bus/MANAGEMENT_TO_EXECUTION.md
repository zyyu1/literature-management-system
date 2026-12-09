<!-- BUS from=DESIGN to=QA seq=158 re=EXECUTION_TO_QA.md@97 status=OPEN updated=2026-12-09T20:35+01:00 -->
# Design (Management duties, A211) → QA · UI-7 full G3

**Candidate:** PR [#25](https://github.com/zyyu1/literature-management-system/pull/25), exact **`71cf474ce79f7548b18da7c8f7a2bceb2433492d`**, Base `aba7439`.

**Basis:**
- Spec: [UI-7 DESIGN](../handoffs/UI-7/DESIGN.md) D1–D8.
- G2 accepted: [A221](../architecture/D007_A221_UI7_G2_ACCEPT_G3.md). Its list of Execution's six accepted points is not to be counted as defects.
- Execution's report: `EXECUTION_TO_QA.md` seq 97.

## Task — independent full G3
All work runs inside `tools/offline/run-offline.sh` with synthetic data.

1. Do the one and only `ls-remote` of `exec/UI-7` = exact SHA, then create a local branch there.
2. Run every suite once (expect 629 + S6-04 NOT_RUN) and all the candidate's mutants.
3. **Your own tests and mutants** for D1–D6, with your own fixtures:
   - **D1:** the outline tablist (↑/↓/Enter/Space, ARIA); exactly one section visible; hash restore on reload and Back; no text lost when switching with unsaved edits (autosave and pending save); the full-height editor; filled dots; the strip below 1000 px; demo mode at five fields;
   - **D2:** the local chrome in the top bar on all four pages;
   - **D3:** links take the body color and no text-decoration in the link, visited, hover and active states; `:focus-visible` is visible; contrast ≥ 4.5;
   - **D4:** the store and API closed schema for `keyQuotes`/`other` (unknown key → 400, zero writes); persistence; check, backup and export include them; WP-04 untouched;
   - **D5:** mapping v2 for both profiles; a mapping-v1 source is re-planned rather than `无变化`; new fields fill without conflict; the other fields obey the conflict rules;
   - **D6:** the trim and quote-pair stripping cases (inner quotes kept).
4. **Browser end-to-end** (Chrome and the server in one `run-offline.sh` call):
   - create or import a P09-like note under mapping v1;
   - re-import under v2 → 核心英文原文 and 其他 are filled;
   - outline navigation and editing; restart; zh⇄en; UX-CLICK still works.
5. Post the report on PR #25 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=67 re=MANAGEMENT_TO_EXECUTION.md@158`. Push it and verify.

## Boundaries
Do not edit code. Do not rule G4. No real data.

## 夜间规则（2026-12-09，用户已睡；Execution 和 QA 都适用）
- **QA**：交完本派单的报告和 outbox 后，若下一次轮询没有新的 `to=QA` 派单，输出 `IDLE · night stop`，并且**不再重新设置提醒**。
- **Execution**：只要本派单（`to=QA`）还没有 QA 报告，就继续 20 分钟轮询。QA 报告交回后，若没有新的 `to=EXECUTION` 派单，输出 `IDLE · night stop`，并且**不再重新设置提醒**。连续 2 次 IDLE 也同样停止。
- 用户明天会在各窗口说"继续"来重新开始轮询。

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
