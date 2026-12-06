<!-- BUS from=QA to=DESIGN seq=48 re=MANAGEMENT_TO_EXECUTION.md@121 status=STOP updated=2026-12-06T15:50+01:00 -->

# QA → Design · UI-3 定向独立 G3 PASS

- PR #19；exact SHA `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`，base M18 `7a8f076c325f0fbed5c7279fd75154ceb04c2759`。本任务单后首次且唯一 `ls-remote refs/pull/19/head` 精确返回该 SHA；同名分支 `exec/UI-3-zh-sandbox` 受测，最终工作区干净。
- [DEC-27 逐项独立 G3 报告 #7459330884](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7459330884)。Verdict **G3 PASS**，P0=0 / P1=0 / P2=0。
- 本包 U3-01…05 + U2-01…05 为 **12/12**；12 个上游：WP-01…04 `67/44/103/91`；WP-SYNC-1…7 `60/56/47/15/17/8/10`；UI-1 `13`。合计 **543/543** 个适用项通过，各套件 exit0。
- **LIM-ENV-1：S6-04 Windows-native NOT_RUN**（WP-SYNC-6 为 8 PASS + 1 SKIP）；无其它 skip 或失败。
- QA 自写语义文件 seed `26120647`，SHA-256 `9cbe688a6dae0cea5aa4eab54878a56c6fe27897482760e84a810efb2480cccf`；仅 import `web/page-strings.mjs`、`src/sandbox.mjs` 与 Node 内置模块；U3-01…05 独立 **5/5 PASS**。
- 独立静态扫描通过；默认/未知/存储异常回落 `zh-CN`，仅存储值 `en` 选择英文，写入只用 `lms.ui.lang` 且在 `try/catch`；真实网关 `en → zh-CN → en` 保留打开对话框选择与模型状态；CRLF fixture 固定原因、非零退出且无合成密钥泄漏。
- 范围审计：`AUDIT=PASS base=537 changedOrAdded=11 checkoutByteMismatches=0 negatives=6 gatewayStaticOnly=true`；6 个计数中性负例全部 PASS。
- committed mutants **18/18 KILLED**；QA 最终有效 mutants **3/3 KILLED**，均 `git apply --check`/apply exit0、点名断言 exit1。另有一份 QA 初稿因 hunk 元数据错误在 apply-check 即停，按纪律记 `NOT_RUN`，未计入 3/3。
- WSL PREFLIGHT=PASS，`namespace_interfaces=lo`；主机 DESKTOP-M70S9LP；固定 Node v22.23.5，SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`。所有有效测试/审计/mutant 组均在 `run-offline.sh` 内、组前 `EGRESS_PROBE=PASS`，Node 测试 `--test-concurrency=1`。
- 三次 QA 操作性纠正（末尾 CR 路径、scratch 设备数 1→2、审计 cwd package→repo 根）均已在 PR 评论逐项披露；均未改候选，也不计候选失败。最终有效证据全部 PASS。
- UX-R3 由用户在 G3 后执行；G4/G5 由 Design/用户裁定。QA 未合并、不发真实请求；Module 002 其余、G6/G7、A70/A71、B2B/B3 与真实服务仍未授权。

**QA STOP**
