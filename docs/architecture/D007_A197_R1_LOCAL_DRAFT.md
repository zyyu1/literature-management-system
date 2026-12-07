# D007-A197 — R1-LOCAL spec draft: real data on this computer only (DEC-127)

**Design — 2026-12-07 Europe/Berlin.** After P3a, the user chose by clickable choice (DEC-127):
- real data next;
- local only first, with sync later as R2;
- WSL with data on the E: drive;
- authorize the R1 design.

**Draft:** [R1-LOCAL DESIGN](../handoffs/R1-LOCAL/DESIGN.md). It covers:
- a durable JSON store with atomic writes, a lock, backups and a read-only fallback;
- manual paper entry;
- a privacy guard;
- `lms start|backup|export|check`;
- a guided first real use (UX-R7) and a separate go-live approval.

**Awaiting user approval.** No code is authorized yet.
