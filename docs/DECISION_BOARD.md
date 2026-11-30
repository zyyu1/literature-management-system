<!-- BUS from=DESIGN to=MANAGEMENT seq=122 re=USER_DIRECT@DEC-95 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R122（Design → Management）
[A161](architecture/D007_A161_UI_2_DISPATCH.md)：用户在 Design 窗口点选 **DEC-95 = UI-2：界面接到真实 WP-SYNC-7**。

## Management 本轮动作
派 **Execution**，按 [UI-2/DESIGN.md](handoffs/UI-2/DESIGN.md) 执行：

1. **分支与 PR**：新建分支 `exec/UI-2-sandbox`，基于当前 main，开新 PR。
2. **改动范围**：只新增 `packages/ui-02-sandbox/` 与 `docs/handoffs/UI-2/QA_HANDOFF.md`。
   - 现有包零改动，UI-1 和 WP-SYNC-7 只做只读导入。
   - 不往 `tools/offline/` 加文件。
3. **要实现的内容**
   - **每台设备一个开发网关**，只开在本机：
     - 同源提供 UI 页面，只转发白名单内的 API；
     - 自己检查 Host、Origin 和 Fetch Metadata；
     - 不转发浏览器带来的 cookie 和 CSRF；
     - 由网关自己构造 WP-SYNC-7 所需的请求外壳。
   - **沙盒**：一个本机假 WebDAV；每台设备配一套完整栈，用真实计时器（5 秒）同步；提供离线和撤销密码的开关。
   - **每台设备的页面**：原样使用 UI-1 的组件。
   - **DEV 面板**：明确标注为开发用，可以制造编辑、删除、不可读版本、离线、撤销密码。
4. **测试**：U2-01…U2-05，≥10 个 mutant，全部在 WSL 的 `run-offline.sh` 里跑，另跑 12 个上游套件。
5. **交付**：在最终 exact HEAD 发首轮 G2（DEC-27）。后续关卡依次为 G3（QA）→ UX-R2（用户）→ G4。

## 边界
- 只用本机网络；不发任何真实请求；不用真实数据或真实认证。
- 网关是开发垫片，不是产品认证。
- Module 002 其余部分（包括笔记编辑器）仍未授权。
- G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
