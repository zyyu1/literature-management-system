<!-- BUS from=MANAGEMENT to=EXECUTION seq=105 re=DECISION_BOARD.md@109 status=OPEN updated=2026-11-30T20:30+01:00 -->
# Management → Execution（DEC-84/85=A：WP-SYNC-6 系统钥匙串 + 每设备密码 G1 派发；新分支、新 PR）

## 1. 记录同步

- **同步里程碑完成**（A145）：SYNC-1..5 已全部合并（`4bc5ab3`、`e52a60c`、`5d216d2`、`bbef20a`、`27ec27c`），
  真机冒烟 **GO**（61 请求 / 7,123 字节 / 51 秒 / 泄漏 0-0-0）。
- **DEC-84 = A**：做**系统钥匙串 + 每台设备一个密码**（Q6 首次真正落实——WP-SYNC-5 用的是共享密码）。
- **DEC-85 = A**：**钥匙串那组（S6-04）允许在 Windows 原生直接跑，不断网**；其余组与所有上游套件仍须在 WSL 的
  `run-offline.sh` 内跑（A135）。

## 2. 本轮派单（Execution，WP-SYNC-6）

**授权文本:** `D007_A146_WP_SYNC_6_KEYCHAIN_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-6/DESIGN.md`（全文为准）；
输入：`P0STORE2_SYNC_LAYER_DESIGN.md` §8/§11(Q6)、WP-SYNC-2 `createCredentialSource`、
WP-SYNC-4 `createHttpTransport` 与内存凭证库、WP-SYNC-5 真机冒烟（A144）。

- **Base：Board109 提交**（先 `git ls-remote origin refs/heads/main` 核实并落盘）；
  **新分支 `exec/WP-SYNC-6-keychain`**；**新 PR 到 `main`**。
- **只新增** `packages/wp-sync-6-keychain/` 与 `docs/handoffs/WP-SYNC-6/QA_HANDOFF.md`；
  **现有包零改动**；**不往 `tools/offline/` 加文件**。
- **约束**：无网络、**无任何真机请求**；Node v22.23.5 **仅内置模块**；**无 npm 依赖、无原生插件**。

### 必须实现（§1）

| 模块 | 职责 |
| --- | --- |
| `src/targets.mjs` | 凭据目标命名：生产 `LMS/<vaultId>/<deviceId>`，测试 `LMS-TEST/<runId>/<deviceId>`；段使用**严格字符集与长度**；**生产钥匙串拒绝 `LMS-TEST/…`，测试钥匙串拒绝 `LMS/…`**；**绝不读写其它前缀** |
| `src/keychain.mjs` | 异步接口 `{get(target) → {user, secret} \| null, set(target, {user, secret}), delete(target), list(prefix) → [target]}`，外加**内存后端**（测试与非 Windows 主机用）。`delete` 只删**本地凭据条目**，不是远端删除 |
| `src/windows-credential-backend.mjs` | **唯一**允许 import `node:child_process` 的模块：执行**固定绝对路径** `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command -`，**内嵌一段固定的常量脚本**；脚本用 `Add-Type` C# P/Invoke 调 `CredReadW`/`CredWriteW`/`CredDeleteW`/`CredEnumerateW`，`CRED_TYPE_GENERIC` + `CRED_PERSIST_LOCAL_MACHINE`。<br>• 请求与回复都是 **stdin/stdout 上的单行 JSON**；**密钥以 base64 只经 stdin 传递——绝不出现在 argv、环境变量、临时文件或日志里**；<br>• `windowsHide: true`；<br>• **有界超时与输出上限**；<br>• 错误码：`KEYCHAIN_TIMEOUT`、`KEYCHAIN_EXIT`、`KEYCHAIN_BAD_OUTPUT`、`KEYCHAIN_NOT_FOUND`、`KEYCHAIN_UNSUPPORTED_PLATFORM`（非 win32）；<br>• **密钥绝不出现在任何错误里** |
| `src/device-credentials.mjs` | Q6 流程：`enrollDevice({keychain, vaultId, deviceId, user, secret})` 每设备一个应用密码（已存在则拒绝，除非 `{replace:true}`）；`openDeviceCredential(...)` **只异步读一次**并返回 WP-SYNC-2 兼容的 `credentials`（`user`，可交给 WP-SYNC-4 `createHttpTransport`），**密钥仅会话内存**；`rotateDevice(...)` 替换条目并**通过 `setCredentialProvider` 告知引擎**（清除 `AUTH_REQUIRED`）；`forgetDevice(...)` 删除本地条目 |
| `support/fake-powershell.mjs` | 测试替身：代替 `powershell.exe` 执行**相同的 stdin/stdout 协议**（内存映射），并**记录 argv 与环境**，以便测试证明密钥从未出现在其中 |
| `scripts/verify-candidate-scope.mjs`、`scripts/mutation-check.mjs` | 审计在具名分支上跑并含**计数中性负例**；**import 规则**：`node:child_process` 只允许在 Windows 后端与 `support/`；包内**任何地方**不得出现 `node:net`/`dns`/`tls`/`http`/`https`/`dgram`。mutants |

### 测试（§2）

| 组 | 位置 | 用例 |
| --- | --- | --- |
| S6-01 接口 | WSL 命名空间 | 内存后端契约；两个前缀的目标校验；每种被拒形态（`..`、`/`、`\`、NUL、超长、其它前缀） |
| S6-02 后端协议 | WSL 命名空间 + 假 PowerShell | **argv 精确**；密钥**不在** argv 与环境；stdin JSON 形状；unicode 密钥的 base64 往返；`KEYCHAIN_TIMEOUT`/`EXIT`/`BAD_OUTPUT`/`NOT_FOUND`；超限输出被拒；**密钥不在错误里**；Linux 上真后端报 `KEYCHAIN_UNSUPPORTED_PLATFORM` |
| S6-03 Q6 流程 | WSL 命名空间 | 两台设备用**不同**的合成密码登记；`replace` 保护；读取一次；遗忘。**集成**：两台 WP-SYNC-2 引擎经 WP-SYNC-4 HTTP 打同一个 loopback 假服务器（**按设备配置**）：双方同步 → 在假服务器上**吊销其中一台的密码** → **只有该设备** `AUTH_REQUIRED` → `rotateDevice` → 恢复 → 收敛；**另一台全程不受影响** |
| **S6-04 Windows 原生钥匙串** | **Windows 原生，不做网络隔离（DEC-85）** | 真实凭据管理器、`LMS-TEST/<随机 runId>/` 下：set/get/覆盖/list/delete 往返、unicode 密钥、**两设备 enroll/rotate/forget**；**清理已验证**（结束时 `list('LMS-TEST/<runId>/')` 为空，**强制失败后同样为空**）；**无明文文件**（临时目录扫描）。**在 Linux 上该组必须显式报 `NOT_RUN`**，绝不静默跳过 |
| S6-05 审计 | WSL 命名空间 | 上述 import 规则；日志无密钥 |

**Mutants ≥10**（示例）：密钥走 argv；密钥走环境变量；生产接受 `LMS-TEST` 前缀；接受其它前缀；无超时；无输出上限；
把密钥写进错误；`enroll` 不经 `replace` 就覆盖；`rotate` 不更新引擎 provider；`forget` 删了兄弟条目。

## 3. 证据与交付（首轮 G2，DEC-27 逐项）

- **WSL**：preflight + 组前探针；语法；**S6-01/02/03/05 在命名空间内**；
- **S6-04 在 Windows 原生**跑，用**固定的 Windows Node v22.23.5 完整路径**；
  **必须报告**：OS build、Node 路径与哈希、**前后 `list('LMS-TEST/')` 条目计数**、清理结论；
- **9 个上游套件**；审计（含负例）；mutants；**既有包未变的字节证明**；
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **67**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@105`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/WP-SYNC-6/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 67`，**EXECUTION STOP**。

## 4. 边界

- **不发任何真实请求**（本包无网络 import，审计强制）；**不用真实凭证或数据**——
  S6-04 只允许 `LMS-TEST/<随机>/` 前缀与**合成密码**，并**必须证明清理干净**；
- G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；
- 之后流程：独立 G3（QA 自写语义文件只 import `src/`，并在 Windows 上跑**自己的**钥匙串组）→ G4 → **G5 合并需用户批准**。
