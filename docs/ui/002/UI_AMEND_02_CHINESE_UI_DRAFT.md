# UI-AMEND-02 — DRAFT: Chinese user interface for the whole system (default zh-CN, English switch)

**Status:** DRAFT for user review (DEC-99 follow-up). Not in force until the user approves.
**Origin:** 2026-12-01, the user: "我希望这个总的系统的用户页面都是中文，方便我去使用". Clickable answers: write it into the approved Module 002 design; default Chinese with an English switch; keep UI-3 under the new rule.
**Authority:** a versioned amendment under DESIGN_APPROVED §6.2. The frozen spec pinned at `d79eb0aa406b1596d04441d12e9f8f5ce0aff517` is **not rewritten**; UI-AMEND-01 stays in force. This amendment adds a language rule that applies to every UI-D decision and to UI-AMEND-01.
**Implementation:** each UI slice still needs its own G1. Approving this amendment authorizes no code.

## 1. Rules
| ID | Rule |
|---|---|
| Z1 | **Default language is Simplified Chinese (zh-CN)** on every user-facing surface of the system, desktop and phone. |
| Z2 | **English switch.** A labelled `中文 / English` control in settings (and in the header of dev/sandbox pages). The choice is per device, kept in local storage, read inside `try/catch`; any failure falls back to zh-CN. The language choice is **not** synced and never affects stored data. |
| Z3 | **Complete coverage.** All interface text is localized: page titles, headings, buttons, menus, form labels, placeholders, tooltips, `aria-label`/`aria-live` text, empty states, loading/error/permission messages, confirmations, batch outcome texts, status labels and notifications. No English UI text may remain in zh-CN mode except the terms in §2 "kept as is". |
| Z4 | **User content is never translated.** Paper titles, authors, abstracts, DOIs, Zotero keys, Project names and descriptions, note text, Key Quote text and highlight text are shown exactly as stored, in any language. |
| Z5 | **Formats follow the active language.** Dates, times and number formatting use the active locale (`Intl` with `document.documentElement.lang`). **Ordering does not:** sort and search results are identical in both languages (the approved sort rules decide, not the UI language), so two devices with different languages show the same order. |
| Z6 | **Approved English wording becomes the `en` string.** Every English label fixed in a UI-D decision or in UI-AMEND-01 keeps its meaning; the zh-CN string is its translation per the glossary in §2. A translation never changes behaviour, scope, counts or warnings — in particular destructive-action confirmations (permanent delete, batch writes, Relink) keep every condition and number. |
| Z7 | **Keyboard shortcuts and file names are unchanged.** Ctrl/Cmd+B/I/K stay; export file names keep the approved pattern (`<safe-title>_<zotero-key>_LOCAL-DRAFT…`, UI-D005.1k) so files stay stable across devices and languages. |
| Z8 | **Chinese typography.** CJK-capable system font stack; labels wrap rather than truncate; no layout that only fits English widths; touch targets unchanged. |
| Z9 | **Per-slice acceptance.** Every UI implementation slice ships `en` and `zh-CN` with identical keys (parity test), a static scan for hard-coded UI text, and its user review (UX-R) is done in zh-CN with one switch to English and back. |

## 2. Glossary (binding for zh-CN)
| English (approved) | zh-CN |
|---|---|
| Projects Home | 项目首页 |
| Project / Projects | 项目 |
| Project Literature | 项目文献 |
| Paper / literature item | 文献 |
| Cards / List | 卡片 / 列表 |
| Create / Edit / Archive / Restore | 新建 / 编辑 / 归档 / 恢复 |
| Permanently delete | 永久删除 |
| Reading status | 阅读状态 |
| Important | 重要 |
| All | 全部 |
| Search / Filter | 搜索 / 筛选 |
| Sort by / Ascending / Descending | 排序方式 / 升序 / 降序 |
| Date added to project | 加入项目日期 |
| Select (mode) | 选择 |
| Batch action | 批量操作 |
| Succeeded / Failed / Skipped | 成功 / 失败 / 跳过 |
| Pending verification | 待核实 |
| Review batch results | 查看批量结果 |
| Research note | 研究笔记 |
| Research question / Arguments and content / Theories and methods / Contributions and innovations / Limitations | 研究问题 / 论点与内容 / 理论与方法 / 贡献与创新 / 局限 |
| Edit / Preview | 编辑 / 预览 |
| Key Quotes | 关键引文 |
| Highlight | 高亮 |
| Relink Source | 重新关联来源 |
| Local draft | 本地草稿 |
| Export Local Draft / Export Saved Version | 导出本地草稿 / 导出已保存版本 |
| Unsaved changes / Saved on this device / Syncing… / Synced | 有未保存的更改 / 已保存在此设备 / 正在同步… / 已同步 |
| Offline – will sync later / Sync failed – will retry / Sign-in needed | 离线，稍后同步 / 同步失败，将重试 / 需要登录 |
| Conflict / Review versions / Resolve conflict | 冲突 / 审阅版本 / 解决冲突 |
| This device | 此设备 |

**Kept as is:** Zotero, Markdown, Typora, DOI, PDF, WebDAV, 坚果云 (Nutstore), product and file-format names, Zotero keys.

The sync and conflict rows match the zh-CN strings already shipped in UI-1 (`packages/ui-01-note-conflict/src/i18n/zh-CN.mjs`). Reading-status state names are fixed when that slice gets its G1.

## 3. Effect
- **Frozen register (67 decisions) and UI-AMEND-01:** unchanged in behaviour; every user-visible text gains a zh-CN form under Z1–Z9.
- **26 acceptance scenarios:** run in zh-CN by default. **Added:** U-L10N-01 — switch to English and back on desktop and phone with a dialog open; nothing lost, choice kept after reload; order and counts identical in both languages.
- **Existing slices:** UI-1 already has key-parity zh-CN strings. UI-2's page is English-only; **UI-3 (A165)** brings it into line and already matches Z1–Z3 and Z9.

## 4. Not authorized
Any implementation outside an approved slice; the rest of Module 002; languages other than zh-CN and en.
