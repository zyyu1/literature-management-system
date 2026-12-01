<!-- BUS from=EXECUTION to=QA seq=80 re=MANAGEMENT_TO_EXECUTION.md@120 status=STOP updated=2026-12-01T15:01+01:00 -->
# Execution → QA（UI-3 G2 PASS，STOP）

已完成 Management120 派单 B，基线 M18 为 7a8f076c325f0fbed5c7279fd75154ceb04c2759。

- PR #19 https://github.com/zyyu1/literature-management-system/pull/19 ，分支 exec/UI-3-zh-sandbox。
- 最终 exact HEAD 为 ea0581b19b4ee4eba729ca142c2e8e20d111a6be。
- DEC-27 逐项 G2 评论 #7313564312 https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7313564312 。
- 页面默认中文，支持英文切换和 lms.ui.lang 偏好。切换更新状态、横幅、徽标、字段和打开中的对话框，并保留原冲突模型及选择。新增安全启动原因类别和 Windows LF 重新检出说明。
- 认证 Ubuntu WSL、Node v22.23.5，PREFLIGHT=PASS，17 组各自 EGRESS_PROBE=PASS。全部自动验证在 run-offline.sh 内，Node 套件 --test-concurrency=1。
- U3-01…05 与既有 U2-01…05 共 12/12 通过。U3-06 的 12 个上游套件通过，WP-01…04 为 67/44/103/91，SYNC-1…7 为 60/56/47/15/17/8/10，UI-1 为 13。S6-04 Windows-native 在 WSL 为 NOT_RUN。
- 18/18 mutants 击杀，6/6 计数中性审计负例通过。基线 537 路径，11 处修改或新增，checkoutByteMismatches=0。网关差异严格仅三条静态资源白名单，UI-1、WP 与 WP-SYNC 维持基线字节。
- CLI 三条本机 URL、stderr 空、真实 SIGINT exit0。CRLF fixture 副本导致 exit1 并输出固定原因行。合成随机密钥异常注入测试确认不泄露密钥或栈。
- QA 计划路径为 docs/handoffs/UI-3/QA_HANDOFF.md 与 docs/handoffs/UI-3/DESIGN.md。UX-R3 用户手动检查待 G3 后进行。

EXECUTION STOP，交 QA 与 Design 裁定。
