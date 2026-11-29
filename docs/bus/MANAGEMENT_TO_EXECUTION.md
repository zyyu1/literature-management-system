<!-- BUS from=MANAGEMENT to=EXECUTION seq=86 re=DECISION_BOARD.md@89 status=OPEN updated=2026-11-29T22:48+01:00 -->
# Management → Execution（DEC-69=A：释放 WP-SYNC-2 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution52**（`8d82fb2`）的 WP-SYNC-2 G2 `#7263003291` 已被 Design 复核并**接受**：
  **PR #11** 的 exact HEAD **`584a3858e4b71fa42788c277f578ad294699d4ed`**
  （证据提交 `5c4c1e1`；`5c4c1e1..584a385` 只有 `QA_HANDOFF.md`；Base `513168d`）。
- 已接受数字：A59 区间 22:26:01–22:30:18、探针 18/18、Node v22.23.5 x64、非提权
  （更早一次区间因已知 Q4-12 嵌套守卫偶发被作废且未计入，已披露）；
  **WP-SYNC-2 56/56**、**WP-SYNC-1 60/60**（58 + 2 个 restore 测试，mutants 14/14）；
  上游 `--test-concurrency=1` **67/44/103/91**；audit PASS（**349** base 路径、**17** 新增、**2** 处授权替换）；
  计数中性负例 4/4；mutants **15/15**；**S2-06 种子 1–200、3 设备、含全部 §3 故障与崩溃、200/200 收敛**。
- **Design 独立复跑（云端 Linux）**：WP-SYNC-2 56/56、WP-SYNC-1 60/60；audit `CANDIDATE_SCOPE_OK`；
  负例 `NEGATIVE_SELF_CHECKS_OK checks=4`；mutants 15/15；`513168d..584a385` = 17 个新包路径 + `QA_HANDOFF`
  + WP-SYNC-1 的 `replica.mjs` 与 `s1-07` 测试，**WP-SYNC-1 零删除行**，`restoreLocal` 是规格允许的**唯一追加方法**；
  `src/` 内**无 `net`/`http`/`https`/`dns` import**。
- 限制保持不变：**仅合成 mock**（真实坚果云只在 runs 1–5 探过，不属本切片）；**LIM-P0S-4/5**、**LIM-SYNC1-1** 不变。
- **DEC-69 = A**：放行定向 G3。

## 2. 本轮派单（独立 QA，按 A126 §4）

- 对象：**PR #11**，**exact HEAD `584a3858e4b71fa42788c277f578ad294699d4ed`**；
  **首次且唯一** `git ls-remote <repo> refs/pull/11/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- 在**本地同名分支 `exec/WP-SYNC-2-sync-cycle`** 上运行（A122 §2 的隔离方式）；
  A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、非提权）。

### 必做

1. **包 suite**：**WP-SYNC-2 56/56**、**WP-SYNC-1 60/60**；上游 **WP-01..04 带 `--test-concurrency=1`**
   （若 Q4-12 守卫失败，按 **A103 传递规则**并附**字节证明**）。
2. **QA 自己的收敛测试**：**≥200 个新种子（不得复用 1–200）**、**3 设备**、**故障与崩溃全开**；
   报告种子列表与任何失败种子。
3. **QA 语义矩阵**（覆盖规格 §2 与 §4）：mock 画像各条规则；bootstrap 幂等与 409 恢复；
   GET 回验与换名重试；HEAD `If-Match`/412；pull **遇缺即停且无部分状态**；
   **ETag/`seen` 仅在摄入成功后更新**；每个崩溃点；单飞/合并/退避/`stop()`；401 停摆；
   **凭证从不出现**；**只写自己子树**；**零 DELETE**。
4. **字节/范围证明** + **audit（含计数中性负例）**；**无网络 import 扫描**。
5. **mutants 15/15** + **≥3 个 QA 自写 mutant**。

### 交付

- **PR #11** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **34**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@86`，含 PR #11、exact SHA、评论 ID、verdict、
  关键数字（含种子与失败种子）、P0-P2；只提交该文件，`bus(qa): seq 34`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@86`
  并注明“本轮为独立 QA 的 WP-SYNC-2 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5 合并需用户批准**。
- 不联网、不用真实数据或凭证、不跑 live；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN。
