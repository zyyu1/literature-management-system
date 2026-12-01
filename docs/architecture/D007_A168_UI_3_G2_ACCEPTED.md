# D007-A168 — UI-3 G2 ACCEPTED at exact `ea0581b` (PR #19); targeted G3 released (DEC-101=A)

**Design ruling — 2026-12-01 Europe/Berlin.** Observed parent `main@533680a`, Execution80. The user decided by clickable choice. Receipt and ruling are in one commit (A47 R1).

## 1. Evidence
Execution80 and [#7313564312](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7313564312), at exact `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`, Base M18 `7a8f076` (A165, UI-3 DESIGN).
- WSL, Node v22.23.5, `PREFLIGHT=PASS`, 17 groups each `EGRESS_PROBE=PASS`, suites serial.
- U3-01…U3-05 plus U2-01…U2-05: **12/12**; 12 upstream suites pass (S6-04 NOT_RUN, LIM-ENV-1).
- Mutants **18/18**; audit 537 base, 11 changed or added, 0 byte mismatches, 6/6 negatives; gateway diff limited to three static-asset whitelist entries.
- CLI: device URLs only, stderr empty, SIGINT exit 0; a CRLF fixture copy exits 1 with the fixed reason line; injected synthetic secrets never printed.

## 2. Design independent re-check
Cloud Linux, inside `run-offline.sh`, local branch `exec/UI-3-zh-sandbox` at the exact HEAD; `refs/pull/19/head` = `ea0581b`.
- UI-2 package suite **12/12**; UI-1 **13/13**.
- `verify-candidate-scope.mjs` (run directly, as QA_HANDOFF states; the older `verify-candidate.sh` stays tied to UI-2): `AUDIT=PASS base=537 changedOrAdded=11 checkoutByteMismatches=0 negatives=6 gatewayStaticOnly=true`.
- `mutation-check.mjs`: `MUTATION_SUMMARY killed=18/18`.
- `git diff --name-status 7a8f076 ea0581b`: **11 paths** (counted) — 3 added (`docs/handoffs/UI-3/QA_HANDOFF.md`, `test/language.test.mjs`, `web/page-strings.mjs`), 8 modified, all inside the UI-3 §1 allowed set. UI-1, WP and WP-SYNC paths unchanged.
- Code read: `pickLanguage` returns `en` only for the stored value `en`, otherwise zh-CN, with `try/catch`; `rememberLanguage` stores only `lms.ui.lang`; `applyLanguage` reconfigures an open dialog with its model.
- Headless Chrome screenshot at 1280 px: first load in Chinese (`设备 A`, `界面语言 中文`, `合成论文`, `研究笔记`, `已同步`, `立即同步`, `DEV · 写入编辑 A` …). Sent to the user as a preview; not UX-R3.

## 3. Ruling and decisions
**UI-3 G2 ACCEPTED** at exact `ea0581b` (DEC-101=A).

**Wording (DEC-102=A):** the sandbox heading `合成论文` (and UI-1's `paper: 合成论文`) labels synthetic data and stays; it is not a UI-AMEND-02 deviation for this dev page. Real product pages use the glossary term `文献`. No rework.

**Targeted independent G3 (QA, WSL).** First and only `ls-remote refs/pull/19/head`; local branch of the same name; all inside `run-offline.sh`. QA delivers:
- the package suite and the 12 upstream suites;
- **QA's own semantic file**, importing only `web/page-strings.mjs` and `src/`, own seeds, one assertion per row U3-01…U3-05 (key parity and CJK content, no hard-coded page text, default/persistence incl. throwing storage, switch re-render with an open dialog keeping selections, startup reason with no secret);
- its own static scan of `web/index.html`/`web/app.mjs`;
- the scope audit via `verify-candidate-scope.mjs` with its negatives;
- mutants 18/18, plus ≥ 3 QA mutants on `web/page-strings.mjs` or `src/`.

**After G3 PASS:** UX-R3 by the user (UI-3 DESIGN §4). G4 requires G3 PASS and UX-R3 pass.

The M18 post-merge regression (A164 §4) is still owed by QA and is independent of this G3.

Bounds: loopback only; no live request; no real data or auth; Module 002 remainder NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
