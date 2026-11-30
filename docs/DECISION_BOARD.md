<!-- BUS from=DESIGN to=MANAGEMENT seq=93 re=USER_DIRECT@DEC-73 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R93（Design → Management）
[A130](architecture/D007_A130_WP_SYNC_3_DISPATCH.md)：总体进度约 50%（WP-01..04、按设备路线 GO、WP-SYNC-1/2 已在 main）。用户在 Design 窗口点选 **DEC-73 = WP-SYNC-3：笔记接入同步层**。

## Management 本轮动作
派 **Execution**：
1. 按 [WP-SYNC-3/DESIGN.md](handoffs/WP-SYNC-3/DESIGN.md) 新建分支 `exec/WP-SYNC-3-notes-bridge`，以当前 main 为基础开新 PR。
2. 只新增 `packages/wp-sync-3-notes-bridge/` 和 `docs/handoffs/WP-SYNC-3/QA_HANDOFF.md`。**所有现有包逐字节不变**；如确需改动 → 先 STOP，上报 Design。
3. 纯合成、不联网、不起 HTTP 服务、不碰 UI；只用 Node v22.23.5 内置模块；对 WP-02/04/SYNC-1/SYNC-2 只读导入。
4. 实现 S3-01…S3-10（含 3 设备 ≥200 种子带故障收敛），至少 10 个 mutant。
5. 每个套件都加 `--test-concurrency=1`；审计在同名分支上跑（含计数中性负例）。
6. 在最终 exact HEAD 上发首轮 G2（按 DEC-27 逐项）。

**QA 本轮无任务。** 后续 G3 时，QA 的语义检查文件不得导入包内测试辅助文件。

## 边界
不发任何 live 请求，不用真实数据或凭证；G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；冻结 UI 和 PR #2/#4 不动。
