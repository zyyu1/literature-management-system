# WP-SYNC-6 independent G3

Read [DESIGN.md](DESIGN.md) and A146. Bind the report to the exact candidate SHA and Board109 base. Run preflight, a probe before every group, then the offline WP-SYNC-6 tests and all nine upstream suites with pinned Node v22.23.5 and `--test-concurrency=1`. Record an explicit platform disposition for S6-04 in WSL.

- Write independent semantic assertions against public `src/`: target scope, malformed names, Unicode, protocol/error codes, time/output bounds, argv and environment secrecy, create-without-replace, one read per session, rotation and exact forget.
- Use only a loopback fake for two-device auth. Show that one revoked device alone pauses and resumes after rotation, while the other can synchronize and both converge.
- Run a separate S6-04 group under DEC-85 with native Windows Node and independent random `LMS-TEST/<runId>/` targets. Report OS build, Node path/hash, counts before/after, normal and forced-failure scope cleanup, and a synthetic plaintext-file scan.
- Compare base and candidate blobs and checkout bytes. Run audit negatives, import checks and mutations. Report results per DEC-27 with actual assertions and exits.

Publish the independent evidence for Design. No real credentials or WebDAV request are authorized.
