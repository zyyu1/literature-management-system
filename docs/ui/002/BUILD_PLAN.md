# Module 002 — page build plan (DEC-104, DEC-105)

**Status:** order approved by the user on 2026-12-06 (DEC-105 Q1=A). Each page is its own slice with G1 spec → user approval → G2 → G3 → UX-R in zh-CN (UI-AMEND-02 Z9) → G4 → G5 with user approval. Approving this plan authorizes no code.

| Order | Page / slice | UI decisions | Backend today | Backend work needed |
|---|---|---|---|---|
| P1 | **Projects Home** (`UI-4`) | UI-D001, D002 (create/edit/archive/restore), D003 | WP-03 R1: list, create, rename, archive, restore | Description, created/updated times, per-Project reading-status counts — **in the same slice** (DEC-105 Q2=A) |
| P2 | **Project Literature List** | UI-D004, D004.1–.3a, D004.2, D004.3-R1 … R1j, D004.3h/i | WP-03 R1: papers, reading status, Important | Probably none for the read/sort/search/star path |
| P3 | **Literature Detail + Research Note editor** | UI-D005, D005.1, D005.1a–p (+ UI-AMEND-01 conflict UI from UI-1) | WP-04 R1, SYNC-1…7 | Local-draft storage rules in the browser |
| P4 | **Select mode, batches, destructive actions** (incl. permanent Project delete, unlink) | UI-D004.3b, -R1, 3c–g, 3j–m, R1k–n, D002 delete | R2 negative-only | Batch ledger, step-up second confirmation, unlink scopes |
| P5 | **Key Quotes + Zotero highlights** | UI-D005.2, 2a–k | none | Blocked on Zotero API/annotation feasibility (DESIGN_APPROVED §5) |
| P6 | **Zotero import** | U6-L2-02 | none | Blocked on Zotero API feasibility |

All slices run on synthetic data over loopback. Using real Zotero data and real Nutstore storage needs separate integration and deployment decisions (G6/G7), which are not authorized.

**Permanent Project delete** moves to P4 with the other destructive actions (DEC-105 Q4=A). P1 offers archive and restore only.

## Added 2026-12-07 — offline note template and later import (DEC-117)
The user reads papers now, before the system is ready. Design issued **template v1**, stored at [`docs/templates/literature-note-v1/`](../../templates/literature-note-v1/):
- one Markdown file per paper, with YAML front matter for identity, Projects, Important and reading status;
- the five fixed note headings (UI-AMEND-02 glossary);
- Key Quotes as blockquotes with a page;
- one Project list.

**P-IMP (import of template v1)** is a future slice and needs its own G1 and user approval.
- Before any write, it shows a preview: which papers are created or updated, which are unmatched, and the format errors.
- It matches papers by `zotero_key`, then DOI, then title + year.
- It never overwrites an existing note: a per-field choice is used (UI-AMEND-01 rules).
- Imported quotes are kept as *unmatched quotes* until P5 links them to Zotero highlights.

P-IMP comes after P3 and the real-data step, and before or with P5. Template changes must keep v1 files importable.

**Profile `v1-jcas` (2026-12-07, DEC-122):** the user's detailed JCAS template is accepted as a second import profile. Mapping: [`docs/templates/literature-note-v1-jcas/MAPPING.md`](../../templates/literature-note-v1-jcas/MAPPING.md). P-IMP must support both `v1` and `v1-jcas`.

**P-IMP bundled UX item UX-CLICK (2026-12-07, user request from first real use):**
- On the project Home **card** view, the whole card is the click target for opening the project, and the separate `打开`/`Open` link is removed.
- The same whole-row click applies to the Home **list** view and to the **literature list** inside a project (it opens the paper detail).
- Inner controls (编辑, 归档, Important, reading status, …) keep their own action and do not trigger navigation.
- Keyboard: the card or row is focusable and opens on Enter.
- The spec belongs in the P-IMP G1.
