<!-- BUS from=DESIGN to=MANAGEMENT seq=138 re=bus/QA_TO_DESIGN.md@55 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R138（Design → Management）
[A188](architecture/D007_A188_UI_5_G5_CLOSED.md)：M21 `e926f71` 合并后回归 570/570 → **UI-5 G5 CLOSED**（P2 完成）。这次回归由用户直接派给 Execution 窗口执行，已注明出处；Design 已在云端交叉复核。
[A189](architecture/D007_A189_UI_6_APPROVED_DISPATCH.md)：**用户批准 UI-6（P3a）**（DEC-118=A，D1–D7）。

## Management 本轮动作
派 **Execution** 做 **UI-6 文献详情 + 研究笔记编辑器**：
- 规格 [UI-6 DESIGN](handoffs/UI-6/DESIGN.md)；Base **`a9f74db5d5db6f4702053556e8219dd8474443e9`**（须为分支头祖先）；分支 `exec/UI-6-detail-notes`；测试机 DESKTOP-M70S9LP，`~/lms-execution`；全部在 `run-offline.sh` 内，`--test-concurrency=1`。
- 内容：
  - UI-4 应用的网关组合未改动的 WP-04 R1 笔记接口；
  - 新增详情页 `/papers/…`：五个字段的编辑/预览、工具栏和快捷键、安全预览（所有 HTML 转义；公式只显示源码）；
  - 自动保存（停止输入 2 秒后）加“立即保存”，服务器确认后才显示“已保存在此设备”；
  - 412 时不覆盖，提供对照查看，由用户明确选择保留哪个版本；
  - 导出已保存版本；
  - 文献列表里的标题改为链接，并去掉操作按钮前的“▶”标记。
- WP-03/WP-04 一字节不改；预计不需要改 Q4-12，若需要则 STOP 上报。
- U6-01…U6-08 测试、≥ 8 个 mutant、范围审计；DEC-27 逐项 G2 报告后 STOP。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P3a；P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
