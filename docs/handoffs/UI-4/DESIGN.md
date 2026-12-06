# UI-4 — Projects Home (P1) — spec (G1; DEC-106)

**Status:** APPROVED by the user on 2026-12-06 (DEC-106=A, A173). Dispatch follows the UI-3 G5 closure (M19).
**Inputs:** DESIGN_APPROVED (UI-D001, UI-D002 minus delete, UI-D003), UI-AMEND-02 (zh-CN default), BUILD_PLAN P1, DEC-105: backend in the same slice; default sort "recently updated first"; delete deferred to P4.

## 1. Scope
**Base:** `main` at dispatch (it must contain M19). Branch `exec/UI-4-projects-home`.

**Part A — backend (synthetic contract double).** Extend WP-03 R1 into **WP-03-R1b** inside `packages/wp-03-guarded-r1-writes/`:
- Project projection adds `description` (string, default `""`), `createdAt`, `updatedAt` (ISO, from the synthetic clock), and `statusCounts` `{toRead, reading, read}` over the Project's associations, using the **global** reading status.
- `POST /projects` accepts an optional `description` (≤ 2,000 chars after NFC; trimmed; control characters rejected).
- `PATCH /projects/{id}` adds one intent, `SET_DETAILS`, with `name` and/or `description`, guarded by `If-Match` like `RENAME`.
- `updatedAt` advances on create, any successful Project PATCH, and any successful reading-status or Important write on one of its associations.
- **Frozen fixtures stay byte-identical.** Descriptions for synthetic Projects come from a new overlay, `docs/handoffs/UI-4/fixtures/ui04.v1.json`, which is synthetic-only and sha256-pinned in the README.
- Every existing WP-01…04 and WP-SYNC test keeps passing unchanged in meaning. Existing routes keep their old fields; the new fields are additive.

**Part B — page.** New package `packages/ui-04-projects-home/`:
- a zero-dependency HTML/JS page;
- a loopback gateway with the same guards as UI-2 (127.0.0.1 only, Host/Origin checks, CSP, `no-store`);
- `scripts/dev-home.mjs` for the user review, printing one loopback URL;
- strings from a page-strings module with `zh-CN` and `en`, and the glossary terms of UI-AMEND-02.

**Must not change:** UI-1, UI-2 packages, WP-01/02/04, all WP-SYNC packages, `tools/**`, frozen fixtures.

## 2. Behaviour
1. **Views (UI-D001).** Card grid by default and a visible `卡片 / 列表` switch. Both views show the same Projects and actions. The phone layout is single-column. The view choice is **session-only**; persistent Home preferences are not approved.
2. **Information (UI-D003).** Each Project shows:
   - name;
   - description, if any;
   - the total linked items;
   - 未读 / 在读 / 已读 counts;
   - a progress bar, read ÷ total.

   An empty Project shows `0` and the empty-state text `暂无文献`, never invented progress. Numbers use the active locale.
3. **Search.** Case-insensitive substring over name and description, after NFC normalization; Chinese works as typed. The result count is shown separately from the total, e.g. `显示 3 / 共 8 个项目`.
4. **Sort.**
   - Keys: `最近更新` (**default**, `updatedAt` descending), `名称` (`Intl.Collator('zh-CN')`, ascending), `创建时间` (newest first), each with an ascending/descending toggle.
   - Ties are broken by Project id. Per UI-AMEND-02 Z5 the order does not depend on the UI language: the name collator is always `zh-CN`.
5. **Archived.** A `查看已归档` switch (active / archived / all), mapped to `state=`. Archived items are labelled `已归档` and stay restorable.
6. **Actions (UI-D002 without delete).**
   - `新建项目`: name required, description optional; inline field validation.
   - `编辑`: name and description; `If-Match`.
   - `归档` / `恢复`.
   - Each action shows a busy state and changes the UI only after the server confirms. On `412` the page shows `项目已在别处更改，请刷新后重试` and reloads that Project; no silent overwrite.
   - No delete control appears in this slice.
7. **Language (UI-AMEND-02).** Default zh-CN, an English switch remembered in `lms.ui.lang`, the same rules as UI-3. User content (Project names and descriptions) is never translated.
8. **Accessibility.** Keyboard reachable; dialogs trap and restore focus; `aria-live` messages for results and errors; labels on every control; 200 % zoom without loss.

## 3. Required tests (Node, WSL `run-offline.sh`)
| ID | Requirement |
|---|---|
| U4-01 backend fields | New fields and counts are correct for every synthetic Project, including an empty one and an archived one; global status counts are shared across Projects. |
| U4-02 writes | Create with description; `SET_DETAILS` with `If-Match` (success, stale `412`, archived rules as in R1); validation limits; `updatedAt` advances exactly on the listed events. |
| U4-03 compatibility | All WP-03 R1 tests unchanged in meaning; old projections still contain their old fields; frozen fixtures byte-identical. |
| U4-04 page model | Pure functions: filter, search (NFC, case), sort (three keys × two directions, stable ties), progress (empty = 0), shown/total count. |
| U4-05 gateway and CLI | Same guard set as UI-2 U2-01; CLI prints one loopback URL and no secret. |
| U4-06 strings | zh-CN/en parity, CJK check, no hard-coded page text, glossary terms used. |
| U4-07 confirmed-only UI | A simulated slow, failed or `412` response never shows the change as done. |
| U4-08 regressions | All upstream suites plus UI-1/UI-2. |

Mutants (≥ 6, all killed): wrong progress denominator; `zh-CN` collator replaced by the UI language; search ignoring description; optimistic update before confirmation; `updatedAt` not advanced by a reading-status write; delete control present.

Audit: base path set byte-identical except the allowed paths; count-neutral negatives.

## 4. UX-R4 (user, after G3)
Run `dev-home.mjs` from an LF checkout. Check:
- card/list switch;
- search in Chinese and English;
- the three sorts;
- archived view and restore;
- create and edit with a description;
- the stale-edit message: edit the same Project in two tabs;
- phone width;
- the English switch and back.

## 5. Not in this slice
Permanent delete (P4); the literature list (P2); real data; persistent Home preferences.

## Amendment 1 (2026-12-06, A175) — WP-04 Q4-12 pin update
**Defect in this spec:** §1 required the WP-03-R1b edits but forbade any WP-04 change. WP-04 `test/q4-12-upstream-regression.test.mjs` is a long-lived regression that pins the exact blob IDs of every WP-03 file, so any authorized WP-03 change makes it fail on `main` forever (Execution82: WP-04 90/91).

**Correction (implements DEC-106):** the allowed paths add **exactly one file**, `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`. In it, only the values of the protected-inventory entries for the **9** WP-03 paths changed by this slice may change, each to that path's blob at the candidate head:
- `README.md`, `package.json`;
- `src/contract.mjs`, `src/fixtures.mjs`, `src/model.mjs`, `src/server.mjs`;
- `support/harness.mjs`;
- `test/project-writes.test.mjs`, `test/transport.test.mjs`.

No key, other value, count (WP-03 stays 103/103), test name or logic may change. This keeps Q4-12's meaning: WP-04's protected dependencies equal the approved WP-03 revision, now R1b.

**Added checks:**
- U4-03 now also requires WP-04 **91/91**.
- The UI-4 scope audit verifies that the Q4-12 file differs from Base only in those 9 values, each equal to the head blob.
- A count-neutral negative: changing any other line in that file must fail the audit.

Execution continues on the same branch with a new commit and re-reports G2.

## Amendment 2 (2026-12-06, A178) — fix round before G4 (DEC-108=A)
Base for the fix: candidate `21cb241`. One additional commit on `exec/UI-4-projects-home`; the allowed paths stay those of §1 and Amendment 1.
1. **UI4-UX-001: sort demo data.** UX-R4 found that 最近更新 and 创建时间 sorts, in both directions, show no change: all three synthetic Projects share `createdAt`/`updatedAt` `2030-01-02T03:04:05.000Z`.
   - Give each synthetic Project distinct synthetic `createdAt` and `updatedAt` values through the UI-4 overlay `docs/handoffs/UI-4/fixtures/ui04.v1.json`. The frozen fixtures stay unchanged; update the README sha256.
   - Order them so that the 最近更新, 创建时间 and 名称 orders differ from each other.
   - Writes must still move `updatedAt` past the current maximum: a synthetic monotonic clock.
   - Add tests: for each key, ascending is the exact reverse of descending when keys are distinct; after a write, the Project is first under 最近更新 descending.
2. **UI4-QA-001: focus.** After a successful create, edit, archive or restore and the final re-render, restore focus to the same Project's corresponding control, or to the card or row heading when that control no longer exists in the current view, e.g. after archiving in the active view, and announce the result via `aria-live`. Add a DOM-free test of the focus-target choice.
3. **UI4-D-001: wording.** The total reads `共 N 篇文献` in zh-CN; `N papers` or the existing approved en string in en. Strings parity still holds.

Mutants: add ≥ 2 (equal timestamps restored in the overlay; focus target dropped). All earlier tests stay green.

**Verification:**
- Execution: targeted G2 on the new head — full suites, mutants, audit.
- QA: targeted G3 limited to the delta plus all suites.
- Design: headless screenshots of each sort order.
- No further UX-R by the user (the user chose this at DEC-108).
