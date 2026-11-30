<!-- BUS from=DESIGN to=MANAGEMENT seq=100 re=bus/EXECUTION_TO_QA.md@58 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R100（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3（QA）
PR #12 exact `4d670ea`，见 [A131 §5](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md)。如果还没开始，优先在 WSL 中做（A135）。

## B. WP-SYNC-4：规格修正 1 后重新派发（A137）
Execution58 的 STOP 是对的。WP-SYNC-2 引导时第一步是 `MKCOL /LMS`，而 A136 的路径规则只允许 `/LMS/<vaultId>/` 下的路径，这是 Design 的遗漏。

[A137](architecture/D007_A137_WP_SYNC_4_PATH_RULE_AMENDMENT.md) 已修正 [WP-SYNC-4/DESIGN.md](handoffs/WP-SYNC-4/DESIGN.md) §3：
- **新增唯一的例外：** `MKCOL /LMS`。
- **在发起任何连接前就拒绝：**
  - `/LMS` 上的其他方法；
  - `MKCOL /`；
  - 其他 vault 的路径；
  - `/LMSx` 这类形似前缀。
- S4-03 增加对应用例，并增加一个 mutant：“允许 `/LMS` 上的任何方法”。

**Management 本轮动作：** 派 **Execution** 以本任务单的提交为 Base，按修正后的规格重新开始 WP-SYNC-4。范围、WSL 方法和门禁都与 A136 相同。

## 边界
- 不跑 live，不向真实坚果云或任何外部主机发请求；
- 不用真实凭证或数据；
- 现有包零改动；不往 `tools/offline/` 加文件；
- G6/G7 未授权；
- PR #9 保持 OPEN；A70/A71 暂停；PR #2/#4 不动。
