# D007-A135 — WSL2 offline test environment CERTIFIED; default from the next dispatch

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@4f015e6` (Execution57). Completes DEC-75=A (A132–A134); no new DEC.

## 1. Evidence (Execution57, read in full)
**Target commit.** S_cert2 = `9d813e1b9f248deebbedb9c3260952f40f35a839`: the first and only `ls-remote` after Management95. It contains A134 (`4917289` is an ancestor). Design verified that `4917289..9d813e1` touches only bus files.

**Node and tools.**
- Node v22.23.5 linux-x64 was reused after a hash re-check: tarball `cdeb8670…d240f8`, `bin/node` `2f822d54…69bd`.
- Tool blobs (Design checked them on `9d813e1`): `run-offline.sh` `2d06bfc3`, `lo-up.py` `55b45a36`, `egress-probe.mjs` `fceeea89`, `tools/wsl/wsl-preflight.sh` `3d0c9829`.

**Preflight.** `PREFLIGHT=PASS` on WSL2 kernel `6.18.40.1`, with `namespace_interfaces=lo`.

**Suites.** Each ran once inside the wrapper with `--test-concurrency=1`, after a passing probe. All TAP counts had 0 cancelled, 0 skipped, 0 todo.

| Suite | Result |
| --- | --- |
| WP-01 | **67/67** |
| WP-02 | **44/44** |
| WP-03 | **103/103** (Q3-11 PASS) |
| WP-04 | **91/91**, including **Q4-12 passing directly** |
| WP-SYNC-1 | **60/60** |
| WP-SYNC-2 | **56/56** |

**Negative control.** WP-04 run outside the wrapper: 0 pass / 12 fail, every file refused with `EGRESS_PRECONDITION_FAILED: LINUX_INTERFACE_SET`.

## 2. Ruling
**The WSL2 offline test environment is CERTIFIED** on the user's PC (Ubuntu, WSL2). From the next Management dispatch onward:
1. **Default environment.** Execution and QA run every test, mutant, probe and audit group in WSL2 inside `run-offline.sh`, following the [runbook](../operations/WSL_OFFLINE_TESTS.md).
   - Each role uses its own clone.
   - QA does its own preflight in `~/lms-qa/` the first time and reports it.
   - Git and publishing run outside the namespace.
   - **The user no longer disconnects the network.**
2. **A59 manual interval** is a fallback only. Its use must be justified in the report.
3. **A103 carry-forward** is not needed on WSL. Q4-12 passes directly. A103 remains for Windows fallback runs only.
4. **LIM-ENV-1** (Windows-native NOT_RUN) applies to WSL results. A native-Windows verification is planned before G6/G7. "Linux NOT_RUN" no longer applies to WSL runs.
5. **Board94 (WP-SYNC-3 targeted G3).** It may finish with either method. If QA has not started yet, WSL is preferred.
