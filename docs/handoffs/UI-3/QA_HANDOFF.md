# UI-3 QA handoff

Base M18 is 7a8f076c325f0fbed5c7279fd75154ceb04c2759. Run Node v22.23.5 under the certified WSL offline wrapper, probe before every group, concurrency 1.

The page defaults to Chinese, switches both page and unchanged UI-1 strings, retains the conflict model when reconfiguring an open dialog, and persists only lms.ui.lang. Storage failures fall back to Chinese. The gateway changes add three static module entries.

U3-01 covers frozen key parity and Chinese text. U3-02 scans visible literals. U3-03 covers defaults and storage failures. U3-04 fetches through the real gateway and applies both languages to status, banner, badge, field labels, field options and an open dialog with a selected model. U3-05 checks a CRLF fixture copy and a secret-bearing injected startup failure. U3-06 is the U2 suite and all 12 upstream packages. The mutation driver includes four language mutations plus the 14 UI-2 mutations.

Run scripts/verify-candidate-scope.mjs directly on the named UI-3 branch. It checks the M18 baseline, checkout bytes, six count-neutral negatives and the gateway static-only diff. The older verify-candidate.sh remains tied to UI-2.

UX-R3 remains the user's manual gate after G3. Use ordinary WSL and check Chinese default, live switching with an open dialog, reload persistence and desktop/phone widths.
