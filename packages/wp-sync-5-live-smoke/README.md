# WP-SYNC-5 offline live-smoke candidate

This package drives two isolated WP-SYNC-2 local stores and WP-SYNC-3 note services through WP-SYNC-4. The scenario follows the eight steps in [Design](../../docs/handoffs/WP-SYNC-5/DESIGN.md). The offline suite uses the loopback fake and synthetic credentials. It requires the pinned Linux Node v22.23.5 and the certified WSL wrapper.

```sh
"$T/run-offline.sh" "$NODE" "$T/egress-probe.mjs"
"$T/run-offline.sh" "$NODE" --test --test-concurrency=1
```

Other evidence groups inside the wrapper are syntax across the new modules and the user script, `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs`, and the eight upstream suites. Run the probe before each group.

## Runtime and evidence

The user-only wrapper is `docs/handoffs/WP-SYNC-5/run-smoke.sh`. Its three arguments are taken from a later approved ACCESS-03 packet. The one-shot marker is consumed before cloning. The driver verifies checkout identity, cleanliness, authorization shape, fixed origin, vault format, local vault reservation and environment credentials before any WebDAV call. A pre-existing remote vault is refused on MKCOL before accessing its contents. Each visibility wait has a 120-second ceiling. Request and body-byte budgets account for the transport calls, including the fixed PROPFIND upload. Only method, device label, path template, status, time and step enter the trace.

A completed S0–S7 is GO. Ordinary interruption or an unclassified runtime failure is PARTIAL. Budget, timeouts and known transport errors produce INCONCLUSIVE. Failed note semantics or a remote vault collision produce NO-GO. The run script scans console and trace output before printing a pasteable summary. Real WebDAV execution is reserved for the user after separate approval. This candidate remains open pending that verdict.
