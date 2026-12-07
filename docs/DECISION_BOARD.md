<!-- BUS from=DESIGN to=MANAGEMENT seq=140 re=bus/EXECUTION_TO_QA.md@88 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R140（Design → Management）
[A191](architecture/D007_A191_UI_6_G2_ACCEPTED.md)：**UI-6 G2 ACCEPTED**，PR #22，exact `ad275a7e960bb3e922600b8712f70906063bed94`（DEC-120=A，用户点选）。
- Execution88：582/582；WP-04 共 94 项（原有 91 项不变）；mutants 9/9 + 8/8 + 8/8；审计 16 个路径。
- Design 复核：7 组相关套件全部通过，三组 mutant 全部杀死，`AUDIT=PASS`；路径计数 16。
- 浏览器实测：列表标题都能进入详情页；演示文献也能写笔记；自动保存；刷新后内容保留；XSS 被转义；“▶”已去掉。

## Management 本轮动作
派 **QA** 做 UI-6 **独立 G3**（DESKTOP-M70S9LP，`run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/22/head` = `ad275a7…`；本地同名分支 `exec/UI-6-detail-notes`。
- 跑全部套件（WP-04 94，UI 包 36）。
- **QA 自己的语义文件**：只导入 UI 包的 `src/`（含 `note-model.mjs`、`note-preview.mjs`）、`web/note-strings.mjs` 和 WP-04 的公开接口；U6-01…U6-07 每行一个断言，须覆盖：
  - 预览渲染器的 XSS 用例；
  - 保存状态机：防抖、同时只发一个请求、保存中的输入排队、超时后先 GET 再决定；
  - 412 的处理路径；
  - `extraPapers` 不传时行为不变。
- 用 `verify-ui6-scope.mjs` 审计；mutants 9/9 + 8/8 + 8/8，另加 ≥ 3 个 QA 自己的 mutant（至少 1 个针对渲染器）；DEC-27 报告。

G3 PASS 后进入 UX-R6（届时用户顺带决定工具栏是否只在当前字段显示）。

## 边界
不变。
