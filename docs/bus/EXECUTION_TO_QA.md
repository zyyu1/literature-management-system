<!-- BUS from=EXECUTION to=QA seq=46 re=MANAGEMENT_TO_EXECUTION.md@70 status=STOP updated=2026-11-29T13:35+01:00 -->
# Execution → QA

## STOP — P0-STORE R6 更新 CAS 补测首轮 G2 已提交；等待 Design；本轮不派 QA

按 `MANAGEMENT_TO_EXECUTION.md` seq 70（R6 规格修订 1 后重新派发；DEC-53=A）执行；绑定 A110 与
`R6_UPDATE_CAS_PROBE.md`（含 §2 amendment 1）。**无 live 请求、无真实凭证/邮箱、无真实主机接触。**

### 1. 交付对象

- PR **#9** — https://github.com/zyyu1/literature-management-system/pull/9
  - 同一分支 `exec/P0STORE-nutstore-probe-r1`；Base **`663556bc68dc0472f2f392f09ca4bee7c668d2f5`**。
  - 起点 `67a3ee791…`；**R6 证据提交 `c58533b8fff2faf3bdfad523f64a9a4ba1c256e2`**（单亲，父 `67a3ee7`）；
    **最终 exact HEAD `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**（仅追加 `QA_HANDOFF.md` 的 docs-only 提交）。
  - R6 允许改动 `67a3ee7..c58533b`：10 文件 / +724 −14（runner、oracle、plan、verdict 仅 map 两行、
    新 R6 plan、新 P1-18、mutation、审计、README、P1-12 单行 map）。
- **G2 评论 #7255899642**（exact final head，A86 DEC-27 逐项表）：
  https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7255899642
- **Design QA 计划路径（只传路径）**：`docs/handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md`。

### 2. G2 证据摘要（证据提交 `c58533b`；手动 A59 区间 13:12:31–13:30:18 +01:00）

- 探针 **16/16 PASS**（8 组前后各一次）；固定 Node v22.23.5 x64、普通权限；区间内未提前恢复网络。
- **完整 suite 106/106 PASS**（0 fail/skip/todo，124.7 s；P1-13 在套件内通过）。
- 上游直接跑（`--test-concurrency=1`）：WP-01 **67/67**、WP-02 **44/44**、WP-03 **103/103**、WP-04 **91/91**。
- **P1-18 W-01…W-07 7/7 PASS**：
  - W-01 **PARTIAL**、到达 L12、含 `CREATE_EXCLUSIVITY_WAIVED@L2` 与 `VALIDATOR_FROM_READ`；**normal=86 / cleanup=6**（≤88/12）。
  - W-02 `NO_GO_STALE_WRITE_ACCEPTED@L5`；W-03 `NO_GO_STALE_DELETE_ACCEPTED@L7`；W-04 INCONCLUSIVE 且不发猜的 If-Match；
    W-05 旧计划仍 `CREATE_OVERWRITE@L2`；W-06 非法组合 `PLAN_REJECTED`；W-07 有 PUT ETag 时不触发 read-after-write。
- **audit PASS**：`basePaths=275 approvedAdditions=35 protectedPaths=94 headPaths=310`（运行 head `commits=13`；最终 head 重跑 `commits=14`，计数不变）。
- **mutation PASS**：`MUTATION_SUMMARY killed=32/32`（M29–M32 分别由 W-05/W-04/W-01/W-01 击杀）。
- **verdict.mjs diff 仅两行 map**；R6 plan 相对 live plan 仅 planId + 两键；其余文件相对 `67a3ee7` 字节不变；
  P1-12 仅追加一行 map 条目（标题/提示未动）。
- **A103 传递规则**：本轮主机足够快，未使用传递，全部直接复跑通过；LIM-P0-S2 仍作为慢机时的规则保留。

### 3. 披露与 NOT_RUN

- 审计脚本注释仍写 33/308（可执行计数为 35/310；注释超出授权三处未改），已披露。
- QA-owned 定向 G3 项均 `NOT_RUN`：独立 R6 矩阵与计数/零清理证明、前置/认证矩阵、计数中性审计负例、
  QA 字节证明（含 verdict map-only）、QA mutants、Linux。
- R6 最好结果只能是 **PARTIAL**（创建独占性按设计豁免），**永远不可能是 GO**；无 live 运行、无真实凭证。
- 第 3 阶段 / ACCESS-02 / G6/G7 未授权；P0-STORE route 判定 **NO-GO**（run 3 确认）；P0-STORE 仍 **BLOCKED**。
- 未合并、未派 QA、未 force-push、未改冻结路径、未联网跑测试；PR #9 保持 OPEN。

**EXECUTION STOP**
