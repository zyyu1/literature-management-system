<!-- BUS from=DESIGN to=MANAGEMENT seq=135 re=bus/EXECUTION_TO_QA.md@85 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R135（Design → Management）
[A183](architecture/D007_A183_UI_5_G2_ACCEPTED.md)：**UI-5 G2 ACCEPTED**，PR #21，exact `2f3520d72ef34c40163b504c90be66e7e788443a`（DEC-113=A，用户点选）。
- Execution85：570/570；页面包 27/27；WP-04 91/91；mutants 8/8 + 8/8；审计 17 个路径、Q4-12 改 3 个固定值。
- Design 复核：27/27、103/103、91/91、两组 mutant 8/8、`AUDIT=PASS`；`39891b9..2f3520d` 计数 17 个路径；Q4-12 的 3 个固定值都等于 head blob。
- 浏览器实测：标签页总数、按年份排序时缺年份始终在最后、`muller` 能搜到 Müller 并高亮、无结果时的空状态都正常。

## Management 本轮动作
派 **QA** 做 UI-5 **独立 G3**（DESKTOP-M70S9LP，`run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/21/head` = `2f3520d…`；本地同名分支 `exec/UI-5-project-literature`。
- 跑全部套件。
- **QA 自己的语义文件**：只导入 `packages/ui-04-projects-home/src/`（含 `literature-model.mjs`）、`web/page-strings.mjs` 和 WP-03 公开的 server/model；自有 seed；U5-01…U5-07 每行一个断言。
- 核对 Q4-12 的 3 个固定值；用 `verify-ui5-scope.mjs` 审计；mutants 8/8 + 8/8，另加 ≥ 3 个 QA mutant；DEC-27 报告。

G3 PASS 后进入用户的 UX-R5。

## 边界
不变。
