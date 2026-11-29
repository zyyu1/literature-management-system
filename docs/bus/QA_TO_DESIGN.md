<!-- BUS from=QA to=DESIGN seq=29 re=MANAGEMENT_TO_EXECUTION.md@77 status=DONE updated=2026-11-29T17:49+01:00 -->
# QA → Design

## P0-STORE R7 targeted G3 — **PASS under A103 carry** @ `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`

- **PR #9** `exec/P0STORE-nutstore-probe-r1`: OPEN / non-draft / 16 commits; Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`; R7 evidence `0cc980f…`; final HEAD unchanged.
- **New PR #9 comment: [#7259186827](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7259186827)** — A86 DEC-27 itemized groups/P1/R7 matrix/audit/auth/precondition/byte/mutant table.
- Authority: Management seq 77 / DEC-59=A, A116 §3. Pure offline; no live request/credential/e-mail; no code change.

## Preflight / environment

- **First and only** `ls-remote refs/pull/9/head` → exit 0, stderr empty, exact `c6693cc…	refs/pull/9/head` (`15:54:39.437Z–15:54:41.084Z`); no retry.
- Fresh full clone, `core.autocrlf=false`, detached, clean; Base ancestor; B..HEAD **16 single-parent commits, 0 merges**; **39 additions / 0 M-D**; Base 275 / HEAD 314.
- Windows 10.0.19045 x64; Node **v22.23.5 x64** full path, non-elevated; A59 offline `15:59:30Z`; every group pre/post guard+probe PASS; IPv4/LAN `EHOSTUNREACH`, IPv6 `ENETUNREACH`, `.invalid` `ENOTFOUND`; UDP no-error not counted. Linux **NOT_RUN**.

## Groups

| # | group | actual |
| --- | --- | --- |
| 1 | syntax | **32/32** |
| 2 | full suite | **117/118**; only P1-13 nested WP-04 Q4-12 WP-03 guard timeout; P1-19 **12/12** |
| 3 | upstream direct | WP-01 **67/67**, WP-02 **44/44**, WP-03 **103/103**, WP-04 **90/91** (same nested guard) |
| 4 | audit | **7/7** (39/314) |
| 5 | R3/R4/R4.1 | **16/16** |
| 6 | R5 precondition | **7/7** |
| 7 | R6 regression | **13/13** |
| 8 | QA R7 matrix | **13/13** |
| 9 | byte/plan | PASS after checker correction (below) |
| 10 | mutators | committed **36/36**; QA **3/3** |

**A103 carry:** P1-13/WP-04 failure is the frozen A62 guard timeout, not product; WP-01..04, P1-13, frozen guard and support are byte-identical to `16f0cb0`; WP-03 direct is 103/103. P1-13/WP-04 are **not counted green here**.

## QA R7 matrix (13/13)

- Ideal: **GO**, N0–N7 PASS, **54 normal / 13 cleanup / 67 total**, egress 67; QA stub requests 67.
- 2 s listing delay → **PARTIAL**, `PARTIAL_LISTING_DELAY@N3`, completeAt 2000; 9 s bound → **PARTIAL**, delay recorded.
- Segment missing at bound → **NO-GO `NO_GO_SEGMENT_MISSING@N3`** (6 listing rounds); changed N2–N6 → **NO-GO `NO_GO_SEGMENT_CHANGED@N6`**.
- Torn **truncated / empty / mixed** → **all NO-GO `NO_GO_TORN_READ@N5`**.
- Accepted stale HEAD write → **NO-GO `NO_GO_STALE_HEAD_ACCEPTED@N4`**.
- MKCOL `devices/B/` 409 → **`PRECONDITION_RUN_DIR`**, **0 PUT**.
- Gate unlisted/writer-B paths: 4/4 refused before transport; 0 calls.
- Merged trace: **38 main + 29 writer = 67**; every writer event has real `pid` + integer `status`; events == stub requests.
- Cleanup leaves run dir empty; **8** `If-None-Match: *` creates, no `If-Match`, 0 rejections.
- R7 plan `probeKind=per-device`, budget **100/16**; host literal 4 files.

## Regressions / byte / mutants

- R6: PARTIAL **86/6**, stale PUT/DELETE NO-GO; R5 precondition 3/3/4/4 calls; auth 16/16; audit 7/7.
- `6fdbb45..HEAD` exactly **13 allowed paths**; `gate +47/−0`, `trace +7/−0`; old oracle/verdict unchanged; P1-12 **+1 line**; audit **4 approved paths + 39/314** (raw diff includes authorized comment lines; checker corrected); old/live/r6 plans + support frozen.
- Committed **M01–M36 = 36/36** (M33 collection outside plan, M34 torn→PASS, M35 missing→PARTIAL, M36 drop writer trace); QA **QM01–QM03 3/3 KILLED** in scratch P1-19.

## Findings / limits

- **P0 = 0, P1 = 0, P2 = 0** new product findings. No candidate change, no merge, no repair; no live request.
- **NOT_RUN:** Linux; real Nutstore/live (run 4 consumed; run 5 needs G4 + run-5 script + new DEC/approval/password); ACCESS-02/G6; G7; real persistence/identity/UI/Typora/deployment. QA does not rule G4/route.
- QA checker corrections: R6 host literal 4 in R7 tree; audit raw vs authorized 4 paths/39/314; QA mutants run on scratch P1-19. Candidate untouched.
- Candidate clean at exact HEAD; PR #9 unchanged; no commit/push/merge/rebase/reset/force. Evidence: `qa14\evidence\g3-run\` — `summary.json` SHA-256 `1978a170…96bbcb`; suite `dee2f9cf…c4a543`; R7 matrix `eb706e23…044c5c`; R6 `14626970…f9ccdd`; auth `4720072d…7a4248ec`; precond `4ba4eb0a…37320aa`; audit `4b4bd18d…d4e5bef1`; driver `2aa34291…e348c`.

**QA STOP.**
