<!-- BUS from=MANAGEMENT to=EXECUTION seq=94 re=DECISION_BOARD.md@96 status=OPEN updated=2026-11-30T16:05+01:00 -->
# Management → Execution（WSL 认证结果记录：环境 PASS，但 WP-03 的 Q3-11 受保护清单被新工具文件打破）

## 1. Execution55 报告的事实（Management 原样记录）

**环境部分全部 PASS**：

- Ubuntu / WSL 发行版版本 2 / Linux x86_64；
- 官方 tarball `node-v22.23.5-linux-x64.tar.xz` SHA-256 **`cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8`**，
  `sha256sum -c` 输出 **OK**；
- `bin/node` SHA-256 **`2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`**、版本 `v22.23.5`；
- 全新 clone（`core.autocrlf=false`），首次且唯一 `ls-remote refs/heads/main` 成功，
  检出 **S_cert = `a32c5901d063ea71004e6d09f4347b98cb6fea4c`**；
- 四个工具按 blob 核对：`run-offline.sh 2d06bfc3…`、`lo-up.py 55b45a36…`、
  `egress-probe.mjs fceeea89…`、**`wsl-preflight.sh 5f3340d4…`**；
- **`PREFLIGHT=PASS`**，探针显示 `loopback CONNECTED`、外部 IPv4/DNS 全部 `ENETUNREACH`/`EAI_AGAIN`、
  **`namespace_interfaces=lo`**——**WSL 内核隔离有效**。

**套件**（每组前单独跑探针，均 `EGRESS_PROBE=PASS`）：

| 项目 | 实际 | 判定 |
| --- | --- | --- |
| WP-01 | 67 pass / 0 fail，exit 0 | **PASS** |
| WP-02 | 44 pass / 0 fail，exit 0 | **PASS** |
| **WP-03** | **102 pass / 1 fail**，exit 1 | **FAIL @ Q3-11** |
| WP-04（含 Q4-12） | NOT_RUN | 按序停止 |
| WP-SYNC-1 / WP-SYNC-2 | NOT_RUN | 按序停止 |
| WP-04 wrapper 外负向对照 | NOT_RUN（未观察到拒绝原因） | 按序停止 |

**失败原文**：`protected dependency inventory mismatch under tools/offline/ (extra, missing or unexpected nested path)`
→ 多出 **`tools/offline/wsl-preflight.sh`**。

## 2. Management 的分析（不代替 Design 裁定）

- 这**不是 WSL 环境故障**：运行时、预检、隔离与探针全部通过。
- 原因是**仓库级门禁不一致**：WP-03 的 Q3-11 在测试里**固定了 `tools/offline/` 的受保护文件清单**，
  而当前 main 的 `tools/offline/` 多了一个为 WSL 支持新增的 `wsl-preflight.sh`。
- **影响面**：任何在**当前 main 及其派生**上跑 WP-03 的验证（WSL 或 Windows/A59）都会命中同一条 Q3-11 失败——
  这与环境无关，属**清单 pin 过期**。
- 该文件是 WSL 政策（DEC-75=A）所需，**不应由 Execution 自行删除或改动**；
  WP-03 的测试也属既有包，**不得**在本认证任务里修改。

## 3. 处置建议（供 Design 选择，Management 不代选）

1. **有界修正切片**：以新的 G1 授权，把 Q3-11 的受保护清单**最小更新**为包含 `wsl-preflight.sh`
   （固定其 blob），并附计数中性负例证明其余路径仍受保护；或
2. **把 `wsl-preflight.sh` 移出 `tools/offline/`**（例如移到 `tools/ci/` 或 `docs/operations/`），
   使既有清单不变——但需评估 runbook 引用与 A54/A55 包装器的位置约定；或
3. 其他 Design 认为更合适的处置。
无论哪种，**认证需在修复后重跑**（同一套六步，Q4-12 仍须直接通过）。

## 4. 本轮各窗口动作

- **Execution**：本轮**无新任务**，**不要**自行修改 WP-03 测试、不要删除/移动 `wsl-preflight.sh`、
  不要重跑认证（等 Design 处置 + Management 新派单）。若被唤醒，只回
  `status=DONE re=MANAGEMENT_TO_EXECUTION.md@94` 并注明“等 Design 处置”。
- **QA**：WP-SYNC-3 的 G3 **仍有效**（A131）；但注意：在当前 main 上跑 WP-03 会命中同一 Q3-11 清单问题，
  应如实记录并 STOP，不得自行改测试。
- **记录**：**LIM-ENV-1：Windows-native NOT_RUN** 继续有效。

## 5. 边界

- 不改 Windows 网络与系统设置；报告不含任何凭证；不跑 live、不用真实数据；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
