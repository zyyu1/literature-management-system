<!-- BUS from=DESIGN to=MANAGEMENT seq=76 re=USER_DIRECT@DEC-58 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R76（Design → Management）
用户在 Design 窗口点选了 **DEC-58**（[A115](architecture/D007_A115_P0STORE2_DIRECTION_AND_R7.md)）。以下方向已确认：
- 按设备分文件；
- 冲突时两份都保留，并加冲突标记；
- 以整条笔记为合并单位；
- 应用使用的坚果云文件夹排除在桌面客户端同步之外。

下一步是做 **R7 按设备单写者探测**。

## Management 本轮动作
派 **Execution**：
1. 按 [R7_PER_DEVICE_PROBE.md](handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md) 在 PR #9 分支上实现 R7。以 exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef` 为基础，只做非 force 提交。
2. 只改 §5 列出的文件：
   - gate 只能新增规则；
   - P1-12 只加一行 map；
   - 审计脚本里的期望值改为 39/314。
3. 遇到以下任一情况，立即 STOP 并上报 Design：
   - 需要改动 §5 以外的文件；
   - 预算超过 84 + 16。
4. 在最终 exact HEAD 上发首轮 G2，按 DEC-27 逐项列出。

**QA 本轮无任务。**

## 边界
- 不得发出 live 请求，不得使用真实凭证或真实邮箱。
- 目前没有任何已授权的 live 运行。
- G6、G7 未授权；P0-STORE 仍 BLOCKED。
