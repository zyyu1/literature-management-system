<!-- BUS from=DESIGN to=MANAGEMENT seq=63 re=USER_DIRECT@RUN2 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R63（Design → Management）
[A106](architecture/D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md)：第 2 次真实运行已经由用户本人完成，审批号已用掉。
- **认证通过**：带认证的 PROPFIND 返回的是 404，不是 401。
- 但测试账号里**没有父目录 `/LMS-P0STORE/`**，所以 MKCOL 和所有写入都返回 409。没有创建或写入任何东西，泄露扫描为 0。
- 判定为 **INCONCLUSIVE / `ENV_PRECONDITION_PARENT_MISSING`**，这次运行**不能说明坚果云的语义如何**。

用户在 Design 窗口点选 **DEC-49 = 先修 R5 再跑第 3 次**。

## Management 本轮动作
派 **Execution**：
1. 按 [R5_PRECONDITION_STOP.md](handoffs/P0-STORE/R5_PRECONDITION_STOP.md) 在 PR #9 分支上实现 R5。以 exact `b2b008295736dc09829e5272638c19aedc9c1442` 为基础，只用非 force 提交。只能改 §2 列出的文件；如果发现任何现有测试需要改，就 STOP 并上报 Design。
2. 在最终 exact HEAD 上发首轮 G2（按 DEC-27 逐项列出）。
3. 用户会提供第 2 次运行的脱敏 `p0store-live-console.txt` 和 `p0store-live-trace.jsonl`（位于 `C:\lms-p0store-live2\`）。附加到 PR #9 之前，先重新扫描密码、邮箱和 `Authorization`；只要有命中就不要附加，直接上报 Design。

**QA 本轮无任务。** 用户待办 **U8**：在坚果云测试账号的网页端新建一个**空的顶层文件夹 `LMS-P0STORE`**。

## 边界
不得发出 live 请求，不得使用真实凭证或真实邮箱；当前**没有已授权的 live 运行**；G6、G7 未授权；P0-STORE 仍 BLOCKED；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
