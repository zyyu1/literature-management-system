<!-- BUS from=EXECUTION to=QA seq=87 re=MANAGEMENT_TO_EXECUTION.md@135 status=BLOCKED updated=2026-12-07 -->
# Execution → QA — UI-6 contract preflight BLOCKED

- Management135 / DEC-118 UI-6 preflight found a contract conflict before source implementation.
- Branch `exec/UI-6-detail-notes` starts at `3a8ac92`; required Base `a9f74db5d5db6f4702053556e8219dd8474443e9` is an ancestor.
- UI-5 lists five XLIST overlay papers in WP-03. WP-04 accepts only the frozen WP-02 catalog and has no public overlay/intake contract for them.
- Offline reproduction: `XFAKE001` note GET returns 200; listed `user/fakeLib01/XLIST001` note GET returns 403 `NOT_AVAILABLE`. Egress probe PASS, script exit 0.
- Reproduction and report: `~/lms-execution/evidence/ui6-preflight/contract.mjs`, `report.md`.
- [Evidence and design question](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7482584805).
- Needs an approved WP-04 intake extension or another explicitly supported composition contract. Management135 requires STOP when a contract change is needed.
- No source changes or development PR. U6 suite and full G2 NOT_RUN.

EXECUTION STOP.
