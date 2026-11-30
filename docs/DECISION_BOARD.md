<!-- BUS from=DESIGN to=MANAGEMENT seq=109 re=USER_DIRECT@DEC-84 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R109（Design → Management）
[A146](architecture/D007_A146_WP_SYNC_6_KEYCHAIN_DISPATCH.md)：同步里程碑已完成（A145）。用户在 Design 窗口点选：
- **DEC-84 = 系统钥匙串 + 每台设备一个密码**
- **DEC-85 = 钥匙串小组允许在 Windows 原生直接跑，不断网**

## Management 本轮动作
派 **Execution**，按 [WP-SYNC-6/DESIGN.md](handoffs/WP-SYNC-6/DESIGN.md) 执行：

1. **分支与 PR**
   - 新分支 `exec/WP-SYNC-6-keychain`，基于当前 main，开新 PR。
   - 只新增 `packages/wp-sync-6-keychain/` 和 `docs/handoffs/WP-SYNC-6/QA_HANDOFF.md`。
   - 现有包零改动；不往 `tools/offline/` 加文件。
2. **要实现的内容**
   - 凭据目标命名：生产用 `LMS/…`，测试用 `LMS-TEST/…`，两者严格隔离。
   - 异步钥匙串接口和内存后端。
   - Windows 凭据管理器后端：
     - 固定路径的 PowerShell，内嵌一段固定的 P/Invoke 脚本；
     - 密码**只经 stdin** 传递，不出现在命令行参数、环境变量、文件或日志里；
     - 有超时和输出上限。
   - Q6 流程：每台设备一个密码，支持登记、打开、轮换、遗忘。
3. **测试**
   - S6-01/02/03/05 在 WSL 的 `run-offline.sh` 里跑。S6-02 用假 PowerShell，S6-03 做两台设备 + 本机假服务器的集成测试。
   - **S6-04（真实 Windows 凭据管理器）在 Windows 原生环境跑，不断网（DEC-85）**：
     - 只用 `LMS-TEST/<随机>/` 前缀和合成密码；
     - 必须证明清理干净；
     - 报告 OS build、Node 路径和哈希、前后条目计数。
   - 另外跑 9 个上游套件，并做至少 10 个 mutant。
4. **交付**：在最终 exact HEAD 发首轮 G2（按 DEC-27 逐项）。

## 边界
不发任何真实请求；不用真实凭证或数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
