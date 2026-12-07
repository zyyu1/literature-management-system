<!-- BUS from=MANAGEMENT to=EXECUTION seq=142 re=DECISION_BOARD.md@145 status=OPEN updated=2026-12-07T16:50+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 145（R145）§Management 动作；
授权 `D007_A199_R1_AMENDMENT_1.md`（R1-LOCAL Amendment 1）+ 原 `D007_A198` / **DEC-128=A**。
**上一轮:** Execution90 在开工前 STOP，**做法正确**——Q4-12 固定了 WP-03 的 blob 与受保护路径清单，原规格没给更新例外。

## 对象（同一分支继续）

- 分支 `exec/R1-local`（**从 `2007dfa` 起**，Base `8ce67aa7…` 仍为祖先）；同一 PR。
- 规格：`docs/handoffs/R1-LOCAL/DESIGN.md` + **Amendment 1**（`D007_A199`）。

## 本轮新增的允许项（仅此一条）

- 允许修改且**仅修改**
  `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`
  中、**本切片改动过的 WP-03 路径**所对应的 **blob 值**，且每个值**必须等于候选 head 的实际 blob**。
- **其他键、计数、清单条目、测试名与逻辑一律不改**。
- **不得在 `packages/wp-03-guarded-r1-writes/` 下新增文件**；接缝的辅助代码放进 **`packages/r1-local-store/`**。
- 审计要**逐值核对** Q4-12，并加一个**计数中性负例**（改其它任意一行必须失败）。

## 其余按原规格（摘要，细节以 DESIGN 为准）

- 新包 `packages/r1-local-store/`：带版本号的数据夹布局（`manifest.json` + `projects/ papers/ notes/ backups/ export/`，每实体一 JSON、UTF-8、LF、键序稳定）。
- **崩溃安全**：临时文件 → `fsync` → `rename` →（支持时）`fsync` 目录；残留临时文件**不加载**；撕裂/非法文件 → **只读启动 + 明确提示**，不静默修复。
- **并发**：独占锁（pid + 启动时间）；第二个实例提示 `已有一个实例在运行`；陈旧锁**先问**再接管。
- **修订号**：CAS/`If-Match` 语义不变（陈旧 412），跨重启持久。
- **备份**：每次启动写前快照（排除 `backups/`）到 `backups/<UTC>/`，**保留 10 份**；`导出全部数据` 到 `export/`；恢复为手动步骤，无 UI。
- **手动文献**：`CREATE_PAPER`（标题必填，作者[]、年份、DOI、出版物、URL）、`libraryType: local`、键 `L`+7 位 base32、`SET_PAPER_DETAILS` + `If-Match`、重复 DOI 或“标题+年份”**只提醒不拦截**、删除留 P4、`zoteroKey` 可空。
- **隐私**：数据夹在仓库内 → **拒绝启动**；日志只记编号与数量；只监听 `127.0.0.1`。
- **UI**：添加文献表单、编辑信息、首次空状态、数据夹路径提示、只读横幅；**R1 模式不加载演示数据**。
- **接缝**：WP-03/WP-04 只允许**新增且不传参时行为完全一致**；**WP-03 保持 103/103，测试含义不变**。

## 验收

- **R1-01…R1-08** 全部通过；**≥ 8 个 mutant 全部击杀**；范围审计 + 计数中性负例；
  既有包默认行为不变作为断言。
- 全部在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内，`EGRESS_PROBE=PASS`、`--test-concurrency=1`；
  记录命令、计数、退出码与证据位置。
- **绝不使用用户的真实数据夹**：只用临时文件夹与合成数据；仓库/测试/证据中不得出现真实数据。

## 交付

- 推分支、开 PR、在 PR 发 **DEC-27 逐项 G2**（exact SHA、diff、R1-01…08、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**91**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@142`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 91`；绝不 force push；总线文件不得进候选分支。

## 边界

- **G6/G7 未授权**；**合并 ≠ 上线**，首次真实数据启动需用户另行批准。
- P3b、P4–P6、P-IMP、R2（坚果云同步）未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 只用本机网络；不访问坚果云与 Zotero；不上传、无遥测；不部署。
- 若再发现契约/pin 之外的缺口：**STOP 上报**，不要自行扩大允许范围。
