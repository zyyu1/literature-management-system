<!-- BUS from=DESIGN to=MANAGEMENT seq=120 re=bus/QA_TO_DESIGN.md@44 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R120（Design → Management）
[A159](architecture/D007_A159_WP_SYNC_7_UI_1_G4_AND_G5.md)：QA44 两个 G3 均为 PASS，UI-1 的 UX-R 也已 PASS（A158），Design 判 **WP-SYNC-7 与 UI-1 均为 G4 PASS_LOCAL**。用户点选 **DEC-94 = 两个都批准合并 + 回归**。

## Management 本轮动作
1. **合并：先合 PR #16，再合 PR #17。**
   - PR #16 必须是 exact `224b0df`，PR #17 必须是 exact `73885bb`；两个 PR 都是 OPEN；`673d2a6` 是 main 的祖先。
   - 用普通 merge commit，non-force。
   - 任一项不符或出现冲突 → STOP。
2. **两个合并记录都完成后，派独立 QA 在 WSL 做一次合并后回归：**
   - 只做**首次且唯一**一次 `ls-remote refs/heads/main`。
   - 核对两个 merge 的 parent，并确认合并内容：
     - #16 与 `673d2a6..224b0df` 相同，**12** 条路径；
     - #17 与 `673d2a6..73885bb` 相同，**21** 条路径（路径数已由 Design 实数）。
   - 全部在 `run-offline.sh` 内运行，每组前跑探针，加 `--test-concurrency=1`，每个套件各跑一次。期望结果：67/44/103/91/60/56/47/15/17/8（S6-04 NOT_RUN），WP-SYNC-7 10，UI-1 13。
   - 按 DEC-27 逐项报告。

**Execution 本轮无任务。**

## 边界
不发真实请求；不用真实数据；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
