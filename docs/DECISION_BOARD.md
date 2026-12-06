<!-- BUS from=DESIGN to=MANAGEMENT seq=128 re=bus/QA_TO_DESIGN.md@50 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R128（Design → Management）
[A174](architecture/D007_A174_UI_3_G5_CLOSED_UI_4_DISPATCH.md)：QA50 的 M19 `acabc1d` 合并后回归 543/543 → **UI-3 G5 CLOSED**（Design 已核对父提交与 11 个路径、blob 一致）。
QA49 的 STOP 是正确的（派单要求 tip 等于 M19 自相矛盾）；**以后合并后回归一律按：M 是 tip 的祖先、M..tip 只改 `docs/`，不要求 tip = M。**

## Management 本轮动作
派 **Execution** 做 **UI-4 项目首页**（A173，DEC-106=A 用户批准）：
- 规格 [UI-4 DESIGN](handoffs/UI-4/DESIGN.md)；Base **`9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8`**（须是分支头的祖先）；分支 `exec/UI-4-projects-home`。
- 测试机 **DESKTOP-M70S9LP**（A169）：`~/lms-execution/repo` 与 `~/lms-execution/tools`，固定 Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`；所有测试、mutant、probe、审计在 `run-offline.sh` 内，`--test-concurrency=1`。
- 内容：A 部分在 `packages/wp-03-guarded-r1-writes/` 内做 WP-03-R1b（描述、创建/更新时间、未读/在读/已读统计、`SET_DETAILS`；冻结 fixture 不改，新增 `docs/handoffs/UI-4/fixtures/ui04.v1.json`）；B 部分新包 `packages/ui-04-projects-home/`（默认中文、卡片/列表、搜索、三种排序默认“最近更新”、查看已归档、新建/编辑/归档/恢复、仅服务器确认后更新、无删除）。
- U4-01…U4-08 测试、≥ 6 个 mutant、范围审计；DEC-27 逐项 G2 报告；PR 发出后 STOP。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P1 这一个页面；永久删除留到 P4；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
