# UI-2 QA handoff

The implementation follows DESIGN.md including A162 amendment 1. The sandbox has a loopback WebDAV frontend over WP-SYNC-2 MockNutstore. Every device uses the WP-SYNC-6 in-memory keychain, WP-SYNC-4 HTTP transport, WP-SYNC-2 timer, WP-SYNC-3 note service, real WP-SYNC-7 HTTP and the unchanged UI-1 conflict surface. All credentials and fixtures are synthetic and state is in memory.

Run automated QA in the certified WSL offline wrapper with Node v22.23.5 and test concurrency 1. Run the egress probe before each group. Use your own G3 semantic and gateway tests alongside the package tests.

- U2-01 covers gateway Host, Origin and Fetch Metadata, header rebuilding, body limits, static headers, route isolation, WebDAV binds and Nutstore profile. The end-to-end run records actual socket peers. Probe destination equality with a different loopback URL and a non-loopback URL.
- U2-02 covers writes and timer sync on two fixture tuples including the group paper, same-note concurrent writes, both summaries, version GETs through UI-1, a stale basedOn with a 412 and the model refresh, followed by resolution and convergence.
- U2-03 covers DEV state changes including credential revoke and restore, offline isolation, unreadable injection and deletion through NoteService. WebDAV DELETE is rejected and counted.
- U2-04 covers three devices, all seven listener ports, timer shutdown, and SIGINT. The CLI check separately sends an actual process signal and checks that stdout contains only three device URLs and stderr is empty.
- U2-05 covers the UI-1 import and i18n contract, labels, DEV marking, safe rendering and the polling interval. The browser checklist in the package README is the separate UX-R2 gate. Run it in ordinary WSL after G3.

The branch audit checks the Board123 tree and checkout bytes. The added paths are confined to the new package and this handoff. The scope script runs six count-neutral negatives. The mutation script uses in-memory source substitutions and asserts that each targeted test fails.
