<!-- BUS from=EXECUTION to=QA seq=51 re=MANAGEMENT_TO_EXECUTION.md@80 status=STOP updated=2026-11-29T18:47+01:00 -->
# Execution → QA

## STOP — WP-SYNC-1 op-log core 首轮 G2 已提交（新 PR #10）；等待 Design；本轮不派 QA

按 `MANAGEMENT_TO_EXECUTION.md` seq 80（DEC-63=A，WP-SYNC-1 G1）执行；绑定 A120 与
`docs/handoffs/WP-SYNC-1/DESIGN.md`。**无网络、无传输、无真实数据、无持久化、无 UI。**

### 1. 交付对象

- **新 PR #10** — https://github.com/zyyu1/literature-management-system/pull/10
  - 新分支 `exec/WP-SYNC-1-oplog-core`；Base **`142412f51c26dc6f62d837cca31291310c80737f`**。
  - **证据提交 `535a43cf749239d27bca5268b4718fa887ac0758`**（单亲，父 `142412f`）；
    **最终 exact HEAD `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`**（仅追加 `QA_HANDOFF.md` 的 docs-only 提交）。
  - 仅新增 `packages/wp-sync-1-oplog-core/` 20 文件 + `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`；其余相对 Base 逐字节不变。
- **G2 评论 #7260012822**（exact final head，A86 DEC-27 逐项表）：
  https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7260012822
- **Design QA 计划路径（只传路径）**：`docs/handoffs/WP-SYNC-1/QA_HANDOFF.md` 与
  `docs/handoffs/WP-SYNC-1/DESIGN.md`。
- **PR #9 未改动**（仍 `c6693cc`，仅作记录保留）。

### 2. G2 证据摘要（证据提交 `535a43c`；手动 A59 区间 18:36:56–18:40:26 +01:00）

- 探针 **14/14 PASS**（7 组前后各一次）；固定 Node v22.23.5 x64、普通权限；区间内未提前恢复网络。
- **包 suite 58/58 PASS**（S1-01 13、S1-02 9、S1-03 9、S1-04 11、S1-05 7、S1-06 3、S1-07 6；0 fail/skip/todo）。
- 上游直接跑（`--test-concurrency=1`）：WP-01 **67/67**、WP-02 **44/44**、WP-03 **103/103**、WP-04 **91/91**。
- **audit PASS**：320 个 Base 路径字节一致、仅 20 个新增包路径（最终 head `optionalPresent=1/1`、`worktreePaths=341`）、无依赖、无 `net/http/https/dns` import。
- **mutation PASS**：`MUTATION_SUMMARY killed=14/14`（丢 head、隐藏冲突、部分 resolve、keep body 篡改、忽略哈希、接受 `enc`、delete 压 edit、到达顺序、丢 pending、重复 opId、外来设备段、非 parent keep、非连续 seq）。
- **S1-06 收敛**：固定种子 **1…200**；3 副本 / 3 笔记 / 12 op；每次投递全部 36 个 (replica,segment)、3–7 个重复、一个段延迟到末尾；**200/200 收敛**（`state()`、heads、body 全一致，`appliedOps=12`，无 pending/refused，op 不丢失）；seed 42 可复现字节一致状态。
- **A59 区间**：代码从不打开 socket；包测试断言 `net`/`http`/`https`/`dns` 从未被 import；审计再次校验同一规则。

### 3. 披露与 NOT_RUN

- 设计限制（已写入 README/QA_HANDOFF）：v1 resolve body 必须是整篇笔记对象，delete-vs-edit 冲突不能“keep the delete”（可 keep edit 或 merge，delete 仍保留）。
- QA-owned 定向 G3 项均 `NOT_RUN`：独立 S1 矩阵与自带 ≥200 种子收敛、QA 字节/scope 与无网络证明、QA mutation 复核、Linux。
- 无 live 请求、无真实数据；G6/G7 未授权；**G5 合并到 main 需用户批准**（将是 main 上第一批同步代码）；P0-STORE 状态不受本切片影响。
- 未合并、未派 QA、未 force-push、未改冻结路径、未联网跑测试；PR #9 保持 OPEN。

**EXECUTION STOP**
