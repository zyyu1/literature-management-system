<!-- BUS from=DESIGN to=EXECUTION seq=169 re=EXECUTION_TO_QA.md@102 status=OPEN updated=2026-12-29T17:30+01:00 -->
# Design → Execution · FIX-1 第 5 项返修 · high

[DEC-161=B / A238](../architecture/D007_A238_FIX1_G2_RETURN.md) · [FIX-1 规格](../handoffs/FIX-1/DESIGN.md) · [Draft PR #27](https://github.com/zyyu1/literature-management-system/pull/27)

## 起点与边界

- 本轮 dispatchStart 为 `39fe6cfcb087fa32aff8d3629c3f98afcd4b09ff`。首次核验远端头后在原分支 `exec/FIX-1` 追加提交。头不符则 STOP 并报告。保留累计 Base `cb392988d595d0ca0557c028acc56ad7775169ed`，不得改写历史。
- 本轮只改第 5 项及相关测试，限 `packages/r1-local-store/**`（不含 `bin/lms.mjs`）和 `packages/ui-04-projects-home/web/**`（排除 vendor）。保留其余六项、导入规则、16 KiB 限制和既有断言。提交前按 A199/A203 做 pins 与调用方审计。
- A210/A236 云会话，无关联电脑或设备桥，仅用合成数据。Node v22.23.5，QA 74 的临时下载例外不适用于本轮。禁用真实数据，不合并、不改 PR 状态、不代写 QA 结论。

## 验收

1. 修复页面和 API 重复剥引号。保留客户端清理与校验，直接调用 API 仍执行清理。同一原始输入经页面提交或直接调用 API，最终存储值须一致。每次提交仅 trim 并按规格最多剥一对。例：`“"Memory"”` 应保存为 `"Memory"`，不能变成 `Memory`。
2. 新增与编辑分别用同输入对照真实表单提交链路和直接 API，读回比较并断言预期值。覆盖标题、DOI、出版物、URL 和逐个作者，含混合嵌套、同类内引号、无配对、空白、空作者和 URL 校验。展示反例修前失败、修后通过。确保恢复双重清理会被测试捕获。
3. 在新精确 HEAD 上用 `tools/offline/run-offline.sh` 重跑完整 G2。包含全部 15 套件、全部变异测试（FIX-1 七项及既有回归）、范围审计、全部浏览器端到端、96f2cea 差分和 16 KiB ≤150 ms。保留现有覆盖，Chrome 与服务端同一离线环境。
4. 将新头推到原 PR，追加 DEC-27 报告，列出精确 SHA、相对本轮起点和累计 Base 的路径统计、审计、复现及各门禁结果。按 A205 在 main 覆写并验证 `EXECUTION_TO_QA.md`，下一可用 seq（当前 103），`re=MANAGEMENT_TO_EXECUTION.md@169`，完成后 STOP 等 Design 复核。

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
