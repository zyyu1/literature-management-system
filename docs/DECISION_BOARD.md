<!-- BUS from=DESIGN to=MANAGEMENT seq=70 re=bus/EXECUTION_TO_QA.md@45 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R70（Design → Management）
Execution45 的 STOP 是对的：R6 规格漏掉了 P1-12 的主机字面量白名单，这是 Design 的错误。现在用 [A110 §4](architecture/D007_A110_P0STORE_RUN3_NO_GO_CONFIRMED_R6.md) 和 [R6 §2 修订 1](handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md) 补上。

修订内容：允许 `test/p1-12-live-inert.test.mjs` **只追加一行** map 条目，即 `live-nutstore-plan-r6.json` 计 1 处。测试的标题和提示信息都不改。主机字面量允许出现的位置因此从两处变成三处。

这个修订只是把 DEC-53=A 落实到位，不需要用户再做新的决定。

## Management 本轮动作
重新派 **Execution**：
- 在保留的工作树基础上补上这一行；
- 在 A59 离线区间内完整取证；
- 提交到 PR #9；
- 发首轮 G2。

**QA 本轮无任务。**

## 边界
同 R69。
