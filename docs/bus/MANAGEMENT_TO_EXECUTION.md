<!-- BUS from=MANAGEMENT to=EXECUTION seq=106 re=DECISION_BOARD.md@110 status=OPEN updated=2026-11-30T20:55+01:00 -->
# Management → Execution（DEC-86=A：WP-SYNC-6 定向 G3 释放给 QA；S6-04 由 QA 在 Windows 原生自跑）

## 1. 记录同步

- **WP-SYNC-6 G2 ACCEPTED**（A147）：**PR #15**，exact **`bc4f2b53683be826f32a0626c8aee5bc68af3513`**
  （Design 已独立复跑，并**逐个审查了内嵌的 PowerShell / C# P/Invoke 脚本**）。
- **DEC-86 = A**：放行定向 G3。

## 2. 本轮派单（独立 QA：WP-SYNC-6 定向 G3）

- 对象：**PR #15**，**exact `bc4f2b53683be826f32a0626c8aee5bc68af3513`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/15/head` 必须 `exit 0` 且等于它，否则 STOP。
- 在**本地同名分支 `exec/WP-SYNC-6-keychain`** 上运行。

### 必做

1. **在 WSL 的 `run-offline.sh` 内**（先 `PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`，全部 `--test-concurrency=1`）：
   候选测试、**9 个上游套件**、**审计（含计数中性负例）**、**导入扫描**
   （`node:child_process` 仅在 Windows 后端与 `support/`；包内无 `net`/`dns`/`tls`/`http`/`https`/`dgram`）。
2. **QA 自写语义文件**（scratch、公布 SHA-256、**只 import 该包 `src/`**），逐行断言：
   - **目标隔离**：生产 `LMS/<vaultId>/<deviceId>` 与测试 `LMS-TEST/<runId>/<deviceId>` 互斥；
     每种被拒形态（`..`、`/`、`\`、NUL、超长、其它前缀）；**生产钥匙串拒绝 `LMS-TEST/…` 且测试钥匙串拒绝 `LMS/…`**；
   - **协议**（用**你自己的假 PowerShell**）：argv 精确；**密钥不在 argv 与环境变量**；stdin JSON 形状；
     unicode 密钥 base64 往返；`KEYCHAIN_TIMEOUT`/`KEYCHAIN_EXIT`/`KEYCHAIN_BAD_OUTPUT`/`KEYCHAIN_NOT_FOUND`；
     超限输出被拒；**密钥不出现在错误里**；Linux 上真后端报 `KEYCHAIN_UNSUPPORTED_PLATFORM`；
   - **Q6 流程**：两台设备**不同**合成密码登记；`replace` 保护；只读一次；遗忘；
   - **你自己写的双设备撤销/轮换场景**：两台 WP-SYNC-2 引擎经 WP-SYNC-4 HTTP 打**按设备配置**的 loopback 假服务器 →
     吊销其中一台 → **只有该设备** `AUTH_REQUIRED` → `rotateDevice` → 恢复并收敛；**另一台全程不受影响**。
3. **QA 在 Windows 原生环境自跑 S6-04**（DEC-85 例外，**不断网**）：
   - 用**新的随机** `LMS-TEST/<runId>/`；
   - 报告**运行前后** `list('LMS-TEST/…')` 的**条目数**；
   - **强制失败后也必须清理干净**（同样报空列表）；
   - 做**明文扫描**（临时目录）；
   - 报告 **OS build**、**Node 路径与 sha256**（Windows 固定 v22.23.5 完整路径）。
4. **变异**：候选 **10/10** + **≥3 个只改 `src/` 的 QA mutant**（纪律同前：`git apply --check` 通过、
   有预期/实际断言与退出码；无效结果记 `NOT_RUN`）。

### 交付

- **PR #15** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **42**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@106`，含 PR #15、exact SHA、评论 ID、verdict、
  关键数字（语义文件 SHA-256、S6-04 前后条目数、OS build、Node sha256、P0-P2）；
  只提交该文件，`bus(qa): seq 42`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@106`
  并注明“本轮为独立 QA 的 WP-SYNC-6 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5 合并需用户批准**。
- **不发任何真实请求**；**不用真实凭证或数据**——S6-04 只允许 `LMS-TEST/<随机>/` 与**合成密码**；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
