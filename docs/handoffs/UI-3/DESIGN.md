# UI-3 — Chinese sandbox page (default zh-CN, manual English switch) — spec (G1; DEC-98)

## 1. Scope
**Base:** the PR #18 merge commit M18 (recorded by Management). Branch `exec/UI-3-zh-sandbox`.

**May change:** `packages/ui-02-sandbox/web/**`, `packages/ui-02-sandbox/scripts/dev-sandbox.mjs`, `packages/ui-02-sandbox/README.md`, the static-file whitelist in `packages/ui-02-sandbox/src/gateway.mjs` (only to serve new `web/` files), `packages/ui-02-sandbox/test/**` and `packages/ui-02-sandbox/scripts/{mutation-check,verify-candidate-scope}.mjs` (new tests, mutants and the new Base), and `docs/handoffs/UI-3/QA_HANDOFF.md`.

**Must not change:** every other path, including `packages/ui-01-note-conflict/**` (UI-1 is byte-unchanged; its `en.mjs`/`zh-CN.mjs` are used as they are), every WP and WP-SYNC package, `tools/**`, and the gateway's security behaviour (U2-01 must still pass unchanged in meaning).

## 2. Behaviour
1. **Page strings.** Add `web/page-strings.mjs` with frozen `en` and `zh-CN` objects for every visible text the page itself owns: title, headings, the paper-list label, "Sync now", "No research note", "Research note unavailable", feedback messages, DEV labels and DEV button texts, device header, and the language switch. Conflict UI, status and field names keep coming from UI-1 `i18n`.
   - Chinese DEV buttons keep the `DEV · ` prefix, e.g. `DEV · 写入编辑 A`, `DEV · 写入编辑 B`, `DEV · 删除笔记`, `DEV · 设为不可读`, `DEV · 离线`, `DEV · 上线`, `DEV · 撤销密码`, `DEV · 恢复密码`.
   - Paper tuples (`user/fakeLib01/XFAKE001` …) are identifiers and stay untranslated.
2. **Default and switch.**
   - First visit: **zh-CN**. `<html lang>` follows the active language (`zh-CN` / `en`).
   - A labelled switch in the page header: `中文 / English` (an accessible button pair or a `<select>` with a `<label>`).
   - Switching re-renders **everything** without reload: page strings, `lms-sync-status`, banner, badges, field labels, the DEV field `<select>`, and an **open** conflict dialog (reconfigure it with the new strings while keeping the user's choices and the model state).
   - The choice is remembered in `localStorage` key `lms.ui.lang`, read and written inside `try/catch`; any failure or unknown value falls back to zh-CN. Nothing else is stored.
3. **Dates** in the dialog follow `document.documentElement.lang` (UI-1 already uses it).
4. **Startup reason (from A164 §2).** On failure `dev-sandbox.mjs` still exits non-zero but prints one extra line naming a non-secret reason category, e.g. `reason: fixture bytes differ (check that the checkout uses LF line endings: git config core.autocrlf false)` or `reason: port/bind refused`. Never print secrets, URLs with credentials, or stack traces containing them.
5. **README:** a short "Windows checkout" note (LF line endings; the exact re-checkout commands) and the language switch.

## 3. Required tests (Node, WSL `run-offline.sh`)
| ID | Requirement |
|---|---|
| U3-01 strings parity | `page-strings.mjs` `en` and `zh-CN` have identical key sets, no empty values, frozen; every Chinese value contains CJK characters except identifiers/prefix-only keys listed explicitly. |
| U3-02 no hard-coded text | Static scan of `web/index.html` and `web/app.mjs`: no user-visible English literal outside `page-strings.mjs` (allow-list only for identifiers, the `DEV · ` prefix and `English` in the switch). |
| U3-03 default and persistence | Pure helper `pickLanguage(stored)` → `zh-CN` for missing, unknown or throwing storage; `en` only for the stored value `en`. Write path wrapped in `try/catch`. |
| U3-04 switch re-render | Through the real gateway (as in U2-02): page served; DOM-free model test that applying `en` then `zh-CN` yields the expected labels for status, banner, badge, fields, DEV field options and an open dialog with preserved selections. |
| U3-05 startup reason | CRLF-converted fixture copy → exit ≠ 0 and the reason line; stdout/stderr contain no synthetic secret (checked against the generated secrets in-process). |
| U3-06 regressions | U2-01…U2-05 unchanged in meaning; UI-1 13/13; all upstream suites. |

Mutants (≥ 4, all killed): default language `en`; storage exception not caught; a page key missing from `zh-CN`; dialog not reconfigured on switch; startup reason printing a secret.

Audit: base M18 path set byte-identical except the allowed paths; count-neutral negatives as in UI-2.

## 4. UX-R3 (user, after G3)
Same sandbox run as UX-R2 (LF checkout). Check: first load is Chinese; every text on the page is Chinese except paper identifiers; the switch to English and back works with a conflict dialog open; the choice is kept after reload; desktop and phone widths; text wrapping of Chinese labels.

## 5. Gates
G2 (Execution, WSL) → G3 (QA's own semantic file importing only `web/page-strings.mjs` and `src/`, own static scan, ≥ 3 QA mutants) → UX-R3 → G4 → G5 with user approval.

**Not in this slice:** the note editor and the rest of Module 002; product i18n framework; languages other than zh-CN/en.
