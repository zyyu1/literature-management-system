# D007-A132 — Automatic offline test isolation on WSL2 (DEC-75=A); manual disconnects retired

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@bf4ab30`. The user asked Design to "解决每次都需要手动断网测试的问题" and chose **DEC-75 = WSL2 on the user's PC** by clickable choice.

## 1. Problem
On native Windows, A59 proves "no egress" only through a **user-controlled offline interval**: the user disconnects every adapter for each test run. This costs user time on every G2/G3/G5. It also causes the frozen Windows guard (PowerShell adapter queries) to time out under concurrency (Q4-12, LIM-P0S-2, A103).

## 2. Design evidence (cloud Linux, Node v22.23.5, `main@9101ceb`)
- `tools/offline/run-offline.sh` (A54/A55, already approved for Linux): `EGRESS_PROBE=PASS` (loopback connected; 1.1.1.1, 8.8.8.8, 140.82.112.3 `ENETUNREACH`; DNS `EAI_AGAIN`).
- Inside the wrapper, with `--test-concurrency=1`: WP-01 **67/67**, WP-02 **44/44**, WP-03 **103/103**, WP-04 **91/91**, WP-SYNC-1 **60/60**, WP-SYNC-2 **56/56**. That is 421 tests in ≈ 17 s.
- WP-04 at default concurrency inside the wrapper, run 3 times: 91/91 each time (Q4-12 passes).
- The same WP-04 suite **outside** the wrapper: 0 pass / 12 fail (the guard refuses correctly).
- The new read-only `tools/offline/wsl-preflight.sh` returns `PREFLIGHT=PASS` on cloud Linux and fails closed on a relative node path.

## 3. Ruling (DEC-75 = A)
1. **The default test environment for Execution and QA is WSL2/Linux x86_64 with the A54 wrapper**, following [WSL_OFFLINE_TESTS.md](../operations/WSL_OFFLINE_TESTS.md):
   - a separate clone directory per role;
   - the pinned Linux Node v22.23.5 x64, verified against the official `SHASUMS256.txt`;
   - `wsl-preflight.sh` PASS before the first group, and the probe before each group;
   - git and publishing run outside the namespace.

   This applies A54/A55/A59 §1 (Linux is an eligible host for Execution **and** independent QA). It is not a weakening: the kernel namespace is stronger than an interval.
2. **The A59 manual offline interval is retired as a requirement.** It remains a permitted fallback, for example while WSL is not ready.
3. **The in-suite guards are unchanged.** No test, guard or package changes.
4. **LIM-ENV-1:** results from WSL record "Windows-native NOT_RUN". Before G6/G7, one native-Windows verification run is planned. "Linux NOT_RUN" no longer applies to WSL runs.
5. **Activation:**
   - After the user finishes U-W1…U-W3 and says "WSL 已准备好", Execution performs a one-time **environment certification**: the runtime of §2 of the runbook, preflight, and every suite on the current `main` (including WP-SYNC-3 once merged) inside the wrapper, reported itemized. Then Design rules, and the method becomes the default for the next dispatch.
   - A G3 already running under A59 (Board94, WP-SYNC-3) may finish with A59 or with WSL.
6. **Security:** no credentials in chat, files or PRs (U-W3 uses `gh` or the credential manager). The Node download uses only the official nodejs.org URL with hash verification. No Windows network setting is changed.

## 4. Added on main by this commit
- `tools/offline/wsl-preflight.sh` (read-only checks, no install, no network);
- `docs/operations/WSL_OFFLINE_TESTS.md` (runbook).
