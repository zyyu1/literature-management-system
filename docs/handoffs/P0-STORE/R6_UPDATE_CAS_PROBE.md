# P0-STORE R6 — update-CAS supplementary probe (spec; DEC-53 = A)

Authority: [A110](../../architecture/D007_A110_P0STORE_RUN3_NO_GO_CONFIRMED_R6.md). Base: PR #9 exact `67a3ee791784708d40043c7684f958dee19884ba` on `exec/P0STORE-nutstore-probe-r1`. Normal (non-force) commits only. **No live request, no real credential or e-mail.** Synthetic `*@example.invalid` only.

## 0. Why
Run 3 proved two things about Nutstore:
- it **ignores `If-None-Match: *`** on PUT;
- its **PUT responses carry no ETag**, although GET does.

The route can only survive if the app never relies on an exclusive create (notes get random-ID names) **and** if `If-Match` on update and delete is enforced. R6 measures exactly that. The old A90 plan and its verdict stay as they are. The best R6 outcome is **PARTIAL**, never GO, because create exclusivity is waived by design.

## 1. Required behaviour
1. **New committed plan `plans/live-nutstore-plan-r6.json`.** It is byte-identical to `live-nutstore-plan.json` except for:
   - `planId` → `"p0store-phase3-live-nutstore-r6"`;
   - two new keys, `"createExclusivity": "waived"` and `"validatorSource": "read-after-write"`.

   Schema rules (`src/plan.mjs`):
   - the two keys are accepted **only** with `mode:"live"` and only with exactly these values;
   - every other value or combination → `PLAN_REJECTED`;
   - the existing live and example plans stay valid and unchanged.

   All R3/R4/R4.1/R5 gate, identity and precondition rules apply to the R6 plan unchanged.
2. **L2 with `createExclusivity:"waived"`.**
   - Send only the first create-only PUT (`If-None-Match: *`, expected 201/200), then GET and PROPFIND. **No second create.**
   - Oracle: create 201/200, and either GET body == first body → **PASS**, or the read is stale → PASS with `STALE_READ_VISIBILITY` (as today).
   - In both PASS cases add the new anomaly **`CREATE_EXCLUSIVITY_WAIVED`**.
   - Any other outcome → same FAIL/UNRESOLVABLE reasons as today.
3. **Validator from read-after-write** (`validatorSource:"read-after-write"`, live only).
   - After any 2xx PUT whose response has **no ETag**, perform **one GET** of that file.
   - If the GET returns 200 **and** its body SHA-256 equals the body just written, adopt the GET's ETag as the file's validator, and add anomaly **`VALIDATOR_FROM_READ`** to that step.
   - If the GET fails, or the body differs, do not adopt a validator: the file state is uncertain, and later steps that need it report their existing "missing prerequisite / unresolvable" outcome.
   - Never adopt a validator from HEAD or PROPFIND alone.
   - This applies to the L2 create, the L3–L5 updates and the L6 race writers. A race writer gets its validator the same way (one GET after its own 2xx, in its own process). This must hold **inside the per-round budget**.
4. **Verdict.** `src/verdict.mjs` may change **only** in its `ANOMALY_REASON` map, adding `CREATE_EXCLUSIVITY_WAIVED → 'CREATE_EXCLUSIVITY_WAIVED'` and `VALIDATOR_FROM_READ → 'VALIDATOR_FROM_READ'`. All verdict precedence is unchanged. With these anomalies GO is impossible, so the best outcome is PARTIAL.
5. **Budget.** The whole R6 run must stay within **88 normal + 12 cleanup requests**. Execution reports the exact worst-case count for the Nutstore-like stub (§3 W-01). If it exceeds 88, STOP and report it to Design. Do not raise the budget.
6. **Cleanup.** When the PUT response has no ETag, cleanup may use the read-after-write validator (`If-Match` DELETE). If none was adopted, keep the existing quarantine (`NO_AUTHORITATIVE_VALIDATOR`).

## 2. Allowed changes (exhaustive)
- `src/runner.mjs`, `src/oracle.mjs`, `src/plan.mjs`;
- `src/verdict.mjs`: the `ANOMALY_REASON` map only;
- new `plans/live-nutstore-plan-r6.json`;
- new `test/p1-18-update-cas.test.mjs`;
- `scripts/mutation-check.mjs`;
- `scripts/verify-candidate-scope.mjs`: only these edits:
  - append the 2 new paths to `APPROVED_ADDITIONS` (33 → **35**);
  - change the count check from 33 to **35**;
  - change `EXPECTED_HEAD_PATHS` from 308 to **310**;
- `README.md`, `docs/handoffs/P0-STORE/QA_HANDOFF.md`.

**Everything else is byte-identical to `67a3ee791784708d40043c7684f958dee19884ba`**: `support/*`, `src/gate.mjs`, `src/secret.mjs`, `src/trace.mjs`, both existing plans, and all existing tests. If any existing test needs a change, STOP and report it to Design.

### §2 amendment 1 (2026-11-29; A110 §4, a Design spec omission reported by Execution45)
`test/p1-12-live-inert.test.mjs` is added to the allowed list, for **exactly one change**: append the line
`[path.join(PACKAGE_ROOT, 'plans', 'live-nutstore-plan-r6.json'), 1],`
to the allowed host-literal map. Test titles and messages stay unchanged.
- The pinned host literal is therefore allowed in exactly **three** files: the two committed live plans and `src/plan.mjs`, each exactly once.
- The QA static proof uses this count.

## 3. Required tests (stub transport; synthetic values)
**Nutstore-like stub.** It ignores `If-None-Match`. PUT returns 201/204 **without** an ETag. GET/HEAD/PROPFIND return a strong ETag that changes on every content change. `If-Match` is enforced (412 on mismatch). DELETE with `If-Match` is enforced.

- **W-01:** Nutstore-like stub with the R6 plan. The run reaches L12, the verdict is **PARTIAL**, the reasons include `CREATE_EXCLUSIVITY_WAIVED@L2` and `VALIDATOR_FROM_READ`, and there is no NO-GO. Report the exact normal and cleanup request counts; they must be ≤ 88 and ≤ 12.
- **W-02:** the same stub, but it **ignores `If-Match`** on PUT → **NO-GO** `NO_GO_STALE_WRITE_ACCEPTED` (L5 or the earliest step that detects it).
- **W-03:** the same stub, but it ignores `If-Match` on DELETE → **NO-GO** `NO_GO_STALE_DELETE_ACCEPTED` wherever the plan tests it.
- **W-04:** the read-after-write GET returns a different body → no validator is adopted, the dependent steps are unresolvable, and the verdict is **INCONCLUSIVE**. No `If-Match` request is sent with a guessed ETag.
- **W-05:** the **old** live plan with the same stub is still **NO-GO `CREATE_OVERWRITE@L2`** (regression).
- **W-06:** plan schema. The waiver keys are rejected in local/mock mode, with other values, or when only one key is present.
- **W-07:** a stub that returns an ETag on PUT does **not** trigger read-after-write: no extra GET and no `VALIDATOR_FROM_READ`.
- **Mutants:**
  - M29: the waiver applies to the old plan → killed by W-05;
  - M30: a validator is adopted from a mismatched read → killed by W-04;
  - M31: the waiver yields GO → killed by W-01;
  - M32: read-after-write is skipped → killed by W-01.

## 4. Evidence
First-pass G2 at the final exact HEAD per DEC-27, including:
- diff limited to §2, with byte proof against `67a3ee791784708d40043c7684f958dee19884ba` for every other file;
- the `verdict.mjs` diff = the map lines only;
- syntax, full suite, upstream (with the A103 carry rule if the host is slow) and audit (35/310);
- P1-18 W-01…W-07, including the W-01 request counts;
- mutants 32/32;
- the A59 offline interval.
