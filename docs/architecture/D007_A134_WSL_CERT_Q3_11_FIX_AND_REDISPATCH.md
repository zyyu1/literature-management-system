# D007-A134 — WSL certification: environment PASS; Q3-11 failure caused by Design; fixed by moving `wsl-preflight.sh`; certification re-dispatched

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@0fcf4f5` (Management94). Correction implementing the already-made DEC-75 (A132); no new DEC.

## 1. Evidence (Execution55 / Management94, read in full, they agree)
- **Environment checks: all PASS.**
  - Official Node tarball `cdeb8670…d240f8`, `sha256sum -c` OK.
  - `bin/node` `2f822d54…69bd`, version v22.23.5.
  - S_cert `a32c590`.
  - Tool blobs match `main`.
  - `PREFLIGHT=PASS` on kernel `6.18.40.1-microsoft-standard-WSL2`, with `namespace_interfaces=lo`.
  - Probe PASS before each group.
- **Suites:**
  - WP-01: 67/67.
  - WP-02: 44/44.
  - WP-03: **102/103 — Q3-11**, `protected dependency inventory mismatch under tools/offline/`. The only extra path is `tools/offline/wsl-preflight.sh`.
  - Every later item was NOT_RUN (stop on first failure, correct).

## 2. Finding (Design fault)
WP-03 `test/upstream-regression.test.mjs` pins the exact file list of `tools/offline/`: the three A54 blobs plus the directory itself. A132 added `wsl-preflight.sh` **into** that directory. Design's own proof run (A132 §2) was made on `main@9101ceb`, **before** the file was added, and was not repeated afterwards. The breakage was environment-independent: any WP-03 run on `main` from `88b3459` onward would fail Q3-11, on Windows as well. Nothing else was affected; no package changed.

**Rule from now on:** Design never adds files to `tools/offline/`. After any change to `tools/` on `main`, Design re-runs all suites on the resulting tree before pushing.

## 3. Fix (this commit)
- `git mv tools/offline/wsl-preflight.sh tools/wsl/wsl-preflight.sh`. `tools/offline/` is again exactly the three pinned A54 files.
- The script first looks for the A54 files next to itself, then in `../offline`. Copying all four files into one role tools directory still works. It stays read-only, with no install and no network.
- The runbook §3 copy command is updated, plus a banner forbidding additions to `tools/offline/`.
- **Design verification on the exact tree of this commit** (cloud Linux, Node v22.23.5, inside `run-offline.sh`, `--test-concurrency=1`):
  - WP-01 67/67, WP-02 44/44, **WP-03 103/103**, WP-04 91/91, WP-SYNC-1 60/60, WP-SYNC-2 56/56;
  - preflight PASS from `tools/wsl/` and from a copied tools directory.

## 4. Re-dispatch
Execution repeats the A133 §2 certification **in full** on a new S_cert. Requirements:
- the first and only `ls-remote refs/heads/main`, after the Management dispatch of Board97;
- the new S_cert must contain this commit;
- the runtime may be reused if its sha256 matches §1;
- a fresh clone, or a clean fetch and checkout, in the same role directory;
- tools copied per the updated runbook.

Expected results: 67 / 44 / 103 / **91 (Q4-12 direct)** / 60 / 56, plus the WP-04 negative control outside the wrapper (refused). STOP on any failure.

**Board94 (WP-SYNC-3 G3):** unaffected. PR #12 is based on `6fc4a71`, which predates `wsl-preflight.sh`.
