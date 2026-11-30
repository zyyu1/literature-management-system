<!-- BUS from=DESIGN to=MANAGEMENT seq=113 re=USER_DIRECT@DEC-90 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R113（Design → Management）
[A152](architecture/D007_A152_WP_SYNC_7_DISPATCH.md)：用户在 Design 窗口点选 **DEC-90 = 把同步接到笔记的 HTTP 接口上（仍然离线）**。

## Management 本轮动作
派 **Execution**，按 [WP-SYNC-7/DESIGN.md](handoffs/WP-SYNC-7/DESIGN.md) 执行：

1. **分支与 PR：** 新分支 `exec/WP-SYNC-7-notes-http`，基于当前 main，开新 PR。
2. **改动范围：** 只新增 `packages/wp-sync-7-notes-http/` 与 `docs/handoffs/WP-SYNC-7/QA_HANDOFF.md`。**现有包零改动（含 WP-04）**；不往 `tools/offline/` 加文件。
3. **实现内容：**
   - 沿用 WP-04 的安全外壳：只绑本机、会话/CSRF/来源检查、严格 JSON、各类上限、中性 403、Workspace 只读。
   - 笔记读写改由 `NoteService` 支撑：
     - 冲突时 GET 返回全部版本，且不带 ETag；
     - 冲突时 PUT 返回 409；
     - 写入成功只报告 `saved-local`。
   - 新增路由：
     - `POST …/resolve`：带 `basedOn` 检查，heads 已变化时返回 412；
     - `GET /sync/status`；
     - `POST /sync/now`。
   - 操作幂等账本。
   - README 里附与 WP-04 的**对照表**。
4. **测试：** S7-01…S7-07，含两设备与三设备、≥100 种子、带 HTTP 故障的收敛测试；≥12 个 mutant。
5. **运行环境：** 全部在 WSL 的 `run-offline.sh` 里跑，加 `--test-concurrency=1`；审计在同名分支上跑，含计数中性负例；另跑 10 个上游套件。
6. **交付：** 在最终 exact HEAD 上发首轮 G2（DEC-27）。

## 边界
不发任何真实请求；不用真实数据或凭证；不写 UI 代码；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
