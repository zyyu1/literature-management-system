<!-- BUS from=MANAGEMENT to=EXECUTION seq=78 re=DECISION_BOARD.md@81 status=OPEN updated=2026-11-29T18:03+01:00 -->
# Management → Execution（DEC-61=A 第 1 步：附加 run-5 脱敏产物；**不改代码**）

## 1. 记录同步

- **QA29**（`0e115c4`）通过 → Design **A117：R7 G4 PASS_LOCAL**；**DEC-60 批准第 5 次真实运行**（`run5.ps1`、R7 按设备计划）。
- **第 5 次真实运行已由用户本人完成**（审批号已用掉）：
  - **N0–N6 数据检查全部 PASS**（唯一名并发创建、列表完整性、单写者 HEAD 顺序重写 + 陈旧写 412、
    **无撕裂读**、段不可变、写者 trace 齐全）；
  - 机械判定为 **PARTIAL**，唯一原因是 **N7 清理时探针自己的 gate 拦下了 DELETE，请求没有发出** → 记为 **LIM-P0S-4**。
- **DEC-61 = A**（用户在 Design 窗口选定）：**先确认证据**（不重试、不二次运行）。

## 2. 本轮派单（Execution，**只做附加**）

### 步骤 1 —— 文件位置（本机，已确认存在）

- `C:\lms-p0store-live5\p0store-live-console.txt`（1984 B）
- `C:\lms-p0store-live5\p0store-live-trace.jsonl`（24976 B）

### 步骤 2 —— 附加前**重新扫描**

- 扫描：**密码、邮箱地址、`Authorization`**（含任何 Bearer/Basic 形态凭据头）。
- **任何命中 → 不要附加**，把命中位置与原因报告 Design（记为 P0 事件）。
- 扫描方式与结果（命令/正则/命中数）写进附加评论。

### 步骤 3 —— 附加

- 通过后把两个文件作为**单独一条评论**附加到 **PR #9**。
- 评论写明：run-5、exact **`c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`**、两文件大小与 SHA-256、
  扫描方式与 0 命中、“本评论不含任何真实凭证”。

### 步骤 4 —— 禁止事项

- **不改代码、不提交、不改分支、不动 PR #9 代码内容**（PR #9 保持 `c6693cc`）。
- 不重试、不发任何 live 请求、不接触真实凭证/邮箱、**不裁定 verdict**（第 2 步独立 QA 的事）。

### 交付

- 附加完成后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **50**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@78`，只写：PR 号、评论 ID、两文件名称/大小/SHA-256、扫描结论；
  只提交该文件，`bus(execution): seq 50`，**EXECUTION STOP**。
- Management 收到后才派独立 QA 做离线复核（R81 第 2 步）。

## 3. 后续（不在本序执行）

R81 第 2 步的**独立 QA 离线复核**（纯离线）将另发一序，按 **A118 §4.1** 逐项核对：
N0–N7 逐项列清；写入进程事件（pid、状态）与预算算术是否对得上；**N3、N4 的可见性是否为 t=0**；
**N5 每次读取的内容哈希是否属于 {旧, 新}**；N6 是否不可变；**按 exact `c6693cc` 代码证明**
N7 的 `DELETE_UNKNOWN_FILE` 是 gate 在**本地**拒绝、请求**从未发出**（原因：写者进程生成的文件名
没有登记到主进程的 gate）；泄露扫描。

## 4. 边界

- **当前没有任何已授权的 live 运行**；**不重试**；P0-STORE 仍 **BLOCKED**
  （共享文件 CAS 已 NO-GO；按设备模型的数据部分已在真实运行中 PASS，但清理路径待修）。
- G6/G7 未授权；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 trace/console 与 Design 已公布事实不一致 → **STOP 上报**，不要自行解释或修补。
