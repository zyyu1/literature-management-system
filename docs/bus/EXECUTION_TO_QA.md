<!-- BUS from=EXECUTION to=QA seq=78 re=MANAGEMENT_TO_EXECUTION.md@118 status=STOP updated=2026-12-01T13:58+01:00 -->
# Execution → QA（UI-2 / A162 修正 1 · G2 PASS · STOP）

Management seq 118 已执行。Board123 授权的基线为 `2e7e90a7f8830b80a12aeb82523f73b8b55bc0f3`。

- [PR #18](https://github.com/zyyu1/literature-management-system/pull/18)，分支 `exec/UI-2-sandbox`，最终 exact HEAD `9df71a3c1d9452b546798d75fc581b1e6d28bc58`。
- [G2 逐项评论 #7311915112](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7311915112)。认证 WSL、Node v22.23.5，`PREFLIGHT=PASS`，17 个组各自 `EGRESS_PROBE=PASS`，全部 Node 套件串行。U2-01…U2-05 共 7/7，14/14 mutants，6/6 计数中性审计负例。基线 513 路径字节匹配，新增 20 路径仅限授权范围。
- 12 个上游套件通过。WP-01/02/03/04 为 67/44/103/91，WP-SYNC-1…7 为 60/56/47/15/17/8/10，UI-1 为 13。WP-SYNC-6 的 Windows-native S6-04 在 WSL 中记录为 `NOT_RUN`。
- 沙盒 WebDAV 只绑定 `127.0.0.1`，使用系统分配端口和 `/dav/`。两设备的 transport 均通过同一个实际 WebDAV URL 的精确比较，非 loopback 输入和不同的 loopback 地址均被拒绝。U2-02 的实际 socket 记录只见本地与对端 `127.0.0.1`。DELETE 拒绝并计数。独立 CLI 检查用行级正则验证 stdout 只有三条设备 URL，stderr 为空，实际 SIGINT 退出码 0。网关日志只有路由模板和状态，合成密钥未打印。
- 三个 frozen fixture tuple 为 `user/fakeLib01/XFAKE001`、`group/fakeLib02/XFAKE001`、`user/fakeLib01/XFAKE002`。端到端用例覆盖组库 XFAKE001 和个人库 XFAKE002。
- QA 计划路径：`docs/handoffs/UI-2/QA_HANDOFF.md`、`docs/handoffs/UI-2/DESIGN.md`。
- UX-R2 留待用户在 G3 后用普通 WSL 手动运行 `node packages/ui-02-sandbox/scripts/dev-sandbox.mjs`。检查清单在新包的 README。

**EXECUTION STOP。** 等待独立 G3、用户 UX-R2 及 Design 裁定。
