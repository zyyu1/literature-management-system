# UI-1 — first UI implementation slice: note conflict UI (UI-AMEND-01) — spec (G1; DEC-91)

Authority: A153. Implements **UI-AMEND-01** ([approved](../../ui/002/UI_AMEND_01_APPROVED.md), A151) together with the frozen rules it keeps:
- UI-D005.1m — focus and keyboard;
- UI-D005.1p — phone full-screen dialog and scrollable body;
- the five-field canonical order;
- DESIGN_APPROVED §2 — the accessibility and safety boundaries.

The API contract is [WP-SYNC-7 §3](../WP-SYNC-7/DESIGN.md). That package is being built in parallel, so this slice runs against a **fake API** with the same shapes.

**User decisions (DEC-91, 2026-11-30):**
- implementation of **this slice only** is authorized;
- plain HTML and native JS modules, **zero dependencies**, no build step;
- tests cover the logic layer offline in Node, and **the user reviews the UI by hand** in a browser;
- work starts now, in parallel with WP-SYNC-7, against a fake API.

Base: `main` at the Board114 commit. New branch `exec/UI-1-note-conflict`, new PR.

**Constraints**
- No npm packages, no CDN, no external fonts or images: icons are inline SVG or text.
- No network beyond 127.0.0.1.
- No real data.
- Zero changes to existing packages.
- **The rest of Module 002 stays NOT AUTHORIZED**: project home, paper list, editor, Key Quotes and the rest. The slice may only add a minimal host page that shows the conflict pieces.

## 1. Scope (new package only: `packages/ui-01-note-conflict/`)
| Path | Responsibility |
| --- | --- |
| `src/model/conflict-model.mjs` | Pure logic, no DOM. It turns a WP-SYNC-7 conflict GET body into a view model:<br>• the five fields in canonical order;<br>• a per-field `differs` flag, with identical fields collapsed;<br>• the versions per field in API order, each with label, device, `thisDevice`, time, kind and `readable`;<br>• delete versions as non-selectable cards carrying the LIM-SYNC1-1 hint;<br>• unreadable versions as non-selectable.<br>Choices: `chooseVersion(field, revision)`, `chooseManual(field, text)` and `keepWhole(revision)`. **Nothing is pre-selected** (Q-C4). `completeness()` lists the fields still without a choice. `buildResolveRequest()` returns `{keep}` or `{fields}`, with `basedOn` equal to the current head set and a fresh `operationId`. Manual text is preserved **byte for byte**. `applyConflictChanged(newBody)` handles a 412: it keeps the user's choices for versions that still exist, clears the choices for versions that are gone, and marks the fields that changed. |
| `src/model/status-model.mjs` | Maps `/sync/status` and the note's `syncState` / `conflict` to exactly the UI-AMEND-01.A1 labels and accessible announcements: `Unsaved changes`, `Saved on this device`, `Syncing…`, `Synced`, `Offline – will sync later`, `Sync failed – will retry`, `Sign-in needed`, `Conflict`. Every label has a text form as well as an icon (no colour-only state). |
| `src/api/client.mjs` | A `fetch` wrapper with `fetch` injected:<br>• same-origin with credentials;<br>• CSRF header on POST;<br>• JSON only;<br>• maps 409/412/428/401/403/422/413/5xx to typed results;<br>• **never retries a POST automatically**, and never treats an unknown outcome as success. |
| `src/i18n/zh-CN.mjs`, `src/i18n/en.mjs` | Every user-visible string. Chinese is the default; English is complete. No string is hard-coded in the UI modules. |
| `src/ui/*.mjs` | Custom elements:<br>• `<lms-sync-status>`;<br>• `<lms-conflict-banner>`, shown in the note detail, which opens the dialog;<br>• `<lms-conflict-badge>`, for a paper row or card, with a text label;<br>• `<lms-conflict-dialog>`: one field at a time, versions stacked (Q-C3), Previous/Next field, Manual merge as a Markdown textarea, **Keep this whole version**, and **Resolve**. Resolve only becomes active when `completeness()` is empty; until then it shows how many fields are left.<br>They render **only** from the model, and every action goes through the model. |
| `src/ui/styles.css` | Responsive styles, using CSS custom properties only:<br>• **phone:** a full-screen dialog fitted to the visible viewport (`dvh`), heading and actions reachable, body scrolls on its own (UI-D005.1p);<br>• **desktop and tablet:** a centred dialog of bounded height;<br>• light and dark themes via `prefers-color-scheme`;<br>• works at 200% zoom with no horizontal clipping. |
| `demo/index.html`, `demo/fake-api.mjs` | A host page with a **scenario picker**. Scenarios:<br>(a) 2 versions;<br>(b) 3 versions, one of them a delete;<br>(c) an unreadable version;<br>(d) a 412 while resolving, which reloads the versions;<br>(e) every status state;<br>(f) long Markdown and math text;<br>(g) both versions deleted.<br>The fake API follows the WP-SYNC-7 shapes. |
| `scripts/serve-demo.mjs` | A static file server. It binds **127.0.0.1 only** on port 0 or one given port, serves `demo/` and `src/`, refuses path traversal, sends a strict CSP (`default-src 'self'`), and prints the URL. It is the user's review tool and is never used to serve real data. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | The audit runs on the named branch with count-neutral negatives. Import rules:<br>• `src/model` and `src/api` import nothing from the DOM or network;<br>• `node:http` appears only in `scripts/serve-demo.mjs`;<br>• no external URLs in any file (scan).<br>Plus mutants. |
| `test/*.test.mjs`, `README.md` | Tests, plus a README with the **manual review checklist** (§3). |

Docs: `docs/handoffs/UI-1/QA_HANDOFF.md`.

## 2. Required automated tests (Node, WSL `run-offline.sh`)
| Group | Cases |
| --- | --- |
| U1-01 model mapping | 2, 3 and 5 versions. The canonical field order. Identical fields collapsed. Version order equal to the API's. `thisDevice` marking. Delete and unreadable versions are non-selectable. |
| U1-02 choices | No pre-selection. Each choice type. `keepWhole` sets every field consistently, and changing a field afterwards switches the request to `fields` mode. Completeness. Manual text keeps TAB, CRLF, CJK, emoji and Markdown byte for byte. |
| U1-03 resolve request | `basedOn` equals the head set exactly. `{keep}` vs `{fields}`. Choosing a delete or unreadable version is impossible at model level. Both-deleted → only `fields` is possible. |
| U1-04 412 handling | Choices survive for versions that still exist. Choices on vanished versions are cleared and flagged. A new version appears unchosen. |
| U1-05 status model | Every input maps to exactly one A1 label. Every label has text and an announcement. `syncState` and `conflict` take precedence as specified. |
| U1-06 API client | CSRF on POST. Error-type mapping. No automatic POST retry. An unknown outcome is never success. No secret or cookie value in errors. |
| U1-07 i18n | zh-CN and en have the same key set. No string literal in `src/ui` outside i18n (scan). |
| U1-08 serve-demo | Binds 127.0.0.1 only. Traversal and encoded-separator requests are refused. CSP header present. Only files under `demo/` and `src/` are served. |
| U1-09 static checks | No external URL anywhere. No `innerHTML` with interpolated data in `src/ui` (scan; `textContent` or DOM APIs only). Every interactive element in the templates has an accessible name (template scan). |

**Mutants (≥ 12)**, for example: pre-select the default version; allow choosing a delete; drop a field from `basedOn`; normalise CRLF in manual text; keep choices for vanished versions; auto-retry POST; show `Synced` for `saved-local`; colour-only status; missing CSRF; `serve-demo` binding `0.0.0.0`; allow traversal; enable Resolve while incomplete.

## 3. Manual review by the user (UX-R gate, before G4)
The user runs `node scripts/serve-demo.mjs` (WSL or Windows) and opens the URL in a browser. They go through the checklist for each scenario (a)–(g), on a desktop width and on a narrow phone width (browser device mode):
- the layout matches the mockup that was approved in principle;
- the text is understandable;
- Not Now / Escape loses nothing;
- the keyboard can reach everything;
- 200% zoom works;
- dark mode works.

The user answers by clickable choice: pass, or a list of changes. Changes are fixed in the same PR before G4.

## 4. Gates
- **G2:** Execution, in WSL, itemized per DEC-27, plus screenshots are **not** required.
- **G3:** independent QA. QA's own semantic file imports `src/model` and `src/api` only. QA reviews the static checks and runs its own mutants.
- **UX-R:** the user's review.
- **G4:** Design.
- **G5:** merge with the user's approval.

Wiring the UI to the real WP-SYNC-7 server is a later slice (UI-2), after WP-SYNC-7 is merged.

**Not in this slice:**
- the rest of Module 002;
- the editor;
- real-browser automated tests;
- the real API;
- live requests;
- real data.

G6/G7 NOT_AUTHORIZED.

## Amendment 1 (A154, 2026-11-30) — follows WP-SYNC-7 amendment 1
- **Data loading.** The conflict model's input is the **conflict summary** (with `fieldDigests` and `defaultRevision`) plus the **version bodies**, fetched separately from `GET …/research-note/versions/{revision}` when the dialog opens. Delete and unreadable versions are not fetched.
- **Differing fields.** Whether a field `differs` is computed from `fieldDigests`. Field text comes only from the fetched version bodies.
- **Failed fetch.** A version whose fetch fails is shown as "could not load — retry". It is not selectable until it loads, and **Resolve** stays inactive until it does.
- **Fake API.** The fake API implements both routes, and scenario (f) includes a version large enough to need separate loading.
- **New tests.** U1-01/U1-03 add digest-based collapse and fetch-failure handling. Mutants add: "compute `differs` from text instead of digests"; "allow resolve with an unloaded version".

## Amendment 2 (A155, 2026-11-30)
No change to the loading contract. The client accepts note-body responses up to 307,200 bytes. The fake API's scenario (f) adds a version whose fields are all control characters, to show that it renders and that a manual merge preserves it byte for byte.
