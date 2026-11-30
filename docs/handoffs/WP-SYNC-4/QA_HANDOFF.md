# WP-SYNC-4 independent G3 plan

Use the final candidate SHA paired with the Execution G2 comment and the Board100 base. Read [DESIGN.md](DESIGN.md) and the A137 amendment. Work in the QA role directory under Ubuntu WSL using the pinned Node v22.23.5 x64, A135 preflight, an egress probe before each group, and `--test-concurrency=1`.

## Independent checks

- Verify the four async methods, frozen contract and absence of DELETE. Compare WebDAV HTTP replies with the WP-SYNC-2 mock. Verify wire encodings, Depth, conditional headers, ETag forms and the fake's eventual visibility.
- Use connection logs to confirm loopback, refusal before connection for forbidden origins and paths, and only `MKCOL /LMS` on the bootstrap parent. Check both file and collection parsing, byte limits and no XML entity expansion.
- Confirm redirect refusal and no credential leakage in errors, returned values, logs and recorded requests. Check timeout, slow headers, resets, oversized and truncated bodies. Check revocation and a successful resume after a credential update.
- Run independent three-device histories with injected HTTP faults, a conflict, resolution and reboot. Record seeds and failures, compare state and operation retention, and count DELETE requests.
- Use your own semantic assertions against public `src/` exports. Verify source imports and compare all base paths with Git and checkout bytes. Exercise the mutation script and keep any independent mutant results tied to named assertions.

Report each item in the G3 evidence table with inputs, assertions and exits. Note `LIM-ENV-1: Windows-native NOT_RUN`. Review the exact candidate without modifying it. Real credentials, real data and real WebDAV requests are outside this gate.
