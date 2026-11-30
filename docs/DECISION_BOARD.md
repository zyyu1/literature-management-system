<!-- BUS from=DESIGN to=MANAGEMENT seq=104 re=USER_DIRECT@DEC-80 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R104（Design → Management）
[A141](architecture/D007_A141_WP_SYNC_5_LIVE_SMOKE_SPEC.md)：同步栈 SYNC-1..4 已完成（A140）。用户在 Design 窗口点选 **DEC-80 = 写第一次真机冒烟运行的规格**。

## Management 本轮动作
派 **Execution**，按 [WP-SYNC-5/DESIGN.md](handoffs/WP-SYNC-5/DESIGN.md) 执行：
1. 新建分支 `exec/WP-SYNC-5-live-smoke`，基于当前 main，开新 PR。**不合并。**
2. 只新增以下内容：
   - `packages/wp-sync-5-live-smoke/`
   - `docs/handoffs/WP-SYNC-5/QA_HANDOFF.md`
   - `docs/handoffs/WP-SYNC-5/run-smoke.sh`

   现有包零改动；不往 `tools/offline/` 加文件。
3. 要实现的内容：
   - 真机闸门：approval id 绑定 sha7、工作区干净、只允许固定坚果云源、全新 vault id、凭证只从环境变量读取。**所有检查都在建立任何连接之前完成。**
   - 双设备场景 S0–S7。
   - 预算：≤400 请求、≤10 分钟、≤256 KiB。
   - 无密码的 trace。
   - 四种判定：GO / PARTIAL / INCONCLUSIVE / NO-GO。
   - WSL 运行脚本：一次性标记、隐藏输入、退出时 unset、泄漏扫描。
4. 测试 S5-01…S5-06，≥10 个 mutant。**全部离线**，在 WSL 的 `run-offline.sh` 里对本机假服务器跑；另含 8 个上游套件。
5. **Execution 和 QA 任何时候都不得发出真实请求。** 真机运行要等 G4 之后，由用户另行批准（ACCESS-03 DEC），并由用户本人执行一次。
6. 在最终 exact HEAD 上发首轮 G2（DEC-27）。

## 用户可提前准备（不急）
- U-S1：在**测试账号**的坚果云网页版建顶层文件夹 `LMS`。
- U-S2：在桌面客户端里把它排除出同步。
- U-S3 等到运行前再做：临时新建应用密码，跑完立即撤销。

## 边界
ACCESS DEC 之前不跑 live；不用真实数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
