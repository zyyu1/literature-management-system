<!-- BUS from=MANAGEMENT to=EXECUTION seq=141 re=DECISION_BOARD.md@144 status=OPEN updated=2026-12-07T16:20+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 144（R144）§Management 动作；
授权 `D007_A196_UI_6_G5_CLOSED.md` + `D007_A198_R1_LOCAL_APPROVED_DISPATCH.md`（**DEC-128=A**：真实数据，仅本机）。

## 对象

- **Base:** `8ce67aa720bd1b9723c5e82b436f00231c8bf6d3`（已核对为 main 祖先）
- **新分支:** `exec/R1-local`；向 main 开新 PR。
- **规格:** `docs/handoffs/R1-LOCAL/DESIGN.md`（逐条按其 §1–§3 执行）。
- 用户已定：数据夹 **`E:\learning\lms-data`**（WSL `/mnt/e/learning/lms-data`，可配置）、**保留 10 份备份**、WSL 在 DESKTOP-M70S9LP、浏览器在 Windows。

## 新包 `packages/r1-local-store/`（持久存储适配器，接在 UI 应用既有契约之后）

1. **数据夹布局（带版本号）**：`lms-data/` 含 `manifest.json`（schema 版本、创建时间、应用版本）与
   `projects/`、`papers/`、`notes/`、`backups/`、`export/`；**每实体一个 JSON 文件**、UTF-8、LF、键序稳定。
2. **崩溃安全**：每次写入 = 同目录临时文件 → `fsync` → `rename` → （平台支持时）`fsync` 目录；
   启动时**忽略并报告**残留临时文件，绝不加载；**撕裂/非法文件 → 只读启动 + 明确提示**，**不得静默删除或修复**。
3. **并发**：独占锁文件（pid + 启动时间）；第二个 `lms start` 拒绝并提示 **`已有一个实例在运行`**；
   **陈旧锁需先询问**再接管。
4. **修订号**：CAS / `If-Match` 语义与 doubles **完全一致**（陈旧 412），且**跨重启持久**。
5. **备份**：每次启动、在任何写入之前，把数据夹（**排除 `backups/`**）快照到 `backups/<UTC 时间戳>/`，
   **只保留最近 10 份**；`导出全部数据` 写一个 JSON bundle 到 `export/`；**本切片的恢复是手动、有文档的步骤，无 UI**。
6. **手动文献**：新意图 **`CREATE_PAPER`**（标题必填，作者[]、年份、DOI、出版物、URL）；
   `libraryType: "local"`，键为 **`L` + 7 位 base32**；编辑走 **`SET_PAPER_DETAILS` + `If-Match`**；
   DOI 或“标题+年份”重复时**只提醒、不拦截**；删除留 P4；`zoteroKey` 可空占位。
7. **隐私**：数据夹**必须在仓库外**，若落在 git work tree 内**拒绝启动**；
   日志**只记编号与数量**，绝不记标题/笔记/作者；服务**只监听 `127.0.0.1`**。

## UI（在 `packages/ui-04-projects-home/` 内）

- 添加文献表单、编辑文献信息、首次使用的空状态、数据夹路径提示、**只读横幅**；
- **R1 模式下不加载演示数据**。

## 对既有包的限制

- 对 **WP-03 / WP-04 只允许“新增、默认行为不变”的存储接缝**；动手前**先 grep**：
  有没有测试固定它们的内容/字节、有没有认死文献目录；**任何现有测试含义需要改变 → STOP**。
- **绝不使用用户的真实数据夹**：测试与证据只用**临时文件夹 + 合成数据**；仓库、测试、证据里都不得出现真实数据。

## 测试与环境

- 测试机 **DESKTOP-M70S9LP**（A169）：`~/lms-execution`；Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
- 全部在 `run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`。
- 必须实现并通过 **R1-01…R1-08**（见 DESIGN §3）。
- **≥ 8 个 mutant 且全部击杀**（例如：非原子写、损坏文件被静默修复、备份超过 10 份、锁未生效、
  重复 DOI 被拦截、数据夹在仓库内仍启动、日志泄漏标题）。
- 范围审计：仅允许路径；含计数中性负例；既有包默认行为不变须作为断言。
- 按 **DEC-27** 出逐项 G2 报告（命令、计数、退出码、证据位置）。

## 交付

- 推分支、开 PR、在 PR 发逐项 G2（exact SHA、diff、R1-01…08、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**90**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@141`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 90`；绝不 force push；总线文件不得进候选分支。

## 边界

- **G6/G7（部署/上线）仍未授权**；R1 有它自己的 go-live 批准（DESIGN §6），**合并 ≠ 上线**。
- **P3b、P4–P6、P-IMP、R2（坚果云同步）未授权**；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 只用本机网络；**不访问坚果云与 Zotero**；不上传、无遥测；不部署。
- Design 复核 G2 后才派独立 G3；**首次真实数据启动需要你另行批准**。
