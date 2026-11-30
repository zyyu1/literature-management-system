# WSL2 offline test environment (D007-A132, DEC-75)

> **A134:** `wsl-preflight.sh` lives in `tools/wsl/`, not in `tools/offline/`, because WP-03 Q3-11 pins the exact file list of `tools/offline/`. Never add files to `tools/offline/`.

Purpose: run every Execution and QA test group inside a kernel network namespace in which only loopback exists. Nobody has to disconnect the network by hand.

The method is the approved A54/A55 Linux wrapper `tools/offline/run-offline.sh`. WSL2 provides the Linux host on the user's PC.

## 1. One-time setup (user)
| Step | What | Who |
| --- | --- | --- |
| U-W1 | In Windows PowerShell, run `wsl -l -v`. If no Ubuntu distro with VERSION 2 is listed, run `wsl --install -d Ubuntu` (use the NAME shown by `wsl --list --online`; on this PC it is `Ubuntu`) once in an **administrator** PowerShell, reboot, and create the Linux user when asked. | user |
| U-W2 | In Ubuntu, run `sudo apt-get update && sudo apt-get install -y git python3 util-linux xz-utils ca-certificates`. Most of these are usually present already. | user |
| U-W3 | Give git in WSL access to GitHub, without pasting any token into chat or files. Use **either** `gh auth login` (browser flow) **or** the Windows credential manager: `git config --global credential.helper "/mnt/c/Program Files/Git/mingw64/bin/git-credential-manager.exe"`. | user |
| U-W4 | Tell Design "WSL 已准备好". | user |

Admin rights are needed only for U-W1. No other system setting changes, and nothing changes the Windows network.

## 2. Runtime (Execution, once; QA verifies independently)
Run in WSL, outside the namespace, because this step needs network:

```sh
mkdir -p ~/lms-runtime && cd ~/lms-runtime
curl -fsSLO https://nodejs.org/dist/v22.23.5/node-v22.23.5-linux-x64.tar.xz
curl -fsSLO https://nodejs.org/dist/v22.23.5/SHASUMS256.txt
grep ' node-v22.23.5-linux-x64.tar.xz$' SHASUMS256.txt | sha256sum -c -   # must print OK
tar -xJf node-v22.23.5-linux-x64.tar.xz
```

The pinned Node is then `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`. Always use this full path. Report its `sha256sum` with the evidence.

## 3. Per role: clone and tools
Each role uses its **own** directory inside the WSL file system. Do not use `/mnt/c` or `/mnt/d`: they are slow and can rewrite line endings.

```sh
git -c core.autocrlf=false clone https://github.com/zyyu1/literature-management-system.git ~/lms-<role>/repo
mkdir -p ~/lms-<role>/tools && cd ~/lms-<role>/repo
for f in run-offline.sh lo-up.py egress-probe.mjs; do git show origin/main:tools/offline/$f > ~/lms-<role>/tools/$f; done
git show origin/main:tools/wsl/wsl-preflight.sh > ~/lms-<role>/tools/wsl-preflight.sh
chmod +x ~/lms-<role>/tools/*.sh
sh ~/lms-<role>/tools/wsl-preflight.sh ~/lms-runtime/node-v22.23.5-linux-x64/bin/node   # must end PREFLIGHT=PASS
```

Here `<role>` is `execution` or `qa`.

## 4. Running test groups
Git commands always run **outside** the namespace: fetch, ls-remote, checkout, commit, push, and posting comments. Every test, mutant, probe and audit runs **inside** it:

```sh
T=~/lms-<role>/tools; NODE=~/lms-runtime/node-v22.23.5-linux-x64/bin/node; NP=$(dirname "$NODE"):/usr/bin:/bin
PATH=$NP "$T/run-offline.sh" "$NODE" "$T/egress-probe.mjs"          # before each group: EGRESS_PROBE=PASS
cd packages/<pkg> && PATH=$NP "$T/run-offline.sh" "$NODE" --test --test-concurrency=1
```

From a Windows-side agent window, the same commands can be sent with `wsl.exe -d Ubuntu -- bash -lc '<commands>'`.

Every report includes:
- the preflight output: kernel, WSL, Node version and sha256, blob hashes, probe, `namespace_interfaces=lo`;
- the probe line before each group;
- the commands, run once each.

## 5. What changes and what stays
- The A59 manual Windows offline interval is **no longer required**. It stays a permitted fallback.
- The in-suite guards stay unchanged. On Linux they require that the namespace shows only `lo`. Outside the namespace they refuse to run, and that refusal is a correct STOP.
- A103 carry is still valid for Windows fallback runs. On WSL, Q4-12 is expected to pass directly.
- Runs in WSL record **LIM-ENV-1: Windows-native NOT_RUN**. Before G6/G7 there is one planned native-Windows verification.
