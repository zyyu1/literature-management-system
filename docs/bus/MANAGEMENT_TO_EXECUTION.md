<!-- BUS from=MANAGEMENT to=EXECUTION seq=113 re=DECISION_BOARD.md@118 status=OPEN updated=2026-11-30T22:33+01:00 -->
# Management → Execution（派独立 QA 做 **两份 G3**：WP-SYNC-7 与 UI-1；UX-R 由用户并行做）

## 1. 记录同步（R117 / R118）

- **A156 / DEC-92 = A**：**WP-SYNC-7 G2 ACCEPTED**（PR **#16**，exact **`224b0dfc485233d81c74ce89059f8b2950cd7b85`**），
  放行定向 G3。
- **A157 / DEC-93 = A**：**UI-1 G2 ACCEPTED**（PR **#17**，exact **`73885bbd3fb99e10bc3e87271bc28f08c525dd15`**），
  放行定向 G3，**同时用户做 UX-R**。
- **G4 需要 G3 与 UX-R 都通过。**

## 2. 本轮派单（独立 QA：A、B 两项，顺序不限）

两项都**不互阻**；A、B 先后顺序**不限**。全部在 **WSL 的 `run-offline.sh` 内**（`PREFLIGHT=PASS`，**每组前** `EGRESS_PROBE=PASS`，
所有套件 `--test-concurrency=1`）；**不得发出任何真实请求**。

### A. WP-SYNC-7 定向 G3（PR #16，exact `224b0df`）

- 本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/16/head` 必须等于 `224b0df…`，否则 STOP；
  在**本地同名分支 `exec/WP-SYNC-7-notes-http`** 上运行。
- **必做（A156 §4）**：
  1. **套件**：候选 suite + **10 个上游套件**；
  2. **QA 自写语义文件**（**只 import 该包 `src/`** 与 QA 自己的 harness），**每行一条断言**，覆盖：
     每条**外壳规则**；**每种 PUT 前置形态**；**PUT 与 export 的 `NOTE_IN_CONFLICT`**；
     **摘要无正文、无 ETag**；**`fieldDigests` 正确**；
     **版本路由**（当前 head → 200、**非 head → 404**、强 ETag）；
     **错的 `basedOn` → 412 并附当前摘要**；**`KEEP_DELETE_REFUSED`** 与**保留不可读被拒**；
     **幂等重放**与 **`OPERATION_ID_REUSE`**；**写响应绝不出现 `synced`**；
     **`/sync/status` 的状态迁移与允许键**；**`/sync/now` 需 CSRF 且会合并**；
     **307,200 上限只作用于笔记正文类路由**；**Workspace 不能 resolve 也不能触发同步**；
  3. **QA 自己的多设备 HTTP 收敛**：**≥50 个新种子（不得复用 7001–7100）**、**三台服务器**、带故障；
     比较时**忽略 `runId` 与 `thisDevice`**，并**在每台服务器各自断言 `thisDevice`**；
  4. **审计（含计数中性负例）** + **导入扫描**；
  5. **变异 17/17** + **≥3 个只改 `src/` 的 QA mutant**。
- 结果逐项（DEC-27）发 **PR #16**。

### B. UI-1 定向 G3（PR #17，exact `73885bb`）

- 本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/17/head` 必须等于 `73885bb…`，否则 STOP；
  在**本地同名分支 `exec/UI-1-note-conflict`** 上运行。
- **必做（A157 §3）**：
  1. **套件**：候选 suite + 上游套件；
  2. **QA 自写语义文件**（**只 import `src/model`、`src/api`、`src/i18n`**），
     对 **UI-1 §2 的 U1-01…U1-08** 与**两份修正**（摘要哈希判定 `differs`、懒加载与重试、
     未加载完不能 resolve）**逐行断言**；
  3. **自己审查静态扫描与 `serve-demo`**：**绑定地址**、**路径穿越**、**CSP**（U1-09 同样要覆盖）；
  4. **审计负例**；
  5. **变异 15/15** + **≥3 个只改 `src/` 的 QA mutant**。
- 结果逐项（DEC-27）发 **PR #17**。

### 交付

- 两项都完成后，整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **44**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@113`，**A/B 分开写**（各自 PR、exact SHA、评论 ID、verdict、
  关键数字：语义文件 SHA-256、种子与失败种子、mutants、P0-P2）；
  只提交该文件，`bus(qa): seq 44`，**QA STOP**。
- **`updated=` 用写文件那一刻的实际时间**并立即提交。

## 3. UX-R（用户本人，与 B 并行；**不是 QA 的活**）

用户在 WSL 里跑 demo、按 README 清单逐项审查，然后在 **Design 窗口**点选结果。
**QA 不要代替、也不要等这一步**；但报告里可以注明“UX-R 由用户另行完成”。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@113`
  并注明“本轮为两份独立 G3、Execution 未参与”，随后 STOP。
- 不发真实请求；不用真实数据；只授权 UI-1 这一切片（Module 002 其余部分仍未授权）；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
