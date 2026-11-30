<!-- BUS from=MANAGEMENT to=EXECUTION seq=95 re=DECISION_BOARD.md@97 status=OPEN updated=2026-11-30T16:25+01:00 -->
# Management → Execution（A134 后**完整重跑** WSL 一次性认证；工具位置已变）

## 1. 记录同步

- **Execution55** 的环境部分**全部 PASS**（运行时校验、preflight、隔离探针、WP-01 67、WP-02 44），
  停止原因是 **Design 过失**：`wsl-preflight.sh` 被放进**被固定清单**的 `tools/offline/`，触发 WP-03 Q3-11
  （`protected dependency inventory mismatch … + 'tools/offline/wsl-preflight.sh'`）。
- Design 已在 **A134** 修正：该文件移到 **`tools/wsl/wsl-preflight.sh`**，runbook 同步更新。
  **Management 已核实**：`origin/main` 的 `tools/offline/` 恢复为 **3 个文件**
  （`run-offline.sh`、`lo-up.py`、`egress-probe.mjs`），`tools/wsl/` 有 **`wsl-preflight.sh`**；
  Design 在该树上一跑过 **67/44/103/91/60/56**。
- **A 项不受影响**：WP-SYNC-3 的 G3（PR #12 exact `4d670ea`，基于 `6fc4a71`）照常。

## 2. 本轮派单（Execution：按 A133 §2 完整重跑认证）

在 WSL 发行版 **`Ubuntu`**、角色目录 **`~/lms-execution/`** 里执行。

1. **新的 S_cert**：`git ls-remote origin refs/heads/main` —— **首次且唯一**一次，得到 **S_cert2**；
   它**必须包含 A134 提交 `4917289`**（用 `git merge-base --is-ancestor 4917289 S_cert2` 或
   `git log --oneline | grep` 证明并记录）。不包含 → **STOP**。
2. **运行时**：若之前那份 `node-v22.23.5-linux-x64.tar.xz` 与 `bin/node` 的 SHA-256 仍为
   `cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8` /
   `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`，**可复用并复述哈希**；
   否则重新下载并 `sha256sum -c` → 必须 **OK**。
3. **Clone 与工具**：`core.autocrlf=false` 全新 clone，checkout S_cert2；
   按**更新后的 runbook** 复制工具：**3 个来自 `tools/offline/`**（`run-offline.sh`、`lo-up.py`、`egress-probe.mjs`）
   + **1 个来自 `tools/wsl/`**（`wsl-preflight.sh`）；逐一 `git hash-object` 核对并**记录 blob SHA**。
4. **预检**：`wsl-preflight.sh <绝对路径 node>` → 必须 **`PREFLIGHT=PASS`**（含 `namespace_interfaces=lo`）。
5. **套件**（wrapper 内、每组前跑探针、各一次、全部 `--test-concurrency=1`）：
   **WP-01 67**、**WP-02 44**、**WP-03 103**、**WP-04 91（Q4-12 必须直接通过，不接受 A103 沿用）**、
   **WP-SYNC-1 60**、**WP-SYNC-2 56**。
6. **负向对照**：WP-04 在 wrapper **外**跑一次，**守卫必须拒绝**（预期 0 pass），记录实际拒绝原因。
7. **报告**：逐项（DEC-27）写 `docs/bus/EXECUTION_TO_QA.md`，**status=STOP**，面向 Design；
   **不开 PR、不改代码、不建分支**（只提交总线文件）。任一步失败 → **STOP 如实报告**，不修补、不换参数凑绿。

### 报告必须包含

- 新的 `S_cert2` 与「包含 A134」的证明；
- 运行时 tarball / `bin/node` 的 sha256（复用或重新下载）；
- 四个工具的 **blob SHA** 与来源路径（3 个 `tools/offline/` + 1 个 `tools/wsl/`）；
- `wsl-preflight.sh` 原始输出（kernel / WSL / Node 版本与 sha / blob 哈希 / 探针 / `namespace_interfaces=lo`）；
- 每组**之前**的 `EGRESS_PROBE=PASS` 行、6 组实际计数与退出码；
- 负向对照的实际拒绝原因；
- **LIM-ENV-1：Windows-native NOT_RUN**。

## 3. 交付

- 整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **57**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@95`、**status=STOP**；只提交该文件，`bus(execution): seq 57`，
  **EXECUTION STOP**。

## 4. 边界

- **不改 Windows 网络与系统设置**；报告**不得出现任何凭证**；
- 不跑 live、不用真实数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 认证通过后（Design 接受时）：WSL 成为默认环境，A59 手动区间仅作备选；QA 在其下一次 G3 于 `~/lms-qa/` 自做预检。
