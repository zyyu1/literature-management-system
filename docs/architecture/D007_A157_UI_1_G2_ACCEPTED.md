# D007-A157 — UI-1 G2 ACCEPTED at exact `73885bb` (PR #17); targeted G3 released; UX-R in parallel (DEC-93=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@ed59696`, Execution74. The user decided by clickable choice. Receipt and ruling are in one commit (A47 R1).

## 1. Evidence
Sources: Execution74 and [#7292446335](https://github.com/zyyu1/literature-management-system/pull/17#issuecomment-7292446335), at exact `73885bbd3fb99e10bc3e87271bc28f08c525dd15`, Base `673d2a6` (A153/A154/A155).
- Environment: WSL, with 14/14 probes.
- Syntax: 16 modules.
- Suite: **13/13**.
- Seven synthetic scenarios were checked in Node. They cover the digest summary, per-version retry, Resolve blocked until loading finishes, the fake-API 412, byte-faithful manual text, the 307,200-byte boundary, and refusal of an oversize reply.
- Upstream suites pass.
- Audit: 472 base, 21 additions, 0 replacements; 6 negatives; import rules pass.
- Mutants: **15/15**.

## 2. Design independent re-check
Run on cloud Linux, local branch at the exact HEAD.
- **Tests and scope.**
  - Suite: 13/13.
  - Audit: `AUDIT=PASS`, with the same counts.
  - Mutants: `MUTATION_SUMMARY killed=15/15`.
  - `673d2a6..73885bb` contains only the package and `QA_HANDOFF`.
- **Static checks.**
  - No external URL. The only URL is the printed 127.0.0.1 address.
  - No `innerHTML` in `src/` or `demo/`.
- **Demo server smoke test.**
  - It binds `127.0.0.1` on an ephemeral port.
  - The CSP is `default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'`, with `nosniff`.
  - An encoded traversal request returns 404.
- **Headless Chrome screenshots** of the "3 versions incl. delete" scenario at desktop width (1280) and phone width (390). They show:
  - the per-field stacked versions;
  - the "this device" and "shown by default" markers;
  - the delete card with the LIM-SYNC1-1 hint;
  - the manual merge box;
  - the pending-field count;
  - a full-screen phone layout with reachable actions.

  The screenshots were sent to the user as a preview. They are not the UX-R review.

## 3. Ruling and DEC-93 = A
**UI-1 G2 ACCEPTED** at exact `73885bb`.

- **Targeted independent G3 (QA, WSL).** Conditions: first and only `ls-remote refs/pull/17/head`; local branch of the same name; all inside `run-offline.sh`. QA must deliver:
  - the suite and the upstream suites;
  - **QA's own semantic file**, importing only `src/model`, `src/api` and `src/i18n`, one assertion per row of UI-1 §2 U1-01…U1-08 and both amendments;
  - its own review of the static scans (U1-09) and of `serve-demo`, covering bind, traversal and CSP;
  - the audit negatives;
  - mutants 15/15, plus ≥ 3 QA mutants on `src/`.
- **UX-R runs now, in parallel (user).** The user runs the demo in WSL and works through the README checklist for scenarios (a)–(g), at desktop width and phone width. The user then answers with pass or a list of changes. G4 requires both G3 PASS and UX-R pass.

**Bounds.** No live request; no real data; only this slice is authorized; G6/G7 NOT_AUTHORIZED.
