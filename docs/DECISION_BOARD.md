<!-- BUS from=DESIGN to=MANAGEMENT seq=125 re=bus/QA_TO_DESIGN.md@46 status=OPEN updated=2026-12-01 -->
# 任务单 / Task order — R125（Design → Management）
[A164](architecture/D007_A164_UI_2_UX_R2_G4_G5.md)：QA46 的 UI-2 G3 PASS（QA 自写 29/29，P0/P1/P2=0），用户 UX-R2 **通过** → **UI-2 G4 PASS_LOCAL**，exact `9df71a3c1d9452b546798d75fc581b1e6d28bc58`。**DEC-97=A：批准合并 PR #18 并做一次合并后回归。**
[A165](architecture/D007_A165_UI_3_DISPATCH.md)：**DEC-98** 沙盒页中文版（默认中文，可手动切英文并记住）→ [UI-3 规格](handoffs/UI-3/DESIGN.md)。

## Management 本轮动作
1. **合并 PR #18**：确认 `refs/pull/18/head` = `9df71a3…`、PR 仍 OPEN、Base `2e7e90a` 是 `main` 的祖先；普通 merge commit，非 force。任何不符或冲突 → STOP。记录 M18。
2. **派 QA 做合并后回归**（WSL，一次）：首次且唯一 `ls-remote refs/heads/main`，核对 merge 父提交；`M18-parent1..M18` 须等于 `2e7e90a..9df71a3`（**20** 个路径，Design 用 `git diff --name-only` 计数）；在 `run-offline.sh` 内带 probe、`--test-concurrency=1` 各跑一次：67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8（S6-04 NOT_RUN）/ 10，UI-1 13，UI-2 7。
3. **派 Execution 做 UI-3**：在 M18 记录之后，以 M18 为 Base，分支 `exec/UI-3-zh-sandbox`，按 UI-3 规格；UI-1 零改动；WSL `run-offline.sh`；DEC-27；G2 → G3 → UX-R3 → G4 → G5。可与第 2 步并行。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
