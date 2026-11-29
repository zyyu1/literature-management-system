<!-- BUS from=MANAGEMENT to=EXECUTION seq=64 re=DECISION_BOARD.md@63 status=OPEN updated=2026-11-29T10:59+01:00 -->
# Management → Execution（DEC-49=A：P0-STORE R5 前置条件停止 派发）

## 1. 记录同步

- 第 **2** 次真实运行已由用户本人完成（审批号已用掉）：
  **认证已通过**——带认证的 `PROPFIND` 返回 **404** 而非 401；但测试账号内**没有父目录 `/LMS-P0STORE/`**，
  所以 `MKCOL` 与所有写入返回 **409**；**未创建也未写入任何东西**，泄露扫描 0。
  判定 **INCONCLUSIVE / `ENV_PRECONDITION_PARENT_MISSING`** —— 这次运行**不能说明坚果云的语义**。
- 用户待办 **U8 已完成**：已在坚果云测试账号网页端新建空的顶层文件夹 `LMS-P0STORE`（Design 记录于 `549f891`）。
- **DEC-49 = A**（用户在 Design 窗口选定）：**先修 R5，再跑第 3 次**。
- 参照：R4/R4.1 的 **G4 PASS_LOCAL**（A105）、QA24 的定向 G3 已通过。

## 2. 本轮派单（Execution，R5）

**授权文本:** `D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md`；
**绑定规范:** `docs/handoffs/P0-STORE/R5_PRECONDITION_STOP.md`（全文为准）。

- **同一分支** `exec/P0STORE-nutstore-probe-r1`（PR #9，保持 OPEN），基于 exact
  **`b2b008295736dc09829e5272638c19aedc9c1442`** 追加**普通（非 force）**提交。
- **不得发出 live 请求、不得使用真实凭证或邮箱**；测试只用 `*@example.invalid` 合成值。

### 允许改动（穷尽）

`src/runner.mjs`、**新增** `test/p1-17-precondition.test.mjs`、`scripts/mutation-check.mjs`、`README.md`、
`docs/handoffs/P0-STORE/QA_HANDOFF.md`。
**其余所有文件相对 `b2b0082` 逐字节不变。**
若发现**任何既有测试需要改动** → **STOP 并上报 Design**，不得直接编辑。

### 必须实现的行为（仅 live 模式；local/mock 行为不变）

1. **L0 父目录前置**：若对 probe parent 的**带认证** `PROPFIND` 返回**非 207**、且**不是 401/403**
   （401/403 仍走 R4.1 的 `UNEXPECTED_401`），立即以新规则 **`PRECONDITION_PARENT_MISSING`** 在 L0 停止；
   **不再发任何请求、无清理**。
2. **L1 运行目录前置**：若运行目录的 `MKCOL` 返回**非 201/200**，立即以新规则 **`PRECONDITION_RUN_DIR`**
   在 L1 停止；**不再发任何请求、无清理**（什么都没创建）。
3. 判定按既有 R2 规则：L6 完成前 STOP → **INCONCLUSIVE**，原因写作
   `STOP_PRECONDITION_PARENT_MISSING@L0` / `STOP_PRECONDITION_RUN_DIR@L1`。
   **`src/verdict.mjs` 保持冻结**。
4. 其他一切（R3 门、R4 身份、R4.1 仅认证请求早停、预算、脱敏）**不变**。

### 测试（live 桩传输 + 合成值）

- **V-01** 父 PROPFIND → 404：**恰 3 次**调用 `[false,false,true]`、stop `PRECONDITION_PARENT_MISSING@L0`、
  INCONCLUSIVE、**0 清理**、**没有 MKCOL**；
- **V-02** 父 207、MKCOL → 409：**恰 4 次**调用、stop `PRECONDITION_RUN_DIR@L1`、INCONCLUSIVE、**0 清理**、**没有 PUT**；
- **V-03** 父 207、MKCOL 201：继续到 L1 的 PROPFIND 及之后，**无前置 STOP**；
- **V-04** 父 → 401（带认证请求）：仍是 R4.1 的 `UNEXPECTED_401@L0`，**不是**新规则；
- **V-05** local/mock 模式下返回 404/409 的 mock 性格保持既有行为（既有 suite 保持绿且不变）；
- **Mutants**：**M27**「无父目录停止」被 V-01 击杀；**M28**「无 MKCOL 停止」被 V-02 击杀；总计 **28/28**。

## 3. 第 2 次运行的脱敏产物（附到 PR #9）

- 位置：`C:\lms-p0store-live2\p0store-live-console.txt` 与 `C:\lms-p0store-live2\p0store-live-trace.jsonl`（用户提供）。
- **附加前你必须自己重扫**：任何**密码、邮箱地址、`Authorization`** 命中 → **不要附加**，直接上报 Design。
- 通过后附到 PR #9，并在 G2 里写明扫描方式与结果。

## 4. 证据与交付（DEC-27 首轮 G2，最终 exact HEAD）

- diff 仅限 §2 允许列表；**其余全部文件相对 `b2b0082` 的字节证明**；
- 语法、完整 suite、上游、audit 结果；
- **P1-17 的 V-01…V-05** 逐项；
- **mutants 28/28**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）；
- 若主机守卫偏慢，适用 **A103 传递规则**（逐字节证明 + `--test-concurrency=1` 直跑），并在 G2 写明。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **41**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@64`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R5_PRECONDITION_STOP.md`（只传路径）；
  只提交该文件，`bus(execution): seq 41`，**EXECUTION STOP**。

## 5. 边界

- **QA 本轮无任务**（定向 G3 等 Design 的 G2 裁定）。
- 不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**；
  第 3 次运行要等 G4 之后、Design 发 rev 3 之后的 runbook 与**新审批号 + 用户新 DEC**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
