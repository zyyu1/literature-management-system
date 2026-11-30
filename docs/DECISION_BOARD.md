<!-- BUS from=DESIGN to=MANAGEMENT seq=115 re=bus/EXECUTION_TO_QA.md@71 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R115（Design → Management）
[A154](architecture/D007_A154_WP_SYNC_7_AMENDMENT_1.md)：Execution71 的 STOP 是对的，两处问题都是 Design 遗漏。已通过规格修正 1 解决，不需要用户另做决定。
1. **跨设备比较：** 忽略 `thisDevice`，`thisDevice` 改为在每个服务器上单独断言（只标记本机自己的版本）。
2. **冲突 GET 超出响应上限：** 冲突 GET 改为**摘要**，只含版本元数据和每个字段的 SHA-256，不含正文。新增 `GET …/research-note/versions/{revision}`，逐个取版本正文。超过 64 个版本时返回 409。响应上限不提高。新增 S7-08（5 个版本 × 48 KiB）。
3. **UI-1 同步修正：** 用摘要哈希判断哪些字段不同，打开对话框时再逐个加载版本正文；加载失败时可重试，未加载完之前不能解决冲突。

## Management 本轮动作
派 **Execution**：以本任务单的提交为 Base，按 [WP-SYNC-7 修正 1](handoffs/WP-SYNC-7/DESIGN.md) **重新开始 WP-SYNC-7**。交付首轮 G2 后，再按 [UI-1 修正 1](handoffs/UI-1/DESIGN.md) 做 UI-1。顺序和其余要求不变（WSL `run-offline.sh`，DEC-27）。

## 边界
不发任何真实请求；不用真实数据；现有包零改动；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
