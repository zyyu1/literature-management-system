# UI-AMEND-02 — APPROVED: Chinese user interface for the whole system

**Decision:** DEC-100 = approve. The user chose it by clickable choice in the Design window on 2026-12-01 (Europe/Berlin), after DEC-99 (write it into the design; default Chinese with an English switch; keep UI-3).
**Authority:** a versioned amendment under DESIGN_APPROVED §6.2. The frozen spec pinned at `d79eb0aa406b1596d04441d12e9f8f5ce0aff517` is **not rewritten**; UI-AMEND-01 stays in force.
**Normative text:** [`UI_AMEND_02_CHINESE_UI_DRAFT.md`](https://github.com/zyyu1/literature-management-system/blob/b515a7f/docs/ui/002/UI_AMEND_02_CHINESE_UI_DRAFT.md) at commit `b515a7f`, blob `f96c05cd33ef77b9ba3e7c07bfd1502820a42721`: rules Z1–Z9, the glossary (§2) and the effects (§3).
**Implementation:** each UI slice still needs its own G1. This approval authorizes no code.

## Decisions in force
| ID | Decision |
|---|---|
| UI-AMEND-02.Z1 | Default language zh-CN on every user-facing surface, desktop and phone. |
| UI-AMEND-02.Z2 | Remembered per-device English switch; not synced; failure falls back to zh-CN. |
| UI-AMEND-02.Z3 | Complete coverage of interface text, including accessibility text and messages. |
| UI-AMEND-02.Z4 | User content is never translated. |
| UI-AMEND-02.Z5 | Formats follow the language; ordering and search results do not. |
| UI-AMEND-02.Z6 | Approved English wording is the `en` string; translations never change behaviour, counts or warnings. |
| UI-AMEND-02.Z7 | Shortcuts and export file names unchanged. |
| UI-AMEND-02.Z8 | CJK typography: wrap, never truncate. |
| UI-AMEND-02.Z9 | Every slice: key parity, hard-coded-text scan, UX-R in zh-CN with one switch to English and back. |
| UI-AMEND-02.G | The §2 glossary is binding for zh-CN. |

Acceptance: the 26 scenarios run in zh-CN by default; U-L10N-01 is added. All scenarios remain NOT RUN.
