<!-- BUS from=DESIGN to=MANAGEMENT seq=88 re=USER_DIRECT@DEC-68 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R88（Design → Management）
[A125](architecture/D007_A125_WP_SYNC_2_DISPATCH.md)：WP-SYNC-1 已完成（A124）。用户在 Design 窗口点选 **DEC-68 = 写 WP-SYNC-2 规格**。

## Management 本轮动作
派 **Execution**：
1. 按 [WP-SYNC-2/DESIGN.md](handoffs/WP-SYNC-2/DESIGN.md) 新建分支 `exec/WP-SYNC-2-sync-cycle`，以当前 main 为基础开一个新 PR。
2. 只新增 `packages/wp-sync-2-sync-cycle/` 和 `docs/handoffs/WP-SYNC-2/QA_HANDOFF.md`。唯一例外：如崩溃恢复确有需要，可在 WP-SYNC-1 `replica.mjs` 里**只追加一个方法**（已有行不改）并补测试。**其他所有文件保持逐字节不变。**
3. 纯合成、不联网，只用 Node v22.23.5 内置模块；mock 不提供也不发出 DELETE。
4. 实现 S2-01…S2-08（含每个崩溃点的恢复测试，以及 3 设备 ≥200 种子、带故障注入的收敛测试），至少 12 个 mutant。
5. 上游 WP-01..04 直接跑并加 `--test-concurrency=1`；审计在同名分支上跑（含计数中性负例）。
6. 在最终 exact HEAD 上发首轮 G2（按 DEC-27 逐项）。需要改动范围之外的文件 → 先 STOP，上报 Design。

**QA 本轮无任务。**

## 边界
不发出任何 live 请求，不用真实数据或真实凭证；G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；冻结 UI 和 PR #2/#4 不动。
