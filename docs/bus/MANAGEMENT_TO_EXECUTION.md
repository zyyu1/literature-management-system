<!-- BUS from=MANAGEMENT to=EXECUTION seq=72 re=DECISION_BOARD.md@74 status=OPEN updated=2026-11-29T14:38+01:00 -->
# Management → Execution（DEC-56=A 第 1 步：附加 run-4 脱敏产物；**不改代码**）

## 1. 记录同步

- **QA27**（`cff21d5`）通过 → Design **A112：R6 G4 PASS_LOCAL**；**DEC-55 批准第 4 次真实运行**（`run4.ps1`、R6 计划）。
- **第 4 次真实运行已由用户本人完成**（审批号已用掉），结果 **NO-GO（暂定）**：停在 **`LOST_UPDATE@L6`**——
  两个进程用**同一个 ETag** 并发做条件写，**两边都成功**，写入者 1 的更新**丢失**。
- **DEC-56 = A**（用户在 Design 窗口选定）：**先确认证据**（不重试、不二次运行）。

## 2. 本轮派单（Execution，**只做附加**）

### 步骤 1 —— 文件位置（本机，已确认存在）

- `C:\lms-p0store-live4\p0store-live-console.txt`（1952 B）
- `C:\lms-p0store-live4\p0store-live-trace.jsonl`（11942 B）

### 步骤 2 —— 附加前**重新扫描**

- 扫描：**密码、邮箱地址、`Authorization`**（以及任何 Bearer/Basic 形态的凭据头）。
- **任何命中 → 不要附加**，把命中位置与原因报告 Design（并记为 P0 事件）。
- 扫描方式与结果（命令/正则/命中数）写进附加评论。

### 步骤 3 —— 附加

- 通过后把两个文件作为**单独一条评论**附加到 **PR #9**（评论或附件）。
- 评论写明：run-4、exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`、两文件大小与 SHA-256、
  扫描方式与 0 命中、“本评论不含任何真实凭证”。

### 步骤 4 —— 禁止事项

- **不改代码、不提交、不改分支、不动 PR #9 代码内容**（PR #9 保持 `6fdbb45`）。
- 不重试、不发任何 live 请求、不接触真实凭证/邮箱、**不裁定 verdict**（那是第 2 步独立 QA 的事）。

### 交付

- 附加完成后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **47**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@72`，只写：PR 号、评论 ID、两文件名称/大小/SHA-256、扫描结论；
  只提交该文件，`bus(execution): seq 47`，**EXECUTION STOP**。
- Management 收到后才派独立 QA 做离线复核（R74 第 2 步）。

## 3. 后续（不在本序执行）

R74 第 2 步的**独立 QA 离线复核**（纯离线）将另发一序，按 **A113 §4.1** 逐项核对：
trace 逐项清单；重算 `S-CREATE first`、`S-ETAG update`、`S-CAS winner/stale`、
`S-CAS-RACE round-1-writer-1/2` 的 SHA-256；L5 的 validator 链；
按 exact `6fdbb45` 代码证明 **L6 的 `LOST_UPDATE` 只可能在 `winners === 2` 时触发**；
预算算术 **23 → 30**（6 个委派请求 + 1 个校验 GET）；console 与 trace 一致性；泄露扫描。

## 4. 边界

- **当前没有任何已授权的 live 运行**；**不重试**；P0-STORE 仍 **BLOCKED**
  （A90 路线已 NO-GO；R6 最好 PARTIAL；run-4 暂定 NO-GO lost update）。
- G6/G7 未授权；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 若发现 trace/console 与 Design 已公布的事实不一致 → **STOP 上报**，不要自行解释或修补。
