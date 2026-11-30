# D007-A154 — WP-SYNC-7 amendment 1 (thisDevice comparison, conflict summary + versions route) and UI-1 amendment 1

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@6f570a0` (Execution71 STOP). This correction implements DEC-90 and DEC-91; it needs no new user decision.

## 1. Execution71 STOP — correct
Both findings are Design omissions in A152 §3/§4. Execution showed them inside the WSL namespace, using the original SYNC-1/2/3 in-memory world with tree blobs equal to Board113; no HTTP server was started.

1. **`thisDevice` breaks cross-device equality.** `thisDevice` is per server by definition (UI-AMEND-01.A3). As a result, S7-03 and S7-07's "identical GET bodies ignoring `runId`" cannot hold while a conflict stays unresolved. Measured: `equalIgnoringRunId:false`, `equalIgnoringRunIdAndThisDevice:true`.
2. **A full conflict GET can exceed the response cap.** Five legal 48 KiB versions serialize to **296,598 bytes**, above the WP-04 cap of 262,144.

## 2. Ruling
The full text is in [WP-SYNC-7 DESIGN, Amendment 1](../handoffs/WP-SYNC-7/DESIGN.md) and [UI-1 DESIGN, Amendment 1](../handoffs/UI-1/DESIGN.md).

- **Comparison.** Cross-device equality ignores `runId` and `thisDevice`. `thisDevice` is asserted per server, and is true for exactly the server's own versions.
- **Conflict GET.**
  - It returns a **summary**: version metadata plus per-field SHA-256 `fieldDigests`, without field text.
  - A new route, `GET …/research-note/versions/{revision}`, returns one version's text. It always fits under the cap.
  - More than 64 versions → `409 CONFLICT_TOO_MANY_VERSIONS`.
  - The response cap is **not** raised.
- **New test.** S7-08 covers the 5 × 48 KiB case.
- **UI-1 follows the same model.**
  - Differing fields are computed from the digests.
  - Version bodies are fetched when the dialog opens.
  - A version that fails to load is "retry", and Resolve stays inactive until it loads.

## 3. Re-dispatch
Execution resumes WP-SYNC-7 with the Board115 commit as Base, applying amendment 1. UI-1 then follows its own amendment 1, still after the WP-SYNC-7 G2 as Management specified. Scope and gates are otherwise unchanged.
