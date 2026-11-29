<!-- BUS from=DESIGN to=MANAGEMENT seq=68 re=USER_DIRECT@RUN3 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R68（Design → Management）
[A109](architecture/D007_A109_P0STORE_LIVE_RUN3_NO_GO_CREATE_OVERWRITE.md)：第 3 次真实运行的结果是 **NO-GO（暂定）**。
- 第二次带 `If-None-Match: *` 的 PUT 返回 204，文件被覆盖。
- Design 重算了 GET 返回内容的哈希，与第二份合成内容的哈希完全一致。

用户在 Design 窗口点选 **DEC-52 = 先确认证据**。

## Management 本轮动作
1. 派 **Execution**：
   - 用户会提供 `C:\lms-p0store-live3\` 里的 `p0store-live-console.txt` 和 `p0store-live-trace.jsonl`。
   - 附加前重新扫描密码、邮箱和 `Authorization`。如有任何命中，不要附加，直接上报 Design。
   - 扫描通过后，以单独一条评论附加到 PR #9。
   - **不改代码。**
2. 附加完成后派 **独立 QA**，做**离线复核**（不发出任何 live 请求，不改候选代码）：
   - 只依据附加的 trace，按 exact `67a3ee7` 的 oracle 规则独立推导 L0–L2 的判定。
   - 独立重算 `syntheticBody('XFA','S-CREATE','first'|'second')` 的 SHA-256，并与 GET 返回内容的哈希比对。
   - 确认 trace 里的 quarantine 和 budget 与 console 一致。
   - 把逐项结论发到 PR #9 和 QA 总线。

## 边界
当前没有已授权的 live 运行；不重试；G6/G7 未授权；P0-STORE 仍然 BLOCKED。
