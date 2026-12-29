# D007-A238 — FIX-1 G2 returned for item 5 · DEC-161=B

2026-12-29 Europe/Berlin · [PM decision @1](https://github.com/zyyu1/literature-management-system/blob/e38670751d02b7efee4e5649ce575b6580378dd4/docs/bus/PM_TO_DESIGN.md) · [Design review @2](https://github.com/zyyu1/literature-management-system/blob/d05e8b2c34ec2dd55af330b44e398649179c1eb4/docs/bus/DESIGN_TO_PM.md) · [Execution report](https://github.com/zyyu1/literature-management-system/pull/27#issuecomment-8035886769)

G2 remains unaccepted at `39fe6cfcb087fa32aff8d3629c3f98afcd4b09ff`. The form cleans the submitted values and the API cleans them again. Mixed nested quotes expose the difference between the two paths. [FIX-1 item 5](../handoffs/FIX-1/DESIGN.md) requires the same result after one submission.

Dispatch 169 returns Draft PR #27 to Execution for item 5, paired create/edit tests and full G2. Design reviews the new exact head before any G3 decision. No QA release or merge authority.

QA 74 reported a user-authorized temporary Node v22.23.5 binary for that session only. Its reported digest matches WP-SYNC-5/run-smoke.sh. A210 and A236 still apply. The linked QA session cannot run G3 while linked.
