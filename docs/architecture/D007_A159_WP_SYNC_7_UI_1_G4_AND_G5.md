# D007-A159 — WP-SYNC-7 and UI-1 G4 PASS_LOCAL; combined G5 for both approved (DEC-94=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@717c2cf` (QA44). The user polled, then decided by clickable choice. Receipt and ruling are in one commit (A47 R1).

## 1. QA44 targeted G3s — accepted
Both reports were read in full. Each started from the first and only `ls-remote` and ran on a local branch with the same name, in WSL, with 22 probed groups.

**WP-SYNC-7** at exact `224b0df` ([#7292956176](https://github.com/zyyu1/literature-management-system/pull/16#issuecomment-7292956176)):
- Suites: 10/10, plus the 10 upstream suites.
- Audit: 6 negatives.
- Candidate mutants: 17/17.
- **QA semantic file: 50/50** (`e2888b03…`). It imports only `src/` and QA's own harness, which uses only public upstream `src/` and synthetic fixtures. It covers:
  - every envelope rule;
  - the precondition forms;
  - the versions route: current head 200 with an ETag, old head 404;
  - the summary carries no text and no ETag, and its digests re-hash correctly;
  - 409 for PUT and for export;
  - 412 with the current summary;
  - delete and unreadable refusals;
  - the resolve replay;
  - `/sync/now` requires CSRF, coalesces, and the state transitions;
  - the body caps on the note-body routes only.
- **QA's own 3-server HTTP convergence:** seeds 9101–9150, 50/50. One fault per seed at bootstrap (25 × 503, 25 resets). 267 ops kept, 5,869 WebDAV requests, 0 DELETE. `thisDevice` was checked independently.
- **QA mutants: 3/3.**

**UI-1** at exact `73885bb` ([#7292956560](https://github.com/zyyu1/literature-management-system/pull/17#issuecomment-7292956560)):
- Suites: 13/13, plus upstream.
- Audit: 6 negatives.
- Candidate mutants: 15/15.
- **QA semantic file: 33/33** (`cd642e09…`). It imports only `src/model`, `src/api` and `src/i18n`. It covers:
  - the mapping and order;
  - no pre-selection;
  - byte fidelity, including control characters;
  - the case where both versions are deletes;
  - the loading gate and retry;
  - 412 handling;
  - the eight states, each with text, an icon and an announcement;
  - i18n parity;
  - the API client error types, with no auto-retry;
  - the 307,200-byte boundary.
- **Static and demo checks: 5/5.** Covers the bind, traversal (raw, encoded, NUL), CSP, no external URLs, no `innerHTML`, and labels.
- **QA mutants: 3/3.**
- **UX-R:** PASS (A158).

P0/P1/P2 = 0/0/0 for both.

## 2. G4
- **WP-SYNC-7 G4 PASS_LOCAL** at exact `224b0dfc485233d81c74ce89059f8b2950cd7b85`.
- **UI-1 G4 PASS_LOCAL** at exact `73885bbd3fb99e10bc3e87271bc28f08c525dd15`.

Limitations:
- LIM-ENV-1;
- LIM-WP04-RESP-1;
- LIM-SYNC1-1;
- UI-1 runs against a fake API only; wiring to the real WP-SYNC-7 server is UI-2;
- no real-browser automated tests (the UX-R was manual).

## 3. DEC-94 = A — combined G5 for both
1. **Management merges PR #16 first, then PR #17.** For each PR, check:
   - `refs/pull/N/head` is the exact SHA above;
   - the PR is open;
   - Base `673d2a6` is an ancestor of `main`.

   Use normal merge commits, non-force. If anything differs, or there is a conflict → STOP. The packages are disjoint, so no conflict is expected.
2. **QA post-merge regression, once, in WSL, after both merge records.**
   - Take the first and only `ls-remote refs/heads/main`.
   - Check the parents of both merges.
   - Check that `M16-parent1..M16` equals `673d2a6..224b0df` (**12** paths, counted by Design).
   - Check that `M17-parent1..M17` equals `673d2a6..73885bb` (**21** paths, counted by Design).
   - In `run-offline.sh`, with a probe and `--test-concurrency=1`, run each suite once: 67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8 (S6-04 NOT_RUN), then WP-SYNC-7 10 and UI-1 13.
3. **Design then rules G5.**

Bounds: no live request; no real data; the rest of Module 002 stays NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
