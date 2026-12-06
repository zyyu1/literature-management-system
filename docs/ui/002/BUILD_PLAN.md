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
