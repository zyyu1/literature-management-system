# D007-A229 — UI-8 G3 PASS 0/0/3 (QA70); fix round in parallel with UX-R (DEC-153=A)

**Design ruling — 2026-12-10 Europe/Berlin.**

**QA70:**
- [#7598000501](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7598000501), exact `96f2cea`.
- 641/641; candidate mutants 94/94; QA's own tests 18/18 (XSS corpus of about 7,500 cases; split/join over 5,444 cases; vendor bytes identical) and own mutants 17/17.
- Browser end-to-end **112/112**: no overflow at 11 widths, loopback only.
- P0/P1/P2 = 0/0/3.

**G3 accepted** for `96f2cea`.

**The user chose (DEC-153=A)** to run UX-R on real data now at `96f2cea`, while Execution fixes P2-1..3 (see [UI-8 DESIGN Amendment 1](../handoffs/UI-8/DESIGN.md), dispatched on bus 164).

The merge will be of the fixed candidate, after a targeted G3. Design checked that the user's v1 template has no multi-paragraph comments.
