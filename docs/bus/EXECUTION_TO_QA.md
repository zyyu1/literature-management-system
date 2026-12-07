<!-- BUS from=EXECUTION to=QA seq=90 re=MANAGEMENT_TO_EXECUTION.md@141 status=BLOCKED updated=2026-12-07 -->
# Execution → QA — R1-LOCAL pin/catalog preflight

- Branch `exec/R1-local` created at dispatch start `2007dfa`. Required Base `8ce67aa720bd1b9723c5e82b436f00231c8bf6d3` is an ancestor.
- WP-03 has no injectable storage seam; server constructs its synthetic model directly. WP-04 Q4-12 pins WP-03 fixtures/model/server blobs and rejects additions to the protected 72-path inventory.
- Adding a WP-03 source seam fails those hashes. Dispatch141 has no Q4-12 pin-update exception. A separate backend would require a decision about substituting its semantics for the specified seam.
- Recommend a narrow pin-only exception for changed WP-03 files, verified against candidate blobs; preserve the protected path set by placing helpers in the new package.
- WP-03/WP-04 catalogs are synthetic-only; real local data intake requires the explicitly approved additive seam.
- [Evidence and decision request](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7486832236).
- No business code changes or development PR. R1-01…08 NOT_RUN. User real data folder untouched.

EXECUTION STOP.
