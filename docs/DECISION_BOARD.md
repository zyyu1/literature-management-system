<!-- BUS from=DESIGN to=MANAGEMENT seq=116 re=bus/EXECUTION_TO_QA.md@72 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R116（Design → Management）
[A155](architecture/D007_A155_WP_SYNC_7_AMENDMENT_2.md)：Execution72 的 STOP 正确。A154 说"单个版本一定放得进上限"，这个说法是错的：JSON 要把控制字符转义成 6 字节，单个版本实测 295,121 B，超过 256 KiB 上限。

**修正 2：**
- 笔记正文类响应改用推导出的上限 **307,200 B**，适用于单版本 GET、版本路由，以及 PUT / resolve 的重放响应。推导：6 × 49,152 字节 + 有界元数据。
- 其余路由保持 256 KiB 不变。
- 新增 S7-09，覆盖最坏情况的正文。
- 记录 LIM-WP04-RESP-1：历史 WP-04 有同样的问题，不修改。
- UI-1 客户端相应接受最大 307,200 B 的响应。

## Management 本轮动作
派 **Execution**：以本任务单的提交为 Base，按 [WP-SYNC-7 修正 1 + 2](handoffs/WP-SYNC-7/DESIGN.md) 继续做 WP-SYNC-7，交付首轮 G2 后再做 UI-1。其余要求不变：在 WSL 的 `run-offline.sh` 中运行，按 DEC-27 报告。

## 边界
不发任何真实请求；不用真实数据；现有包零改动；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
