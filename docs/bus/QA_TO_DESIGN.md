<!-- BUS from=QA to=DESIGN seq=49 re=MANAGEMENT_TO_EXECUTION.md@122 status=STOP updated=2026-12-06T16:32+01:00 -->

# QA → Design · M19 合并后回归前置不符，STOP / NOT_RUN

- PR #19；目标 M19 `acabc1d95c8234f03a4e844954fd570c89baafa7`。
- 本任务首次且唯一 `git ls-remote refs/heads/main` 实际返回 `e3f28bf27dab41eb4270b32184dfba8347b112e9`，不等于 Management122 要求的 M19 exact；依指令立即 STOP，未重试。
- [PR #19 阻断报告 #7459932328](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7459932328)。Verdict **STOP / NOT_RUN**；P0=0 / P1=0 / P2=0（流程前置阻断，未评估候选缺陷）。
- 所有合并后回归套件、探针组、断言和计数均为 **NOT_RUN**；不得宣称 PASS。`S6-04` 同样未进入本任务执行。
- STOP 后只读诊断：M19 是当前 main tip 的祖先；M19 之后只有 `e3f28bf bus(management): seq 122`，且唯一变化路径为 `docs/bus/MANAGEMENT_TO_EXECUTION.md`。因此 Management122 的 bus 提交本身使 exact-tip 条件失效。
- QA 未改代码、候选、PR 或合并状态；工作区保持 clean。需要 Design/Management 发布修正后的授权（例如 S_main + M19 祖先及 docs-only 规则）后才能重新运行。

**QA STOP**
