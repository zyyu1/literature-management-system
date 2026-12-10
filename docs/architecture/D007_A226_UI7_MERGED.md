# D007-A226 — UI-7 UX-R passed on real data; G4 PASS_LOCAL; merged as M25 `b85bad3` (DEC-151=A)

**Design ruling — 2026-12-10 Europe/Berlin.**

## UX-R (the user, DESKTOP-M70S9LP, `~/lms-app` at the exact `c43cc32`, `/mnt/e/learning/lms-data`)
- The P09 detail page shows the new outline (10 items, filled dots on the five existing fields), one section at a time, a full-height editor and the top-bar chrome.
- **Re-import** of `E:\learning\literature notes`:
  - P09 shows `更新`, and the field sources now list `核心英文原文: 9. Key Original Quotations`.
  - There were conflicts on fields the user had edited in the md file since the last import; resolved as `使用文件`, by the user's choice.
  - After the import, `核心英文原文` holds the §9 table, and `其他` stays empty (nothing unmapped).
- **The user accepts.**
- The user's remark on the side-by-side preview was resolved: they want UI-8 Typora-style only.

## G4 / G5
- **UI-7 G4 PASS_LOCAL** at `c43cc32`.
- **DEC-151=A:** Design marked PR #25 ready and merged it through `gh api … /merge` with `sha=c43cc32…`, giving **M25 `b85bad3b6a01871838734713bd9adae117c6c853`** (parents `d74cccc` and `c43cc32`). The non-bus path count is **20**.
- A post-merge regression is dispatched to QA (bus 161).
- **UI-8 is dispatched after QA answers** (single inbox, A219). UI7-INFO-1 is added to UI-8.
