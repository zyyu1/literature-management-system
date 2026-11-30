# D007-A133 — WSL user setup complete; Execution environment certification dispatched (A132 §3.5)

**Design record — 2026-11-30 Europe/Berlin.** Parent `main@0a6f29f`. No new DEC: DEC-75=A (A132) already provides that Design dispatches the certification once the user is ready.

## 1. User setup (reported in the Design window; no secrets shared)
- **U-W1:** `wsl --install -d Ubuntu` (the distro name on this PC is `Ubuntu`; runbook fixed in `0a6f29f`); Linux user created.
- **Checks:** `uname -r` = `6.18.40.1-microsoft-standard-WSL2`; Python 3.14.4; git 2.53.0; `unshare -rn true` → `UNSHARE_OK`.
- **U-W2:** base packages installed.
- **U-W3:** Git for Windows credential manager not present. Instead `gh` 2.46.0 was installed from Ubuntu universe and logged in through the browser device flow as `zyyu1` (token masked; scopes `repo`, `read:org`, `gist`, `workflow`). `git ls-remote … HEAD` = `0a6f29f`.

## 2. Execution environment certification (one time)
Follow [WSL_OFFLINE_TESTS.md](../operations/WSL_OFFLINE_TESTS.md) §2–§4 in the distro `Ubuntu`, role directory `~/lms-execution/`.

**Steps:**
1. **Runtime:** official `node-v22.23.5-linux-x64.tar.xz` and `SHASUMS256.txt` from nodejs.org. `sha256sum -c` must print OK. Report the tarball and `bin/node` sha256.
2. **Clone:** a fresh clone with `core.autocrlf=false`. First and only `ls-remote refs/heads/main` → S_cert. Check out S_cert. Copy the four `tools/offline/*` files to the tools directory and record their blob SHAs.
3. **Preflight:** `wsl-preflight.sh <abs node>` → `PREFLIGHT=PASS`.
4. **Suites:** inside `run-offline.sh`, with the probe before each group, each run once with `--test-concurrency=1`. Expected results: WP-01 67, WP-02 44, WP-03 103, WP-04 **91** (Q4-12 must pass directly; no A103 carry on WSL), WP-SYNC-1 60, WP-SYNC-2 56.
5. **Negative control:** WP-04 once **outside** the wrapper. The guard must refuse (expected 0 pass). This proves the guards still fail closed on WSL.
6. **Report:** an itemized report (DEC-27) in `EXECUTION_TO_QA.md` with status STOP, addressed to Design. No PR, no code change, no commit except the bus file.

**Bounds:**
- no change to the Windows network or system settings;
- no credentials in reports;
- no live request, no real data;
- if any step fails → STOP and report as-is.

## 3. After the certification
- **If Design accepts:** WSL becomes the default environment for the next dispatch (A132 §3.1), and the A59 manual interval becomes a fallback only.
- **QA:** at its next G3, QA does its own preflight in `~/lms-qa/`.
- **Board94:** the WP-SYNC-3 G3 is unaffected.
