# D007-A169 — Second WSL test host DESKTOP-M70S9LP (preflight PASS); QA resumes there

**Design record — 2026-12-06 Europe/Berlin.** Since 2026-12-01 the first host (LAPTOP-0V5D036N) has had no outbound TCP from WSL: DNS resolves, every connection times out, and no proxy is configured. The cause is still unknown, and QA was blocked on Management120/121. The user chose to set up WSL on a second Windows 10 PC instead.

## Setup (user, per WSL_OFFLINE_TESTS.md §1–§3)
- Host `DESKTOP-M70S9LP`, WSL2 Ubuntu, Linux user `yexun`.
- `gh` logged in as `zyyu1` (browser device flow; no token in chat or files). The repo is readable and HTTPS to GitHub works.
- Pinned Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`; the official SHASUMS256 check printed `OK`.
- Role clones `~/lms-execution/repo` and `~/lms-qa/repo` (`core.autocrlf=false`), with tools copied from `origin/main` (`tools/offline/*`, `tools/wsl/wsl-preflight.sh`).
- `wsl-preflight.sh` for both roles: `EGRESS_PROBE=PASS (loopback ok, external denied)`, `namespace_interfaces=lo`, **`PREFLIGHT=PASS`**. The `dns github.com EAI_AGAIN` line is the probe inside the namespace and is expected.

## Ruling
The environment is equivalent to A135 (same wrapper, same pinned Node, same preflight). It is accepted for Execution and QA runs. Each report still carries its own preflight output (kernel, Node sha256, blob hashes) as in §4. No gate, scope or evidence rule changes.

QA resumes the two open tasks from this host, in order: the M18 post-merge regression (Management120 / A164 §4, expected seq 47), then the UI-3 targeted G3 (Management121 / A168, expected seq 48). For each, the first and only `ls-remote` has not been spent yet, because QA recorded that none was performed on the first host.

The first host stays an option once its network is fixed.
