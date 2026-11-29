# D007-A126 — WP-SYNC-2 G2 ACCEPTED at exact `584a385` (PR #11); targeted G3 released (DEC-69=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@8d82fb2` (Execution52). Acted on an explicit user poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
Execution52 and PR #11 G2 [#7263003291](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263003291) at exact HEAD `584a3858e4b71fa42788c277f578ad294699d4ed`; evidence commit `5c4c1e1`; `5c4c1e1..584a385` = `docs/handoffs/WP-SYNC-2/QA_HANDOFF.md` only. Base `513168d` (Board88). Both read in full; they agree.
- A59 interval 22:26:01–22:30:18 local, probes 18/18, Node v22.23.5 x64, non-elevated. An earlier interval was discarded for the known Q4-12 nested-guard flake and not counted (disclosed).
- WP-SYNC-2 **56/56**; WP-SYNC-1 **60/60** (58 + 2 restore tests; its mutants 14/14); upstream with `--test-concurrency=1` **67/44/103/91**; audit PASS (349 base paths, 17 additions, 2 authorized replacements); count-neutral negatives 4/4; mutants **15/15**; S2-06 seeds 1–200, 3 devices, all §3 faults and crashes, 200/200 converge.

## 2. Design independent re-check (cloud Linux, Node v22.23.5, local branch `exec/WP-SYNC-2-sync-cycle` at exact `584a385`)
- WP-SYNC-2 `node --test --test-concurrency=1`: **56/56**; WP-SYNC-1: **60/60**.
- Audit `CANDIDATE_SCOPE_OK basePaths=349 approvedAdditions=17 approvedReplacements=2 committedChanges=20 statusLines=0`; `--negative`: `NEGATIVE_SELF_CHECKS_OK checks=4` with dedicated reasons.
- `MUTATION_SUMMARY killed=15/15` (M01–M15 cover every mutant example in the spec §5 plus listed-before-HEAD, seen-before-ingest, hash/membership bypass).
- Scope: `513168d..584a385` = 17 new package paths + QA_HANDOFF + `replica.mjs` and `s1-07` test in WP-SYNC-1; **0 deleted lines** in WP-SYNC-1; `restoreLocal` is the single additive method allowed by spec §1. No `net/http/https/dns` import in `src/`.
- S2-06 source covers visibility delay, lost response, corruption, transient, timeout and crash steps with restore from the same local store.

## 3. Ruling
**WP-SYNC-2 G2 ACCEPTED** at exact `584a385`. Limitations: synthetic mock only (the real Nutstore was probed in runs 1–5, not in this slice); LIM-P0S-4/5 unchanged; LIM-SYNC1-1 unchanged.

## 4. DEC-69 = A — targeted independent G3 (QA)
At exact `584a385` (first and only `ls-remote refs/pull/11/head`, after the Management dispatch), A59 offline, pinned Node, non-elevated, on a **local branch named `exec/WP-SYNC-2-sync-cycle`** (A122 §2):
1. Package suites WP-SYNC-2 56/56 and WP-SYNC-1 60/60; upstream WP-01..04 with `--test-concurrency=1` (A103 carry if the host guard fails Q4-12, byte proof required).
2. **QA's own convergence:** ≥ 200 new seeds (not 1–200), 3 devices, faults and crashes on; report seed list and failures.
3. **QA semantic matrix** over spec §2 and §4: mock profile rules, bootstrap idempotence and 409 recovery, GET-back verify and new-name retries, HEAD `If-Match`/412, pull stop-at-missing without partial state, ETag/seen updated only after ingest, each crash point, single-flight/coalesce/backoff/stop, 401 stop, credential never present, only own subtree, zero DELETE.
4. Byte/scope proof and audit with count-neutral negatives; no-network import scan.
5. Mutants 15/15 plus ≥ 3 QA mutants.
Itemized per DEC-27. Then Design G4; G5 merge needs the user's approval.

Bounds: no network, no real data or credentials, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
