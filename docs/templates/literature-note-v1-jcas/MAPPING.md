# Template profile `v1-jcas` — import mapping (for the future P-IMP slice)

The user's detailed JCAS seminar template (2026-12-07). It is accepted as a second import profile next to `v1`, and import must not lose content. Recognition: front matter `lms_template: v1-jcas`, or the exact numbered headings below.

## Front matter
| JCAS field | System |
|---|---|
| `title`, `authors`, `year`, `doi`, `zotero_key` | paper identity/matching (zotero_key → DOI → title + year) |
| `projects`, `important_in` | Project membership / Important (added in the `_lms` copy) |
| `reading_status` | `Not started`→未读; `Skimmed`, `In progress`→在读; `Verified`→已读 |
| `note_id`, `citation_key`, `publication`, `volume`, `issue`, `pages`, `url`, `pdf_filename`, `publication_type`, `primary_role`, `relevance`, `keywords`, `last_reviewed` | kept verbatim in an **import record** attached to the note (shown read-only); no system field yet |

## Sections → five note fields
Section headings must stay unchanged. Text under each heading moves verbatim. Each section keeps its own heading, demoted to `###`.

| System field | Source sections, in this order |
|---|---|
| 研究问题 | §2 Research Problem & Research Gap; the one-line positioning block (`一句话定位`) above §1 |
| 论点与内容 | §3 Main Ideas & Research Content; §6 Experiments, Metrics & Baselines |
| 理论与方法 | §4 Theoretical Foundations; §5 Methodology & Implementation |
| 贡献与创新 | §7 Innovations & Contributions; §10 Relevance to Our Seminar |
| 局限 | §8 Limitations & Open Problems; §11 Reading To-Dos & Cross-References |

- §1 Bibliographic Information is used to cross-check identity. Its summary paragraph goes to 论点与内容 under `### 简要摘要`.
- §9 Key Original Quotations: each table row (quote, 中文解释, 论点, 原文位置) becomes an **unmatched quote** with its page/location. It is linked to Zotero highlights later in P5.
- Evidence tags `[原文支持] / [我的分析] / [待核实]`, LaTeX and tables are kept verbatim.

The preview before import lists every section that ended up in each field, and anything unmapped. Nothing is dropped silently.
