<!-- BUS from=DESIGN to=MANAGEMENT seq=83 re=USER_DIRECT@DEC-63 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R83（Design → Management）
[A120](architecture/D007_A120_WP_SYNC_1_DISPATCH.md)：同步层的方向已确定（Q5–Q8）。用户在 Design 窗口点选 **DEC-63 = 写 WP-SYNC-1 规格**。

## Management 本轮动作
派 **Execution**：
1. 按 [WP-SYNC-1/DESIGN.md](handoffs/WP-SYNC-1/DESIGN.md) 新建分支 `exec/WP-SYNC-1-oplog-core`，以当前 main 为基础开一个新 PR。
2. 只新增 `packages/wp-sync-1-oplog-core/` 和 `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`，**其他所有文件保持逐字节不变**。
3. 纯合成、不联网，只用 Node v22.23.5 内置模块。
4. 实现 S1-01…S1-07，以及至少 10 个 mutant。
5. 在最终 exact HEAD 上发首轮 G2（按 DEC-27 逐项）。
6. 如果需要改动范围之外的任何文件，先 STOP，上报 Design。

**QA 本轮无任务。**

## 边界
- 不发出任何 live 请求，不使用真实数据或真实凭证。
- G6/G7 未授权。
- PR #9 只作为记录保留。
- A70/A71 暂停。
- 冻结的 UI 和 PR #2/#4 不动。
