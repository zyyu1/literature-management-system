# UI-1 note conflict review

This slice implements the UI-AMEND-01 conflict model, sync status, badge, banner and per-field dialog. It uses a synthetic API with separate digest summaries and lazy version reads. Resolve is explicit and unavailable while required bodies are loading or a choice is missing. Staying on the same scenario preserves choices when the dialog is dismissed.

## Local review

From this package directory run `node scripts/serve-demo.mjs` with Node v22.23.5. Open the printed loopback address. Chinese is the default, with a complete English option. The preview does not load external files or real data.

Use desktop and narrow phone widths, then repeat at 200% zoom and in dark mode.

| Scenario | Manual checks |
| --- | --- |
| Two versions | Default and local markers are visible. Identical fields collapse. Choose each differing field or explicitly keep a whole version. |
| Three, one deleted | Delete card remains visible with the explanation, and cannot be selected. |
| Unreadable | Version remains visible for information and has no selectable text. |
| Conflict changes | First resolve gets a 412. Surviving choices remain, a removed choice clears, and the new version is unchosen. Resolve requires a fresh explicit action. |
| All statuses | Each state has readable text and an icon, including local saved versus remote synced. |
| Long Markdown and controls | Version loads separately. Retry the first failed body, then inspect independent body scroll and preserve whitespace in a manual merge. |
| Both deleted | Only a complete manual replacement can resolve the conflict. |

For every dialog scenario, verify focus enters the title, field navigation is keyboard reachable, Tab remains within the modal, and Escape / Not now restores focus without saving. Reopen to verify choices remain. On a narrow viewport keep actions visible while scrolling the version body. Use the language picker to check labels and announcements.

The browser review is the separate UX-R gate. The Node suite covers pure models, the fake API, static checks and the loopback server without a browser. Use the certified WSL wrapper with `--test-concurrency=1`, group probes, audit and mutations.
