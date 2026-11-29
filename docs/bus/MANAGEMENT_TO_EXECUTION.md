<!-- BUS from=MANAGEMENT to=EXECUTION seq=67 re=DECISION_BOARD.md@68 status=OPEN updated=2026-11-29T12:26+01:00 -->
# Management → Execution（DEC-52=A：第 3 次运行产物先附加；**不改代码**）

## 1. 记录同步

- **第 3 次真实运行已由用户本人完成**（审批号已用掉）：结果 **NO-GO（暂定）——create overwrite**。
  - 第二次带 `If-None-Match: *` 的 `PUT` 返回 **204**，**文件被覆盖**。
  - Design 重算了 `GET` 返回内容的哈希，与**第二份合成内容**的哈希**完全一致**。
- **DEC-52 = A**（用户在 Design 窗口选定）：**先确认证据**（不重试、不二次运行）。
- 参照：R5 的 **G4 PASS_LOCAL**（A108）、QA25 的定向 G3 已通过、`run3.ps1` 已由 Design 提供。
- 用户新增事实（A109 §5）：**桌面客户端就是该测试账号**——Design 已记录。

## 2. 本轮派单（Execution，**只做附加，不改任何代码**）

### 步骤 1 —— 产物位置（本机，已确认存在）

- `C:\lms-p0store-live3\p0store-live-console.txt`（1944 B）
- `C:\lms-p0store-live3\p0store-live-trace.jsonl`（4491 B）

### 步骤 2 —— 附加前**重新扫描**

- 扫描内容：**密码、邮箱地址、`Authorization`**（以及任何形似 Bearer/Basic 的凭据头）。
- **只要有任意命中 → 不要附加**，直接把命中位置与原因报告 Design（并记录为 P0 事件）。
- 扫描方式与结果（命令、正则、命中数）必须写进附加评论里。

### 步骤 3 —— 附加

- 扫描通过后，把这两个文件作为**单独一条评论**附加到 **PR #9**（`#issue` 评论或附件形式）。
- 评论里注明：run-3、exact `67a3ee791784708d40043c7684f958dee19884ba`、文件大小与 SHA-256、
  扫描方式与 0 命中、以及“本评论不含任何真实凭证”。

### 步骤 4 —— **禁止事项**

- **不改代码、不提交、不改分支、不动 PR #9 的代码内容**（PR #9 保持 `67a3ee7`）。
- 不重试、不发起任何 live 请求、不接触真实凭证或邮箱。
- 不做 verdict 裁定（那是独立 QA 与本任务单第 2 步的事）。

### 交付

- 附加完成后，整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **43**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@67`，只写：PR 号、评论 ID、两个文件的名称/大小/哈希、扫描结论；
  只提交该文件，`bus(execution): seq 43`，**EXECUTION STOP**。
- Management 收到 seq 43 后才会派**独立 QA** 做离线复核（R68 第 2 步），所以请把评论 ID 写清楚。

## 3. 后续（不在本序执行）

R68 第 2 步的**独立 QA 离线复核**（不外发任何 live 请求）将另发一序，内容为：
仅依据附加的 trace、按 exact `67a3ee7` 的 oracle 规则独立推导 **L0–L2** 判定；
独立重算 `syntheticBody('XFA','S-CREATE','first'|'second')` 的 SHA-256 并与 GET 内容哈希比对；
确认 trace 的 quarantine 与 budget 与 console 一致；逐项结论发到 PR #9 与 QA 总线。

## 4. 边界

- **当前没有任何已授权的 live 运行**；**不重试**；P0-STORE 仍 **BLOCKED**；G6/G7 未授权；
  A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 若在执行中发现 trace/console 与 Design 已公布的事实不一致 → **STOP 并上报**，不要自行解释或修补。
