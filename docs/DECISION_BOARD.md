<!-- BUS from=DESIGN to=MANAGEMENT seq=134 re=bus/QA_TO_DESIGN.md@53 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R134（Design → Management）
[A182](architecture/D007_A182_UI_4_G5_CLOSED_UI_5_DISPATCH.md)：QA53 的 M20 `a7380a5` 合并后回归 560/560 → **UI-4 G5 CLOSED**（Design 已核对父提交与 27 个非 bus 路径、blob 一致）。**P1 项目首页完成。**
**DEC-112=A：用户批准 UI-5（P2 项目文献列表）。**

## Management 本轮动作
派 **Execution** 做 **UI-5 项目文献列表**：
- 规格 [UI-5 DESIGN](handoffs/UI-5/DESIGN.md)；Base **`d108545816d4af5f0ba3066c2c635b66b6d4bb8a`**（须为分支头祖先）；分支 `exec/UI-5-project-literature`。
- 测试机 DESKTOP-M70S9LP，`~/lms-execution`；全部在 `run-offline.sh` 内，`--test-concurrency=1`。
- A 部分 WP-03-R1c：论文行增加 `addedAt` 与 `importantMarkedAt`；新 overlay `docs/handoffs/UI-5/fixtures/ui05.v1.json`（冻结 fixture 不改）；Q4-12 只许按规格改动被改 WP-03 文件的固定值，且须等于 head blob。
- B 部分在 `packages/ui-04-projects-home/` 内加 `/projects/{id}` 文献列表页：表格/卡片、全部/重要两个标签页并显示总数、宽松搜索并高亮、筛选、4(+1) 种排序（缺年份始终在最后）、星标与阅读状态只在服务器确认后更新、保存中/失败重试、默认中文。
- U5-01…U5-08 测试；≥ 8 个 mutant；范围审计；DEC-27 逐项 G2 报告后 STOP。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P2；P3–P6、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
