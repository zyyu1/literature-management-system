# D007-A163 — UI-2 G2 ACCEPTED at exact `9df71a3` (PR #18); targeted G3 released (DEC-96=A)

**Design ruling — 2026-12-01 Europe/Berlin.** Observed parent `main@f440c23`, Execution78. The user decided by clickable choice. Receipt and ruling are in one commit (A47 R1).

## 1. Evidence
Sources: Execution78 and [#7311915112](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7311915112), at exact `9df71a3c1d9452b546798d75fc581b1e6d28bc58`, Base `2e7e90a` (A161/A162).
- Environment: certified WSL, Node v22.23.5, `PREFLIGHT=PASS`, 17 groups each `EGRESS_PROBE=PASS`, suites serial.
- Suite U2-01…U2-05: **7/7**. Mutants: **14/14**. Audit: 513 base, 20 additions, 0 replacements, 6 count-neutral negatives.
- Upstream: WP-01/02/03/04 67/44/103/91; WP-SYNC-1…7 60/56/47/15/17/8/10; UI-1 13. WP-SYNC-6 S6-04 `NOT_RUN` in WSL (LIM-ENV-1, DEC-85).
- Sandbox WebDAV binds only `127.0.0.1` (ephemeral port, `/dav/`); exact transport URL check; socket log shows only 127.0.0.1 peers; DELETE refused and counted; CLI stdout = three device URLs, stderr empty, SIGINT exit 0; no synthetic secret printed.
- Fixture papers exactly `user/fakeLib01/XFAKE001`, `group/fakeLib02/XFAKE001`, `user/fakeLib01/XFAKE002`.

## 2. Design independent re-check
Cloud Linux, inside `run-offline.sh`, local branch `exec/UI-2-sandbox` at the exact HEAD.
- UI-2 suite **7/7**; UI-1 **13/13**; WP-SYNC-7 **10/10**.
- `verify-candidate.sh`: `AUDIT=PASS base=513 added=20 replaced=0 checkoutByteMismatches=0 negatives=6 importRules=PASS`.
- `mutation-check.mjs`: `MUTATION_SUMMARY killed=14/14`.
- `git diff --name-only 2e7e90a 9df71a3`: 20 paths (counted), 19 under `packages/ui-02-sandbox/` and `docs/handoffs/UI-2/QA_HANDOFF.md`; 0 paths elsewhere (no `tools/` change, no existing package touched).
- Static: gateway and sandbox WebDAV both refuse any host other than `127.0.0.1` before `listen`; `dev-sandbox.mjs` prints only device origins.

## 3. Ruling and DEC-96 = A
**UI-2 G2 ACCEPTED** at exact `9df71a3`.

**Targeted independent G3 (QA, WSL).** Conditions: first and only `ls-remote refs/pull/18/head`; local branch of the same name; all inside `run-offline.sh`. QA must deliver:
- the suite and the 12 upstream suites;
- **QA's own semantic and gateway file**, importing only `packages/ui-02-sandbox/src/` (and UI-1/WP-SYNC `src/` exports it relies on), own seeds, one assertion per row of UI-2 §4 U2-01…U2-05 and Amendment 1 (bind refusal of `0.0.0.0`/`::`, profile rules, 127.0.0.1-only socket peers, non-loopback transport URL refused, exactly the three fixture tuples);
- its own review of `dev-sandbox.mjs` output (no secret, only loopback URLs) and of the gateway headers (Host 421, Origin/Sec-Fetch-Site 403, CSP, no-store);
- the audit negatives;
- mutants 14/14, plus ≥ 3 QA mutants on `src/`.

**After G3 PASS:** UX-R2 by the user (normal WSL, `node packages/ui-02-sandbox/scripts/dev-sandbox.mjs`, README checklist, two browser windows). G4 requires G3 PASS and UX-R2 pass.

**Bounds.** Loopback only; no live request; no real data or auth; only this slice authorized; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
