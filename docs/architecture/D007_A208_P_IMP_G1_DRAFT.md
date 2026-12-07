# D007-A208 — P-IMP G1 draft (template import + UX-CLICK)

**Design — 2026-12-07 Europe/Berlin.**

- The user chose:
  - **DEC-139=A:** the import runs on a web page `导入笔记` (folder path → preview → per-field conflict choice → confirm).
  - **DEC-140=A:** JCAS quotes and extra front-matter fields are stored and shown read-only on the paper detail page.
- The spec is in [P-IMP DESIGN](../handoffs/P-IMP/DESIGN.md), D1–D13. Highlights:
  - the source folder is read-only;
  - nothing is written before confirmation;
  - one backup is taken before apply;
  - matching order is zotero_key → DOI → title + year; ambiguous matches are left to the user;
  - membership and Important are only added;
  - conflict defaults keep the system value;
  - a new additive store kind `imports/`;
  - UX-CLICK on Home card/list and on the literature list;
  - synthetic fixtures only, at least 6 mutants, and a QA browser end-to-end run.
- Correction to the v1-jcas MAPPING: `publication` and `url` map to existing paper fields, not to the import record.

**Status: DRAFT.** Not dispatched. The other windows are paused tonight at the user's request (2026-12-07). Dispatch follows the user's approval.
