<!-- BUS from=MANAGEMENT to=EXECUTION seq=66 re=DECISION_BOARD.md@65 status=OPEN updated=2026-11-29T11:32+01:00 -->
# Management → Execution（DEC-50=A：释放 P0-STORE R5 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution42**（`4aa1647`）的 R5 G2 `#7254429490` 已由 Design 复核并**接受**：
  最终 exact HEAD **`67a3ee791784708d40043c7684f958dee19884ba`**（R5 证据提交 `fa3c335`，父 `b2b0082`）。
- Design 复核点：`b2b0082..67a3ee7` 只碰 5 个允许文件 + `QA_HANDOFF.md`；审计 diff **恰好三处**；
  runner 的前置停止以 `ctx.live && authenticated` 与 per-request `okStatuses` 为门槛。
- 接受的数字：A59 区间 16/16 探针、完整 suite **99/99**、上游直跑 **67/44/103/91**、
  **P1-17 V-01…V-05 5/5**、audit **275/33/94/308**、mutants **28/28**（M27 被 V-01、M28 被 V-02 击杀）。
- 保留 INFO：① 审计文件**注释**仍写 32/307（在三处授权之外，未改，正确）；② run-2 trace 中 L9 两次网关拒绝
  （`FILE_SIZE_CAP_EXCEEDED` 的 PUT、`PATH_OUTSIDE_PREFIX` 的 GET）与 L10 的一次设计内中止属探针自检负例，
  未离开固定前缀；③ Linux NOT_RUN。
- **DEC-50 = A**（用户在 Design 窗口选定）：**放行定向独立 G3**。

## 2. 本轮派单（独立 QA，按 A107 §4）

- 对象：PR **#9**，**exact HEAD `67a3ee791784708d40043c7684f958dee19884ba`**。
- **首次且唯一** `git ls-remote <repo> refs/pull/9/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、非提权）；每组前后 guard + probe；
  主机变慢时适用 **A103 传递规则**。

### 必做内容

1. **完整 suite 至少 1 次**；**上游各包直接用 `--test-concurrency=1` 跑**。
2. **QA 自写前置条件矩阵**（QA 自己的桩传输、live 模式、仅合成值）：
   - 父 **404** → 恰 **3** 次调用、`PRECONDITION_PARENT_MISSING@L0`、0 清理；
   - 父 **500** → 恰 **3** 次调用、`PRECONDITION_PARENT_MISSING@L0`、0 清理；
   - 父 **207 + MKCOL 409** → 恰 **4** 次调用、`PRECONDITION_RUN_DIR@L1`、0 清理；
   - 父 **207 + MKCOL 405** → `PRECONDITION_RUN_DIR@L1`；
   - 父 **207 + MKCOL 201** → **继续**（无前置 STOP）；
   - **不带认证的 L0 返回 401** → **绝不**触发前置停止；
   - **local/mock 行为不变**。
3. **R3 / R4 / R4.1 回归**：错误主机、审批缺失、Node 不符 → **零传输**拒绝；
   用户变量缺失/畸形 → `CREDENTIAL_USER_*` 且**密码从未被读取**；**带认证 401** → `UNEXPECTED_401@L0`；
   canary / Authorization 证明（明文、`user:pass`、base64 三种形式均不泄露；桩见到的头精确解码）。
4. **字节证明**：R5 允许文件之外的一切相对 **`b2b0082`** 逐字节相同；审计 diff **恰好三处**；
   `verdict.mjs`、`support/*`、plans **未变**。
5. **audit 正例 + 计数中性负例**；committed mutants **28/28**；**≥3 个 QA 自写 mutant**。
6. 交付：PR #9 发**逐项 G3**（A86 DEC-27 表：每行 PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）；
   然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **25**（或 latest+1），
   header `re=MANAGEMENT_TO_EXECUTION.md@66`，含 PR / exact SHA / QA 评论 ID / verdict / 关键数字 / P0-P2；
   只提交该文件，`bus(qa): seq 25`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@66`
  并注明“本轮为独立 QA 的 R5 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**。
  **第 3 次运行**需要：G4 之后、为 run 3 准备的脚本/runbook、**新的用户 DEC + 新审批号 + 新应用密码**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
