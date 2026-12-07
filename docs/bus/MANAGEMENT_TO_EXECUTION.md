<!-- BUS from=MANAGEMENT to=EXECUTION seq=144 re=DECISION_BOARD.md@147 status=OPEN updated=2026-12-07T18:05+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 147（R147）§Management 动作；授权 `D007_A201_R1_G2_ACCEPT_G3.md`（**DEC-131=A**：用户已接受 G2）。

**状态:** R1-LOCAL 候选 `45d649bf7079cdcf1588cfb828e952da69a7750d`（PR #23，OPEN / **draft，本轮不要动**）。
**已接受限制:** 多文件操作**不是事务**（DEC-130=A）——**不算缺陷**，但中断后的“只读 + 手动恢复”必须真的存在并可见。

## 本轮派 QA：R1-LOCAL 完整独立 G3（exact `45d649b…`）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/23/head`，`exit 0` 且**必须等于**
   `45d649bf7079cdcf1588cfb828e952da69a7750d`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/R1-local`，fetch 到该 SHA，工作区干净。
3. 全部在 **DESKTOP-M70S9LP** 的 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
4. **只用临时文件夹与合成数据**；**绝不使用 `E:\learning\lms-data`**（也不得读它的内容）。
   证据与日志里不得出现任何真实数据。

### 必须独立验证（A201 §1–§8）

1. **重启后持久**：创建/编辑若干实体 → 停止应用 → 重启 → 数据、修订号、重要标记、阅读状态与笔记内容一致。
2. **单文件原子写 + `kill -9` 中断**：
   - 写临时文件 → `fsync` → `rename`（+ 目录 `fsync`）的顺序可被观测；
   - 在写入过程中**真的 `kill -9`**，重启后：残留临时文件被**忽略并报告**、实体要么是旧版本要么是新版本（**不得半写**）；
   - 若任何文件撕裂 → 应用必须**只读启动 + 明确提示**，**不得静默删除或修复**；给出人工恢复路径的说明。
3. **锁 / 只读 / 备份 / 导出**：
   - 第二个实例被拒并提示 `已有一个实例在运行`；**陈旧锁**需先询问再接管；
   - 每次启动写前快照（排除 `backups/`）、**只保留 10 份**；
   - `导出全部数据` 的 bundle 内容自洽；**只读模式下禁止写入**。
4. **日志隐私**：日志只含编号与数量，**不含**任何标题/作者/笔记正文；用带独特标记的合成数据做**反向断言**。
5. **契约等价**：R1 的 API 行为与 WP-03/04 的 doubles **语义等价**（CAS/`If-Match` 412、`SET_IMPORTANT`、
   阅读状态、`CREATE_PAPER`/`SET_PAPER_DETAILS`、重复只提醒不拦截），你自己的对照用例。
6. **Q4-12 pin 规则**：仅**一个**授权 pin 值改变且等于候选 head 的 blob；改其它任意一行必须失败（计数中性负例）。
7. **中英措辞与切换**：本机首页副标题 `整理你的研究项目`/`Organize your research projects`（演示措辞不在本机模式出现）、
   来源 `手动录入`/`Entered manually`；**详情页语言切换后**这些字串仍然正确。
8. **QA 自己的 mutants ≥ 3 个**（例如：原子写退化为直写、撕裂文件被静默修复、锁未生效、
   日志泄漏标题、pin 规则被放宽），必须以预期断言击杀，崩溃/超时不算。

### 交付

- 在 PR **#23** 发逐项 G3（引用 exact SHA、上述 8 项、注入方式与观测、各套件计数、mutant、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**59**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@144`，含 verdict、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该文件到 **main**，**整篇覆写**；提交信息 `bus(qa): seq 59`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #23、**不把 draft 转 ready**、不 merge。
- **不合并、不碰真实数据文件夹**；UX-R7、G6/G7、导入、同步、部署均未授权。
- 多文件非事务属**已接受限制**（DEC-130），照实记录即可，**不要**因此判失败；但“中断后只读 + 手动恢复”若不存在 → 记为缺陷。
- P3b、P4–P6、P-IMP、R2 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
