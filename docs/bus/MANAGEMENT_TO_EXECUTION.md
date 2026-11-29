<!-- BUS from=MANAGEMENT to=EXECUTION seq=87 re=DECISION_BOARD.md@90 status=OPEN updated=2026-11-29T23:15+01:00 -->
# Management → Execution（DEC-70=A：WP-SYNC-2 G3 仅补“QA 自写语义矩阵”）

## 1. 记录同步

- **QA34**（`5dd1eaf`，评论 `#7263292652`）在 exact `584a385…` 上完成的 G3：
  语法 15/15；**WP-SYNC-2 56/56**；**WP-SYNC-1 60/60**；上游 `--test-concurrency=1` **67/44/103**、
  **WP-04 90/91**（仅 Q4-12 嵌套守卫，**A103 传递已接受**：`584a385` 处 WP-01..04 树与 `61df6b1` 相同，
  且本轮 WP-03 直跑 103/103）；**QA 收敛 10001–10200、3 设备、故障与崩溃全开 → 200/200、
  3583 ops、42 140 请求、334 次冲突观测**；audit + **4 个计数中性负例**；范围 20 路径；
  WP-SYNC-1 `+45/−0`、`+33/−0`；无网络 import；mutants **15/15 + QA 3/3**。
- **缺口（QA 已披露）**：A126 §4 第 3 条要求的**语义矩阵**，QA 用了已提交的 S2-01…S2-08 套件，
  没有自己写独立断言。**A127 裁定：G3 尚未完成**，其余各项接受并沿用，**只补语义矩阵**。
- **DEC-70 = A**（用户在 Design 窗口选定）：**先补 QA 语义矩阵**。

## 2. 本轮派单（独立 QA：仅语义矩阵）

- 本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/11/head` 必须 `exit 0` 且等于
  **`584a3858e4b71fa42788c277f578ad294699d4ed`**，否则 STOP；
  在**同一本地分支名 `exec/WP-SYNC-2-sync-cycle`** 上运行；A59 离线、pinned Node、非管理员。
- QA **自己在 scratch 写测试文件**（**不提交到 PR**），**只用包的公开导出与 mock**，**每行一条断言**：

| # | 规则（规格 §2/§4） |
| --- | --- |
| Q1 | Mock：PUT 无 ETag、GET 有 ETag、`If-None-Match: *` 不阻止覆盖、陈旧 `If-Match` → 412、MKCOL 无父目录 → 409、已存在 → 405、DELETE 被拒并被计数 |
| Q2 | Bootstrap 只建一次布局；第二次运行不再 PUT `vault.json`/`device.json` |
| Q3 | Push：损坏上传 → HEAD 列出的是**另一个**名字且其字节哈希匹配；坏文件永不被列出 |
| Q4 | Push：所选名字处已存在的外来文件**不会**被「覆盖并列出」 |
| Q5 | Push：首个 HEAD 之后用 `If-Match` 写 HEAD；`seen` 存在 |
| Q6 | Pull：3 段中第 2 段缺失时只应用第 1 段；它出现后全部应用 |
| Q7 | Pull：摄入失败时 ETag 缓存与 `seen` **不前进** |
| Q8 | Pull：未列出文件（孤儿）**永不进入** `state()` |
| Q9 | 崩溃（segment PUT 后、本地标 `listed` 前）：重启后**不丢 op、不复用 seq、每个 op 只列出一次** |
| Q10 | 可见性延迟：延迟过后设备收敛，之前**无部分状态** |
| Q11 | 触发：N 个并发 `syncNow()`/保存调用 → 最多**一个运行中的周期 + 一次合并的后续**；`stop()` 后不再运行 |
| Q12 | 401 → `AUTH_REQUIRED`，在换新 provider 前**零后续请求**；凭证字符串**在任何地方都不出现**（store、日志、错误、请求记录、远端字节） |
| Q13 | 每个请求路径都在 `/LMS/<vaultId>/` 下；写入只在自己子树 + bootstrap 文件 |
| Q14 | 两设备 delete-vs-edit → 同步后**两边都保留、默认展示编辑**，且在每台设备上都如此 |

- 每行报 **PASS/FAIL** 并**注明断言位置**（文件路径 + 行号）；**公布该文件的 SHA-256**；
  **FAIL 如实上报，不修**。
- **其余 G3 项全部沿用，不重跑**（包括 200 新种子收敛、审计负例、范围、变异）。

## 3. 交付

- 在 **PR #11** 发结果：Q1–Q14 逐行 PASS/FAIL + 断言位置 + 该 scratch 文件 SHA-256 + 任何 FAIL 细节。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **35**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@87`，含 PR #11、exact SHA、评论 ID、逐行结论摘要、FAIL 清单；
  只提交该文件，`bus(qa): seq 35`，**QA STOP**。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@87`
  并注明“本轮为独立 QA 的 WP-SYNC-2 语义矩阵补充、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5 合并需用户批准**。
- 不联网、不用真实数据或凭证、不跑 live；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN。
