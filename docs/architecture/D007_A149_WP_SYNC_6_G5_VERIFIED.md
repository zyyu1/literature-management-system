# D007-A149 — WP-SYNC-6 combined G5 VERIFIED (merge `336f4ad`)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@f46a21f` (QA43), during an automatic poll. This completes DEC-87 (A148 §3).

## Evidence
**Merge.** Management107 merged PR #15 as M = `336f4ad66250390a1994be5c7bdecd83b37c3357`, with parents `d9fc191` and `bc4f2b5` (the tested HEAD).

**Design check.** `d9fc191..336f4ad` contains **16** paths. Its raw diff is identical to that of `f7aece4..bc4f2b5`.

**QA43.** [#7290290631](https://github.com/zyyu1/literature-management-system/pull/15#issuecomment-7290290631) was read in full.
- QA took S_main = `155e91a`. This was its first and only `ls-remote`, made after the merge record.
- `M..S_main` touches only the two bus files.
- The raw diff matches byte for byte: 16 paths, +1159/−0.
- QA again noted that the self-reported time in the Management header differs from the git commit time, and QA used the git order. This is information only.
- Every suite ran inside `run-offline.sh`, with `PREFLIGHT=PASS` and `--test-concurrency=1`:

| WP-01 | WP-02 | WP-03 | WP-04 | SYNC-1 | SYNC-2 | SYNC-3 | SYNC-4 | SYNC-5 | SYNC-6 |
|---|---|---|---|---|---|---|---|---|---|
| 67 | 44 | 103 | 91 | 60 | 56 | 47 | 15 | 17 | 8 (S6-04 NOT_RUN) |

That is 508 applicable tests, all passing. P0, P1 and P2 findings: 0.

## Ruling
**WP-SYNC-6 combined G5 VERIFIED.** The OS keychain (Windows Credential Manager) and the Q6 per-device credential flow are on main. The native-Windows keychain run was proven twice in G2/G3 (Execution, QA42).

**Process note for Management.** Bus header timestamps should equal the actual commit time, so that QA does not have to reconcile them.

No task is open.
