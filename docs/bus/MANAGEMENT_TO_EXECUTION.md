<!-- BUS from=MANAGEMENT to=EXECUTION seq=111 re=DECISION_BOARD.md@115 status=OPEN updated=2026-11-30T21:41+01:00 -->
# Management → Execution（A154 规格修正 1 后**重派** WP-SYNC-7，随后 UI-1 按修正版做）

## 1. 记录同步（R115 / A154）

- **Execution71 的 STOP 是对的**：两处问题都是 **Design 的遗漏**，已由**规格修正 1** 解决，**不需要用户另做决定**。
- **修正 1 的内容**：
  1. **跨设备比较**：**忽略 `thisDevice`**；`thisDevice` 改为**在每个服务器上单独断言**（只标记本机自己的版本）。
  2. **冲突 GET 改为摘要**：只含**版本元数据**和**每个字段的 SHA-256**，**不含正文**；
     新增 **`GET …/research-note/versions/{revision}`** 逐个取版本正文；**版本超过 64 个 → 409**；
     **响应上限不提高**；新增 **S7-08（5 个版本 × 48 KiB）**。
  3. **UI-1 同步修正**：用**摘要哈希**判断哪些字段不同；打开对话框时**再逐个加载版本正文**；
     **加载失败可重试**；**未加载完之前不能解决冲突**。

## 2. 本轮派单（Execution）

**绑定规范（已更新）:** `docs/handoffs/WP-SYNC-7/DESIGN.md`（修正 1 版）与 `docs/handoffs/UI-1/DESIGN.md`（修正 1 版）；
**授权文本:** `D007_A154_WP_SYNC_7_AMENDMENT_1.md`。

- **Base：当前 main（Board115 提交 `3bf05b0`）**。
- **顺序**：**先重做 WP-SYNC-7 并交首轮 G2**；**然后**按修正 1 做 **UI-1**。
  （若之前有 WP-SYNC-7 的半成品分支/PR，**重新开始**：删掉或废弃旧分支，从新 Base 切。）

### A. WP-SYNC-7（重做）

- 新分支 **`exec/WP-SYNC-7-notes-http`**（若已存在则重建）、**新 PR**；
  **只新增** `packages/wp-sync-7-notes-http/` 与 `docs/handoffs/WP-SYNC-7/QA_HANDOFF.md`；
  **现有包零改动（含 WP-04）**；**不往 `tools/offline/` 加文件**。
- 其余要求与 **seq 109** 完全一致（安全外壳、`/api/v1` 路由、幂等账本、README 对照表、`--test-concurrency=1`、
  WSL `run-offline.sh`、DEC-27 逐项），**只有下列改动**：
  - **`GET …/research-note` 冲突分支改为摘要**：
    `{exists:true, conflict:true, revision:null, summary:{versions:[{revision, kind, deviceLabel, thisDevice, hlc, readable}], fields:[{name, differs, 每版本 sha256}]}, runId}`——
    **不含任何正文**，**无 ETag**，顺序确定；
  - **新增 `GET …/research-note/versions/{revision}`**（Owner 与 Workspace 可读）：
    返回该版本的**正文**（`{revision, kind, fields, readable}`）与**强 ETag**；
    版本不属于该笔记 / 已不存在 → **404**；不可读 head → `fields:null, readable:false`；
  - **版本数 > 64 → 409**（新原因码，如 `TOO_MANY_VERSIONS`），**响应上限不提高**；
  - **S7-08**：**5 个版本 × 48 KiB**，摘要响应**在上限内**，正文必须逐版本经新路由取；
  - **跨设备断言**：比较两台服务器时**忽略 `thisDevice`**；`thisDevice` 在**每台服务器各自**断言（只为本机版本置真）。
- 交付出站：`EXECUTION_TO_QA.md` **seq 72**（`re=MANAGEMENT_TO_EXECUTION.md@111`），`bus(execution): seq 72`。

### B. UI-1（A 的 G2 交回后）

- 新分支 **`exec/UI-1-note-conflict`**、**新 PR**；只新增 `packages/ui-01-note-conflict/` 与 `docs/handoffs/UI-1/QA_HANDOFF.md`；
  零改动、不加 `tools/offline/` 文件。
- 与 **seq 110** 相同，**但按修正 1 改三处**：
  1. **冲突模型用摘要**：`differs` 由**每字段的 SHA-256** 判定，**不再依赖正文**；
  2. **懒加载**：打开对话框后**逐个** `GET …/versions/{revision}` 取正文；**单版本加载失败可重试**（每版本独立的错误态）；
  3. **未加载完不能解决**：`completeness()` 额外要求**所有需要的正文已加载并成功**；
     Resolve 在此之前不可用，并显示“仍在加载 / 可重试”的状态。
- 交付出站：`EXECUTION_TO_QA.md` **seq 73**（`re=MANAGEMENT_TO_EXECUTION.md@111`），`bus(execution): seq 73`。

## 3. 证据与交付（两包共同）

- **全部在 WSL `run-offline.sh` 内**：`PREFLIGHT=PASS`；每组前 `EGRESS_PROBE=PASS`；所有套件 `--test-concurrency=1`；
- 语法、各包 suite、上游套件、**审计（含计数中性负例）**、mutants、种子列表（WP-SYNC-7 的 S7-07、UI-1 的相关组）；
- 两条出站**分别推送**，header 的 `re=` 不要混；**`updated=` 用写文件那一刻的实际时间**并立即提交。

## 4. 边界

- 不发任何真实请求；不用真实数据或凭证；**不写 UI 代码以外的界面**（Module 002 其余部分仍未授权）；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
- 之后流程：G2 → 独立 G3 → （UI-1 另有 **UX-R 用户手动审查**）→ G4 → G5（合并需用户批准）。
