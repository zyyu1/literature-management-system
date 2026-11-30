# D007-A155 — WP-SYNC-7 amendment 2: derived 300 KiB cap for note-body responses

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@722c469` (the Execution72 STOP). This is a correction that implements DEC-90; no new user decision is needed.

## 1. Execution72 STOP — correct
A154 claimed that a single version "always fits" under the 256 KiB cap. That claim was wrong, because valid JSON escapes control characters as six bytes each.

Execution reproduced the problem in the WSL namespace with the Board115 trees. Three synced 16 KiB fields of U+0001 serialize to 294,912 bytes for the values alone, and the minimal version object is **295,121 bytes**. No HTTP server was started. The same bound also applies to the ordinary single-version note GET.

## 2. Ruling
The full text is in [WP-SYNC-7 DESIGN, amendment 2](../handoffs/WP-SYNC-7/DESIGN.md).

- **Derived cap.** Note-body responses get a cap of **307,200 bytes**. The derivation is: at most 6 escaped bytes per stored field byte × 49,152 bytes = 294,912, plus bounded metadata (`deviceLabel` ≤ 64 code units, no control characters; metadata ≤ 12 KiB in the worst case). The cap covers:
  - the single-version GET;
  - the versions route;
  - PUT/resolve replays.

  Every other route keeps the 262,144-byte cap.
- **New test S7-09.** It covers worst-case bodies and checks the refusal when a body would exceed the cap.
- **New mutants.**
- **Recorded limitation LIM-WP04-RESP-1.** The historical WP-04 package has the same issue; it is superseded and left unchanged.
- **UI-1.** The client accepts bodies up to 307,200 bytes, and a control-character scenario is added.

Execution continues WP-SYNC-7 with the Board116 commit as Base, then UI-1, in the same order as before.
