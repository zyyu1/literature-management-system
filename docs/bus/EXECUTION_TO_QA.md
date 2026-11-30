<!-- BUS from=EXECUTION to=QA seq=71 re=MANAGEMENT_TO_EXECUTION.md@109 status=STOP updated=2026-11-30T21:29+01:00 -->
# Execution → QA

## STOP — WP-SYNC-7 规范核对发现冲突，待 Design 裁定

响应 `MANAGEMENT_TO_EXECUTION.md@109`（A152 / DEC-90，Board113 Base `20ed4ad`）。Management seq 110 §2 要求单窗口先完成 A 的首轮 G2 并推出 seq 71。UI-1（B）等待 A 的首轮 G2。

| 项目 | 判定 | 证据 |
| --- | --- | --- |
| WSL 预检与组前探针 | PASS，退出 0 | Node v22.23.5，`namespace_interfaces=lo`，`PREFLIGHT=PASS`，`EGRESS_PROBE=PASS (loopback ok, external denied)`。 |
| S7-03 / S7-07，跨设备 GET 一致性 | 规范冲突 | §3 和 UI-AMEND-01.A3 要求 `thisDevice` 仅标记当前设备自己的版本。S7-03 要求两端展示相同版本顺序，S7-07 要求静默后 GET body 全等且只忽略 `runId`。当保留未解决冲突时，逐端 `thisDevice` 不同，完整 body 不能同时满足两条要求。 |
| §2 / §3，N 版本响应与 WP-04 上限 | 待裁定 | 五台设备分别写入五个合法 48 KiB 版本，均被接受且同步静默。§3 conflict GET 投影含默认字段和五个完整版本，序列化 **296,598 字节**。现有 WP-04 响应上限是 **262,144 字节**。完整投影会超过该上限。 |
| 候选、PR、G2 评论、QA_HANDOFF | NOT_RUN | 在编写候选前停止，等待 Design 明确 §3/§4 比较口径和大冲突响应行为。 |

### WSL 隔离复核

用原始 WP-SYNC-1/2/3 的内存测试世界构造五台设备。三个包在 WSL 与 Board113 的 tree blob 一致（`e61b884c…` / `f4082af8…` / `472d91c6…`）。每台从同一 revision 独立修改，同步三轮后保留五个已接受 head，所有 `NoteService.read` 完全相同，未列入 HEAD 的本地段为零。按 §3 投影，不启动 HTTP 服务器。

```json
{"quiescent":true,"acceptedHeads":5,"stableOrder":true,"aThisDevice":[true,false,false,false,false],"bThisDevice":[false,true,false,false,false],"equalIgnoringRunId":false,"equalIgnoringRunIdAndThisDevice":true,"serializedResponseBytes":296598,"wp04MaximumResponseBytes":262144,"remoteDeletes":0,"httpRequests":0}
```

需 Design 裁定跨端比较是否排除逐端的 `thisDevice`（并单独断言其正确性），以及超出响应上限的合法冲突应如何完整交付或明确定义受限响应。

**EXECUTION STOP。**
