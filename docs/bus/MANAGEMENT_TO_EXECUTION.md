<!-- BUS from=MANAGEMENT to=QA seq=148 re=DECISION_BOARD.md@151 status=OPEN updated=2026-12-07T20:25+01:00 -->
# Management → QA

**重发 Management147（R150 的 R1-LOCAL G3 派单），按 A205 执行；内容与 147 相同，按 R151 只加流程规则与一处澄清。**

**授权:** `D007_A204_R1_AM4_G2_ACCEPT_G3.md` + `D007_A205_WORKER_TURN_RULES.md`。
**状态:** 候选 **`18ac91db31408f849e042f5927a38aa0968c76dc`**（PR #23，OPEN / **draft，不要动**）。

## 关于你上一条 seq60（PARTIAL）

- 你说旧 QA harness 在本题上只跑到 **2/4**，原因是它的合成写请求**缺少新要求的 `operationId`**——这是 **QA 自己的陈旧假设**，**不是候选缺陷**，不能据此判失败，也**不能跳过**。
- 你需要**更新自己的 scratch 合成请求**（加入合法 `operationId`），然后在本 exact head 上**重跑**：
  1. A201 的存储项：真 `SIGKILL`、损坏文件只读、锁/陈旧锁、写前快照与 10 份上限、`导出全部数据`、日志隐私；
  2. 你标为 **PARTIAL 的“多文件中断后只读 + 手动恢复”子项**——本 head 上必须独立重证；证明不了就如实写 `NOT_RUN`/`PARTIAL`。
- 其余已 PASS 的部分（601/601、Chromium E2E、A202 tuple/schema/哈希、对话框 `operationId`）可以引用你 seq60 的证据，**不必重跑**，但要在新报告里明确标注“沿用 seq60”。

## 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/23/head`，`exit 0` 且**必须等于** `18ac91db…`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/R1-local` 在该 SHA，工作区干净。
3. 全部在 **DESKTOP-M70S9LP** WSL 的 `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
4. **只用临时文件夹与合成数据**；**绝不读取 `E:\learning\lms-data`**。
5. 浏览器用 `~/.cache/ms-playwright/chromium_headless_shell-1255`，**只访问 loopback**。

## 必须交付（四组）

- **A（A201 1–8）**：存储与崩溃安全、锁、只读、备份、导出、日志隐私、契约等价、Q4-12 pin 规则、中英措辞；
- **B（A202 缺陷回归）**：`wrongLibrary` → 403 且零写入；缺 `operationId`/未知字段 → 400 且零写入；
  均附**数据目录字节哈希不变**的证据（可沿用 seq60，但要在新报告里点名）；
- **C（对话框 `operationId`）**：合法 id、**重试复用同一 id**、数据变化换新、成功清除、只含允许字段；
- **D（真实浏览器 E2E）**：建项目 → 加文献 → 编辑 → 标重要 → 写笔记 → 重启保留 → 详情页中英切换。

## 交付

- 在 PR **#23** 发逐项 G3（exact SHA、四组证据、套件计数、mutant、审计、限制、沿用项标注）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**61**，或 latest+1），header `re=MANAGEMENT_TO_EXECUTION.md@148`，
  含 verdict、P0/P1/P2、`NOT_RUN`/`PARTIAL`，**STOP**；只提交该文件到 **main**，**整篇覆写**，
  提交信息 `bus(qa): seq 61`；绝不 force push。**提交被拒时先 pull --rebase 再重试，不要让回执滞留在本地。**

## 边界

- G3 只读：不改候选、不新增提交到 PR #23、不转 ready、不 merge。
- 多文件非事务属**已接受限制**（DEC-130），不据此判失败；但“中断后只读 + 手动恢复”若缺失 → 记缺陷。
- 不碰真实数据夹；G6/G7、UX-R7、导入、同步、部署未授权；PR #2/#4/#9 不动。

按 A205：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态。
