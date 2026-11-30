<!-- BUS from=MANAGEMENT to=EXECUTION seq=98 re=DECISION_BOARD.md@101 status=OPEN updated=2026-11-30T17:33+01:00 -->
# Management → Execution（DEC-77=A 已合并 PR #12；派独立 QA 做「合并后回归」+「WP-SYNC-4 定向 G3」）

## 1. A 项：WP-SYNC-3 combined G5 —— 合并已完成（Management 记录）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `54fd2f5c0d6610477d8538dd291bcfe164717741` |
| PR **#12** head | `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/12/merge` = `acc64d59…`（mergeable） |
| Base 祖先 | `6fc4a71a3a1b26d6bbae6af30f38fbc67cff867f` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`5d216d2b8c52820df43111f7590295f9cc49ab71`** |
| 父提交 | `54fd2f5c0d6610477d8538dd291bcfe164717741` + `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b` |
| 内容 | **20 files changed, +3922 / −0** |
| 推送 | `54fd2f5..5d216d2  main -> main`（非 force） |

合并后自检：`4d670ea..M` 在 20 条候选路径上**零差异**。

## 2. A 项派单：合并后回归（独立 QA，WSL）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （该次读取必须**晚于**上面合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `5d216d2…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. merge 两个 parent 恰为 `54fd2f5…` 与 `4d670ea…`；
  4. `main-before..M`（`54fd2f5..5d216d2`）与 **`6fc4a71..4d670ea`** 相同：**20 条路径、blob 一致**。
- **全在 WSL 的 `run-offline.sh` 内**（A135）：先 `wsl-preflight.sh` 得 `PREFLIGHT=PASS`；
  **每组前**跑探针得 `EGRESS_PROBE=PASS`；每套件 `--test-concurrency=1`、**各跑一次**：
  **WP-01 67、WP-02 44、WP-03 103、WP-04 91、WP-SYNC-1 60、WP-SYNC-2 56、WP-SYNC-3 47**。
- 报 `LIM-ENV-1：Windows-native NOT_RUN`；失败如实上报、不修复；merge 保留，由 Design 裁定。

## 3. B 项派单：WP-SYNC-4 定向 G3（独立 QA，WSL）

- 对象：**PR #13**，**exact HEAD `74b246ebac4534d3c41e5e1786500cae722cb42f`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/13/head` 必须等于该 SHA，否则 STOP。
- 在**本地同名分支 `exec/WP-SYNC-4-http-transport`** 上跑；全部在 WSL 的 `run-offline.sh` 内。
- **套件**：WP-SYNC-4 15/15；上游 WP-01..04；WP-SYNC-1 60；WP-SYNC-2 56；
  **若 SYNC-3 已合并则再加 47**（本轮应已合并，务必包含）。
- **QA 自写语义文件**（scratch、公布 SHA-256、**只导入各包 `src/`**，不得 import `support/`/`test/`），
  按 A138 §2 逐行断言：
  1. **源地址规则**（只允许坚果云 https 或 loopback http；换 host/port、URL 带凭证、query、fragment 在**建连前**拒绝）；
  2. **路径规则**（`..`/`.`、编码分隔符、NUL、绝对/协议相对 URL 拒绝；**唯一例外 `MKCOL /LMS`**；
     `/LMS` 上其它方法、`MKCOL /`、其它 vault、`/LMSx` 形似前缀都要拒绝）；
  3. **不跟随重定向**（3xx → `HTTP_REDIRECT_REFUSED`）；
  4. **忽略 proxy 环境变量**；
  5. **密码不出现在任何输出**（返回值/错误/日志/审计/URL，含解码扫描）；
  6. **401 → `AUTH_REQUIRED`**，换新凭证前零请求；
  7. **超时/重置/5xx/超大 body** 各自正确错误码且有界；
  8. **严格 PROPFIND 解析**（编码 href、集合/文件、`getetag`；畸形/超限/带实体 → 明确错误码）；
  9. **ETag 语义**（强/弱/缺失；PUT 无 ETag 属正常）；
  10. **没有 `delete` 方法**、零 DELETE 请求；
  11. **凭证存储**（按设备、`clear` 有效、**不写文件**、与 `createCredentialSource` 集成）。
- **QA 收敛**：**≥50 个新种子（不得复用 4001–4050）**、**3 设备经 HTTP 端到端**、**带故障**；
  报种子列表与失败种子；要求零 DELETE、状态一致。
- **审计**（含计数中性负例）与**导入扫描**（`node:http(s)` 只在允许处；`src/` 内无 `net`/`dns`/`tls`/`child_process`）。
- **变异 13/13** + **≥3 个 QA 自写 mutant**，且 mutant **只改 `src/`**（同样的补丁纪律：
  `git apply --check` 通过、有预期/实际断言与退出码；无效结果记 `NOT_RUN`）。

## 4. 交付

- A 项结果发 **PR #12**；B 项结果发 **PR #13**（均按 DEC-27 逐项）。
- 两项都完成后，整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **38**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@98`，**A/B 分开写**：各自 PR、exact SHA、评论 ID、verdict、
  关键数字（含种子/失败种子/语义文件 SHA-256）、P0-P2；
  只提交该文件，`bus(qa): seq 38`，**QA STOP**。
- A、B 先后顺序**不限**；任一项失败都不阻塞另一项的报告，但必须在总线里如实分开。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@98`
  并注明“本轮为合并式 G5 与 WP-SYNC-4 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5 合并需用户批准**。
- 不跑 live、**不向真实坚果云或任何外部主机发请求**、不用真实凭证或数据；
  现有包零改动；不往 `tools/offline/` 加文件；G6/G7 未授权；PR #9 只作记录；
  A70/A71 暂停；PR #2/#4 与冻结 UI 不动。
