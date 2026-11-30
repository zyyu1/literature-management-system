# D007-A131 — WP-SYNC-3 G2 ACCEPTED at exact `4d670ea` (PR #12); targeted G3 released (DEC-74=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@8a8a4d6` (Execution53). Acted on an explicit user poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
- **Execution53** (`8a8a4d6`) and PR #12 G2 [#7281318142](https://github.com/zyyu1/literature-management-system/pull/12#issuecomment-7281318142) at exact HEAD `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`; read in full, they agree. The evidence commit is `f06601e`; `f06601e..4d670ea` touches `QA_HANDOFF.md` only. Base `6fc4a71` (Board93).
- **Management90** recorded a different migrated Execution session that could not reach GitHub (network disabled). That session produced nothing remote; the delivery comes from a working session. No effect on this G2.
- **Run conditions:** A59 15:12:40–15:17:09, probes 20/20, Node v22.23.5 x64, non-elevated.
- **Results:**
  - WP-SYNC-3 **47/47**; WP-SYNC-1 **60/60**; WP-SYNC-2 **56/56**;
  - WP-01..04 with `--test-concurrency=1`: **67/44/103/91** — Q4-12 passed this time;
  - audit PASS: 373 base paths, 19 additions, 0 replacements, `checkoutCrlfPaths=0`; negatives **6/6**;
  - mutants **18/18**;
  - S3-10, seeds 1–200: 3391 ops accepted and present, 200/200 converge.
- **Disclosure:** the Windows checkout first expanded 307 base paths to CRLF. They were restored to the LF base blobs before commit.

## 2. Design independent re-check
Cloud Linux, Node v22.23.5, local branch `exec/WP-SYNC-3-notes-bridge` at exact `4d670ea`:
- 47/47, 60/60, 56/56;
- `CANDIDATE_SCOPE_OK` with the same counts; `NEGATIVE_SELF_CHECKS_OK checks=6`;
- `MUTATION_SUMMARY killed=18/18`;
- no `net/http/https/dns` import;
- `6fc4a71..4d670ea` = package + `QA_HANDOFF` only.

## 3. Decisions beyond §3 (README), accepted by the user (DEC-74)
1. A single unreadable head returns `{exists:true, fields:null, revision}`; export is refused with `NOTE_UNREADABLE`.
2. Export of a paper that is not in the WP-02 catalog is refused with `UNKNOWN_PAPER`.
3. `resolve` without a conflict is refused with `NO_CONFLICT`. A delete-vs-delete conflict is shown as a conflict and can be resolved by `{fields}` only.
4. An update of a deleted note is refused with `STALE_REVISION` (`currentRevision:null`); recreating the note uses `{create:true}`.

These become part of the WP-SYNC-3 contract.

## 4. Ruling
**WP-SYNC-3 G2 ACCEPTED** at exact `4d670ea`. Limitations: LIM-SYNC1-1, LIM-P0S-4, synthetic only.

## 5. DEC-74 = A — targeted independent G3 (QA)
Conditions:
- Exact `4d670ea`: first and only `ls-remote refs/pull/12/head` after the Management dispatch.
- Run on a local branch named `exec/WP-SYNC-3-notes-bridge`.
- A59 offline, pinned Node, non-elevated, `--test-concurrency=1` everywhere.

Items:
1. **Suites:** WP-SYNC-3 47/47; WP-SYNC-1 60/60; WP-SYNC-2 56/56; WP-01..04. If Q4-12 fails on the nested guard, A103 carry with tree proof.
2. **QA's own semantic file.** It is written by QA, kept in scratch, its SHA-256 is published, and it **must not import anything from `support/` or `test/` of any package**: only `src/` exports. It has one assertion per row:
   - noteId determinism and distinctness;
   - each text rule (byte fidelity, boundaries, U+0000, lone surrogate);
   - create/update/`NOTE_EXISTS`/`STALE_REVISION`/delete/recreate;
   - two-device propagation;
   - a concurrent-edit conflict that refuses write and export;
   - resolve by keep and by fields on a third device, and concurrent resolves;
   - delete vs edit (edit default, keep-delete refused, zero DELETE);
   - restart equality;
   - export byte-identical to the WP-04 renderer;
   - the four §3 decisions;
   - no op created by any failed write.
3. **QA convergence:** ≥ 200 new seeds (not 1–200), 3 devices, faults on.
4. Byte/scope proof; audit with count-neutral negatives; no-network scan.
5. Mutants 18/18 plus ≥ 3 QA mutants.

Report itemized (DEC-27). Then Design G4; G5 merge needs the user's approval.

**Bounds:** no network, no real data or credentials, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
