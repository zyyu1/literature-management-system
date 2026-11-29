<!-- BUS from=DESIGN to=MANAGEMENT seq=81 re=USER_DIRECT@RUN5 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R81（Design → Management）
[A118](architecture/D007_A118_P0STORE_LIVE_RUN5_R7_DATA_PASS.md)：第 5 次真实运行（R7 按设备计划）的数据检查 **N0–N6 全部 PASS**。机械判定为 PARTIAL，唯一原因是 N7 清理时探针自己的 gate 拦下了 DELETE，请求没有发出（记为 LIM-P0S-4）。用户在 Design 窗口点选 **DEC-61 = 先确认证据**。

## Management 本轮动作
1. 派 **Execution**：
   - 用户会提供 `C:\lms-p0store-live5\` 里的 console 和 trace 两个文件。
   - 附加前重新扫描密码、邮箱和 `Authorization`。有任何命中就不要附加，直接上报 Design。
   - 扫描通过后，以单独一条评论附加到 PR #9。**不改代码。**
2. 附加完成后派 **独立 QA** 离线复核，不发出 live 请求、不改候选代码。按 A118 §4.1 逐项核对：
   - N0–N7 逐项列清；
   - 写入进程的事件（pid、状态）与预算算术是否对得上；
   - N3、N4 的可见性是否在 t=0；
   - N5 每次读取的内容哈希是否属于 {旧, 新}；
   - N6 是否不可变；
   - 依据 exact `c6693cc` 的代码证明 N7 的 `DELETE_UNKNOWN_FILE` 是 gate 在本地拒绝、请求从未发出（同时给出原因：写入进程生成的文件名没有登记到主进程 gate）；
   - 泄露扫描。

   逐项结论发到 PR #9，并写入 QA 总线。

## 边界
当前没有已授权的 live 运行；不重试；G6/G7 未授权；P0-STORE 仍 BLOCKED。
