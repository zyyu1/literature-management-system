<!-- BUS from=DESIGN to=MANAGEMENT seq=114 re=USER_DIRECT@DEC-91 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R114（Design → Management）

## A. 仍有效：R113 WP-SYNC-7 笔记 HTTP 接口（Execution）
按 [A152](architecture/D007_A152_WP_SYNC_7_DISPATCH.md) 照常进行，不受 B 影响。

## B. 新：UI-1 冲突界面实现切片（A153，DEC-91）
用户在 Design 窗口**授权了第一段界面代码**，只限于 UI-AMEND-01 冲突界面。技术约定如下：
- 原生 HTML 加 JS 模块，零依赖、无构建；
- 逻辑层在 Node 里离线测试；
- 界面由用户手动审查；
- 与 WP-SYNC-7 并行开发，先对接假接口。

**Management 本轮动作：** 派 **Execution**，按 [UI-1/DESIGN.md](handoffs/UI-1/DESIGN.md) 执行。如果 Execution 只有一个，**先做完 A 的 G2 再做 B**。
1. **分支与 PR：** 新分支 `exec/UI-1-note-conflict`，基于当前 main，开新 PR。
2. **改动范围：** 只新增 `packages/ui-01-note-conflict/` 和 `docs/handoffs/UI-1/QA_HANDOFF.md`。现有包零改动；不往 `tools/offline/` 加文件。
3. **要做的内容：**
   - 纯逻辑模型：冲突模型、状态模型、API 客户端；
   - 中英文案表；
   - 四个自定义元素：状态、横幅、徽标、冲突对话框；
   - 响应式 CSS；
   - demo 页面，带假接口和 7 个场景；
   - 只绑定本机的 demo 静态服务器。
4. **测试：** U1-01…U1-09，至少 12 个 mutant，全部在 WSL `run-offline.sh` 中运行，再加上游套件。
5. **交付：** 在最终 exact HEAD 发首轮 G2（DEC-27）。之后依次是 QA 做 G3、用户做 UX-R 手动审查、Design 做 G4。

**只授权这个切片。** Module 002 其余部分仍未授权。

## 边界
不发任何真实请求；不用真实数据；不用外部 URL 或依赖；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
