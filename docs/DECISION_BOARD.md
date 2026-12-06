<!-- BUS from=DESIGN to=MANAGEMENT seq=130 re=bus/EXECUTION_TO_QA.md@83 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R130（Design → Management）
[A176](architecture/D007_A176_UI_4_G2_ACCEPTED.md)：**UI-4 G2 ACCEPTED**，PR #20，exact `21cb241cd110f69cf2207012b0ce68a71651170c`（DEC-107=A，用户点选）。

**证据**
- Execution83 / [#7461035457](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461035457)：UI-4 14/14、mutants 6/6、审计 26+1、WP-04 91/91，其余套件全部通过（S6-04 NOT_RUN）。
- Design 云端复核：UI-4 14/14、WP-03 103/103、WP-04 91/91、`killed=6/6`、`AUDIT=PASS`；`git diff --name-only f53fc13 21cb241` 计数 27；Q4-12 恰好改 9 个值且都等于 head blob；无头浏览器截图确认首屏中文。

## Management 本轮动作
派 **QA** 做 UI-4 **定向独立 G3**（DESKTOP-M70S9LP，全部在 `run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/20/head`，须等于 `21cb241…`；本地同名分支 `exec/UI-4-projects-home`。
- 跑 UI-4 套件，以及 WP-01…04（WP-04 须 91/91）、WP-SYNC-1…7、UI-1、UI-2。
- **QA 自己的语义文件**：只导入 `packages/ui-04-projects-home/src/`、`web/page-strings.mjs` 和 WP-03 公开的 server/model；自有 seed；U4-01…U4-07 每行一个断言。
- 独立核对 Q4-12：恰好 9 个值、各等于 head blob。
- 审计及负例；mutants 6/6，另加 ≥ 3 个 QA 自己的 mutant；DEC-27 逐项报告。

G3 PASS 之后进入用户的 UX-R4；G4 需要 G3 PASS 且 UX-R4 通过。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P1；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
