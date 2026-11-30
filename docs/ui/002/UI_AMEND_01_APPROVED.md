# UI-AMEND-01 — APPROVED: note conflict UI for the per-device sync model

**Decision:** DEC-89 = approve. The user chose it by clickable choice in the Design window on 2026-11-30 (Europe/Berlin), after answering Q-C1…Q-C4 (DEC-88 follow-up).
**Authority:** this is a versioned amendment under DESIGN_APPROVED §6.2. The frozen spec pinned at `d79eb0aa406b1596d04441d12e9f8f5ce0aff517` is **not rewritten**. This document overrides it only within the scope listed in §2.
**Normative text:** [`UI_AMEND_01_SYNC_CONFLICT_DRAFT.md`](https://github.com/zyyu1/literature-management-system/blob/217da469ec95d2d442abbd9d54e6c4aaf7393342/docs/ui/002/UI_AMEND_01_SYNC_CONFLICT_DRAFT.md) at commit `217da469ec95d2d442abbd9d54e6c4aaf7393342`, blob `1a376c6b92a358dbd1e59c6e7928605d8e202b89`. That text includes §3 A1–A9 and the §4a user answers.
**Implementation:** NOT AUTHORIZED. A separate execution G1 is required.

## 1. Decisions in force
| ID | Decision |
| --- | --- |
| UI-AMEND-01.A1 | Status labels: `Unsaved changes`, `Saved on this device`, `Syncing…`, `Synced` (remote-acknowledged), `Offline – will sync later`, `Sync failed – will retry`, `Sign-in needed`, `Conflict` (Q-C1). |
| UI-AMEND-01.A2 | A conflict is detected after a sync, when a note has 2 or more versions. The editor becomes read-only, with a banner, until the conflict is resolved. There is no save-time rejection dialog. |
| UI-AMEND-01.A3 | A list of N versions. Each version shows the device name (with "This device" on the user's own device), the time and the kind. The order is deterministic. The default version is marked for information only. |
| UI-AMEND-01.A4 | For each differing field: Use version 1…N, or Manual merge. Identical fields are collapsed. "Keep this whole version" is a shortcut. The result is always one resolve op for the whole note. |
| UI-AMEND-01.A5 | A deleted version is shown but cannot be kept (LIM-SYNC1-1). If both versions are deletes, only new content resolves the conflict. |
| UI-AMEND-01.A6 | An unreadable version is shown as unreadable and cannot be selected. |
| UI-AMEND-01.A7 | The conflict surfaces as a banner in the note detail and as a "Conflict" badge on the paper row or card. The badge does not rely on colour alone. There is no Projects Home summary (Q-C2). |
| UI-AMEND-01.A8 | After resolving, the status moves to Saved on this device, then Synced. Concurrent resolves on two devices lead back to Conflict, with an explanation. |
| UI-AMEND-01.A9 | Unsynced ops are not drafts. Local Draft Recovery is used only for editor text that was never recorded. Exporting a conflicted note is refused; exporting a single version is offered instead. |
| UI-AMEND-01.L | Layout: one field at a time with the versions stacked, on desktop and phone alike (Q-C3). Nothing is pre-selected; every differing field needs an explicit choice (Q-C4). |

## 2. Effect on the frozen register (67 decisions)
**Amended within scope:**
- UI-D005.1: the status vocabulary.
- UI-D005.1c: detection, the comparison model, resolution and the save step.

**Scope-narrowed:**
- UI-D005.1f, 1g, 1h, 1j and 1k: drafts and export.
- UI-D005.1m and 1p: focus and the phone dialog. These now apply to the N-version dialog; the rules themselves are unchanged.

**Unchanged:** all other UI-D decisions, including the five-field order, Edit/Preview, the toolbar, Key Quotes and Relink, Important, batches and layout.

## 3. Effect on the 26 acceptance scenarios
- **U6-L3-05** now reads: offline edits are saved on this device, then synced; a conflict appears after the sync; the user resolves it per field; resolves made concurrently lead back to Conflict.
- **U6-L4-02** now reads: two or three devices make concurrent note writes; every device shows the same versions and order; only explicit choices are applied; zero silent overwrite.
- **Added sub-cases:** a delete version, an unreadable version, the badge on row and card, and status transitions including Sign-in needed.

All scenarios remain NOT RUN.

## 4. Not authorized
- UI code;
- the HTTP route for notes on the sync layer;
- keep-delete;
- real data (G6/G7).
