# D007-A198 — R1-LOCAL approved (DEC-128=A) and dispatched

**Design ruling — 2026-12-07 Europe/Berlin.** The user approved [R1-LOCAL DESIGN](../handoffs/R1-LOCAL/DESIGN.md) by clickable choice. The data folder is `E:\learning\lms-data` (WSL `/mnt/e/learning/lms-data`), with 10 backups kept.

**This authorizes the R1 slice only:**
- the durable local store;
- manual papers;
- the `lms` CLI;
- the UI additions.

The real data folder is **not used by Execution or QA at all**. Only UX-R7, guided by Design with the user, touches it. Go-live is a separate approval (§6).

**Dispatch:**
- Base **`8ce67aa720bd1b9723c5e82b436f00231c8bf6d3`**; branch `exec/R1-local`; host DESKTOP-M70S9LP, `run-offline.sh`, serial.
- Required: R1-01…R1-08, ≥ 8 mutants, and a scope audit. Additive WP-03/WP-04 seams only, after a pin and catalog grep. If any existing test would change meaning → STOP.
- Deliver a DEC-27 G2 report, then STOP.

Bounds:
- loopback only, no network;
- no Nutstore and no Zotero;
- no real data in tests, evidence or the repo;
- G6/G7 NOT_AUTHORIZED; P3b, P4–P6, P-IMP and R2 NOT AUTHORIZED;
- A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
