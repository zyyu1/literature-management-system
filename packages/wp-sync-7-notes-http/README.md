# WP-SYNC-7 synced notes HTTP

An inert server factory exposes a synthetic loopback API for one device. The owner and read-only Workspace use the same frozen catalog and WP-01 session primitives as WP-04. The sync engine and NoteService are injected. The demo UI is a separate slice.

## WP-04 parity

| WP-04 behavior | WP-SYNC-7 disposition |
| --- | --- |
| Synthetic health response and run ID | Kept, with `syncBacked:true`. |
| Loopback ephemeral socket, exact Origin, Fetch Metadata, CSRF, sessions, closed schemas, strict UTF-8/duplicate-safe JSON, budgets, CORS preflight | Kept. POST and version routes use the same envelope. |
| Neutral foreign/missing tuple denial, Workspace read-only | Kept. New sync routes are owner-only. |
| Absent GET and strong ETag for a single revision | Kept. IDs now come from SyncEngine. |
| Five-field whole-note PUT and strict conditional headers | Kept. Successful writes report `saved-local`, then engine acknowledgments drive GET status. |
| Operation-ID grouping and mismatch rejection | Kept per principal. Exact replay returns the original HTTP status and body plus `replayed:true`. |
| Legacy model ACK, UNKNOWN and quarantine | Dropped because writes are local synchronous operations; the sync status is separate. |
| Markdown export | Kept using the WP-04 renderer byte for byte; conflict and unreadable versions are refused. |
| Unknown route 404, wrong method 405 + Allow, query rejection, no DELETE | Kept. |
| Response budget | Normal routes retain 256 KiB. Per A155, single-note and per-version bodies and write replays have a derived 300 KiB cap. **LIM-WP04-RESP-1** records that the historical WP-04 budget can drop a legal JSON-escaped body; its code stays unchanged. |

## Amendments

Conflict GET returns the A154 digest projection with ordered `versions`, `defaultRevision`, and per-version `fieldDigests`. The dispatch summary also groups the same digests by field for the UI. Text is fetched from `/versions/{revision}` for current heads. More than 64 heads refuse the summary. When resolve detects a changed head set beyond that limit, it supplies the current revision metadata so the caller can fetch named heads individually. Comparisons across devices omit `runId` and the explicitly local `thisDevice` marker.

Use pinned Node v22.23.5 and certified WSL tools. Run the preflight and a probe before the candidate/each upstream suite, scope audit, and mutants. All suites use `--test-concurrency=1`.
