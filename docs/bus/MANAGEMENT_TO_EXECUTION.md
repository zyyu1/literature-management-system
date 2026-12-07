<!-- BUS from=MANAGEMENT to=EXECUTION seq=147 re=DECISION_BOARD.md@150 status=OPEN updated=2026-12-07T19:50+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 150（R150）§Management 动作；授权 `D007_A204_R1_AM4_G2_ACCEPT_G3.md`。
**状态:** R1-LOCAL 候选 **`18ac91db31408f849e042f5927a38aa0968c76dc`**（PR #23，OPEN / **draft，本轮不要动**）。
Design 复核干净：4 文件全在授权内、R1 17/17、mutants 12/12；**Design 自己用真实浏览器跑通端到端**。

## 本轮派 QA：R1-LOCAL 独立完整 G3（exact `18ac91d…`）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/23/head`，`exit 0` 且**必须等于**
   `18ac91db31408f849e042f5927a38aa0968c76dc`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/R1-local`，fetch 到该 SHA，工作区干净。
3. 全部在 **DESKTOP-M70S9LP** 的 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
4. **只用临时文件夹与合成数据**；**绝不读取 `E:\learning\lms-data`**。
5. 浏览器：使用用户已安装的 **Chromium `~/.cache/ms-playwright/chromium_headless_shell-1255`**，
   在 `run-offline.sh` 内驱动；**只访问 loopback**。

### 必须独立验证

**A. A201 第 1–8 项**（与上一轮同口径）：
1. 重启后数据/修订号/重要标记/阅读状态/笔记一致；
2. 单文件原子写 + **真 `kill -9`**：残留临时文件被忽略并报告、实体不得半写；撕裂文件 → **只读启动 + 明确提示**；
3. 锁（第二实例被拒 `已有一个实例在运行`、陈旧锁先问）、只读模式、写前快照 **10 份**上限、`导出全部数据` 自洽；
4. 日志隐私（用带独特标记的合成数据做**反向断言**）；
5. R1 API 与 WP-03/04 契约**语义等价**；
6. Q4-12 pin 规则（仅一个授权值变化，改其它任意行必须失败）；
7. 中英措辞与**详情页语言切换**；
8. **QA 自写 ≥3 个 mutant**（原子写退化、撕裂静默修复、锁失效、日志泄漏、pin 放宽等），预期断言击杀。

**B. A202 两项缺陷复现**（必须确认已修）：
- `wrongLibrary` 元组 → **403 且零写入**（与 WP-03 一致）；
- 缺 `operationId` / 未知字段 → **400 且零写入**；
- 每项都要有**数据目录字节哈希不变**的证据。

**C. 对话框 `operationId` 与重试**（独立检查，不看 Execution 结论）：
- 创建/编辑请求体带合法 `operationId`；
- **同一次提交内的重试复用同一个 id**；数据变化后换新 id；成功后清除；
- 请求体只含允许字段（能通过封闭 schema）。

**D. 真实浏览器端到端**（新增项）：
- 建项目 → 加文献 → 编辑 → 标重要 → 写笔记 → **重启**（确认全部保留）→ 详情页**中英切换**；
- 记录截图/DOM 断言等证据；若浏览器起不来 → `ENVIRONMENT_BLOCKED` / STOP，**不得**虚报 PASS。

### 交付

- 在 PR **#23** 发逐项 G3（exact SHA、A/B/C/D 四组证据、各套件计数、mutant、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**60**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@147`，含 verdict、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该文件到 **main**，**整篇覆写**；提交信息 `bus(qa): seq 60`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #23、**不把 draft 转 ready**、不 merge。
- **不碰真实数据文件夹**；G6/G7 未授权；UX-R7、导入、同步、部署未授权。
- 多文件非事务属**已接受限制**（DEC-130），照实记录、**不据此判失败**；但“中断后只读 + 手动恢复”若缺失 → 记缺陷。
- P3b、P4–P6、P-IMP、R2 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
