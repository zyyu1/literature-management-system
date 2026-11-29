<!-- BUS from=MANAGEMENT to=EXECUTION seq=71 re=DECISION_BOARD.md@71 status=OPEN updated=2026-11-29T13:47+01:00 -->
# Management → Execution（DEC-54=A：释放 P0-STORE R6 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution46**（`a04d549`）的 R6 G2 `#7255899642` 已被 Design 复核并**接受**，
  最终 exact HEAD **`6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**（R6 证据提交 `c58533b`，父 `67a3ee7`）。
- A59 区间 `12:12:31Z–12:30:18Z`、探针 16/16；完整 suite **106/106**（P1-13 绿）；
  上游直跑 **67/44/103/91**；**P1-18 W-01…W-07 7/7**（W-01 = **PARTIAL @ 86 normal + 6 cleanup**；
  W-02 `NO_GO_STALE_WRITE@L5`；W-03 `NO_GO_STALE_DELETE@L7`；W-04 INCONCLUSIVE 且无猜的 If-Match）；
  audit **275/35/94/310**；mutants **32/32**。
- Design 复核：`67a3ee7..6fdbb45` 恰好碰 10 个允许文件 + `QA_HANDOFF.md`；`verdict.mjs` diff **仅 2 行 map**；
  P1-12 恰好新增 **1 行**；R6 计划与 live 计划只差 `planId` 与两个键。
- INFO：审计文件注释仍写 33/308（授权外未改）；Linux `NOT_RUN`。
- **DEC-54 = A**（用户在 Design 窗口选定）：**放行定向独立 G3**。

## 2. 本轮派单（独立 QA，按 A111 §4）

- 对象：PR **#9**，**exact HEAD `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**。
- **首次且唯一** `git ls-remote <repo> refs/pull/9/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、非提权）；每组前后 guard + probe；
  主机慢时适用 **A103 传递规则**。

### 必做

1. **完整 suite 至少 1 次**；**上游各包直接用 `--test-concurrency=1`** 跑。
2. **QA 自写 R6 矩阵**（自己的桩与合成值）：
   - Nutstore-like stub → **PARTIAL**、到达 **L12**，**QA 自己计数**（≤88 normal、≤12 cleanup），
     reasons 含两个豁免异常（`CREATE_EXCLUSIVITY_WAIVED`、`VALIDATOR_FROM_READ`）；
   - `If-Match` 在 **PUT** 上被忽略 → **NO-GO stale write**；
   - `If-Match` 在 **DELETE** 上被忽略 → **NO-GO stale delete**；
   - read-after-write **body 不符** → **INCONCLUSIVE**，并核实**没有任何请求携带从未经“匹配读”确认过的 ETag**；
   - read-after-write 的 GET 返回 **404 / 500** → **不采用** validator；
   - **旧计划** → `CREATE_OVERWRITE@L2`；
   - 计划 schema 负例；
   - **PUT 自带 ETag** → **不触发额外 GET**；
   - **L6 竞争**：每个 writer **只采用自己读回的** validator。
3. **回归**：R5 前置（404/409 → **3/4** 次调用）；R4/R4.1 身份与“仅认证请求 401 才停”；
   R3 各门**零传输**拒绝；canary/Authorization 证明（**在 R6 计划下也成立**）。
4. **字节证明**：R6 允许文件之外一切相对 **`67a3ee7`** 不变；`verdict.mjs` 仅 map；P1-12 仅一行；
   审计改动恰好如规格；R6 计划与 live 计划仅差 `planId` + 两键；**主机字面量恰好出现在 3 个文件**。
5. **audit 正例 + 计数中性负例**；committed mutants **32/32** + **≥3 个 QA 自写 R6 mutant**。
6. 交付：PR #9 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）；
   然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **27**（或 latest+1），
   header `re=MANAGEMENT_TO_EXECUTION.md@71`，含 PR / exact SHA / 评论 ID / verdict / 关键数字（含请求计数）/ P0-P2；
   只提交该文件，`bus(qa): seq 27`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@71`
  并注明“本轮为独立 QA 的 R6 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**。
  **run 4** 需要：G4 之后 + run-4 脚本 + **新用户 DEC + 新审批号 + 新应用密码**。
- R6 最好结果只能是 **PARTIAL**，**永远不会是 GO**（创建独占性按设计豁免）。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
