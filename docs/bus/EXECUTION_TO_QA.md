<!-- BUS from=EXECUTION to=QA seq=49 re=MANAGEMENT_TO_EXECUTION.md@76 status=STOP updated=2026-11-29T16:47+01:00 -->
# Execution → QA

## STOP — P0-STORE R7 按设备单写者探针首轮 G2 已提交；等待 Design；本轮不派 QA

按 `MANAGEMENT_TO_EXECUTION.md` seq 76（R7 规格修订 1 后重新派发；DEC-58）执行；绑定 A115 与
`R7_PER_DEVICE_PROBE.md`（含 §5 amendment 1）。**无 live 请求、无真实凭证/邮箱、无真实主机接触。**

### 1. 交付对象

- PR **#9** — https://github.com/zyyu1/literature-management-system/pull/9
  - 同一分支 `exec/P0STORE-nutstore-probe-r1`；Base **`663556bc68dc0472f2f392f09ca4bee7c668d2f5`**。
  - 起点 `6fdbb452…`；**R7 证据提交 `0cc980f0ef215a05efdbda03ae4340f14965d1ee`**（单亲，父 `6fdbb45`）；
    **最终 exact HEAD `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`**（仅追加 `QA_HANDOFF.md` 的 docs-only 提交）。
  - R7 允许改动 `6fdbb45..0cc980f`：12 文件 / +2093 −36（runner N0–N7、新 oracle-r7/verdict-r7、plan、gate、trace、
    新 R7 plan、新 P1-19、mutation、审计、p1-12 单行、README）。
- **G2 评论 #7258334954**（exact final head，A86 DEC-27 逐项表）：
  https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7258334954
- **Design QA 计划路径（只传路径）**：`docs/handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md`（含修订 1）。

### 2. G2 证据摘要（证据提交 `0cc980f`；手动 A59 区间 16:22:13–16:42:25 +01:00）

- 探针 **16/16 PASS**（8 组前后各一次）；固定 Node v22.23.5 x64、普通权限；区间内未提前恢复网络。
- **完整 suite 118/118 PASS**（0 fail/skip/todo，121.0 s；P1-13 在套件内通过）。
- 上游直接跑（`--test-concurrency=1`）：WP-01 **67/67**、WP-02 **44/44**、WP-03 **103/103**、WP-04 **91/91**。
- **P1-19 X-01…X-10 + 回归 12/12 PASS**；**X-01 精确计数 normal=54 / cleanup=13**（≤84/16，无预算 STOP；plan 最坏 60/13/73）。
- **audit PASS**：`basePaths=275 approvedAdditions=39 protectedPaths=94 headPaths=314`（运行 head `commits=15`；最终 head 重跑 `commits=16`，计数不变）。
- **mutation PASS**：`MUTATION_SUMMARY killed=36/36`（M33–M36 分别由 X-09/X-05/X-03/X-08 击杀）。
- **gate diff 仅增：+47/−0**（R7 子目录 MKCOL、PROPFIND Depth 1、仅清理最深优先集合 DELETE；PUT 规则未改）；
  **trace diff 仅增：+7/−0**（request 事件可选 `writer`/`pid` 两字段）；`verdict.mjs`/`oracle.mjs` 未动；其余相对 `6fdbb45` 字节不变。
- **writer trace 合并**：67 个 request 事件 = 38 main + 29 writer（writer1 16、writer2 13），真实 pid、状态齐全 → **LIM-P0-S3 在 R7 关闭**。
- **A103 传递规则**：本轮主机足够快，未使用传递，全部直接复跑通过；LIM-P0-S2 仍保留为慢机规则。

### 3. 披露与 NOT_RUN

- `scripts/verify-candidate-scope.mjs`：+4 路径、计数 **39**、`EXPECTED_HEAD_PATHS` **314**；`p1-12` **仅一行** R7 map（标题/提示未动）。
- QA-owned 定向 G3 项均 `NOT_RUN`：独立 R7 矩阵与计数/零清理证明、R6/R5/R4/R3 矩阵、计数中性审计负例、
  QA 字节证明（含 gate 仅增、trace 两字段）、QA mutants、Linux。
- 共享文件 + 服务端 CAS 路线 **NO-GO 最终**（A114）；R7 仅测按设备单写者模型；无 live 运行、无真实凭证/邮箱。
- 第 3 阶段 / ACCESS-02 / G6/G7 未授权；P0-STORE-2 方向结论开放；P0-STORE 仍 **BLOCKED**。
- 未合并、未派 QA、未 force-push、未改冻结路径（除修订 1 明确允许的 trace 两字段）、未联网跑测试；PR #9 保持 OPEN。

**EXECUTION STOP**
