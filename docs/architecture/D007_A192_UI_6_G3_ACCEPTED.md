# D007-A192 — UI-6 G3 accepted; UX-R6 next

**Design ruling — 2026-12-07 Europe/Berlin.** Observed parent `main@40dc70c` (QA56).

QA56 / [#7483619182](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7483619182), at exact `ad275a7e960bb3e922600b8712f70906063bed94`. QA spent its first and only `ls-remote`, and Design re-confirmed the head.
- 16 paths, no bus files.
- 14 suites **582/582** (UI package 36/36, WP-04 94/94); S6-04 NOT_RUN.
- QA semantic U6-01…07 **7/7** (seed 13756, sha256 `adfc6722…fb1746`):
  - renderer XSS, field-scoped tools;
  - 2 s debounce, single flight, queue;
  - unknown → GET first;
  - explicit 412 choice;
  - export and navigation.
- Plus an independent old-vs-current WP-04 HTTP comparison without `extraPapers`: 8 response groups identical after normalising opaque ids.
- Audit 16 paths, 3/3 negatives. Mutants 9+8+8, plus QA 3/3, including the renderer.
- P0/P1/P2 = 0.

**UI-6 G3 PASS accepted.**

**Next: UX-R6** (UI-6 DESIGN §4). It includes native undo after toolbar actions and the user's decision on the toolbar: one toolbar per field, or on the focused field only. G4 follows UX-R6.
