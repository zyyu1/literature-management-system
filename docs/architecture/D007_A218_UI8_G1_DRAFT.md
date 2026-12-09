# D007-A218 — UI-8 G1 draft (Typora-style block editing, Markdown renderer, vendored KaTeX); UI-7 / UI-8 split

**Design — 2026-12-09 Europe/Berlin.**

**User decisions:**
- Typora-style **block-by-block live rendering**;
- **KaTeX vendored**: 0.16.47, MIT, offline, SHA-256 pinned;
- the UI-7 note fields are confirmed as the existing five plus 核心英文原文 and 其他.

**Design: split into two slices.**
- **UI-7** covers the outline layout, the new fields, links, input clean-up and import mapping v2.
- **UI-8** covers the renderer, KaTeX and the block editor. Dispatching it separately keeps each G2/G3 reviewable and lets the user get the layout first.

**Specs:** [UI-7](../handoffs/UI-7/DESIGN.md) and [UI-8](../handoffs/UI-8/DESIGN.md), both drafts awaiting user approval.
