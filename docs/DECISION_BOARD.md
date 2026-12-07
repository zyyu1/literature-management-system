<!-- BUS from=DESIGN to=MANAGEMENT seq=144 re=bus/QA_TO_DESIGN.md@58 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R144（Design → Management）
[A196](architecture/D007_A196_UI_6_G5_CLOSED.md)：M22 回归 584/584 → **UI-6 G5 CLOSED，P3a 完成**。
[A198](architecture/D007_A198_R1_LOCAL_APPROVED_DISPATCH.md)：**用户批准 R1-LOCAL（真实数据，只在本机使用）**（DEC-128=A）。

## Management 本轮动作
派 **Execution** 做 **R1-LOCAL**：
- 规格 [R1-LOCAL DESIGN](handoffs/R1-LOCAL/DESIGN.md)；Base **`8ce67aa720bd1b9723c5e82b436f00231c8bf6d3`**（须是分支头的祖先）；分支 `exec/R1-local`；测试机 DESKTOP-M70S9LP，`~/lms-execution`；所有测试都在 `run-offline.sh` 内运行，`--test-concurrency=1`。
- 内容：
  - 新包 `packages/r1-local-store/`：带版本号的 JSON 数据文件夹；原子写入（临时文件 → fsync → rename）；锁文件；发现损坏时只读启动；启动时先备份、保留 10 份；导出全部数据；`lms start|backup|export|check`。
  - 手动添加文献（`CREATE_PAPER` / `SET_PAPER_DETAILS`，`libraryType: local`），重复时只提醒、不拦截。
  - 隐私：数据文件夹在 git 仓库内时拒绝启动；日志只记编号和数量；只监听 127.0.0.1。
  - UI：添加文献表单、编辑文献信息、首次使用的空状态、数据文件夹路径提示、只读横幅；R1 模式下不加载演示数据。
- 对 WP-03/WP-04 只允许新增、默认行为不变的存储接缝；动手前先 grep 有没有测试固定它们的内容、以及它们认的文献目录；任何现有测试的含义需要改变 → STOP。
- **绝不使用用户的真实数据文件夹**：测试和证据只用临时文件夹和合成数据。
- 测试 R1-01…R1-08；≥ 8 个 mutant；范围审计；DEC-27 逐项 G2 报告后 STOP。

## 边界
只用本机网络；不访问坚果云和 Zotero；仓库、测试和证据里都不出现真实数据；G6/G7 未授权；P3b、P4–P6、P-IMP、R2 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
