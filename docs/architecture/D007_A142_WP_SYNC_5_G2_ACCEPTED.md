# D007-A142 — WP-SYNC-5 offline G2 ACCEPTED at exact `08eb1f3` (PR #14); targeted G3 released (DEC-81=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@fe3fa5f` (Execution62). Made during an automatic poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
Execution62 and [#7286552273](https://github.com/zyyu1/literature-management-system/pull/14#issuecomment-7286552273) at exact `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`, Base `7e94a74` (Board104).
- **Environment:** WSL; preflight and 12/12 probes PASS.
- **Checks:**
  - syntax: 12 modules, plus `bash -n` on the operator script;
  - suite **17/17**;
  - S5-02 loopback dry run: **GO**, 62 requests, 7,247 bytes uploaded, 0 DELETE, and no raw, URL-encoded or base64 credential anywhere;
  - upstream suites: 67/44/103/91/60/56/47/15;
  - audit: 421 base, 16 additions, 0 replacements; 6 negatives; import rules;
  - mutants **11/11**.
- **Not run:** live; Windows-native.

## 2. Design independent re-check
Cloud Linux, inside `run-offline.sh`, local branch at the exact HEAD.
- **Results:** 17/17; `AUDIT=PASS` with the same counts; `MUTATION_SUMMARY killed=11/11`.
- **Scope:** `7e94a74..08eb1f3` = the package, `QA_HANDOFF.md` and `run-smoke.sh` only.
- **`src/` imports:** no `node:` network or `child_process` import. `scripts/run-live.mjs` uses `child_process` only for `git rev-parse` and `git status`, with the credentials removed from the child's environment.

**Operator script review (`run-smoke.sh`).**
- *Argument checks:* the SHA, the approval id and the vault id are pattern-checked, and the approval id's sha7 must equal the SHA.
- *Run setup:*
  - the one-run marker is claimed with `noclobber` before any network use;
  - a fresh clone is made and the exact SHA checked out, with the clean tree and HEAD verified;
  - the pinned Node is checked against its sha256;
  - `umask 077`.
- *Credentials:*
  - hidden prompts (`read -rs`) read from `/dev/tty`;
  - the credentials are exported only into a subshell;
  - `NODE_OPTIONS` and `NODE_PATH` are removed;
  - `trap … EXIT` unsets the secrets.
- *Run limits and output:*
  - the run has a 599 s hard timeout;
  - the leak scan uses the values passed through a pipe; if the scan fails, the trace and console are deleted and the result is withheld.
- *Live entry point:* `run-live.mjs` re-checks HEAD and the marker contents, writes the trace with `wx`, and claims the vault id once. The gate (`src/gate.mjs`) fixes the live origin to `https://dav.jianguoyun.com/dav/` and rejects control characters or `:` in the user name.

## 3. Ruling
**WP-SYNC-5 offline G2 ACCEPTED** at exact `08eb1f3`. Live run NOT_RUN; LIM-ENV-1.

## 4. DEC-81 = A — targeted independent G3 (QA, WSL, offline only)
**Run conditions:**
- the first and only `ls-remote refs/pull/14/head` after the dispatch;
- a local branch of the same name;
- every group in `run-offline.sh` with a probe;
- **no live request**.

**Items:**
1. **Suites:** WP-SYNC-5 17/17 and the eight upstream suites.
2. **QA semantic file** importing only `src/`, one assertion per row:
   - each gate rule refused with zero sockets: approval format, sha7, dirty tree, origin, vault format and reuse, credentials missing or malformed;
   - QA's own **dry run** against QA's own loopback fake → GO, plus at least one injected NO-GO and one INCONCLUSIVE;
   - each budget cap;
   - the trace schema, with no secret, user name or note text in it (decoded scan);
   - zero DELETE.
3. **Operator script review by QA:**
   - `bash -n`;
   - the marker blocks a second run;
   - the env is unset on normal exit, on error and on `timeout`;
   - the leak scan withholds output when a planted secret is present;
   - nothing is written outside `~/lms-live/`.
4. **Audit** with count-neutral negatives; import scan.
5. **Mutants:** 11/11, plus ≥ 3 QA mutants touching `src/` or the script.

Then Design G4 and the **ACCESS-03 packet** for the user's decision.

**Bounds:** no live request by Execution or QA; no real data; PR #14 not merged before the live verdict; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
