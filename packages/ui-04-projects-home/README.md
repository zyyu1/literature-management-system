# UI-4 Projects Home

`LOCAL_SYNTHETIC_ONLY`, `MEMORY_ONLY`, loopback-only Projects Home for the approved UI-4 P1 slice.
It is not production-suitable, does not use real data or credentials, and does not provide delete.

## Run

With the pinned Node v22.23.5 executable:

```sh
node scripts/dev-home.mjs
```

The command prints one `http://127.0.0.1:<ephemeral>/` URL. The gateway reconstructs the synthetic
session internally, accepts only exact loopback Host/Origin/Fetch Metadata, serves a strict CSP with
`no-store`, and forwards only the allowlisted Project list/create/update routes.

## Frozen synthetic overlay

`docs/handoffs/UI-4/fixtures/ui04.v1.json` is 729 bytes with SHA-256
`553bda7db28cc21f177085d272c940dbbf18c05285461cf4e134b445801b0484`. It contains only synthetic
Project descriptions and must match the WP-02 Project identity set exactly. WP-01 and WP-02 fixture
bytes remain unchanged.

## Tests

Inside the approved offline namespace, run the package tests serially, then the mutation and scope
audits. The scope audit runs only on a clean committed candidate.

```sh
node --test --test-concurrency=1
node scripts/mutation-check.mjs
node scripts/verify-candidate-scope.mjs
```

The page provides card/list views, NFC search, the three approved sorts, archived filtering,
confirmed-only create/edit/archive/restore, `412` recovery, zh-CN default with `lms.ui.lang`, and a
keyboard-contained dialog that restores focus. View choice is session-only.
