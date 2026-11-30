# WP-SYNC-7 G3 handoff

Bind evidence to the exact candidate and Board116 base. Read [DESIGN.md](DESIGN.md), including A154 and A155. Use Ubuntu WSL with the pinned Node and certified offline wrapper. Preflight once, probe before every group, and use `--test-concurrency=1`.

- Verify every security gate and parity item. Confirm server filters and session checks apply to resolve, versions and sync routes. Exercise boundary statuses, neutral denials and redacted logs.
- Verify request fingerprints, unchanged state on rejected operations and identical replay behavior.
- Use only `src/` exports for independent semantic assertions. Compare three independent server views excluding only `runId` and `thisDevice`, then verify the local marker independently. Include concurrent resolutions, delete/unreadable states, affected-auth states and accepted operation retention.
- Check 64/65 summary behavior, SHA-256 digests, individual current-head reads, rejected non-head reads, worst-case Unicode JSON and rejection one byte over the body cap.
- Run independent fault seeds, scope/byte evidence, audit negatives and mutants. Use synthetic loopback data exclusively. Record each result in DEC-27 with actual assertions and exits.
