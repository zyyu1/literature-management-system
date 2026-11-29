# D007-A114 — P0-STORE final: Nutstore shared-file CAS route NO-GO; next = per-device data model (DEC-57=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@84f74077a500298cebf3bb3d38309505b1c498bc`. Acted on a scheduled poll; the user decided by clickable choice.

## 1. Evidence
- **Execution47** attached the run-4 redacted files: [#7256682271](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7256682271).
- **QA28** (`84f7407`) re-derived the result offline: [#7256729331](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7256729331). Findings:
  - **Attachments:** integrity checks pass.
  - **Trace:** itemized step by step.
  - **Synthetic hashes:** the final body is writer 2's; writer 1's body is not present.
  - **L5 validator chain:** the 412 appears in the trace. The request header values were not recorded.
  - **Exact-code proof:** both `LOST_UPDATE` stops are guarded by `winners === 2`.
  - **Budget arithmetic:** 23 → 30 = 6 + 1, consistent with the console.
  - **Leak scan:** 0 hits.
  - **Overall:** PASS with **LIM-P0S-3**. Both writer statuses being 2xx is a code-path inference, not a direct trace record.

## 2. Final ruling on the Nutstore routes
| Route | Verdict | Basis |
| --- | --- | --- |
| A90 shared-file CAS (exclusive create + If-Match) | **NO-GO (final)** | Run 3: the second `If-None-Match: *` PUT got 204 and its body overwrote the first. Directly measured and confirmed offline (A110). |
| R6 shared-file update CAS (random-ID create, read-after-write validators) | **NO-GO (final, with LIM-P0S-3)** | Run 4: sequential If-Match is enforced (stale → 412). In the concurrent round the write ended with writer 2's body, and the stop is reachable only when both conditional PUTs returned 2xx. Code-path reproduction confirmed offline; writer statuses were not traced. |

**Consequence.** No design may rely on Nutstore to arbitrate concurrent writes to the **same** file.

**Provider facts recorded for future designs:**
- authentication with e-mail + app password works; strict TLS; no redirects;
- MKCOL works and needs an existing parent;
- PUT responses carry no ETag; GET returns a strong-looking ETag that changes with content; HEAD carries no ETag;
- sequential If-Match is enforced;
- reads directly after a write showed the new body (no stale reads observed in L2–L5);
- DELETE works.

PR #9 stays OPEN as the probe record; it is not to be merged.

## 3. DEC-57 = A (user)
The next work item is the **per-device data model** design: [P0STORE2_PER_DEVICE_MODEL](P0STORE2_PER_DEVICE_MODEL.md) (Design draft).
- No dispatch until the user reviews the draft (DEC-58).

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.
