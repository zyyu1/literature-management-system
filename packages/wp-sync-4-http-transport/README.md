# WP-SYNC-4 WebDAV HTTP transport

The package implements the four async methods consumed by WP-SYNC-2. The transport accepts the Nutstore WebDAV HTTPS origin and explicit literal IPv4 loopback HTTP for tests. Requests stay inside the configured vault, with the A137 exception for `MKCOL /LMS`. Redirects are refused. The transport uses fixed request templates, bounded HTTP operations and an in-memory device credential source.

## Modules

- `src/http-transport.mjs` exports `createHttpTransport({ baseUrl, vaultRoot, credentials, deviceId, logger, limits, allowLoopbackHttp })`. A credential source returns a password string with the username supplied via `credentials.user` or `deviceId`, or returns `{user, secret}` at request time.
- `src/webdav-xml.mjs` exports `parseMultistatus` and preserves weak and strong ETags.
- `src/credential-store.mjs` exports `createMemoryCredentialStore` and `credentialSourceFromStore`. Updating the store updates the next credential read. If WP-SYNC-2 is in `AUTH_REQUIRED`, update its provider through `setCredentialProvider` to resume.
- `support/fake-nutstore-server.mjs` exposes the WP-SYNC-2 in-memory Nutstore profile through an authenticated loopback test server.

Limits default to 5 s to connect, 15 s total, 2 MiB for responses, 256 KiB for PROPFIND responses and 16 KiB for headers. Log records contain method, path template, status and duration.

## Verification

Use Node v22.23.5 inside the certified WSL namespace from the package directory. Set `NODE` to the absolute pinned Node binary and `T` to the role tools directory. Put POSIX tools and the pinned runtime on `PATH`.

```sh
"$T/run-offline.sh" "$NODE" "$T/egress-probe.mjs"
"$T/run-offline.sh" "$NODE" --test --test-concurrency=1
"$T/run-offline.sh" "$NODE" "$T/egress-probe.mjs"
"$T/run-offline.sh" "$NODE" scripts/verify-candidate-scope.mjs
"$T/run-offline.sh" "$NODE" "$T/egress-probe.mjs"
"$T/run-offline.sh" "$NODE" scripts/mutation-check.mjs
```

The contract and fake profile come from WP-SYNC-2. PROPFIND response structure and missing PUT ETags are informed by the PR #9 probe and recorded Nutstore observations. The implementation is local to this package and has no import from the PR #9 probe. See the [Design specification](../../docs/handoffs/WP-SYNC-4/DESIGN.md).
