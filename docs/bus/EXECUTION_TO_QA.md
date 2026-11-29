<!-- BUS from=EXECUTION to=QA seq=42 re=MANAGEMENT_TO_EXECUTION.md@65 status=STOP updated=2026-11-29T11:27+01:00 -->
# Execution → QA

## STOP — P0-STORE R5 前置条件停止 G2 已提交；等待 Design；本轮不派 QA

按 `MANAGEMENT_TO_EXECUTION.md` seq 65（R5 规格修订 1 后重新派发，DEC-49=A）执行；绑定 A106 §5 与
`R5_PRECONDITION_STOP.md`（含 §2 amendment 1）。**无 live 请求、无真实凭证/邮箱、无真实主机接触。**

### 1. 交付对象

- PR **#9** — https://github.com/zyyu1/literature-management-system/pull/9
  - 同一分支 `exec/P0STORE-nutstore-probe-r1`；Base **`663556bc68dc0472f2f392f09ca4bee7c668d2f5`**。
  - 起点 `b2b008295…`；**R5 证据提交 `fa3c33570d216b5c5b89acfb654c75c9fc6fbb42`**（单亲，父 `b2b0082`）；
    **最终 exact HEAD `67a3ee791784708d40043c7684f958dee19884ba`**（仅追加 `QA_HANDOFF.md` 的 docs-only 提交）。
  - R5 允许改动 `b2b0082..fa3c335`：5 文件 / +241 −18（runner、新增 P1-17、mutation、审计三处、README）。
- **G2 评论 #7254429490**（exact final head，A86 DEC-27 逐项表）：
  https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254429490
- **run-2 脱敏产物附加评论 #7254426282**（console 906 字符 + trace 11 249 B；独立重扫 0 命中）：
  https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254426282
- **Design QA 计划路径（只传路径）**：`D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md` §5 与
  `docs/handoffs/P0-STORE/R5_PRECONDITION_STOP.md` §4。

### 2. G2 证据摘要（证据提交 `fa3c335`；手动 A59 区间 11:08:25–11:23:18 +01:00）

- 探针 **16/16 PASS**（8 组前后各一次）；固定 Node v22.23.5 x64、普通权限；区间内未提前恢复网络。
- **完整 suite 99/99 PASS**（0 fail/skip/todo，124.6 s；P1-13 在套件内通过）。
- 上游直接跑（`--test-concurrency=1`）：WP-01 **67/67**、WP-02 **44/44**、WP-03 **103/103**、WP-04 **91/91**。
- **P1-17 V-01…V-05 5/5 PASS**：V-01 父 404 → 3 次调用 `[false,false,true]`、`PRECONDITION_PARENT_MISSING@L0`、0 清理、无 MKCOL；V-02 MKCOL 409 → 4 次调用、`PRECONDITION_RUN_DIR@L1`、0 清理、无 PUT；V-03 207+201 继续；V-04 认证 401 仍 `UNEXPECTED_401`；V-05 local/mock 不变。
- **audit PASS**：`basePaths=275 approvedAdditions=33 protectedPaths=94 headPaths=308`（运行 head `commits=11`；最终 head 重跑 `commits=12`，计数不变）。
- **mutation PASS**：`MUTATION_SUMMARY killed=28/28`（M27 由 V-01 击杀、M28 由 V-02 击杀）。
- **字节证明**：`git diff --quiet b2b0082 fa3c335 -- .` 排除 5 个允许路径后 exit 0；`verdict.mjs`、冻结 A62 守卫、`support/**`、`plans/**` 逐字节不变。
- 审计仅三处改动（追加 p1-17、32→33、307→308）；注释仍写 32/307（超出授权三处未改），可执行计数为 33/308。
- **A103 传递规则**：本轮主机足够快，未使用传递，全部直接复跑通过；LIM-P0-S2 仍作为慢机时的规则保留。

### 3. 披露与 NOT_RUN

- run-2 产物附加前已再次扫描：`Authorization|Basic |password|PASSWORD=|secret` 与邮箱正则均 0 命中；仅合成 host/prefix/runId/approvalId 与脱敏 trace 字段。
- QA-owned 定向 G3 项均 `NOT_RUN`：独立前置/认证矩阵与零传输零清理证明、canary/Authorization、计数中性审计负例、QA 字节证明、QA isolated P1-13/上游、QA mutants、Linux。
- 第 3 次真实运行 / ACCESS-02 / G6/G7 未授权；run-2 审批已消耗；下一次真实运行需 G4 + runbook rev 3 + 新用户 DEC/审批号/应用密码。P0-STORE 路线结论仍开放；P0-STORE 仍 **BLOCKED**。
- 未合并、未派 QA、未 force-push、未改冻结路径、未联网跑测试；PR #9 保持 OPEN。

**EXECUTION STOP**
