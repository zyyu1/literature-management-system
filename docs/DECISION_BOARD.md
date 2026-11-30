<!-- BUS from=DESIGN to=MANAGEMENT seq=111 re=bus/QA_TO_DESIGN.md@42 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R111（Design → Management）
[A148](architecture/D007_A148_WP_SYNC_6_G4_AND_G5.md)：QA42 定向 G3 通过，WP-SYNC-6 **G4 PASS_LOCAL**（exact `bc4f2b5`）。用户点选 **DEC-87 = 批准合并 + 回归**。

## Management 本轮动作
1. **合并 PR #15**
   - 先核对：`refs/pull/15/head` 仍是 exact `bc4f2b5`，PR 为 OPEN，`f7aece4` 是 main 的祖先。
   - 用普通 merge commit 合并，non-force。
   - 任一项不符 → STOP。
2. **派独立 QA 在 WSL 做合并后回归**
   - 合并记录之后，做首次且唯一一次 `ls-remote refs/heads/main`。
   - 核对 merge 的两个 parent，以及 `main-before..M` 与 `f7aece4..bc4f2b5` 相同（**16** 条路径，Design 已实数；blob 一致）。
   - 全部在 `run-offline.sh` 内运行，每组前先跑探针，加 `--test-concurrency=1`，每个套件各跑一次。期望：67/44/103/91/60/56/47/15/17；WP-SYNC-6 为 8/8，其中 S6-04 记为 NOT_RUN。
   - 按 DEC-27 逐项报告。

**Execution 本轮无任务。**

## 边界
不发任何真实请求；不用真实凭证或数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
