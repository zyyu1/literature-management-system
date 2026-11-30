# D007-A150 — UI-AMEND-01 conflict UI draft published for user review (DEC-88)

**Design record — 2026-11-30 Europe/Berlin.** Parent `main@91cb514`. The user chose "写冲突界面设计草案" (DEC-88).

The draft is at [docs/ui/002/UI_AMEND_01_SYNC_CONFLICT_DRAFT.md](../ui/002/UI_AMEND_01_SYNC_CONFLICT_DRAFT.md).

**Why it is needed.** The frozen UI (UI-FREEZE-01) assumes a two-sided Local-vs-Remote conflict, found when a save is rejected. The proven per-device sync route instead produces N-version conflicts after a sync. Those versions can include deleted and unreadable versions, and a conflict can be resolved from any device.

**What the draft does.**
- **Keeps unchanged:** the five-field order, per-field choice plus Manual Merge, the phone full-screen dialog, the focus and accessibility rules, and the rule that nothing is ever silently overwritten.
- **Proposes amendments A1–A9:**
  - the status vocabulary ("Saved on this device" vs "Synced");
  - conflicts detected after a sync, with the editor read-only until resolved;
  - an N-version list;
  - per-field or whole-version resolve;
  - deleted and unreadable versions;
  - re-conflict after concurrent resolves;
  - the scope of drafts and export.
- **Lists open questions Q-C1…Q-C4.**

**Status.** DRAFT / NOT APPROVED. The frozen spec is unchanged. No Execution or QA task. Implementation is NOT AUTHORIZED.
