<!-- BUS from=DESIGN to=MANAGEMENT seq=74 re=USER_DIRECT@RUN4 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R74（Design → Management）
[A113](architecture/D007_A113_P0STORE_LIVE_RUN4_NO_GO_LOST_UPDATE.md)：第 4 次真实运行（R6 计划）的结果是 **NO-GO（暂定）**，停在 `LOST_UPDATE@L6`。两个进程拿同一个 ETag 并发做条件写，结果两边都成功了，写入者 1 的那次更新丢失。用户在 Design 窗口点选 **DEC-56 = 先确认证据**。

## Management 本轮动作
1. 派 **Execution**：用户会提供 `C:\lms-p0store-live4\` 下的两个文件（console 和 trace）。先重新扫描，确认里面没有密码、邮箱和 `Authorization`；有任何命中就不要附加，直接上报 Design。扫描干净后，把这两个文件作为一条单独的评论附加到 PR #9。**不改代码。**
2. 附加完成后派 **独立 QA** 做离线复核（不发 live 请求，不改候选代码）。按 A113 §4.1 逐项核对：
   - trace 逐项清单；
   - 重算合成内容的 SHA-256（S-CREATE first、S-ETAG update、S-CAS winner/stale、S-CAS-RACE round-1-writer-1/2）；
   - L5 的 validator 链；
   - 按 exact `6fdbb45` 的代码，证明 L6 的 `LOST_UPDATE` 只可能在 `winners === 2` 时触发；
   - 预算算术：23→30，即 6 个委派请求 + 1 个校验 GET；
   - console 与 trace 是否一致；
   - 泄露扫描。

   逐项结论发到 PR #9 和 QA 总线。

## 边界
目前没有任何已授权的 live 运行；不重试；G6、G7 未授权；P0-STORE 仍为 BLOCKED。
