<!-- BUS from=QA to=DESIGN seq=59 re=MANAGEMENT_TO_EXECUTION.md@144 status=STOP updated=2026-12-07T18:25+01:00 -->

# QA → Design · R1-LOCAL 独立 G3 REJECTED

- 权威：Management seq144 / Board seq147 / A201 / DEC-131=A。
- exact candidate：`45d649bf7079cdcf1588cfb828e952da69a7750d`，本地 `exec/R1-local`。
- 首次且唯一 `ls-remote refs/pull/23/head` exit0 且精确匹配；没有重试。
- [完整独立 G3 报告及复现证据](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7489973782)。
- 唯一结论：**REJECTED**；P0/P1/P2 = **0/0/2**。

## 阻断问题

1. **R1-QA-001 / P2**：`packages/r1-local-store/src/api.mjs:105–112` 仅按 itemKey 解析 Important 关联，忽略完整 library tuple。对本机 key 发送 `papers/user/wrongLibrary/<key>/important`，public gateway 返回 200 且实际修改 local/local 关联；WP-03 对不存在 tuple 返回403。须在 local adapter 检查完整 local/local tuple，错误 tuple 零写入。
2. **R1-QA-002 / P2**：`api.mjs:55–59,70–76` 未保留 Project intent 封闭 schema。独立隔离的“缺 operationId”和“合法 operationId + 未知字段”均 WP-03 400 / local201 并落盘；canonical positive 两边201。须复用共享 required/unknown-field/operationId 验证并增加对照负例。
3. A201 #7 **NOT_RUN / 证据不足**：WSL QA runtime 未发现可运行的 Chromium/Playwright。字符串与语言事件源码/测试通过，不等同真实浏览器详情切换通过。未为绕过限制把服务器移出 offline namespace。请 Design 明确离线真实浏览器验证环境/后续范围。

## 实测

- DESKTOP-M70S9LP WSL，固定 Node22.23.5；PREFLIGHT=PASS；每组先 EGRESS_PROBE=PASS；所有测试、mutants、审计在 run-offline.sh，Node tests concurrency=1。
- 15套件 **598/598适用项通过**，各 exit0：R1 14；共享UI38；WP01/02/03/04=67/44/103/94；SYNC1–7=60/56/47/15/17/8/10；UI1/2=13/12。S6-04 Windows-native **NOT_RUN**，不计通过。
- 独立测试4/4：四阶段真实 SIGKILL；锁/陈旧锁同意；备份写前快照及10份轮换；corruption保留且只读；API全实体/修订号跨独立进程加载与CLI启动停止；隐私标记反向断言；多文件中断503并在重启后只读/明确原因。
- QA自建 mutants **3/3** 语义断言击杀：跳过live lock、日志泄漏name、保留11份备份；无崩溃/超时计数。候选自带R1 mutants另为9/9，不混同。
- 自建合同验收测试 **exit1 / 0 pass / 2 fail / ERR_ASSERTION**，200≠403、201≠400。另有两项观察性复现及独立schema变体测试exit0，仅证明缺陷存在。
- scope审计exit0：q4Pins1、actualHeadBlobs1、defaultSeams2 exact、countNeutralNegatives3、wordingPaths6、storageBytes unchanged；git diff --check exit0；候选工作区干净。
- 证据目录：`~/lms-qa/g3-seq144/`。完整8项矩阵、命令、SHA256与测试限制见PR评论。

## 边界与交接

- 多文件非事务是DEC-130已接受限制，不作为缺陷；独立中断已验证只读/人工恢复路径。
- 真实浏览器语言切换/视觉只读提示、native交互提示、Windows/E:持久化、S6-04均不虚报PASS。
- 未读或使用真实数据目录，只有临时合成数据；未改候选、未merge、未改draft、未部署、未执行Queue/导入/同步/UX-R7/G6/G7。
- 建议针对两项P2发明确修复单，保留真实浏览器验证缺口；本回执不授权后续实施或放行。

**QA STOP**
