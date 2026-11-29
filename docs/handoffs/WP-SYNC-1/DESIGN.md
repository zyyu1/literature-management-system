# WP-SYNC-1 — per-device op log core (synthetic, local only) — spec (G1; DEC-63)

Authority: A120. Design sources:
- [P0STORE2_PER_DEVICE_MODEL](../../architecture/P0STORE2_PER_DEVICE_MODEL.md) §1–§8;
- [P0STORE2_SYNC_LAYER_DESIGN](../../architecture/P0STORE2_SYNC_LAYER_DESIGN.md) §2–§6 and §11.

Base: `main@142412f51c26dc6f62d837cca31291310c80737f`. New branch `exec/WP-SYNC-1-oplog-core`, new PR.

**Constraints:** no network, no transport, no real data, no persistence beyond memory, no UI. Node v22.23.5, built-in modules only.

## 1. Scope (new package only: `packages/wp-sync-1-oplog-core/`)
| Module | Responsibility |
| --- | --- |
| `src/canonical.mjs` | Canonical JSON (sorted keys, no whitespace, UTF-8) and its SHA-256. |
| `src/hlc.mjs` | Hybrid logical clock with an injectable wall clock: `tick()`, `receive(remote)`. Total order (hlc, deviceId, seq). Skew tolerance tests. |
| `src/ids.mjs` | 128-bit random ids (opId, deviceId, segment suffix). An injectable RNG makes tests deterministic. |
| `src/op.mjs` | Op schema per sync design §3: `kind` ∈ create, edit, delete, resolve; `parents` rules; `body` is a whole-note JSON object or null (delete); `bodyHash`. **`enc` is reserved; any op that carries it is rejected in v1 (Q8).** Closed schema with dedicated reason codes. |
| `src/segment.mjs` | Segment = an ordered array of ops from **one** device with contiguous seqs, size ≤ 1 MiB, name `seg-<firstSeq>-<rand>.json`. encode/decode, sha256, and validation (single device, contiguous, no duplicate opId). |
| `src/head.mjs` | HEAD schema per sync design §2, including the `seen` vector. `appendSegment()` keeps lastSeq and the segment list consistent; `verifySegment(head, name, bytes)` checks the hash and seq range. |
| `src/graph.mjs` | Per-note version graph, described in §2. |
| `src/replica.mjs` | An in-memory device replica: local edit API (create, edit, delete, resolve), `pendingOps()`, `ingestSegment(deviceId, bytes, headEntry)` with all-or-nothing hash checking, and `state()`. |
| `scripts/verify-candidate-scope.mjs` | Audit in the pattern of the earlier packages. |
| `scripts/mutation-check.mjs` | Mutation testing; see §3. |
| `test/*.test.mjs`, `README.md` | Tests and package documentation. |

Docs: `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`.

**Nothing outside these paths changes.** WP-01..04, the probe package, `support/` and the frozen UI stay byte-identical.

## 2. Graph semantics (normative)
- **Version:** each op that produces content is a version, with `versionId = opId`.
- **Heads:** `heads(note)` are the versions not named as a parent by any other op of that note.
- **Fast-forward:** an edit whose parents equal the current single head becomes the new single head.
- **Conflict:** more than one head means a conflict. **All head bodies are retained and exposed**, and none is dropped.
- **Resolve:** a `resolve` op whose parents ⊇ all current heads is the single new head. Its body is:
  - **keep:X** → a byte-identical copy of head X's body, with `choice: "keep:<versionId>"`;
  - **merge** → a user-supplied body, with `choice: "merge"`.

  Any device may write it.
- **Concurrent resolves** of the same conflict give a new conflict between the two resolutions. Both are kept.
- **delete vs edit** is a conflict. The default display head is the edit, and the delete is still retained.
- **Ordering:** apply in (hlc, deviceId, seq) order. The result must not depend on the order in which segments arrive (convergence), and duplicate delivery is idempotent.
- **Invalid inputs** are rejected with dedicated codes and change no state:
  - an op whose parent is unknown is held as **pending** until the parent arrives;
  - a cycle is refused;
  - an op claiming another device's seq range is refused.

## 3. Required tests (minimum)
| Group | Cases |
| --- | --- |
| S1-01 codecs | Round trip; canonical stability; hash mismatch rejected; size cap; the `enc` field rejected. |
| S1-02 HLC | Monotonic; receive ahead/behind; skew; tie-break. |
| S1-03 segment/HEAD | Contiguity; single device; duplicate opId; `verifySegment` hash and range; orphan segment ignored until HEAD lists it. |
| S1-04 graph | Fast-forward; two-device conflict keeps both bodies; delete vs edit; pending parent; cycle refused. |
| S1-05 resolve | keep:A, keep:B and merge each close the conflict on **every** replica; keep:X body is byte-identical to X; concurrent resolves give a new conflict. |
| S1-06 convergence | 3 replicas and ≥ 200 seeded random interleavings of segment delivery, including duplicates and delayed segments. All replicas reach identical `state()`, with the same heads and bodies per note, and **no op is ever lost**. |
| S1-07 isolation | A replica never produces a segment for another deviceId; ingest of tampered bytes changes nothing. |

**Mutants (≥ 10):** for example, dropping a losing head; choosing the newest head silently; resolve without covering all heads; keep:X with a modified body; ignoring the hash check; accepting `enc`; delete beating edit; order-dependent merge; a pending op being dropped; dropping a duplicate opId at the wrong level.

## 4. Evidence and gates
First-pass G2 on the new PR at the final exact HEAD, itemized per DEC-27:
- the diff limited to §1, and byte proof for everything else;
- syntax checks, the package suite, the upstream WP-01..04 suites (unchanged; A103 carry rule if the host is slow), the audit, the mutants;
- the S1-06 seed list and the convergence summary;
- an A59 offline interval (the code never opens a socket; a test asserts that `net`, `http`, `https` and `dns` are never imported).

Then independent targeted G3, Design G4, and **G5 merge to main with the user's approval** (the first sync code on main).

No live request, no real data. G6/G7 remain NOT_AUTHORIZED.
