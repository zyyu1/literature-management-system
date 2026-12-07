# D007-A193 — UI-6 UX-R6 by Design walkthrough (user-chosen); fix round before G4 (DEC-123=A, DEC-124=A)

**Design ruling — 2026-12-07 Europe/Berlin.** The user chose, by reply "BA": UX-R6 by Design's cloud walkthrough, with the toolbar decided after seeing screenshots.

## UX-R6 walkthrough (exact `ad275a7`, headless Chrome via CDP, `XFAKE001` detail page)
| # | Result |
|---|---|
| 1 | The toolbar acts only on the focused field (`alpha **beta**`; field 1 unchanged); Ctrl+I → `*gamma*`; **Ctrl+Z does not undo** → **UI6-UX-001** |
| 2 | Preview: heading, 2 list items, `https://example.org/` link; math shown as source; toggle reads `编辑` |
| 3 | `有未保存的更改` → `已保存在此设备` after about 2 s; Save Now works; Save is disabled when clean |
| 4 | Second tab: `笔记已在别处更改`; own text kept; per-field comparison; `保留我的版本并保存` → saved; first tab reload shows the kept version |
| 5 | Saved export HTTP 200 |
| 6 | 390 px: no horizontal scroll; visible tools 粗体/斜体/无序列表/链接, the rest under 更多; English and back |

Screenshots were sent to the user.

## Decisions
- **DEC-123=A:** fix before merge.
- **DEC-124=A:** show the toolbar on the focused field only.

Details: [UI-6 DESIGN Amendment 2](../handoffs/UI-6/DESIGN.md).

**Next:** targeted G2 → targeted G3 → Design Chrome re-check → G4 → G5 with user approval.
