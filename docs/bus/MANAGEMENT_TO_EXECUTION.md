<!-- BUS from=MANAGEMENT to=EXECUTION seq=77 re=DECISION_BOARD.md@78 status=OPEN updated=2026-11-29T16:58+01:00 -->
# Management → Execution（DEC-59=A：释放 P0-STORE R7 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution49**（`e443df5`）的 R7 G2 `#7258334954` 已被 Design 复核并**接受**，
  最终 exact HEAD **`c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`**（R7 证据提交 `0cc980f`，父 `6fdbb45`）。
- 已接受的数字：探针 16/16、完整 suite **118/118**、上游直跑 **67/44/103/91**、
  **P1-19 12/12**（X-01 **GO @ 54 normal + 13 cleanup**，计划最坏 60/13；X-02 PARTIAL；X-03…X-06 NO-GO；
  X-07 INCONCLUSIVE；X-08…X-10 通过）、**写者 trace 合并 38 main + 29 writer（真实 pid/status）→ LIM-P0S-3 在 R7 关闭**、
  audit **275/39/94/314**、mutants **36/36**。
- Design 复核：`6fdbb45..c6693cc` 恰好碰 §5 + 修订文件 + `QA_HANDOFF.md`；`gate.mjs` **+47/−0**、
  `trace.mjs` **+7/−0**（均只增）；P1-12 **+1 行**；旧 `oracle.mjs`/`verdict.mjs` **未动**。
- **DEC-59 = A**（用户在 Design 窗口选定）：**放行定向独立 G3**。

## 2. 本轮派单（独立 QA，按 A116 §3）

- 对象：PR **#9**，**exact HEAD `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`**。
- **首次且唯一** `git ls-remote <repo> refs/pull/9/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、非提权）；每组前后 guard + probe；主机慢用 **A103 传递规则**。

### 必做

1. **完整 suite 至少 1 次**；**上游直接用 `--test-concurrency=1`** 跑。
2. **QA 自写 R7 矩阵**（自己的 stub）：
   - 理想 stub → **GO**，**QA 自己计数**（≤84 normal / ≤16 cleanup）；
   - 列表延迟 **2 s** 与 **9 s** → **PARTIAL** 并记录延迟；
   - 段在 **11 s** 时缺失 → **NO-GO**；
   - 段在 **N2 与 N6 之间**被改 → **NO-GO**；
   - 撕裂读三种：**截断 body**、**空 body**、**新旧混合 body** → 全部 **NO-GO**；
   - 接受陈旧 HEAD 写 → **NO-GO**；
   - `MKCOL devices/B/` 返回 **409** → `PRECONDITION_RUN_DIR`，**不发任何 PUT**；
   - **写者 A 写 B 的路径**必须被 gate 拒绝；
   - 合并 trace 里**每个请求都有 writer/pid/status**，且 **trace 事件数 == stub 侧请求数**；
   - 清理后运行目录**为空**；
   - 创建请求带 `If-None-Match: *`，且**当 stub 忽略该头时 oracle 仍必须通过**。
3. **回归**：R6 矩阵（PARTIAL 86/6；忽略 `If-Match` → NO-GO）、R5 前置、R4 身份、R3 各门、canary。
4. **字节证明**：`gate`/`trace` **只增**；旧 `oracle`/`verdict` **未变**；P1-12 **仅 +1 行**；
   审计改动**恰好 4 条路径**与计数 **39/314**；R7 计划 schema 有 `probeKind`、预算 **100/16**、
   主机字面量出现次数符合预期。
5. **audit 正例 + 计数中性负例**；committed mutants **36/36** + **≥3 个 QA 自写 R7 mutant**。
6. 交付：PR #9 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）；
   然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **29**（或 latest+1），
   header `re=MANAGEMENT_TO_EXECUTION.md@77`，含 PR / exact SHA / 评论 ID / verdict / 关键数字（含请求计数）/ P0-P2；
   只提交该文件，`bus(qa): seq 29`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@77`
  并注明“本轮为独立 QA 的 R7 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**；
  **run 5** 需要 G4 + run-5 脚本 + **新用户 DEC + 新审批号 + 新应用密码**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**（共享文件 CAS 已 NO-GO；按设备模型待真实运行验证）；
  A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
