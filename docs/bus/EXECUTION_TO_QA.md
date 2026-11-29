<!-- BUS from=EXECUTION to=QA seq=52 re=MANAGEMENT_TO_EXECUTION.md@85 status=STOP updated=2026-11-29T22:38+01:00 -->
# Execution → QA

## STOP — WP-SYNC-2 同步周期首轮 G2 已提交（新 PR #11）；等待 Design；本轮不派 QA

按 `MANAGEMENT_TO_EXECUTION.md` seq 85（DEC-68=A，WP-SYNC-2 G1）执行；绑定 A125 与
`docs/handoffs/WP-SYNC-2/DESIGN.md`。**无网络、无真实坚果云、无真实数据/凭证、无 UI、无真实磁盘持久化。**

### 1. 交付对象

- **新 PR #11** — https://github.com/zyyu1/literature-management-system/pull/11
  - 新分支 `exec/WP-SYNC-2-sync-cycle`；Base **`513168de7cdad096a9d3ab6645caa2b14747e1f9`**（Board88）。
  - **证据提交 `5c4c1e13fbe98c724d04cd54f7bfd2a426f2ef1f`**（Base → `2997eff` 初始 → `5c4c1e1` 修复）；
    **最终 exact HEAD `584a3858e4b71fa42788c277f578ad294699d4ed`**（仅追加 `QA_HANDOFF.md` 的 docs-only 提交）。
  - 新包 17 文件 + 2 个授权的 WP-SYNC-1 **加性**替换（`replica.mjs` +45/0 删除行；`s1-07` +33 测试）。
- **G2 评论 #7263003291**（exact final head，A86 DEC-27 逐项表）：
  https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263003291
- **Design QA 计划路径（只传路径）**：`docs/handoffs/WP-SYNC-2/QA_HANDOFF.md` 与
  `docs/handoffs/WP-SYNC-2/DESIGN.md`。
- **PR #9 未改动**（仍 `c6693cc`，仅作记录）。

### 2. G2 证据摘要（证据提交 `5c4c1e1`；有效 A59 区间 22:26:01–22:30:18 +01:00）

- 探针 **18/18 PASS**（9 组前后各一次）；固定 Node v22.23.5 x64、普通权限。
- **WP-SYNC-2 suite 56/56 PASS**；**WP-SYNC-1 60/60 PASS**（58 原有 + 2 restore 测试；其 14/14 mutants 仍全杀）。
- 上游直接跑（`--test-concurrency=1`）：WP-01 **67/67**、WP-02 **44/44**、WP-03 **103/103**、WP-04 **91/91**。
- **audit PASS**：349 个 Base 路径字节一致、17 新增、2 授权替换、无依赖、`src/` 无 `net/http/https/dns` import；
  **计数中性负例 4/4 PASS**（各自专用原因码，无计数原因）。
- **mutation PASS**：`MUTATION_SUMMARY killed=15/15`。
- **S2-06**：固定种子 **1…200**、3 设备、随机编辑/冲突/任意设备 resolve/delete-vs-edit/触发/全部 §3 故障；
  静默后所有 `state()` 一致、每 op 都在、冲突保留、写审计显示各设备只写自己子树；200/200 通过。
- 透明披露：更早一次区间（21:15:22–21:19:40Z）因 WP-04 嵌套 `Q4-12`（WP-03 child）已知冻结守卫偶发（90/91）**作废、不计入 PASS**；有效区间为上述 21:26–21:30Z。
- 安全：transport 无 `delete`、引擎拒绝带 delete 的 transport、活动窗口 **零 DELETE**、凭证不出现在 store/logs/errors/request records/远端文件、所有路径在 `/LMS/<vaultId>/` 下。

### 3. 披露与 NOT_RUN

- WP-SYNC-1 的唯一改动是授权的加性 `restoreLocal`（既有行零改动）；WP-SYNC-1 保持 58+2/58+2、mutants 14/14。
- QA-owned 定向 G3 项均 `NOT_RUN`：独立 S2 矩阵与自带 ≥200 种子收敛、QA 字节/scope 与计数中性负例、QA mutation 复核、Linux。
- 无 live 请求、无真实数据；G6/G7 未授权；**G5 合并到 main 需用户批准**；P0-STORE 状态不受本切片影响。
- 未合并、未派 QA、未 force-push、未联网跑测试；PR #9 保持 OPEN。

**EXECUTION STOP**
