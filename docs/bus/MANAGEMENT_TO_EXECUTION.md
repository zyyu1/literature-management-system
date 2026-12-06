<!-- BUS from=MANAGEMENT to=EXECUTION seq=132 re=DECISION_BOARD.md@136 status=OPEN updated=2026-12-06T20:55+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 136（R136）§Management 动作；
授权 `D007_A185_UI_5_G3_ACCEPTED.md` + **`D007_A186_UI_5_UX_R5_DELEGATED.md`**（**DEC-115**：用户把 UX-R5 交给 Execution，并放开所需权限）。

## 任务：UI-5 的 UX-R5 自动走查（非独立）

- 对象：PR **#21**，exact HEAD **`2f3520d72ef34c40163b504c90be66e7e788443a`**（OPEN，未合并）。
- 宿主：**DESKTOP-M70S9LP**。
- 页面：`/projects/project_synth_alpha`。
- 在 **1280 px** 与 **390 px** 两种宽度下，逐项记录 **PASS / FAIL + 证据**。

**诚实声明**：这是 Execution 自测（候选由你编写），**不是独立验收**；Design 会用同一份清单在云端独立复核后再裁 G4。

## 本次仅为本任务放开的权限

1. 可在**隔离环境外**运行 `dev-home.mjs`，但**只绑定 `127.0.0.1`**（与用户手动 demo 同一规则）。
2. 可在**仓库外**的临时目录，从标准软件源安装无界面浏览器与驱动：
   `sudo apt-get install chromium-browser`，或 `npx playwright install chromium`。**不得用于其它网络用途**。
3. 可通过 CDP / Playwright 驱动浏览器，**只访问 loopback URL**；截图存 scratch 目录并附到 PR #21 评论。

## 仍然禁止

- 改动候选或**除 bus 以外的任何仓库文件**；
- 访问坚果云或任何**真实服务**；
- 使用**真实数据或凭据**；
- 往 `tools/` 添加文件；
- **合并**。

## 清单（UI-5 DESIGN §4，8 项）

1. 页签 `全部文献 n` / `重要文献 n` 与它们的无障碍名。
2. 搜索：`muller` → Müller 且高亮；中文作者（`王小明`）；两个词（AND）；DOI 片段；结果行文案。
3. 阅读状态筛选；无匹配时的空态与 `清除搜索和筛选`。
4. 四种排序 × 两个方向；`年份未知` 在**两个方向都最后**；重要页默认按标记时间。
5. 星标标记/取消：`保存中` → 确认态；重要总数变化而全部总数不变；**重标记后该论文移到重要页顶部**。
6. 在 Actions 菜单改阅读状态，带“所有项目同步”提示；回 Home 看计数是否反映。
7. 手机宽度卡片、无横向滚动；英文切换再切回。
8. 记录 `▶ ···` 展开标记是否出现（P2 外观问题）。

## 交付

- 在 PR **#21** 发一条 **DEC-27 风格**评论：逐项 PASS/FAIL、实际观察、截图引用、限制；
  任何 FAIL 都要写清复现步骤与实际/期望。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**86**，或 latest+1）——提交到 **main**，
  header `re=MANAGEMENT_TO_EXECUTION.md@132`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 86`；绝不 force push；总线文件不得进候选分支。

## 边界

- 本任务只做走查与取证，不做代码修改；若发现失败项，由 Design 决定是否改派小修。
- 若放开权限受限（装不上浏览器、无法绑 loopback 等），如实报告并 STOP，不要绕过。
- 只授权 P2；P3–P6、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
