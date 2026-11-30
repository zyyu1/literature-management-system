# WP-SYNC-5 independent offline G3

Read [DESIGN.md](DESIGN.md) and A141. Bind the Execution G2 evidence to the exact candidate SHA and Board104 base. Use Ubuntu WSL, pinned Node v22.23.5 x64 and the certified offline wrapper, with preflight and a probe before every group. All tests use `--test-concurrency=1`.

- Check scope, initial tree and import rules. Confirm all existing files remain byte-identical and the candidate adds only the package and the two handoff files.
- Exercise all gate checks in isolation and confirm zero connections on rejected input. Assert both local vault reuse refusal and safe handling of a pre-existing remote vault through the loopback fake.
- Write independent semantic assertions against public package sources. Assert S0–S7 end-to-end, exact byte preservation, equal revisions, matching conflict heads, fields resolution and final convergence. Exercise the visibility deadline, reset and verdict classifications.
- Audit request and upload caps, trace field allowlist and decoded output scans, one-shot marker, pinned Node check and the shell's credential cleanup. Use only synthetic subprocess fixtures for the user-run script. Confirm zero DELETE.
- Run the candidate and the eight upstream suites, plus audit and mutants. Record the exact input, assertion and exit for every result, including any NOT_RUN. Note `LIM-ENV-1: Windows-native NOT_RUN`.

No live execution by Execution or QA. Leave the PR open and report to Design.
