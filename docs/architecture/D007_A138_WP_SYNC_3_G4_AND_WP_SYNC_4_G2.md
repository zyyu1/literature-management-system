# D007-A138 — WP-SYNC-3 G4 PASS_LOCAL + combined G5 (DEC-77=A); WP-SYNC-4 G2 ACCEPTED + targeted G3 (DEC-78=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@b8d3c1d` (QA37, Execution59). The user decided both items by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. WP-SYNC-3 (PR #12, exact `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`)

**Evidence.** QA37 and [#7283477485](https://github.com/zyyu1/literature-management-system/pull/12#issuecomment-7283477485), both read in full. Management97 §B records the first QA attempt, which ran in WSL. That attempt had all candidate items green, but its three QA mutants produced no valid result, and it was not published. Per A127/A128 the passing evidence was kept and only the missing items were supplemented.

Results of the supplemented G3:
- WP-SYNC-3 47/47, SYNC-1 60/60, SYNC-2 56/56.
- WP-01..04 67/44/103/91 (Q4-12 direct).
- QA seeds 10001–10200: 200/200, 3363 ops.
- Audit with 6/6 negatives; mutants 18/18.
- **QA semantic 13/13.** The file has SHA-256 `8af47f16…e848e` and imports only `src/`. Q12 covers concurrent resolves forming a new conflict, then resolved. Q13 covers a single unreadable head, which keeps its revision and whose export is refused with `NOTE_UNREADABLE`.
- **QA mutants 3/3**, killed by named assertions with patch hashes.
- Environment: WSL2, 7/7 probes. LIM-ENV-1.

**Gaps disclosed by QA:** no independent assertion for delete-vs-delete, and none for cross-device byte fidelity. In addition, the convergence driver reuses the candidate's `runSeed` (same class as LIM-SYNC2-1).

**Design independent check.** Run on cloud Linux inside `run-offline.sh`, importing only `src/` of WP-SYNC-2/3; two devices on `MockNutstore`.
- `BYTE_FIDELITY_CROSS_DEVICE=PASS`: the fields contained TAB, CRLF, lone CR, Markdown, U+0001, CJK, an emoji, a combining accent and surrounding spaces. Every field was byte-identical on the other device, with the same revision.
- `DELETE_VS_DELETE=PASS`: concurrent deletes appear on both devices as a conflict with `fields:null` and two delete versions. `keep` is refused with `KEEP_DELETE_REFUSED`. `{fields}` resolves the conflict, and both devices converge. Zero DELETE requests.

**Ruling.** **WP-SYNC-3 G4 PASS_LOCAL** at exact `4d670ea`. Limitations: LIM-SYNC3-1 (the QA convergence driver is the candidate's), LIM-SYNC1-1, LIM-P0S-4, LIM-ENV-1.

**DEC-77 = A — combined G5.**
1. **Management merge:** check that `refs/pull/12/head` is exact `4d670ea`, the PR is open, and `6fc4a71` is an ancestor of main. Use a normal merge commit, non-force. If anything differs → STOP.
2. **QA post-merge regression in WSL** inside `run-offline.sh`:
   - the first and only `ls-remote refs/heads/main`, made after the merge record;
   - the merge parents, and `main-before..M` = `6fc4a71..4d670ea` (20 paths, blob-identical);
   - a probe before each group;
   - `--test-concurrency=1`, one run each: WP-01 67, WP-02 44, WP-03 103, WP-04 91, WP-SYNC-1 60, WP-SYNC-2 56, WP-SYNC-3 47.

## 2. WP-SYNC-4 (PR #13, exact `74b246ebac4534d3c41e5e1786500cae722cb42f`)

**Evidence.** Execution59 and [#7283758562](https://github.com/zyyu1/literature-management-system/pull/13#issuecomment-7283758562), Base `84324da` (Board100), read in full.
- WSL preflight and 10/10 probes.
- Syntax 10/10; suite **15/15**.
- S4-06 seeds 4001–4050: 50/50 converge, 200 ops, 5000 requests, 0 DELETE, one fault and one restart per seed.
- Upstream 67/44/103/91/60/56. WP-SYNC-3 NOT_RUN (not on main yet).
- Audit: 383 base, 13 additions, 0 replacements, 6 negatives, import rules PASS.
- Mutants **13/13**, including `allow-any-method-on-lms`.

**Design independent re-check** (cloud Linux, local branch `exec/WP-SYNC-4-http-transport` at exact HEAD, in the wrapper):
- 15/15; `AUDIT=PASS` with the same counts; `MUTATION_SUMMARY killed=13/13`.
- `node:http`/`node:https` are imported only in `src/http-transport.mjs`. `84324da..74b246e` contains only the package plus `QA_HANDOFF`.
- **Origin probe.** All six were refused at construction with `HTTP_ORIGIN_REFUSED`: http to Nutstore, another host, userinfo, loopback without the flag, `localhost` by name, and the Nutstore host on another port. The production origin constructs.
- **Path probe.** All seven were refused before any socket with `VAULT_PATH_OUTSIDE`: `GET /LMS`, `PUT /LMS`, `MKCOL /`, another vault, `/LMSx`, `..`, and encoded `/`.
- A closed loopback port gives `RESET`. The secret is absent from the message, the stack and the JSON of every error.

**Note.** The suite packs many assertions per test (15 tests). This is acceptable because each S4 group is covered and mutants kill on named assertions. QA's semantic file must still assert row by row.

**Ruling.** **WP-SYNC-4 G2 ACCEPTED** at exact `74b246e`.

**DEC-78 = A — targeted independent G3 (QA, WSL):**
- exact `74b246e`: first and only `ls-remote refs/pull/13/head` after the dispatch; local branch of the same name;
- every group inside `run-offline.sh` with a probe;
- suites: WP-SYNC-4, upstream, and WP-SYNC-3 if merged by then;
- a **QA semantic file importing only `src/`**, with one assertion per row:
  - each origin rule;
  - each path rule incl. `MKCOL /LMS`;
  - no redirect follow;
  - proxy env ignored;
  - the secret absent from errors, logs and records;
  - 401 → `AUTH_REQUIRED` and no further requests;
  - timeout / reset / 5xx / oversize codes;
  - PROPFIND parsing incl. encoded hrefs and refused entity XML;
  - ETag forms;
  - no `delete`;
  - credential store clear, with no file written;
- **≥ 50 new QA seeds** (not 4001–4050) of 3-device E2E over HTTP with faults;
- audit with count-neutral negatives and the import scan;
- mutants 13/13 + ≥ 3 QA mutants **touching only `src/`**.

Order for QA: either may run first. If WP-SYNC-3 merges first, the WP-SYNC-4 G3 also runs WP-SYNC-3 47/47 on the merged main as an extra regression.

**Bounds:** no live request, no real data or credentials; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
