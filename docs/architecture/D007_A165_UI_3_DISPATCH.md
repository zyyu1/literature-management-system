# D007-A165 — UI-3: Chinese sandbox page, default zh-CN with a manual English switch (DEC-98)

**Design ruling — 2026-12-01 Europe/Berlin.** The user asked "给 UI 加一个中文版" and decided by clickable choice:
- **Q1 = A:** merge UI-2 first (A164); Chinese is a separate slice, so the evidence for UI-2 stays intact.
- **Q2 = A:** the whole sandbox page in Chinese — status, conflict banner and badge, dialog, paper list, note fields, messages, and the DEV panel.
- **Q3 = A:** **default Chinese**, with a visible manual switch to English that is remembered.

UI-1 already ships `src/i18n/zh-CN.mjs` (key parity with `en.mjs`, covered by UI-1 tests and QA33), and the UI-2 gateway already serves `/ui-1/i18n/zh-CN.mjs`. The work is therefore in the UI-2 page only. **UI-1 stays byte-unchanged.**

Spec: [UI-3 DESIGN](../handoffs/UI-3/DESIGN.md). Gates: G2 → G3 → UX-R3 (user) → G4 → G5 with user approval.

**Start condition:** Execution starts after Management records the PR #18 merge commit (M18); M18 is the Base. The QA post-merge regression on M18 (A164 §4) runs independently.

Bounds: loopback only; no live request; no real data or auth; Module 002 remainder NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED.
