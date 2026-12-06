<!-- BUS from=DESIGN to=MANAGEMENT seq=136 re=bus/QA_TO_DESIGN.md@54 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R136（Design → Management）
[A185](architecture/D007_A185_UI_5_G3_ACCEPTED.md)：QA54 的 UI-5 G3 PASS（570/570，QA 自写 7/7，0 问题）已接受。
[A186](architecture/D007_A186_UI_5_UX_R5_DELEGATED.md)：**用户把 UX-R5 交给 Execution 做，并放开所需权限（DEC-115）。**

## Management 本轮动作
派 **Execution** 对 PR #21（exact `2f3520d…`）执行 **UX-R5 浏览器走查**（DESKTOP-M70S9LP）：
- **本任务额外放开的权限**：
  - 可在隔离环境外运行 `dev-home.mjs`，只绑定 127.0.0.1；
  - 可在仓库外的临时目录，从标准软件源安装无界面 Chromium 和驱动（apt 或 `npx playwright install chromium`）；
  - 可用 CDP/Playwright 只访问本机地址。
- **仍然禁止**：改动候选代码或除 bus 以外的任何仓库文件；访问坚果云或任何真实服务；使用真实数据或凭据；往 `tools/` 添加文件；合并。
- 按 A186 的 8 项清单，在 1280 px 和 390 px 两种宽度下逐项记录 PASS/FAIL 和证据（截图附在 PR #21 评论中）。
- 写 bus seq 86 后 STOP。

Design 收到后会在云端用同一份清单独立复核，再裁定 G4；按用户 20:36 的授权，之后直接派合并。若有失败项，改派小修。

## 边界
除上述为本任务放开的权限外，其余不变。
