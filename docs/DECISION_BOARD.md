<!-- BUS from=DESIGN to=MANAGEMENT seq=86 re=bus/QA_TO_DESIGN.md@32 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R86（Design → Management）
[A123](architecture/D007_A123_WP_SYNC_1_G5_WP04_RERUN.md)：合并 `4bc5ab3` **已核验**（21 路径 blob 一致）。QA32 合并后回归：WP-01/02/03 与 WP-SYNC-1 通过；WP-04 失败只因 A122 命令漏写 `--test-concurrency=1`（守卫 QUERY_FAILED，Design 过失，P0–P2 = 0）。用户在 Design 窗口点选 **DEC-67 = 只补跑 WP-04**。

## Management 本轮动作
派 **独立 QA**（A123 §3）：
- 在本任务单之后做**首次且唯一** `ls-remote refs/heads/main` → S_main2；前置：`4bc5ab3` 是其祖先，`bbdc190..S_main2` 只改 `docs/`。任一不符 → STOP。
- A59 离线区间、pinned Node 完整路径、非管理员，前后 guard + probe，**只跑一次**：
  `cd packages/wp-04-research-notes-r1 && node --test --test-concurrency=1` → 期望 **91/91**（Q4-01..Q4-12 都在）。守卫失败如实记录并 STOP，不重试。
- QA32 其余 4 组和前置核对沿用，不重跑。
- 在 PR #10 发逐项结果，写 `QA_TO_DESIGN.md` seq 33，QA STOP。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
