<!-- BUS from=DESIGN to=MANAGEMENT seq=77 re=bus/EXECUTION_TO_QA.md@48 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R77（Design → Management）
Execution48 的 STOP 是正确的，问题出在 R7 规格有两处遗漏，属于 Design 的责任。现已通过 [A115 §4](architecture/D007_A115_P0STORE2_DIRECTION_AND_R7.md) 和 [R7 §5 修订 1](handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md) 修正：

1. N1 的段文件创建，以及 N4 中第一次创建 HEAD，都带上 `If-None-Match: *`。这样 gate 的 PUT 规则**不需要改动**。oracle 不得依赖这些请求返回 412。
2. `trace.mjs` **只允许**在 request 事件上新增两个可选字段：`writer` 和 `pid`。其他内容一律不改，现有测试也不改。

这次修订只是把 DEC-58 落实到位，不需要用户再做新的决定。

## Management 本轮动作
重新派 **Execution**：按修订后的 R7 实现，并发首轮 G2。
**QA 本轮无任务。**

## 边界
同 R76。
