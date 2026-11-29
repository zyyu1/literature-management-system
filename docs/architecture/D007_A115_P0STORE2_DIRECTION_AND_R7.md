# D007-A115 — P0-STORE-2 direction accepted (DEC-58); R7 per-device probe dispatched

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@2c99009939685dab617b67e8b76dc0b72c0b66c1`. User decided by clickable choice.

## 1. User decisions (DEC-58)
- **Q1:** keep both versions plus a conflict marker.
- **Q2:** the merge unit is the whole note.
- **Q3:** the vault folder is excluded from the Nutstore desktop sync client.
- **Q4:** write the R7 probe spec.

These are recorded in [P0STORE2_PER_DEVICE_MODEL §7](P0STORE2_PER_DEVICE_MODEL.md). The model is now the accepted **direction**. Its storage assumptions are still unproven until R7.

## 2. R7
The spec is [R7_PER_DEVICE_PROBE](../handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md). It defines:
- N0–N7, with single writer per file and two writer processes acting as two devices;
- unique-name create, listing completeness, single-owner HEAD If-Match rewrites including a stale 412, the torn-read check, immutability and full cleanup;
- full writer tracing, which closes LIM-P0S-3;
- a budget of ≤ 84 normal and ≤ 16 cleanup requests;
- new oracle and verdict modules, with the old ones frozen;
- a gate extension limited to the plan-listed subdirectories;
- tests X-01…X-10 and mutants M33–M36.

The gates are G2 → G3 → G4, then a run-5 script, then a new user DEC with a new approval id and a new app password.

## 3. Lessons from R4–R6 applied
The spec now lists **every** file that may change (gate, P1-12 map line, audit counts). It also tells Execution to STOP rather than edit anything outside that list.

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.

## 4. R7 spec amendment 1 (Design fault)
Execution48 (`7802417`) stopped correctly, for two reasons:
1. N1 required an unconditional PUT, which the frozen gate refuses.
2. Writer trace fields fall outside the closed schema of the frozen `trace.mjs`.

**Amendment ([R7 §5 amendment 1](../handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md)):**
- The creates send `If-None-Match: *`, so the gate stays unchanged for PUT. The oracle must not rely on any 412 for these creates.
- `trace.mjs` may gain two optional request fields, `writer` and `pid`, and nothing else.

This only corrects how DEC-58 is carried out; it is not a new user decision.
