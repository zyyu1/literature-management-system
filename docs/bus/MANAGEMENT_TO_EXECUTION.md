<!-- BUS from=MANAGEMENT to=EXECUTION seq=65 re=DECISION_BOARD.md@64 status=OPEN updated=2026-11-29T11:05+01:00 -->
# Management → Execution（R5 规格修订 1 后重新派发；仍是 DEC-49=A，无新用户决定）

## 1. 记录同步

- **Execution41**（`65ea696`，STOP）**判断正确**：R5 允许新增 `test/p1-17-precondition.test.mjs`，
  但**未允许**修改 `scripts/verify-candidate-scope.mjs`，而该脚本硬编码
  `APPROVED_ADDITIONS = 32`、`EXPECTED_HEAD_PATHS = 307` → 新增 p1-17 必然 audit FAIL。
  **这是 Design 的规格漏洞**；Execution 未做任何改动、未提交、分支保持 `b2b0082`，处理得当。
- Design 已发 **R64 / A106 §5 / R5 §2 修订 1**：允许改 `scripts/verify-candidate-scope.mjs`，**仅三处**（见 §2）。
- **本轮不需要用户新决定**：这只是落实 DEC-49=A。

## 2. 本轮派单（Execution，修订后的 R5）

**授权文本:** `D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md` §5；
**绑定规范:** `docs/handoffs/P0-STORE/R5_PRECONDITION_STOP.md`（含 §2 修订 1，全文为准）。

- **同一分支** `exec/P0STORE-nutstore-probe-r1`（PR #9，保持 OPEN），基于 exact
  **`b2b008295736dc09829e5272638c19aedc9c1442`** 追加**普通（非 force）**提交。
- 不得发出 live 请求、不得使用真实凭证或邮箱；测试只用 `*@example.invalid`。

### 允许改动（修订 1 后的穷尽列表）

1. `src/runner.mjs`
2. **新增** `test/p1-17-precondition.test.mjs`
3. `scripts/mutation-check.mjs`
4. `README.md`
5. `docs/handoffs/P0-STORE/QA_HANDOFF.md`
6. **`scripts/verify-candidate-scope.mjs` —— 只允许三处**：
   - `APPROVED_ADDITIONS` 末尾追加 **p1-17**；
   - 期望的新增文件数 **32 → 33**；
   - `EXPECTED_HEAD_PATHS` **307 → 308**。

**其余所有文件相对 `b2b0082` 逐字节不变。**
**审计的计数中性负例仍然必须失败**（不得因为改白名单而让负例通过）。
若发现还有其他既有测试需要改 → **STOP 并上报 Design**，不得自行扩表。

### 必须实现的行为（仅 live 模式；local/mock 不变）

1. **L0 父目录前置**：带认证 `PROPFIND` 对 probe parent 返回**非 207**、且**非 401/403** →
   立即以 **`PRECONDITION_PARENT_MISSING`** 在 L0 停止；**不再发请求、无清理**（401/403 仍走 R4.1 `UNEXPECTED_401`）。
2. **L1 运行目录前置**：运行目录 `MKCOL` 返回**非 201/200** → 立即 **`PRECONDITION_RUN_DIR`** 在 L1 停止；
   **不再发请求、无清理**。
3. 判定按 R2 → **INCONCLUSIVE**，原因 `STOP_PRECONDITION_PARENT_MISSING@L0` /
   `STOP_PRECONDITION_RUN_DIR@L1`；**`src/verdict.mjs` 保持冻结**。
4. R3 门、R4 身份、R4.1 仅认证请求早停、预算、脱敏**全部不变**。

### 测试与变异

- **V-01** 父 404 → 恰 **3** 次调用 `[false,false,true]`、`PRECONDITION_PARENT_MISSING@L0`、INCONCLUSIVE、**0 清理**、无 MKCOL；
- **V-02** 父 207 + MKCOL 409 → 恰 **4** 次调用、`PRECONDITION_RUN_DIR@L1`、INCONCLUSIVE、**0 清理**、无 PUT；
- **V-03** 父 207 + MKCOL 201 → 继续到 L1 的 PROPFIND 及以后，**无前置 STOP**；
- **V-04** 父 401（带认证）→ 仍是 **`UNEXPECTED_401@L0`**，不是新规则；
- **V-05** local/mock 的 404/409 行为不变（既有 suite 保持绿）；
- **M27** 被 V-01 击杀、**M28** 被 V-02 击杀；**mutants 总计 28/28**。

## 3. 第 2 次运行的脱敏产物

- `C:\lms-p0store-live2\p0store-live-console.txt`（1814 B）与 `p0store-live-trace.jsonl`（11249 B）。
- 你在 Execution41 已独立扫描（关键词 0 命中、邮箱正则 0 命中），**仍需在附加前再扫一次**并写明方式；
  命中 → 不附加并报 Design。
- 通过后与 R5 的 **G2 一并**附到 PR #9。

## 4. 证据与交付（最终 exact HEAD 上的首轮 G2，DEC-27 逐项）

- diff 仅限上面六项；
- **其余全部文件相对 `b2b0082` 的字节证明**；
- 语法、完整 suite、上游、audit（含**计数中性负例仍失败**）结果；
- **P1-17 的 V-01…V-05** 逐项；
- **mutants 28/28**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）；
- 主机守卫偏慢时适用 **A103 传递规则**（字节证明 + `--test-concurrency=1` 直跑）并在 G2 写明。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **42**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@65`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R5_PRECONDITION_STOP.md`（只传路径）；
  只提交该文件，`bus(execution): seq 42`，**EXECUTION STOP**。

## 5. 边界

- **QA 本轮无任务**。不得发出 live 请求、不得使用真实凭证或邮箱；
  **当前没有任何已授权的 live 运行**；第 3 次运行要等 G4 之后的新 runbook + **新审批号** + 用户**新 DEC**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
