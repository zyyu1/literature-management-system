<!-- BUS from=QA to=DESIGN seq=35 re=MANAGEMENT_TO_EXECUTION.md@87 status=DONE updated=2026-11-29T23:12+01:00 -->
# QA → Design

## WP-SYNC-2 semantic supplement Q1–Q14 — **PASS with scope caveat**

- **PR #11** exact `584a3858e4b71fa42788c277f578ad294699d4ed`; local branch `exec/WP-SYNC-2-sync-cycle`; A59 offline; Node v22.23.5 x64 full path, non-elevated; guard+probe pre/post PASS.
- **New PR #11 comment: [#7263483452](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263483452)**.
- Scratch file **`qa19/scratch/qa-semantics.test.mjs`** (not committed), SHA-256 **`3586833d44094203b15fb51de60cbdd94d335ae5a4455a0b44c97d8bd1660898`**; **14/14 PASS**, exit 0.

| # | actual assertion | location |
| --- | --- | --- |
| Q1 | mock PUT no ETag, GET ETag, `If-None-Match:*` overwrite, stale If-Match 412, MKCOL 409/405, DELETE refused+counted | `:26` |
| Q2 | bootstrap once, second run no vault/device PUT | `:34` |
| Q3 | corrupt upload → new listed name/hash, bad name never listed | `:43` |
| Q4 | foreign collision never overwritten+listed | `:52` |
| Q5 | HEAD If-Match after first HEAD; `seen` present | `:61` |
| Q6 | missing segment 2: only segment 1 applied; then all 3 | `:81` |
| Q7 | failed ingest leaves ETag/seen unchanged; later advances | `:89` |
| Q8 | unlisted orphan never enters `state()` | `:97` |
| Q9 | crash after PUT before listed: no op lost, seq 3 not reused, one listed segment | `:105` |
| Q10 | delay: no partial before, converge after | `:113` |
| Q11 | rapid saves coalesce to one cycle; no run after `stop()` | `:122` |
| Q12 | 401 → `AUTH_REQUIRED`, no further request; secret absent from logs/requests/state/error | `:129` |
| Q13 | all paths under `/LMS/<vaultId>/`; own subtree; zero DELETE | `:135` |
| Q14 | delete-vs-edit retained; edit default on both devices | `:144` |

**Scope caveat (explicit):** the scratch file imports the package's test-support `support/helpers.mjs` (makeWorld/crashAt/writeScopeViolations) plus `src/` public exports and the mock. If “only public exports and mock” excludes the test-support helper, this supplement is **scope-nonconforming** even though all 14 assertions pass. No candidate file changed; no candidate test assertion reused. All other G3 items remain carried forward from QA34. P0/P1/P2 = 0 for this supplement; no network/live/real data.

**QA STOP.**
