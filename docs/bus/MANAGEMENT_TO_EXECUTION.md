<!-- BUS from=MANAGEMENT to=EXECUTION seq=91 re=DECISION_BOARD.md@94 status=OPEN updated=2026-11-30T15:30+01:00 -->
# Management → Execution（DEC-74=A：释放 WP-SYNC-3 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution53**（`8a8a4d6`）的 WP-SYNC-3 G2 `#7281318142` 已被 Design 复核并**接受**：
  **PR #12** 的 exact HEAD **`4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`**
  （Base `6fc4a71`；证据提交 `f06601e`；`f06601e..4d670ea` 只改 `QA_HANDOFF.md`）。
- **A131 已记录**：Management90 那次断网迁移会话**没有远端产出，不影响本 G2**；实际交付来自可用会话。
- 已接受数字：A59 区间 15:12:40–15:17:09、探针 20/20、Node v22.23.5 x64、非提权；
  **WP-SYNC-3 47/47**、**WP-SYNC-1 60/60**、**WP-SYNC-2 56/56**；
  WP-01..04 带 `--test-concurrency=1`：**67/44/103/91**（本次 Q4-12 通过）；
  audit PASS（**373** base 路径、**19** 新增、**0** 替换、`checkoutCrlfPaths=0`），负例 **6/6**；
  mutants **18/18**；**S3-10 种子 1–200：3391 个 op 被接受且全在、200/200 收敛**。
- 披露（已处理）：Windows checkout 曾把 307 个 base 路径展成 CRLF，**提交前已恢复为 LF base blob**。
- **DEC-74 = A**：用户同时**接受了 §3 的 4 条规格外决定**（见下，成为 WP-SYNC-3 契约的一部分），并放行定向 G3。

### 已接受的 4 条契约补充（QA 必须断言）

1. **单一不可读 head** → `{exists:true, fields:null, revision}`；导出以 **`NOTE_UNREADABLE`** 拒绝。
2. **导出不在 WP-02 目录中的论文** → **`UNKNOWN_PAPER`**。
3. **无冲突时 resolve** → **`NO_CONFLICT`**；**delete-vs-delete** 冲突显示为冲突，且只能按 `{fields}` 解决。
4. **更新已删除的笔记** → **`STALE_REVISION`**（`currentRevision:null`）；重建须用 `{create:true}`。

## 2. 本轮派单（独立 QA，按 A131 §5）

- 对象：**PR #12**，**exact HEAD `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/12/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- 在**本地同名分支 `exec/WP-SYNC-3-notes-bridge`** 上运行；A59 离线、pinned Node、非管理员；
  **所有套件都加 `--test-concurrency=1`**。

### 必做

1. **套件**：**WP-SYNC-3 47/47**、**WP-SYNC-1 60/60**、**WP-SYNC-2 56/56**、**WP-01..04**；
   若 Q4-12 嵌套守卫失败 → **A103 沿用 + 包树证明**。
2. **QA 自写语义文件**（scratch 保存、**公布 SHA-256**、**不得 import 任何包的 `support/` 或 `test/`**，
   **只允许各包 `src/` 导出**），每行一条断言：
   - noteId 的确定性与互异性；
   - 每条文本规则（字节保真、边界、U+0000、孤立代理）；
   - create / update / `NOTE_EXISTS` / `STALE_REVISION` / delete / 重建；
   - 两设备传播；
   - 并发编辑冲突：写被拒、导出被拒；
   - 在**第三台设备**上按 keep 与按 fields resolve，以及并发 resolve；
   - delete vs edit（编辑为默认、keep-delete 被拒、**零 DELETE 请求**）；
   - 重启后状态相等；
   - 导出与 WP-04 渲染器**逐字节相同**；
   - **§3 的 4 条补充**（见上一节）；
   - **任何失败写都不得产生 op**。
3. **QA 收敛**：**≥200 个新种子（不得复用 1–200）**、**3 设备**、**故障开启**；报种子列表与失败种子。
4. **字节/范围证明**；**audit 含计数中性负例**；**无网络 import 扫描**。
5. **mutants 18/18** + **≥3 个 QA 自写 mutant**。

### 交付

- **PR #12** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **37**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@91`，含 PR #12、exact SHA、评论 ID、verdict、
  关键数字（含种子/失败种子/语义文件 SHA-256）、P0-P2；只提交该文件，`bus(qa): seq 37`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@91`
  并注明“本轮为独立 QA 的 WP-SYNC-3 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5 合并需用户批准**。
- 不联网、不用真实数据或凭证、不跑 live；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN。
