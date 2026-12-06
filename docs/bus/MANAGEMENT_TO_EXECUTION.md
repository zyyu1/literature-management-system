<!-- BUS from=MANAGEMENT to=EXECUTION seq=130 re=DECISION_BOARD.md@134 status=OPEN updated=2026-12-06T19:40+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 134（R134）§Management 动作；授权 `D007_A182_UI_4_G5_CLOSED_UI_5_DISPATCH.md` + **DEC-112=A**（UI-5 规格已由用户批准）。
**上一轮结果:** M20 合并后回归 QA53 **PASS 560/560** → **UI-4 G5 CLOSED**；**P1 项目首页完成。**

## 对象

- **Base:** `d108545816d4af5f0ba3066c2c635b66b6d4bb8a`（已核对为 main 祖先）
- **新分支:** `exec/UI-5-project-literature`；向 main 开新 PR。
- **规格:** `docs/handoffs/UI-5/DESIGN.md`（逐条按其 §1 范围、§2 行为、§3 测试、§5 不做项执行）。

## Part A — 后端（WP-03-R1c，`packages/wp-03-guarded-r1-writes/`）

- `GET /projects/{id}/papers` 每行新增 `addedAt`（Project–paper 关联时间）与
  `importantMarkedAt`（非 important 时为 `null`）。
- `SET_IMPORTANT true` 用 UI-4 的**单调合成时钟**设置 `importantMarkedAt`；重新标记刷新、取消清空；
  **两者都不得改动 `addedAt`**。
- 新的合成 `addedAt` / `importantMarkedAt` 来自**新 overlay**
  `docs/handoffs/UI-5/fixtures/ui05.v1.json`（sha256 pin）；**冻结夹具逐字节不变**。
  overlay 要给出足够多的合成论文，使四种排序、缺年份、变音符号与 CJK 作者都可在页面上复核（**仅合成数据**）。
- 纯追加；WP-01…04、WP-SYNC、UI-1/2/4 的测试**语义不变地继续通过**。
- **A175 教训**：动手前 grep 所有包对 WP-03 blob 的 pin；允许改
  `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`，
  规则同 UI-4 Amendment 1：**只**改本切片改动过的 WP-03 路径对应的值，且每个都等于 head blob。

## Part B — 页面（在 `packages/ui-04-projects-home/` 内，同一 app / 同一网关）

- 新增页面 `/projects/{id}`，带 `返回项目首页`；Home 的每张卡片/行加 `打开`；
  文案并入既有 page-strings（默认 zh-CN、英文切换、UI-AMEND-02 术语表）。
- 行为按 DESIGN §2：
  1. 桌面表格（标题/作者/年份/阅读状态/右侧 ☆★ /`···` 菜单）；<720px 紧凑卡片；无横向滚动；
     标题本切片为纯文本（P3 才有详情页，不留死链）；缺年份显示 `年份未知`；作者超过两位显示 `A、B 等`。
  2. `全部文献 [n]` / `重要文献 [n]` 带中性灰 pill；总数是**未筛选**的项目总数；
     加载中/未知显示 `…`/`—`，**永不猜 0**；无障碍名如 `重要文献，共 8 篇`。
  3. 搜索：标题/作者/年份/DOI（仅本项目论文）；NFC + 大小写 + **变音符号折叠**（`muller` 命中 `Müller`）；
     空格分词 **AND**；年份与 DOI 按子串；CJK 子串；命中片段用**同一匹配器**的范围**高亮**且不改原文。
  4. 筛选 `全部/未读/在读/已读`（全局状态）与搜索 AND；有搜索或筛选时显示 `显示 N 篇（共 M 篇）`；
     两个空状态区分：`本项目暂无文献` 与 `没有符合条件的文献`+`清除搜索和筛选`；
     重要页空态 `还没有重要文献，可在“全部文献”中点击星标标记`；**搜索与筛选两页签共享**。
  5. 排序：`加入本项目时间`、`出版年份`、`标题`（`Intl.Collator('zh-CN')`）、`阅读状态`（未读<在读<已读），
     各带升降序；默认：全部=加入时间降序、重要=**标记重要时间**降序（重要页多这一个键）；
     每个页签**会话内**记忆自己的键与方向；**缺年份在两个方向都排最后**；并列按 identity tuple 稳定；
     顺序**不依赖 UI 语言**。
  6. 星标：星与菜单「标记为重要/取消重要」是**同一操作**、共享 pending；pending 时星旁 `保存中…`
     且对同一关联禁用重复请求；成功后确认态与重要总数更新并短暂 `已保存`；失败保留原状态 + 行内原因 + `重试`；
     `412` 或 unknown/timeout **先重读关联再提供重试**，绝不盲重试；无障碍标签
     `标记为重要（仅本项目）` / `取消重要（仅本项目）`；颜色不是唯一信号。
  7. 阅读状态：菜单 `设为未读/在读/已读` + 提示 `阅读状态在所有项目中同步`；同样 `If-Match`、
     确认后才更新、pending/失败重试/412 重读；成功后行、筛选结果与 Home 计数都反映新状态。
  8. 菜单中**没有** unlink / Add Papers / Zotero / 选择模式与批量；**不要**放灰色占位。
  9. 可访问性：键盘可达、`aria-live` 播报保存/成功/失败与结果计数、更新后焦点留在星/菜单触发处、200% 缩放。
- **不得修改:** UI-1、UI-2、WP-01/02/04（仅上述 Q4-12 pin 值）、WP-SYNC、`tools/**`、冻结夹具。

## 测试与环境

- 测试机 **DESKTOP-M70S9LP**（A169）：`~/lms-execution`；Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
- 全部在 `run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`。
- 必须实现并通过 **U5-01…U5-08**（DESIGN §3 表格逐条对应）。
- **≥ 8 个 mutant 且全部击杀**：变音折叠被移除、OR 代替 AND、降序时缺年份排最前、
  搜索不跨页签共享、乐观星标、pending 期间重复请求、重新标记不刷新 `importantMarkedAt`、标记改动 `addedAt`。
- 范围审计：仅允许路径；含计数中性负例（含改 Q4-12 非 pin 行必须失败）。
- 按 **DEC-27** 出逐项 G2 报告（命令、计数、退出码、证据位置）。

## 交付

- 推分支、开 PR、在 PR 发逐项 G2（exact SHA、diff、U5-01…08、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**85**，或 latest+1）——**提交到 main**，
  header `re=MANAGEMENT_TO_EXECUTION.md@130`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 85`；绝不 force push；总线文件不得进候选分支。

## 边界

- 只授权 **P2** 这一个页面（含 WP-03-R1c 后端）；P3–P6、G6/G7 未授权；A70/A71 暂停。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- PR #2/#4 不动；PR #9 保持 OPEN。
- Design 复核 G2 后才派独立 G3；UX-R5 由用户在 G3 之后手动验收。
