# D007-A230 — UI-8 Amendment 2: typography settings (DEC-154)

**Design — 2026-12-10 Europe/Berlin.**

**The user's UX-R trial on real data at `96f2cea`:** P09's §9 table and math render correctly. The spacing feels too tight.

**User decisions (DEC-154):**
- all four groups are adjustable: font size and line height; paragraph and heading gaps; table and math spacing; width and font;
- presets plus fine-tuning, persisted in the data folder;
- **bundled into the UI-8 fix round.**

See [UI-8 DESIGN Amendment 2](../handoffs/UI-8/DESIGN.md) T1–T5.

**Dispatch:** bus 165 to Execution. It supersedes bus 164 by adding Amendment 2:
- if Amendment 1 has already been delivered (seq 100), add Amendment 2 as a further commit;
- otherwise deliver both together.
