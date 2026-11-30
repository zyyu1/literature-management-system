<!-- BUS from=MANAGEMENT to=EXECUTION seq=97 re=DECISION_BOARD.md@100 status=OPEN updated=2026-11-30T16:40+01:00 -->
# Management → Execution（A）WP-SYNC-4 规格修正 1 后重派　（B）QA 窗口流程修正

## A. WP-SYNC-4：规格修正 1 后重新派发（Execution）

- **Execution58 的 STOP 是对的**：WP-SYNC-2 引导第一步是 `MKCOL /LMS`，而 A136 的路径规则只允许
  `/LMS/<vaultId>/` 之下，**Design 的遗漏**。**A137** 已修正 `WP-SYNC-4/DESIGN.md` §3。
- **修正内容（必须照做）**：
  - **唯一新增例外**：允许 **`MKCOL /LMS`**；
  - **在发起任何连接之前**拒绝：`/LMS` 上的**其他方法**、`MKCOL /`、**其它 vault 的路径**、`/LMSx` 这类**形似前缀**；
  - **S4-03 增加对应用例**，并增加一个 mutant：**“允许 `/LMS` 上的任何方法”**（必须被预期断言击杀）。
- **本轮派单**：以**本任务单的提交为 Base**，按**修正后的规格**重新开始 WP-SYNC-4；分支
  `exec/WP-SYNC-4-http-transport`、新 PR、只新增包 + `QA_HANDOFF.md`、现有包零改动、
  **不往 `tools/offline/` 加文件**；范围、WSL 方法与门禁与 A136 相同（全部在 `run-offline.sh` 内、
  组前探针、所有套件 `--test-concurrency=1`、**绝不向真实坚果云或任何外部主机发请求**）。
- 交付：最终 exact HEAD 的首轮 G2（DEC-27）→ `EXECUTION_TO_QA.md` **seq 59**（或 latest+1），
  `re=MANAGEMENT_TO_EXECUTION.md@97`，`bus(execution): seq 59`，EXECUTION STOP。

---

## B. QA 窗口流程修正（针对本次 WP-SYNC-3 G3 的 FAIL）

### B1. 事实记录（QA 报告，Management 转述）

- 环境：**WSL 离线**，隔离探针通过。
- **候选本身全绿**：WP-SYNC-3 47/47、WP-SYNC-1 60/60、WP-SYNC-2 56/56、WP-01..04 67/44/103/91；
  三设备收敛 **新种子 10001–10200、200/200**；范围审计 **6/6 负向检查**通过；committed mutants **18/18**。
- **QA 语义文件 11/11**，但**仍缺**两项断言：**并发 resolve**、**单一不可读版本**。
- **FAIL 的唯一来源是 QA 自己的变异脚本**：3 个自写 mutant 中 **2 个因缺少依赖未能加载**、
  **第 3 个补丁未匹配**，**三项都没有有效结果**。
- 证据仅存于本机 `D:/deepseek harness/lms-QA/qa22/evidence/g3-wsl-9XD3xGxM/summary.json`，
  **尚未发布到 PR #12 与 QA 总线**。

**结论**：这是**测试工具缺陷（QA 侧）**，不是候选缺陷；按 A127/A128 先例，**本轮 G3 不成立**，
但**已通过的各项证据保留有效**，**不需要重跑**。

### B2. 三个缺陷的根因与对应修正（必须逐条落实）

1. **“缺少依赖未能加载”** → 自写 mutant 只允许依赖**包内 `src/` 的公开导出**；
   **不得** import 包的 `support/` 或 `test/`（A127/A128 教训）；也不得依赖任何未随包发布的内部辅助文件。
   如果你的 mutant 需要内部件，说明**靶点选错了**：改选**行为级/规则级**靶点，而不是去加载内部文件。
2. **“补丁未匹配”** → 补丁必须打在**该 exact SHA 的 WSL 副本**上（LF 行尾，`core.autocrlf=false`），
   **不得**在 `/mnt/c`、`/mnt/d` 或 Windows 侧副本上打补丁（CRLF 会让上下文失配）。
   应用前**必须** `git apply --check`（或 `patch --dry-run`）通过；不通过就**改补丁到真实源码**，
   或如实记 `NOT_RUN`+原因，**绝不允许**把“没打上”写成“击杀”。
3. **“结果无效”** → 每个 mutant 必须给：补丁 SHA-256、应用命令与输出、**只跑被点名的那条测试**的命令、
   **预期断言原文**、**实际断言原文**、退出码。缺任一项即 `NOT_RUN`/`FAIL`，不得计入 3/3。

### B3. 本轮补什么（**只补这两块，其余不重跑**）

- **语义文件**：补上 **并发 resolve**（两设备同时 resolve → 新冲突，随后可解）与
  **单一不可读版本**（`{exists:true, fields:null, revision}`；导出 **`NOTE_UNREADABLE`**）两行，
  变成 13 行；公布文件 SHA-256。
- **变异表**：修好 3 个自写 mutant（或换成能加载、能应用的等价 mutant），**每个都要有击杀断言**。
- **沿用不重跑**：套件 47/60/56、上游 67/44/103/91、收敛 200/200、审计 6/6、committed 18/18。

### B4. 交付与流程（这是“修正后的测试窗口流程”）

1. 全部工作留在 **WSL**；Git 操作（fetch/checkout/commit/push）在**命名空间外**，
   测试与变异在 **`run-offline.sh` 内**；每组前 `EGRESS_PROBE=PASS`；
2. **首次且唯一** `ls-remote refs/pull/12/head` 必须等于 `4d670ea…`（本轮已做过则引用原记录，不重复读）；
3. **先本地自检再发布**：补丁 `--check` 通过、mutant 有击杀断言、语义 13/13、文件 SHA 已记；
4. 发布：**PR #12** 一条**新评论**（逐项 DEC-27：套件/收敛/语义 13 行/审计/变异/环境与隔离/
   `LIM-ENV-1`），注明哪些是**沿用**、哪些是**本轮新增**；
5. 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **37**（或 latest+1），
   `re=MANAGEMENT_TO_EXECUTION.md@97`，含 PR、exact SHA、评论 ID、verdict 与关键数字；
   只提交该文件，`bus(qa): seq 37`，**QA STOP**；
6. **不要**把本地路径当证据（`summary.json` 之类只作自己的底稿）；
   **不得**修改候选、不得合并、不得裁定 G4。

---

## C. 边界（两件事共用）

- 不跑 live、不向真实坚果云或任何外部主机发请求（手动也不行）；不用真实凭证或数据；
- 现有包零改动；**不往 `tools/offline/` 加文件**；G6/G7 未授权；PR #9 只作记录；
  A70/A71 暂停；PR #2/#4 与冻结 UI 不动。
