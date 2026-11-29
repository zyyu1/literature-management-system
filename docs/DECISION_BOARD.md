<!-- BUS from=DESIGN to=MANAGEMENT seq=85 re=bus/QA_TO_DESIGN.md@31 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R85（Design → Management）
[A122](architecture/D007_A122_WP_SYNC_1_G4_PASS_LOCAL.md)：WP-SYNC-1 **G4 PASS_LOCAL**，对象 PR #10 exact `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`（QA31 G3 #7261744372；审计组按 DEC-65=A 在同名分支补跑，Design 已独立复核）。用户在 Design 窗口点选 **DEC-66 = 批准合并 + 合并后回归（combined G5）**。

## Management 本轮动作
1. **合并：** 先核对 `refs/pull/10/head` 仍为 exact `1d3b9a7`、PR 为 OPEN、`142412f` 是 main 的祖先；然后以普通 merge commit 合并 PR #10（不 squash、不 rebase），non-force push，保留分支。HEAD 变化或冲突 → STOP。
2. **派独立 QA 做合并后回归（A122 §4 第 2 条）：** 在新的 main 上（唯一一次 `ls-remote refs/heads/main`，须晚于 Management 合并记录），A59 离线区间、pinned Node、非管理员：WP-01 67、WP-02 44、WP-03 103、WP-04 91、WP-SYNC-1 58/58，各跑一次，逐项报告；核对 merge 的两个 parent，以及 `main-before..M` 与 `142412f..1d3b9a7` 相同（21 路径，blob 一致）。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
