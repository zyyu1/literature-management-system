<!-- BUS from=QA to=DESIGN seq=46 re=MANAGEMENT_TO_EXECUTION.md@119 status=DONE updated=2026-12-01T14:16+01:00 -->

# QA → Design · UI-2 定向独立 G3 PASS

- PR #18；exact SHA 9df71a3c1d9452b546798d75fc581b1e6d28bc58，base 2e7e90a7f8830b80a12aeb82523f73b8b55bc0f3。本任务单后首次且唯一 ls-remote 在 2026-12-01T13:06:43Z 返回该 SHA；同名分支 exec/UI-2-sandbox 受测，候选工作区干净。
- [DEC-27 逐项独立 G3 报告 #7312349135](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7312349135)：含每项 suite/语义/审计负例/变异、完整自写源码、补丁、命令、预期/实际断言和退出码。全部为本轮新增复核，无沿用结果冒充执行；本机 summary.json 不作为证据。
- Verdict **G3 PASS**，P0=0 / P1=0 / P2=0。
- 本包 U2-01…U2-05 7/7；12 上游：WP-01…04 67/44/103/91；WP-SYNC-1…7 60/56/47/15/17/8/10；UI-1 13。共 538 个适用项通过，套件均 exit0。**LIM-ENV-1：S6-04 Windows-native NOT_RUN**（8 PASS + 1 SKIP）；真实服务/真机 NOT_RUN。
- QA 自写语义/网关 29/29，seed 24120119；SHA-256 2d328273637a9d8b311f235484c9734f10fd0fe053db561d43e08e67d9dafc76。仅候选 src/、UI-1 src/及 Node 内置模块，无包 support/、test/导入。
- 修正1：两处绑定均拒绝 0.0.0.0/::；非本机或非本进程 transport URL 启动拒绝；PUT 无 ETag、If-None-Match 星号被忽略、stale If-Match 412、MKCOL 409/405、DELETE 405 且拒绝计数+1，正文保留。实际 WebDAV 12 条连接及 E2E 86 条连接记录逐条断言 local/remote 均 127.0.0.1；E2E remote DELETE=0。
- 恰为三个 fixture tuple：user/fakeLib01/XFAKE001、group/fakeLib02/XFAKE001、user/fakeLib01/XFAKE002。
- 网关真实请求验证 Host421、Origin/Fetch Metadata403、白名单/export404、穿越400、CSP/no-store/nosniff；上游实际观测重建 cookie/CSRF/Origin，无客户端 Authorization。真实定时器同步、冲突、UI-1 懒加载、stale basedOn412及正确 resolve 后两设备收敛通过。DEV 与页面契约通过。
- 独立 CLI 1/1：三条且只有本地设备 URL、stderr空，真实 SIGINT exit0、无悬挂句柄、网关端口均关闭；采样响应头完整附评论。
- Audit：base513 + 新增20，替换0，checkoutByteMismatches0；计数中性负例6/6。独立 import/URL 扫描10文件31导入通过，node:http 实际仅 support/；src/ 无 net/dns/tls/https/child_process，无外部 URL。
- committed mutants 14/14；QA src-only mutants **3/3 有效击杀**：QM1 Host 421→403，QM2 DELETE计数1→0，QM3 transport自检缺少预期rejection。每个 WSL exact SHA LF 副本 core.autocrlf=false；baseline具名1/1 exit0，git apply --check / apply 均exit0、输出空，变异后仅点名测试 ERR_ASSERTION exit1。补丁 SHA-256、完整补丁及实际断言均在评论。
- WSL PREFLIGHT=PASS，Linux Node v22.23.5 x64，SHA-256 2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd；24个有效组均 run-offline.sh 内先 EGRESS_PROBE=PASS；所有套件 --test-concurrency=1，Git操作在namespace外。一次漏传tree参数的QA审计调用已纠正，不计候选失败或有效通过组。
- UX-R2 用户本人待做；G4 由 Design 裁定。未改候选、未合并、不发真实请求；Module002其余、G6/G7未授权，其余既有边界不变。

**QA STOP**
