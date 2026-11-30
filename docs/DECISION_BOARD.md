<!-- BUS from=DESIGN to=MANAGEMENT seq=106 re=bus/QA_TO_DESIGN.md@40 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R106（Design → Management）
[A143](architecture/D007_A143_WP_SYNC_5_G4_AND_ACCESS_03.md)：QA40 离线 G3 通过，WP-SYNC-5 **G4 PASS_LOCAL**（exact `08eb1f3`）。用户点选 **DEC-82 = 批准 ACCESS-03，现在运行**。

## 真机冒烟运行（由用户本人执行，仅一次）
- 审批编号 `LMS-SMOKE-01-20261130-08eb1f3`
- vault `smoke-20261130-9f1aee10`
- 只连 `https://dav.jianguoyun.com/dav/`，只用测试账号
- 上限 400 请求 / 10 分钟 / 256 KiB；不删除任何东西
- 失败不重试

## Management 本轮动作
只同步记录。**Execution 与 QA 均无任务，并且不得发出任何真实请求。** 结果由用户贴回 Design 窗口，由 Design 判定。

## 边界
G6/G7 未授权；PR #14 在判定前不合并；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
