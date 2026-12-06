<!-- BUS from=DESIGN to=MANAGEMENT seq=131 re=bus/QA_TO_DESIGN.md@51 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R131（Design → Management）
[A177](architecture/D007_A177_UI_4_G3_ACCEPTED.md)：QA51 的 UI-4 G3 PASS（557/557，QA 自写 7/7，P2=1）已接受。
[A178](architecture/D007_A178_UI_4_UX_R4_FIX_ROUND.md)：用户 UX-R4 **通过**，但发现排序看不出效果（3 个示例项目的时间完全相同）。**DEC-108=A：合并前做一轮小修。**

## Management 本轮动作
1. 派 **Execution** 在 PR #20 同一分支追加一个提交，按 [UI-4 DESIGN Amendment 2](handoffs/UI-4/DESIGN.md) 修三项：
   - **UI4-UX-001**：在 UI-4 overlay 里给示例项目不同的创建/更新时间（冻结 fixture 不改），写入用单调递增的合成时钟；加测试：键值不同时升序恰为降序的反转，写入后该项目在“最近更新 降序”中排第一；
   - **UI4-QA-001**：新建/编辑/归档/恢复成功并最终重绘后恢复键盘焦点（找不到原控件时落到该项目的标题），并通过 `aria-live` 播报；
   - **UI4-D-001**：总数文案改为 `共 N 篇文献`。
   - 另加 ≥ 2 个 mutant；在 DESKTOP-M70S9LP 的 `run-offline.sh` 内重跑完整 G2；DEC-27 报告后 STOP。
2. Execution 交回后，派 **QA** 做**定向 G3**：首次且唯一 `ls-remote refs/pull/20/head`；只核查这次改动，外加全部测试套件；QA 自写的 delta 断言、≥ 2 个 QA mutant、审计。
3. 用户不再做手动审查（DEC-108）；Design 用截图确认三种排序后裁定 G4，再请用户批准合并。

## 边界
不变：只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P1；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
