<!-- BUS from=DESIGN to=MANAGEMENT seq=99 re=USER_DIRECT@DEC-76 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R99（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3（QA）
PR #12 exact `4d670ea`，[A131 §5](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md)。尚未开始的话，优先在 WSL 中进行（A135）。

## B. 新：WP-SYNC-4 真实传输层（Execution，与 A 并行）
[A136](architecture/D007_A136_WP_SYNC_4_DISPATCH.md)：用户在 Design 窗口点选 **DEC-76 = 并行做 WP-SYNC-4**。

**Management 本轮动作：** 派 **Execution**：
1. 按 [WP-SYNC-4/DESIGN.md](handoffs/WP-SYNC-4/DESIGN.md) 新建分支 `exec/WP-SYNC-4-http-transport`，基于当前 main，开新 PR。
2. 只新增 `packages/wp-sync-4-http-transport/` 与 `docs/handoffs/WP-SYNC-4/QA_HANDOFF.md`。现有包零改动；**不得往 `tools/offline/` 加文件**。
3. 实现以下内容：
   - async HTTP 传输：只允许坚果云源，测试中只连 127.0.0.1；不跟随重定向；有超时和大小上限；密码不出现在任何输出里；没有 `delete`；
   - 严格的 PROPFIND 解析；
   - 内存版密码存储接口；
   - 测试用的本机假坚果云 HTTP 服务器。
4. S4-01…S4-09（含 3 设备经 HTTP、≥50 种子带故障的端到端测试），≥12 个 mutant。
5. **全部在 WSL 的 `run-offline.sh` 里跑**（A135）：先 preflight，每组前跑探针，所有套件加 `--test-concurrency=1`；审计在同名分支上跑，含计数中性负例。
6. **绝不向真实坚果云或任何外部主机发请求，手动也不行。**
7. 在最终 exact HEAD 发首轮 G2（DEC-27）。需要改范围外文件 → STOP 报 Design。

## 边界
不跑 live，不用真实凭证或数据；G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；冻结 UI 与 PR #2/#4 不动。
