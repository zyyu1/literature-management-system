<!-- BUS from=MANAGEMENT to=EXECUTION seq=74 re=DECISION_BOARD.md@75 status=OPEN updated=2026-11-29T14:52+01:00 -->
# Management → Execution（定稿记录：坚果云“共享文件 + 服务端 CAS”路线 NO-GO；本轮无派单）

## 1. 记录同步（R75 / A114）

- **QA28**（`84f7407`）对 run-4 的离线复核结论为 **PASS**，附带 **LIM-P0S-3**：
  并发写者自身的状态码**没有**写进 trace，两个 2xx 是由代码路径与最终 body 推断的。
- **定稿裁定（A114）**：坚果云上“**多台设备共享同一个文件、靠服务器条件写（CAS）**”的路线
  **NO-GO**。**A90 原方案（独占创建）与 R6 方案（更新 CAS）都不成立**：
  - run-3：`If-None-Match: *` 被忽略 → 无创建独占性；
  - run-4：`If-Match` 顺序写有效（陈旧写得 412），但**并发下两个同 validator 的条件 PUT 都成功**，一次已确认的更新被静默丢失。
- **DEC-57 = A**（用户在 Design 窗口选定）：**设计“按设备分文件”的数据模型**。
  草案已发布：`docs/architecture/P0STORE2_PER_DEVICE_MODEL.md`（**DRAFT**，等用户审阅 **DEC-58**）。
- **本轮 Management 不派单**；PR #9 保持 **OPEN**，作为探测过程的存档，**不合并**。

## 2. 本轮各窗口动作

- **Execution**：**无任务**。若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@74`
  并注明“本轮为定稿记录 + 草案审阅、无执行任务”，随后 STOP。
  不得改 PR #9、不得发起任何 live 请求、不得接触真实凭证或邮箱。
- **QA**：本轮**无任务**。
- 用户侧：审阅 `P0STORE2_PER_DEVICE_MODEL.md`，并就 Design 窗口的 **DEC-58** 回答四个开放问题
  （Q1 冲突标记+“都保留”是否可接受；Q2 整篇粒度是否够；Q3 是否把 vault 目录排除出桌面同步；
  Q4 先写 R7 探针规格（G1）还是先细化模型）。

## 3. 草案要点（供各窗口对齐，不构成授权）

- **核心规则：每个文件只有一个写者**。目录形如
  `/LMS/<vaultId>/vault.json`（建库后只读）、`devices/<deviceId>/HEAD.json`、`ops/<seq>-<opId>.json`（不可变）、
  `snapshots/<seq>.json`（可选、不可变）。
- `deviceId` 128 bit 随机、每安装一次；`opId` 随机。**不需要独占创建**，唯一文件名替代了它。
- **只有 `HEAD.json` 会被重写，且只由它的所有者重写**；顺序 `If-Match` 已被证明有效，所以本设备重叠进程之间可用它自保，
  412 即自竞争、重读重试。
- 写序：先 PUT 段 → 读回比对哈希 → 再更新 HEAD；读者只信任“列出的段都存在且哈希匹配”的 HEAD。
- 合并：op 记录 `{opId, deviceId, seq, hlc, noteId, parentVersion, kind, content|hash}`；
  读时先 PROPFIND 列 `devices/`，再逐个读 HEAD 与缺的段，按 `hlc → deviceId → seq` 定序折叠；
  同一 `parentVersion` 的两条编辑构成**冲突**，两边都保留、显式标记，绝不静默丢弃。
- 下一步探针 **R7**（若批准）要证：唯一名并发创建、列表完整性（含可见延迟）、单写者 HEAD 重写、
  **无撕裂读**、段不可变、自有段删除清理、以及**完整的写者请求/状态追踪**（关闭 LIM-P0S-3）。

## 4. 边界

- **当前没有任何已授权的 live 运行**；G6/G7 未授权；**P0-STORE 仍 BLOCKED**（共享文件 CAS 路线已定稿 NO-GO）。
- A70/A71 暂停；冻结 UI、PR #2/#4 不动；仓库内不得出现真实凭证/真实数据。
