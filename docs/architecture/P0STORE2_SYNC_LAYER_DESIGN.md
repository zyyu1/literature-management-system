# P0-STORE-2 — app sync-layer design (direction accepted; Q5–Q8 answered 2026-11-29)

Authority: A119 (DEC-62=A). It builds on [P0STORE2_PER_DEVICE_MODEL](P0STORE2_PER_DEVICE_MODEL.md) §1–§8. This is a design only: it authorizes no code, no live request and no real data.

## 1. Principles
- **Local first.** The app works fully offline. Its local store is the source the user edits. Nutstore is a replication channel, never an arbiter.
- **Single writer per remote file** (A114/A119): a device writes only `devices/<itsId>/…`.
- **Nothing is lost silently.** Every edit becomes an immutable op; conflicts are kept and shown; "overwrite" only changes which version is current (model §8).
- **No remote deletes** until LIM-P0S-4 is closed by a GC probe.
- **Eventual visibility** (LIM-P0S-5): pulls are retried; nothing assumes immediate visibility.

## 2. Remote layout (vault folder excluded from desktop sync, Q3)
```
/LMS/<vaultId>/
  vault.json                         {vaultId, formatVersion, createdHlc}; written once
  devices/<deviceId>/
    device.json                      {deviceId, displayName, createdHlc}; written once by the owner
    HEAD.json                        {deviceId, lastSeq, segments:[{name, sha256, firstSeq, lastSeq}], seen:{<deviceId>: lastSeqSeen}, hlc}
    ops/seg-<firstSeq>-<rand>.json   immutable; one JSON array of ops; ≤ 1 MiB
```

## 3. Op format
```
{ opId (ULID), deviceId, seq (per-device, strictly increasing), hlc (hybrid logical clock),
  kind: "create" | "edit" | "delete" | "resolve",
  noteId, parents: [versionId…] (empty only for create),
  body: {…whole note…} | null (delete),
  bodyHash: sha256 }
```
- `versionId` is the `opId` that produced that version.
- A whole note is the merge unit (Q2). The note body schema is the one already used by WP-03/WP-04 (notes, research notes, annotations).

## 4. Sync cycle (manual, periodic or on save — see Q5)
1. **Push** (only new local ops):
   1. pack them into a new segment and PUT it (`If-None-Match: *`, a unique name);
   2. GET it back and compare the hash; on mismatch, retry with a new name;
   3. GET my HEAD for its ETag (read-after-write validator), write the updated HEAD with `If-Match`;
   4. on 412, re-read and retry. That case can only be this device racing itself.
2. **Pull:**
   1. PROPFIND Depth 1 on `devices/`;
   2. for each device, GET its `HEAD.json` (skip it if the ETag is unchanged);
   3. GET every segment listed in HEAD that is not yet fetched, and check its sha256 against HEAD;
   4. if a segment is missing or its hash differs, retry later and do not apply partial state.
3. **Merge:** fold the ops into the per-note version graph, ordered by (hlc, deviceId, seq).
   - one head → fast-forward;
   - more than one head → **conflict**: both versions kept, marker shown;
   - a `resolve` op whose parents cover all heads → the conflict is closed on every device.
4. **Crash safety:** a segment written without a HEAD update is ignored until HEAD lists it, then picked up on the next push.

## 5. Conflict UX (Q1, model §8)
- The note list shows a ⚠ marker.
- Opening the note shows the versions side by side, each with its device name and time.
- Actions: **keep A**, **keep B**, or **merge** (edit, then save). Each writes a `resolve` op on the current device; any device may resolve.
- delete vs edit is a conflict, and the edit is shown as the default.

## 6. History, GC and deletes
- History is kept locally and remotely. **Remote deletion stays disabled** (LIM-P0S-4).
- Later GC design:
  - snapshots plus a `seen` vector in each HEAD;
  - delete a segment only when every device's `seen` is past it;
  - this needs a live **GC probe (R8)** first: file DELETE and collection DELETE with If-Match, and visibility of deletes.
- Until then storage only grows. Plain-text ops are small; the size is to be estimated in review.

## 7. Security
- Each device has its **own Nutstore app password**, stored in the OS keychain. It never appears in files, logs or Git. Revoking one device does not affect the others.
- The app only touches `/LMS/<vaultId>/`.
- Optional client-side encryption of segment bodies is open (Q8).

## 8. Failure modes covered
| Failure | Handling |
| --- | --- |
| Offline | Ops are queued locally |
| Partial upload | Hash mismatch → retry under a new name |
| Crash between segment and HEAD | Orphan segment is ignored, then picked up later |
| Clock skew | HLC |
| Auth 401 | Stop sync and ask the user to re-enter the app password |
| 409 on a missing parent | Re-run vault bootstrap (MKCOL chain) |
| Nutstore desktop client conflict copies | Ignored, because the vault folder is excluded from desktop sync |

## 9. Delivery plan (proposal)
1. **WP-SYNC-1 (synthetic, local only):**
   - op/segment/HEAD codecs, merge engine, conflict detection and resolve ops;
   - tests with the existing mock WebDAV and per-device stubs;
   - no network.
2. **WP-SYNC-2:** sync cycle against the local mock with 2–3 simulated devices, including crash and retry fault injection.
3. **Conflict UI** on top of the frozen UI rules, when unfrozen by the user.
4. **R8 GC probe (live), then GC.** Then G6/G7 for real data, after the user's approval.

## 10. Open questions for the user
- **Q5:** when to sync: manual button, every N minutes, on save, or a combination?
- **Q6:** one app password per device (recommended), or one shared password?
- **Q7:** how long to keep full history remotely before GC is designed: keep everything, or a target?
- **Q8:** client-side encryption of note bodies on Nutstore: yes now, later, or no?

## 11. User answers (2026-11-29)
- **Q5:** sync **on save, on a timer, and by a manual "sync now" button**.
- **Q6:** **one app password per device**, stored in the OS keychain.
- **Q7:** **keep all remote history** until the GC probe and the GC design exist.
- **Q8:** **client-side encryption later**. The op format reserves an optional `enc` field now. The first version syncs plaintext ops.
