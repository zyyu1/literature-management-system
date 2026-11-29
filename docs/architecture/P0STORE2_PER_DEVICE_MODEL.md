# P0-STORE-2 — per-device data model on Nutstore (Design draft for user review, DEC-58)

Status: **ACCEPTED as the direction** (DEC-58, 2026-11-29). Q1–Q3 are answered below; the storage facts still need the R7 probe. Authority: A114 (DEC-57=A). Nothing here authorizes code, live requests, real data or persistence.

## 1. Goal and constraint
Notes and annotations must sync across the user's devices through Nutstore without silently losing an edit. Nutstore cannot arbitrate concurrent writes to one file (A114), so the model must make sure that **no file is ever written by two devices**.

## 2. Core rule: single writer per file
```
/LMS/<vaultId>/
  vault.json                      written once at vault creation (create-then-verify); read-only afterwards
  devices/<deviceId>/             each device owns exactly one subtree and writes only there
    HEAD.json                     the device's latest committed sequence number + segment list hash
    ops/<seq>-<opId>.json         immutable operation segments: written once, never rewritten
    snapshots/<seq>.json          optional immutable compaction snapshots
```
- `deviceId` is random (128 bit) and chosen once per installation. `opId` is random.
- No two writers ever target the same path. Exclusive create is not needed, because unique names stand in for it.
- **`HEAD.json` is the only file that is rewritten, and only by its owner.** Sequential If-Match is proven to work (A114 §2), so a device can protect HEAD against its own overlapping processes by writing it with If-Match from its last read. A 412 means the device itself raced; it re-reads and retries.
- **Write order within a device:**
  1. PUT the new op segment(s);
  2. read back and compare the hash;
  3. only then update HEAD.

  A reader trusts HEAD only when every segment it lists is present and its hash matches. A device that crashed between steps 1 and 3 leaves orphan segments, which are ignored until HEAD lists them.

## 3. Note model and merge
- An **op** records one whole-note change: `{opId, deviceId, seq, hlc, noteId, parentVersion, kind: create|edit|delete, content|hash}`. Here `hlc` is a hybrid logical clock, and `parentVersion` is the opId this edit was based on.
- **Reading:**
  1. list `devices/` with PROPFIND Depth 1;
  2. for each device, read its HEAD, then any segments not yet fetched;
  3. fold all ops in a deterministic order: `hlc`, then `deviceId`, then `seq`.
- **Per-note version graph:**
  - an edit whose `parentVersion` is the current head of that note fast-forwards;
  - **two edits with the same parent from different devices form a conflict.** Both versions are kept and the user sees a conflict marker. Nothing is dropped silently. Resolving the conflict produces a new edit whose parent is one side and which records the other side as merged;
  - delete versus edit is also a conflict, and the edit wins by default; the user can re-delete.
- Every op is retained, so any version can be recovered until compaction. **Compaction:** a device writes an immutable snapshot of the state it has merged, and old segments are removed only after **every** device's HEAD has acknowledged a sequence beyond them.

## 4. What the storage must still prove (next probe, "R7", if approved)
All tests are single-writer-per-file, with two writer processes acting as two devices, each in its own subtree:
1. **Unique-name create:** each device creates N segments concurrently; every segment is readable afterwards, and its bytes and hash match.
2. **Listing completeness:** PROPFIND Depth 1 of `devices/` and of each `ops/` folder eventually shows all created files. Measure the delay.
3. **Single-writer HEAD rewrite:** repeated If-Match rewrites by the owner each succeed. A deliberately stale owner write gets 412. Another device's reader sees the new HEAD eventually; measure the delay.
4. **No torn reads:** while the owner rewrites HEAD, a concurrent GET from the other device returns either the old or the new bytes, never a mix and never empty.
5. **Immutability:** a segment is never altered after the write is acknowledged, even when the other device is busy.
6. **Delete and cleanup** of a device's own segments.
7. **Trace completeness:** every writer request and status is recorded. This closes LIM-P0S-3 for the new probe.

Verdict classes would be reused: GO / PARTIAL (for example, a measurable but bounded visibility delay) / INCONCLUSIVE / NO-GO (a lost or altered segment, a torn read, or a missing file after the bound).

## 5. Interplay with the Nutstore desktop client
The test account's local client syncs `LMS-P0STORE`. The app vault folder must either be **excluded from desktop sync**, or the app must treat desktop-made conflict copies (`… (冲突 …)`) as foreign files and ignore them. This decision is open (Q3 below).

## 6. Open questions for the user (DEC-58)
- **Q1.** Is a visible conflict marker plus "keep both" acceptable UX for simultaneous edits of the same note on two devices?
- **Q2.** Is whole-note granularity enough, or should text be merged automatically (much more complex)?
- **Q3.** Should the vault folder be excluded from the Nutstore desktop sync client?
- **Q4.** Next step: write the R7 probe spec (G1) now, or first refine this model?

## 7. DEC-58 answers (user, 2026-11-29)
- **Q1:** keep both versions and show a conflict marker. Nothing is ever dropped silently.
- **Q2:** the merge unit is the whole note; there is no automatic text merge.
- **Q3:** the app's Nutstore vault folder is **excluded from the desktop sync client**. Only the app reads and writes it, over WebDAV.
- **Q4:** write the R7 probe spec next: [R7_PER_DEVICE_PROBE](../handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md).

## 8. User requirement (2026-11-29 15:21): resolve on any device
Each computer writes only its own versions. **A conflict can be resolved on any device**, by merging or by overwriting with one side. The model supports this without breaking the single-writer rule:
- **Resolution op.** The resolving device writes a `resolve` op in **its own** `ops/`, so no shared file is touched. The op carries:
  - `parents`: every conflicting head version, for example `[vA, vB]`;
  - `choice`: either `merge`, with the user-edited merged content, or `keep:<version>`, meaning overwrite with that side;
  - the resulting content or its hash.
- **Effect on other devices.** Every device that reads this op sees a new version whose parents cover all the conflicting heads. The note fast-forwards to the resolution and the conflict marker disappears everywhere.
- **Nothing is deleted.** "Overwrite" only makes the chosen side current. The discarded version stays in history until compaction, so it can be recovered.
- **Two devices resolving the same conflict at the same time.** Both resolutions share the same parents, so this is simply a new conflict between the two resolutions. Both are kept and shown again; nothing is lost. This case is expected to be rare.
- **No new storage capability is needed.** It is a normal op write, already covered by R7 N1/N2/N6.
