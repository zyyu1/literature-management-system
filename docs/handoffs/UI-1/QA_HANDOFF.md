# UI-1 independent G3 and UX-R

Review [DESIGN.md](DESIGN.md), including A154 and A155, and bind all evidence to the exact candidate SHA and Board116 base. Run preflight, one probe before each test group, and the pinned Node v22.23.5 suites with `--test-concurrency=1` in the WSL wrapper.

- Independent semantic tests import only `src/model` and `src/api`. Verify digest-based comparison, lazy-load success/failure, explicit choices, invalid versions, exact head set, 412 retention, byte fidelity and all status labels.
- Include a response at 307,200 bytes, a one-byte overflow, a false successful HTTP status and an interrupted/unknown POST. Assert no automatic retry and no credential or cookie values in typed failures.
- Check scope, import rules, safe static file serving, CSS/DOM constraints, accessible names and mutations. Leave the browser assessment to the separate UX-R gate with the package README checklist.
- Report the precise input, expected and actual assertion, and exit for each item. Record no real API, data, or browser acceptance claimed by G3.
