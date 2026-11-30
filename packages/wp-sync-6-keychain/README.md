# WP-SYNC-6 device keychain

`createWindowsKeychain` uses Windows Credential Manager generic credentials. Its PowerShell process executes a fixed P/Invoke script and receives one JSON request line as input data only after it signals readiness. Passwords travel as base64 within the pipe. Replies are validated and child output is never attached to errors. The portable `createMemoryKeychain` implements the same interface.

The keychain uses `LMS/<vaultId>/<deviceId>` by default. Create a separate `scope: 'test'` instance for `LMS-TEST/<runId>/<deviceId>`. Pass that same scope explicitly to the device lifecycle functions in tests. Listing requires the matching root or a complete namespace prefix ending in `/`. Both backends treat vault name casing as Windows target aliases. Device IDs use 32 lowercase hex digits.

`enrollDevice` creates a device entry and requires `replace: true` to overwrite it. `openDeviceCredential` loads it once and returns the session's credential source. Supply that same source to the engine and transport, then pass both the engine and the source to `rotateDevice` to update the stored entry and resume authorization for that device. `forgetDevice` removes the exact local entry. Lifecycle mutation ordering covers calls sharing a keychain object in the same process.

Run Node v22.23.5 with the certified WSL wrapper for S6-01, S6-02, S6-03, S6-05 and all upstream suites. Probe before each group. S6-04 runs on Windows with the pinned Node binary, against randomized synthetic targets only. It checks cleanup after success and induced failure. See [Design](../../docs/handoffs/WP-SYNC-6/DESIGN.md).
