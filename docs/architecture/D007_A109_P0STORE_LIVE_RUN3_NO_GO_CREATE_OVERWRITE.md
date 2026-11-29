# D007-A109 — P0-STORE live run 3: NO-GO (CREATE_OVERWRITE@L2) — provisional, pending independent offline QA (DEC-52)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@db0c10156b457cbb23ff0fce5aa2ad0f61ab7e22`. Acted on the user's direct report in the Design window.

## 1. Facts (user-run `run3.ps1`, ~12:15 local, exact `67a3ee791784708d40043c7684f958dee19884ba`)
- Approval `P0STORE-ACCESS-02-20261129-67a3ee7` is **consumed**.
- Preflight: host `dav.jianguoyun.com:443`, prefix `/dav/LMS-P0STORE/f4eb033e40c1dba020d7cb9003e0be08/`, user `<redacted, 20 chars>`, Node v22.23.5 x64.
- Run result: exit 1, `verdict=NO-GO`, `rule=NO_GO_EVIDENCE`, stop `CREATE_OVERWRITE@L2` (`NO_GO_CREATE_OVERWRITE`).
- Budget and gate counters:
  - budget: 9 normal requests, 0 cleanup;
  - gate: 9 attempts, 9 egress, 0 refusals, 0 aborts, 0 redirects, 309 bytes sent;
  - `leakScanHits=0`.

**Trace**
- **L0:** OPTIONS 401 and PROPFIND 401 (both unauthenticated), then the authenticated PROPFIND → **207**. Step result FAIL `L0_DAV_HEADER_MISSING`: the unauthenticated OPTIONS did not expose a DAV header. This is minor.
- **L1:** MKCOL **201**, PROPFIND 207 → PASS.
- **L2:**
  - PUT `If-None-Match: *` → **201**;
  - a second PUT of the same file with `If-None-Match: *` → **204**;
  - GET 200, body SHA-256 `16452b47…a8ae28f`;
  - PROPFIND 207.
  - Step result FAIL `NO_GO_CREATE_OVERWRITE`, then STOP.
- **Cleanup:** `a-XFA` is quarantined with `NO_AUTHORITATIVE_VALIDATOR`, because the PUT responses carried no ETag. One synthetic file remains in the run folder; the user confirmed this in the synced folder view.

## 2. Design verification at exact `67a3ee791784708d40043c7684f958dee19884ba`
- `src/gate.mjs:523` sends `If-None-Match` on the request when `ifNoneMatch` is set, and `stepL2` sets `'*'` on both PUTs.
- Rule `src/oracle.mjs:88`: any 2xx on the second create-only PUT is `NO_GO_CREATE_OVERWRITE`.
- **Independent recomputation:** `syntheticBody('XFA','S-CREATE','second')` has SHA-256 `16452b473a4287cf651ffaf6a691d2f163aeff8edf246b1842eb0a778a8ae28f`. This is **exactly** the SHA of the GET body; the first body's SHA is `09dad432…13ce1`. So the server stored the second body, and the overwrite is proven independently of the oracle.

## 3. Ruling (provisional until offline QA)
Nutstore WebDAV **ignores `If-None-Match: *` on PUT**, so an exclusive create is not enforced. Under A90 §6 this is **NO-GO evidence for the route as designed** (the A90 create-exclusivity requirement).

L3–L5 (If-Match update/delete CAS) and L6 (concurrent writers) were **not reached**. Their behaviour is unknown.

## 4. DEC-52 (user)
- **A — confirm the evidence first.**
  - Execution attaches the run-3 redacted console and trace, which the user provides from `C:\lms-p0store-live3\`, to PR #9 after a re-scan.
  - Independent QA re-derives the verdict offline from the trace. That includes recomputing both synthetic body hashes, as in §2.
- **Recorded preference (not yet a decision):** after confirmation, design an **R6 supplementary bounded probe** that skips the create-exclusivity test and measures If-Match update/delete CAS and concurrency (L3–L6+). Rationale: if note files use random-ID names, create collisions become practically irrelevant, while update CAS decides lost updates. The user will be asked again after the confirmation.

## 5. User item (resolved)
The run folder appears in a **locally synced Nutstore folder**. Design must confirm that the desktop client syncing it is logged into the **disposable test account**, not the Zotero-sync account (A90 / Phase 2 U1).

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED (route verdict: NO-GO provisional).

**Resolved 2026-11-29:** the user confirmed that the local Nutstore desktop client is logged into the **test account**.
