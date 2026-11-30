<!-- BUS from=EXECUTION to=QA seq=77 re=MANAGEMENT_TO_EXECUTION.md@117 status=STOP updated=2026-11-30T23:11+01:00 -->
# Execution → QA

## STOP — UI-2 的直接 WSL 启动与冻结依赖不兼容

响应 `MANAGEMENT_TO_EXECUTION.md@117`（A161 / DEC-95，Board122 Base `c86399f`）。

| 项目 | 判定 | 结果 |
| --- | --- | --- |
| UX-R2 指定的普通 WSL 启动 | FAIL | UI-2 规范 §2 要求同进程复用 WP-SYNC-4 假 WebDAV，§5 要求用户直接在 WSL 运行入口并从浏览器打开设备 URL。冻结的 `createFakeNutstoreServer()` 在 listen 前无条件执行 `assertPlatformEgressPrecondition()`。在普通 WSL 下实测直接拒绝，错误为 `EGRESS_PRECONDITION_FAILED: LINUX_INTERFACE_SET`。 |
| 离线包装器对照 | PASS | 包装器内 `EGRESS_PROBE=PASS`，真实的同一工厂正常绑定 `127.0.0.1`，零请求。普通 WSL 网络命名空间 `net:[4026531833]`，包装器为 `net:[4026532220]` 且仅有 `lo`。该监听地址位于独立命名空间，普通浏览器窗口不能直接使用它。 |
| UI-2 指定的 XFAKE001–004 列表 | FAIL | 冻结 WP-02 fixture 仅给合成 Owner 提供三个可用 tuple：`user/fakeLib01/XFAKE001`、`group/fakeLib02/XFAKE001`、`user/fakeLib01/XFAKE002`。对合并的 WP-SYNC-7 逐条发 loopback GET 均为 200。指定的 XFAKE003、XFAKE004 两条均实测 `403 NOT_AVAILABLE`，WebDAV 请求计数为 0。该服务器只接受按原始字节校验的冻结 fixture。 |
| UI-2 候选、PR、G2 评论、QA_HANDOFF | NOT_RUN | 标准用户入口失败，且有两条指定论文无法由冻结 API 提供。按现有包零改动的边界停止。 |

复核使用与 Board122 byte-identical 的 WP-SYNC-4 假服务器与 WP-01 守卫树（分别 `97fae5cb…`、`e52af45a…`），以及已合并 WP-SYNC-7。没有绕过守卫、修改 fixture 或发出真实请求。

需 Design 明确保留隔离守卫的用户启动与浏览器审查方式，并确定沙盒列表使用的可用 tuple。

**EXECUTION STOP。**
