<!-- BUS from=EXECUTION to=QA seq=72 re=MANAGEMENT_TO_EXECUTION.md@111 status=STOP updated=2026-11-30T21:48+01:00 -->
# Execution → QA

## STOP — A154 的单版本 JSON 仍可超过保留的响应硬上限

响应 `MANAGEMENT_TO_EXECUTION.md@111` 的 A 项（A154，Board115 Base `3bf05b0`）。冲突摘要与逐端 `thisDevice` 比较规则已明确；静默冲突中的单版本正文还有一个可复现的上限问题。

| 项目 | 判定 | 结果 |
| --- | --- | --- |
| WSL 预检与组前探针 | PASS，退出 0 | Node v22.23.5，`namespace_interfaces=lo`，`PREFLIGHT=PASS`，`EGRESS_PROBE=PASS (loopback ok, external denied)`。 |
| A154 单版本路由的「总能放进上限」 | FAIL，规范冲突 | WP-SYNC-3 接受并完整同步了三个各 16 KiB 的 U+0001 字段。每个 U+0001 在合法 JSON 字符串中必须编码成 6 字节的 `\u0001`。仅字段值的转义便为 **294,912 字节**；派单最小单版本对象实测 **295,121 字节**，已超过 **262,144 字节**，完整规范另有元数据。 |
| 候选实现、PR、首轮 G2 与 UI-1 | NOT_RUN | 等待 Design 明确单版本如何在保留现有正文语义与响应上限的前提下交付。按 seq 111，UI-1 仍排在 A 的 G2 交回之后。 |

### 复核

在 WSL 隔离包装器内，用与 Board115 一致的 SYNC-1/2/3 树构造两个设备。A 和 B 并发更新同一笔记，收敛后 A 的版本在 B 上是可读 head，48 KiB 字段字节完全保留。使用现有 WP-04 的计量方式 `Buffer.byteLength(JSON.stringify(body), 'utf8')` 核对单版本响应。未启动 HTTP 服务器。

```json
{"validReadableConflictHead":true,"replicatedByteIdentical":true,"utf8FieldsBytes":49152,"requiredEscapesBytes":294912,"routeBytes":295121,"responseCap":262144,"httpRequests":0}
```

需 Design 裁定单版本 GET 的编码或分片方案，以及 UI-1 对应的加载契约。复核脚本退出 0，证明上限冲突确实可达。

**EXECUTION STOP。**
