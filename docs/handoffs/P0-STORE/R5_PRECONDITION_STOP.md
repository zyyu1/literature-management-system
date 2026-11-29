# P0-STORE R5 — live precondition STOP (spec; DEC-49 = A)

Authority: [A106](../../architecture/D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md). Base: PR #9 exact `b2b008295736dc09829e5272638c19aedc9c1442` on branch `exec/P0STORE-nutstore-probe-r1`. Normal (non-force) commits only. **No live request, no real credential or e-mail**; synthetic `*@example.invalid` only.

## 1. Required behaviour (live mode only; local/mock behaviour unchanged)
1. **L0 parent precondition.** If the authenticated `PROPFIND` on the probe parent returns any status other than 207, and it is not a 401/403 (those keep R4.1 `UNEXPECTED_401`), the run stops immediately with the new rule **`PRECONDITION_PARENT_MISSING`** at L0. No further request is sent and there is no cleanup.
2. **L1 run-directory precondition.** If `MKCOL` of the run directory returns anything other than 201/200, the run stops immediately with the new rule **`PRECONDITION_RUN_DIR`** at L1. No further request is sent and there is no cleanup, because nothing was created.
3. The verdict follows the existing R2 rules: a STOP before L6 is complete gives **INCONCLUSIVE**, with reasons `STOP_PRECONDITION_PARENT_MISSING@L0` and `STOP_PRECONDITION_RUN_DIR@L1`. `src/verdict.mjs` stays frozen.
4. Everything else (R3 gate, R4 identity, R4.1 authenticated-only early stop, budget, redaction) is unchanged.

## 2. Allowed changes (exhaustive)
`src/runner.mjs`, new `test/p1-17-precondition.test.mjs`, `scripts/mutation-check.mjs`, `README.md`, `docs/handoffs/P0-STORE/QA_HANDOFF.md`. **Every other file is byte-identical to `b2b008295736dc09829e5272638c19aedc9c1442`.** If any existing test needs a change, STOP and report it to Design; do not edit it.

### §2 amendment 1 (2026-11-29, A106 §5 — Design spec omission reported by Execution41)
`scripts/verify-candidate-scope.mjs` is added to the allowed list. **Its only allowed changes are these three:**
1. append `packages/p0store-nutstore-probe/test/p1-17-precondition.test.mjs` to `APPROVED_ADDITIONS`, taking it from 32 to **33**;
2. change the `APPROVED_ADDITION_COUNT` expectation from 32 to **33**;
3. change `EXPECTED_HEAD_PATHS` from 307 to **308**.

The audit's count-neutral negatives must still fail as before.

## 3. Required tests (all with a live stub transport and synthetic values)
- **V-01:** parent PROPFIND → 404. Expect exactly 3 calls `[false,false,true]`, stop `PRECONDITION_PARENT_MISSING@L0`, INCONCLUSIVE, 0 cleanup, and no MKCOL.
- **V-02:** parent 207, MKCOL → 409. Expect exactly 4 calls, stop `PRECONDITION_RUN_DIR@L1`, INCONCLUSIVE, 0 cleanup, and no PUT.
- **V-03:** parent 207, MKCOL 201. The run continues to the L1 PROPFIND and beyond, with no precondition STOP.
- **V-04:** parent → 401 on the authenticated request. The R4.1 `UNEXPECTED_401@L0` stop still applies, not the new rule.
- **V-05:** local/mock mode with a mock personality that returns 404/409 keeps the existing behaviour (the existing suite stays green and unchanged).
- **Mutants:** M27 "no parent stop" is killed by V-01; M28 "no MKCOL stop" is killed by V-02.

## 4. Evidence
First-pass G2 at the final exact HEAD per DEC-27:
- diff limited to §2;
- byte proof against `b2b008295736dc09829e5272638c19aedc9c1442` for all other files;
- syntax, full suite, upstream and audit results;
- P1-17 V-01…V-05;
- mutants 28/28;
- the A59 offline interval.

The A103 carry-forward rule applies if the host's guard is slow.
