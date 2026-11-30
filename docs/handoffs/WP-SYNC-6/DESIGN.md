# WP-SYNC-6 — OS keychain (Windows Credential Manager) + one app password per device — spec (G1; DEC-84, DEC-85)

Authority: A146. Inputs:
- [sync design](../../architecture/P0STORE2_SYNC_LAYER_DESIGN.md) §8 and §11 — Q6: one app password per device, stored in the OS keychain;
- WP-SYNC-2 `createCredentialSource`;
- WP-SYNC-4 `createHttpTransport` and its memory credential store;
- the WP-SYNC-5 live smoke (A144). It used one shared password, so Q6 was not yet exercised.

Base: `main` at the Board109 commit. New branch `exec/WP-SYNC-6-keychain`, new PR.

**Constraints:**
- No network and no live request.
- Node v22.23.5 built-ins only. No npm dependency and no native addon.
- Zero changes to existing packages. No files in `tools/offline/`.

## 1. Scope (new package only: `packages/wp-sync-6-keychain/`)
| Module | Responsibility |
| --- | --- |
| `src/targets.mjs` | Credential target names. Production targets are `LMS/<vaultId>/<deviceId>`; test targets are `LMS-TEST/<runId>/<deviceId>`. Segments use a strict character set and length. A production keychain refuses `LMS-TEST/…`, and a test keychain refuses `LMS/…`. No other prefix is ever read or written. |
| `src/keychain.mjs` | Async interface `{get(target) → {user, secret} \| null, set(target, {user, secret}), delete(target), list(prefix) → [target]}`, plus a **memory backend** for tests and non-Windows hosts. `delete` removes only the local credential entry; it is not a remote delete. |
| `src/windows-credential-backend.mjs` | The **only** module allowed to import `node:child_process`. It runs the fixed absolute path `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command -` with **one embedded, constant script**. The script uses `Add-Type` C# P/Invoke for `CredReadW`, `CredWriteW`, `CredDeleteW` and `CredEnumerateW`, with `CRED_TYPE_GENERIC` and `CRED_PERSIST_LOCAL_MACHINE`. Rules:<br>• Requests and replies are single-line JSON on **stdin/stdout**. The secret travels base64-encoded on stdin only, **never in argv, environment, temp files or logs**.<br>• `windowsHide: true`.<br>• Bounded timeout and output size.<br>• Error codes: `KEYCHAIN_TIMEOUT`, `KEYCHAIN_EXIT`, `KEYCHAIN_BAD_OUTPUT`, `KEYCHAIN_NOT_FOUND`, `KEYCHAIN_UNSUPPORTED_PLATFORM` (not win32).<br>• The secret never appears in any error. |
| `src/device-credentials.mjs` | Q6 flow:<br>• `enrollDevice({keychain, vaultId, deviceId, user, secret})` stores one app password per device. It refuses an existing entry unless `{replace:true}` is given.<br>• `openDeviceCredential({keychain, vaultId, deviceId})` reads the entry once (async) and returns a WP-SYNC-2-compatible `credentials` object with `user`, usable by WP-SYNC-4 `createHttpTransport`. The secret is kept in memory only for the session.<br>• `rotateDevice(...)` replaces the entry. The engine is then told via `setCredentialProvider`, which clears `AUTH_REQUIRED`.<br>• `forgetDevice(...)` deletes the local entry. |
| `support/fake-powershell.mjs` | Test-only stub that is executed in place of `powershell.exe`. It implements the same stdin/stdout protocol over an in-memory map and records argv and the environment, so tests can prove the secret never appears in them. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | The audit runs on the named branch with count-neutral negatives. Import rule: `node:child_process` is allowed only in the Windows backend and in `support/`; no `node:net`, `node:dns`, `node:tls`, `node:http`, `node:https` or `node:dgram` anywhere in the package. Mutants. |
| `test/*.test.mjs`, `README.md` | Tests and documentation. |

Docs: `docs/handoffs/WP-SYNC-6/QA_HANDOFF.md`.

## 2. Required tests
| Group | Where | Cases |
| --- | --- | --- |
| S6-01 interface | WSL namespace | Memory backend contract; target validation for both prefixes and for each refused form (`..`, `/`, `\`, NUL, overlong, other prefix). |
| S6-02 backend protocol | WSL namespace, with the fake PowerShell | Exact argv; the secret is absent from argv and the environment; stdin JSON shape; base64 round-trip of unicode secrets; `KEYCHAIN_TIMEOUT` / `EXIT` / `BAD_OUTPUT` / `NOT_FOUND`; oversize output is refused; the secret is absent from errors; on Linux the real backend reports `KEYCHAIN_UNSUPPORTED_PLATFORM`. |
| S6-03 Q6 flow | WSL namespace | Enroll two devices with **different** synthetic passwords; `replace` guard; open and read once; forget. **Integration:** WP-SYNC-2 engines × 2 over WP-SYNC-4 HTTP against the WP-SYNC-4 loopback fake, which is configured per-device. Steps: both sync → one device's password is revoked on the fake → `AUTH_REQUIRED` only for that device → `rotateDevice` → it resumes → convergence. The other device is unaffected throughout. |
| S6-04 Windows-native keychain (**WK**) | **Native Windows, no network isolation (DEC-85)** | Real Credential Manager under `LMS-TEST/<random runId>/`: set/get/overwrite/list/delete round-trip, a unicode secret, a 2-device enroll/rotate/forget run; **cleanup verified** (`list('LMS-TEST/<runId>/')` is empty at the end, also after a forced failure); no plaintext file written (temp-dir scan). On Linux this group reports **NOT_RUN explicitly**; it is never silently skipped. |
| S6-05 audit | WSL namespace | The import rule above; secret-free logs. |

**Mutants (≥ 10).** Examples:
- pass the secret in argv;
- pass the secret in the environment;
- accept the `LMS-TEST` prefix in production;
- accept another prefix;
- no timeout;
- no output cap;
- leak the secret into an error;
- enroll overwrites without `replace`;
- rotate without updating the engine provider;
- forget deletes a sibling entry.

## 3. DEC-85 — Windows-native WK group without network isolation (user decision)
Only S6-04 may run on native Windows **without** disconnecting the network. The basis:
- the package has no network imports (S6-05, audit-enforced);
- only synthetic secrets are used, under the `LMS-TEST/` prefix;
- cleanup is verified.

The run must report OS build, Node path and hash, and the before/after `list('LMS-TEST/')` counts. Every other group and every upstream suite still runs in WSL inside `run-offline.sh` (A135).

## 4. Evidence and gates
First-pass G2 at the final exact HEAD, itemized per DEC-27:
- WSL preflight and probes;
- syntax;
- S6-01/02/03/05 in the namespace;
- **S6-04 on native Windows**, with the pinned Windows Node v22.23.5 by full path;
- the 9 upstream suites;
- the audit with negatives;
- the mutants;
- byte proof.

Then independent G3: QA writes its own semantic file importing `src/` only and runs its own WK group on Windows. Then G4, and G5 with the user's approval.

**Not in this slice:**
- Linux or macOS keychains;
- any live request (a per-device live smoke would need a new ACCESS DEC);
- UI.

G6/G7 NOT_AUTHORIZED.
