# UI-AMEND-01 — Note conflict UI for the per-device sync model (DRAFT for user review)

**Status: DRAFT — NOT APPROVED.** Author: Design window, 2026-11-30 (DEC-88). This draft does **not** change the frozen Module 002 specification (UI-FREEZE-01, pinned at `d79eb0aa406b1596d04441d12e9f8f5ce0aff517`). It becomes binding only through a user-approved `UI-AMEND-01` decision, per DESIGN_APPROVED §6. **No implementation is authorized.**

## 1. Why an amendment is needed
The frozen note-saving and conflict decisions (UI-D005.1, 1c, 1f–1k, 1m, 1p) assume a **shared remote note guarded by a stale-write check**:
- the editor saves to one remote record;
- if another device saved first, the save is **rejected**;
- the user compares **Local Draft vs Remote Saved Version** (two sides).

The storage route that was proven instead (A114 shared-file CAS NO-GO, A119 per-device GO, SYNC-1..6 on `main`, live smoke GO in A144) works differently:

| Frozen assumption | Per-device sync reality |
| --- | --- |
| A save goes straight to the remote store and can be rejected | A save is accepted on this device as an op; it reaches other devices on the next sync |
| A conflict is found at save time, two-sided | A conflict appears **after a sync**, when a note has **two or more current versions** (heads) from different devices |
| "Remote Saved Version" is one thing | There can be **N versions**, including a **deleted** version or an **unreadable** version (written by a newer app) |
| Resolve = choose fields, then save with a revision check | Resolve = **one resolve op** (whole-note fields, or keep one version) from **any** device; two devices resolving at the same time produce a new conflict |
| "Saved" = the remote write was acknowledged | Two moments exist: recorded **on this device**, and **synced** (listed in this device's remote HEAD) |

## 2. What stays exactly as frozen
- The five fields in canonical order: Research Question, Arguments & Content, Theories & Methods, Contributions & Innovations, Limitations.
- Per-field choice plus Manual Merge in the same Markdown source format. Text is never silently picked or destroyed.
- Phone: a full-screen, viewport-fitted dialog with an independently scrollable body (UI-D005.1p). Desktop/tablet: a bounded, centred dialog.
- Focus, keyboard and screen-reader rules (UI-D005.1m). Focus moves never choose, save or discard.
- **Not Now / Cancel / Escape** keeps the conflict unresolved and loses nothing.
- Nothing is overwritten silently. "Synced" is shown only after the remote acknowledgement.
- Export of a saved note (UI-D005.1e/g/k) is unchanged when the note has a single version.

## 3. Proposed changes (A1–A9)

**A1. Save status vocabulary** (amends UI-D005.1). See open question **Q-C1** below.
Proposed labels:

| State | Meaning |
| --- | --- |
| `Unsaved changes` | Typing is not yet recorded on this device |
| `Saved on this device` | Recorded locally; waiting to sync |
| `Syncing…` | A sync is in progress |
| `Synced` | Remote acknowledgement received; replaces the frozen `Saved` |
| `Offline – will sync later` | No connection; changes are kept on this device |
| `Sync failed – will retry` | A transient error; retry is automatic, with capped backoff |
| `Sign-in needed` | The app password was rejected (`AUTH_REQUIRED`); sync stops until it is replaced in settings |
| `Conflict` | The note has two or more versions |

**A2. When a conflict appears** (amends UI-D005.1c, detection).
- No save-time rejection dialog. A conflict is detected after a pull, when the note has two or more heads.
- While a note is in conflict, its editor becomes **read-only** with a banner: "This note was changed on another device at the same time. Choose what to keep."
- Writes are refused until the conflict is resolved. This matches WP-SYNC-3 `NOTE_IN_CONFLICT`.

**A3. Version list** (generalises Local vs Remote to N versions).
Each version card shows:
- the device display name, with a "This device" marker on the user's own device;
- the time of the change;
- the kind: edited, created, merged, deleted or unreadable.

The order is deterministic and the same on all devices. The **default version** (by the WP-SYNC-1 rule, an edit beats a delete) is marked "shown by default", but it is **not pre-selected** as the resolution. See **Q-C4**.

**A4. Per-field resolution** (keeps UI-D005.1c's per-field idea).
- For each field, choose **Use version 1…N** or **Manual merge**.
- Fields that are identical in all versions are collapsed as "Same in all versions" and need no choice.
- A shortcut, **Keep this whole version**, maps to resolve `keep`.
- The result is always written as **one** resolve op covering the whole note.

**A5. Deleted versions.**
- A deleted version is shown as "Deleted on ‹device› at ‹time›" and offers no field choices.
- **Keep deleted** is not offered in this version (LIM-SYNC1-1). The dialog says so in one line: "To delete this note, resolve first, then delete it."
- When both versions are deletes, only a whole new content can resolve the conflict, then the note can be deleted again. This matches the WP-SYNC-3 contract.

**A6. Unreadable versions.**
- Shown as "A version from ‹device› cannot be read by this app version".
- Visible for information only, never selectable, never shown as empty text.

**A7. Where conflicts surface.** See **Q-C2**.

**A8. After resolving** (amends UI-D005.1c, save step).
- The status becomes `Saved on this device` and then `Synced`.
- If another device resolved the same conflict at the same time, the note returns to **Conflict**, with an explanation: "This note was also resolved on ‹device›. Choose again."
- No blind overwrite.

**A9. Drafts and export** (scopes UI-D005.1f/g/h/j/k).
- An unsynced local *op* is not a "draft". The engine keeps it until it is synced, and A1 shows its status.
- The frozen Local Draft Recovery dialog remains only for editor text that was never recorded on this device, for example after an app crash during typing.
- Exporting a conflicted note is refused, as in WP-SYNC-3. The dialog offers "export a single version" instead. See **Q-C3**.

## 4. Open decisions for the user
- **Q-C1:** status labels — the A1 set, or keep the frozen `Saved` wording meaning "synced"?
- **Q-C2:** where conflicts are shown:
  - (a) the note detail only;
  - (b) the note detail, plus a badge on the paper row or card;
  - (c) (b), plus a "Conflicts (n)" entry on the Projects Home.
- **Q-C3:** the desktop layout for N versions:
  - (a) side-by-side columns, up to 3 visible with horizontal scroll;
  - (b) one field at a time, with the versions stacked under it.
- **Q-C4:** pre-selection:
  - (a) nothing pre-selected; the user must choose every differing field;
  - (b) the default version pre-filled; the user confirms or changes.

## 4a. User answers (2026-11-30, clickable, Design window)
- **Q-C1 = separate states.** `Saved on this device` → `Syncing…` → `Synced`, plus `Offline – will sync later`, `Sync failed – will retry`, `Sign-in needed` and `Conflict` (A1 as written).
- **Q-C2 = note detail + paper badge.** A banner in the note detail, plus a non-colour-only "Conflict" badge on the paper's desktop row and mobile card. No Projects Home summary.
- **Q-C3 = one field at a time, versions stacked.** Desktop uses the same per-field, stacked layout as the phone, inside the bounded dialog.
- **Q-C4 = no pre-selection.** Every differing field needs an explicit choice. The "shown by default" marker is informational only.

## 5. Effects on the frozen register (if approved)
- **Amended:** UI-D005.1, UI-D005.1c, and the scope of UI-D005.1f/g/h/j/k/m/p.
- **Acceptance scenarios reworded:** U6-L3-05 (offline draft, remote conflict, merge) and U6-L4-02 (concurrent note writes, two devices).
- **Added:** cases for three devices, delete versions, unreadable versions and concurrent resolves.
- No other UI-D decision changes. Relink, Important and the batch decisions are untouched.

## 6. Not authorized by this draft
UI code; the HTTP route for notes on the sync layer; keep-delete (LIM-SYNC1-1); real data (G6/G7).
