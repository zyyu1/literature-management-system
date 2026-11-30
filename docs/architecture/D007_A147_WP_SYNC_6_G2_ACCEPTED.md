# D007-A147 — WP-SYNC-6 G2 ACCEPTED at exact `bc4f2b5` (PR #15); targeted G3 released (DEC-86=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@6b9b083` (Execution67). Acted on the user's poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
Execution67 and [#7289627007](https://github.com/zyyu1/literature-management-system/pull/15#issuecomment-7289627007) at exact `bc4f2b53683be826f32a0626c8aee5bc68af3513`, Base `f7aece4` (Board109). Both were read in full and agree.

**WSL namespace runs.**
- Preflight PASS; 13 of 13 probes PASS.
- Syntax: 13 of 13 files.
- Candidate tests: 8/8 passed. S6-04 is reported explicitly as NOT_RUN on Linux, not skipped silently.
- Upstream suites, `--test-concurrency=1`: 67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17.

**S6-04 on native Windows (DEC-85).**
- 1/1 passed on build `10.0.19045`, using the pinned Windows Node by full path (sha256 `247e9693…f38a`).
- `list('LMS-TEST/')` returned 0 entries before and 0 after.
- Namespaces were empty after both the normal run and the forced-failure run.
- 0 plaintext temp files.

**Per-device flow (S6-03).** A's password was revoked, and only A went to `AUTH_REQUIRED`, with zero repeat requests. B kept syncing. A was rotated and both devices converged, with 0 DELETE.

**Audit and mutants.** 443 base paths, 16 additions (15 in the package plus `QA_HANDOFF`), 0 replacements, 6/6 negatives, import rules met. Mutants 10/10.

## 2. Design independent re-check
Run on cloud Linux, inside `run-offline.sh`, on a local branch at the exact HEAD.
- **Tests:** 9 tests, 8 pass and 1 skip. The skip is S6-04 with `S6-04=NOT_RUN reason=Windows-native-credential-manager-required`.
- **Audit:** `AUDIT=PASS` with the same counts.
- **Mutants:** `MUTATION_SUMMARY killed=10/10`.
- **Imports:** `child_process` appears only in `src/windows-credential-backend.mjs` and `support/`.

**Review of the embedded script.** The script is constant and its source is fixed in the module.
- It runs PowerShell from the absolute `SystemRoot` path with a minimal environment (`SystemRoot`, `WINDIR`, `TEMP`, `TMP`) and `windowsHide`.
- The C# P/Invoke calls are `CredReadW`, `CredWriteW`, `CredDeleteW` and `CredEnumerateW`.
- It uses a generic credential type with `Persist = LocalMachine`.
- The blob is limited to 2048 bytes. Byte arrays and the unmanaged blob are zeroed after use.
- The request is read from stdin after a ready signal, so request data is never PowerShell source.
- Timeout is 15 s and output is capped at 64 KiB.

## 3. Ruling
**WP-SYNC-6 G2 ACCEPTED** at exact `bc4f2b5`.

## 4. DEC-86 = A — targeted independent G3 (QA)
Exact `bc4f2b5`; the first and only `ls-remote refs/pull/15/head`; a local branch of the same name.

1. **In the WSL namespace (A135):** the candidate tests, the 9 upstream suites, the audit with count-neutral negatives, and the import scan.
2. **QA semantic file** that imports `src/` only. One assertion per row:
   - target separation and every refused form;
   - the protocol, using QA's **own** fake PowerShell: secret absent from argv, the environment and the script source; base64 unicode round trip; timeout, exit, bad-output and not-found codes; output cap; secret absent from errors;
   - the Q6 flow: enroll with the replace guard, open with one read, rotate updating the engine, forget not touching the sibling;
   - QA's own 2-device loopback scenario: a revoke affects only that device, then rotate, resume and converge.
3. **QA's own S6-04 run on native Windows (DEC-85).**
   - Use a fresh random `LMS-TEST/<runId>/` namespace.
   - Report the before and after counts and run a forced-failure cleanup.
   - Scan for plaintext.
   - Report the OS build and the Node path and hash.
4. **Mutants:** the candidate's 10/10, plus at least 3 QA mutants that touch `src/` only.

Itemized per DEC-27. Then Design G4, and G5 with the user's approval.

**Bounds:** no live request, no real credentials or data; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
