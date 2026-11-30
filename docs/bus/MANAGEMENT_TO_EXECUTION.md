<!-- BUS from=MANAGEMENT to=EXECUTION seq=112 re=DECISION_BOARD.md@116 status=OPEN updated=2026-11-30T21:52+01:00 -->
# Management → Execution（A155 修正 2 后继续 WP-SYNC-7；正文类响应上限 307,200 B）

## 1. 记录同步（R116 / A155）

- **Execution72 的 STOP 正确**。A154 里“单个版本一定放得进上限”的说法**是错的**：
  JSON 要把控制字符转义成 6 字节，**单个版本实测 295,121 B**，超过 **256 KiB** 上限。
- **修正 2**：
  - **笔记正文类响应**改用**推导上限 307,200 B**，适用于：**单版本 GET**、**`…/versions/{revision}`**、
    以及 **PUT / resolve 的重放响应**；推导 = **6 × 49,152 字节 + 有界元数据**；
  - **其余路由保持 256 KiB 不变**；
  - 新增 **S7-09**，覆盖**最坏情况的正文**；
  - 记录 **LIM-WP04-RESP-1**：历史 WP-04 有同样问题，**不修改**；
  - **UI-1 客户端相应接受最大 307,200 B 的响应**。

## 2. 本轮派单（Execution：继续 WP-SYNC-7 → 然后 UI-1）

- **Base：当前 main（Board116 提交 `673d2a6`）**。
- **顺序不变**：先完成 **WP-SYNC-7** 的首轮 G2（出站 `EXECUTION_TO_QA.md` **seq 73**），**然后**做 **UI-1**（出站 **seq 74**）。
- **其余要求与 seq 111 完全一致**（分支名、只新增包 + QA_HANDOFF、现有包零改动、不往 `tools/offline/` 加文件、
  安全外壳、`/api/v1` 路由、幂等账本、README 对照表、WSL `run-offline.sh`、`--test-concurrency=1`、DEC-27 逐项），
  **另外落实修正 2**：
  - **正文类响应的上限常量**集中定义（如 `NOTE_BODY_RESPONSE_LIMIT = 307200`），只用于上列三种响应；
    其它路由仍用 **256 KiB**；
  - **S7-09**：构造**最坏情况**的笔记正文（五字段拉满 + 控制字符转义），断言**单版本 GET** 与
    **`…/versions/{revision}`** 都能成功返回（不因上限被拒），且**超限一个字节**时正确拒绝；
  - README 的对照表里注明 **LIM-WP04-RESP-1**（WP-04 历史同问题，不修改）。
- **UI-1 侧**：客户端把可接受的响应上限设为 **307,200 B**（与服务器一致），并在超限时给**有类型的错误**，
  不得把截断内容当成功。

## 3. 交付

- 两条出站**分别推送**：
  - WP-SYNC-7 → `EXECUTION_TO_QA.md` **seq 73**，header `re=MANAGEMENT_TO_EXECUTION.md@112`；
  - UI-1 → `EXECUTION_TO_QA.md` **seq 74**，header 同样 `re=MANAGEMENT_TO_EXECUTION.md@112`。
- 各自含：新 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径（只传路径）；
  只提交该文件，`bus(execution): seq 73` / `bus(execution): seq 74`，然后 **EXECUTION STOP**。
- **`updated=` 用写文件那一刻的实际时间**并立即提交。

## 4. 边界

- 不发任何真实请求；不用真实数据或凭证；现有包零改动（含 WP-04）；Module 002 其余部分仍未授权；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
- 之后流程：G2 → 独立 G3 → （UI-1 另有 **UX-R 用户手动审查**）→ G4 → G5（合并需用户批准）。
