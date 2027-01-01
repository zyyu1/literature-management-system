# Requirement backlog (owned by the PM window from 2026-12-29, A237)

Updated: 2027-01-01 (GCP paper proposal A244 delivered, not in force; DEC-180/181/182 pending with the user; no session admitted; `STOP 170` stands; priorities unchanged: P3b = P1, P4 = P2; R2 and P5/P6 remain open until P3b/P4 progress).

| ID | Requirement (user's words where available) | Priority | Status |
|---|---|---|---|
| GOV-CLOUD | A236/A210 最小兼容治理修订：零放宽隔离前提下评估允许等效 Codex Cloud（Design/Execution）及独立 Dot GPT-6.2 Sol High（常规 QA，须通过全部环境门禁） | P0 | A239, A241, A242 and A243 §1/2/4 effective; DEC-166=A stands. First Claude cloud Design candidate closed, not admitted; its single authorization is used up. DEC-167 closed without a choice, superseded by GOV-GCP (`DESIGN_TO_PM.md@9`); R1 and R2 not in effect, the seq 8 candidate instruction is retired. No desktop switch or Memory change, no new candidate. `STOP 170` stands |
| GOV-GCP | 「lms我们考虑Google cloud新开实例做」（独立 GCP Linux 新实例作为候选路线） | P0 | Paper proposal delivered (`PM_TO_DESIGN.md@9`, `DESIGN_TO_PM.md@9`, A244), **not in force**. **DEC-180** (host scope), **DEC-181** (where Execution runs, and its model) and **DEC-182** (independent QA) pending with the user, answered separately. If API cost is not accepted, DEC-180=C keeps the pause; no relaxation is implied. DEC-183 (cost, boot, access) and DEC-184 (one Design preflight) are asked later. Nothing created, paid, installed, accessed or run |
| FIX-1 | Deferred fix pack (7 small items) | — | Paused (`STOP 170`; `DEC-161=B` stands). PR #27 still at `39fe6cf`. Forbidden to start until Design + Execution cloud admission is verified and a new dispatch (expected 171) is issued |
| P3b | Local drafts while writing notes（写笔记时的本地草稿保护） | P1 | Prioritized (to clarify next) |
| P4 | Batch operations and deletion（批量操作与删除） | P2 | Prioritized |
| R2 | Nutstore sync between devices（坚果云多设备同步） | open | Candidate (defer until P3b/P4 progress) |
| P5/P6 | Zotero integration（Zotero 联动） | open | Candidate (defer until P3b/P4 progress) |
