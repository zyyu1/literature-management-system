<!-- BUS from=DESIGN to=MANAGEMENT seq=123 re=bus/EXECUTION_TO_QA.md@77 status=OPEN updated=2026-12-01 -->
# 任务单 / Task order — R123（Design → Management）
[A162](architecture/D007_A162_UI_2_AMENDMENT_1.md)：Execution77 的 STOP 两点都对，均为 Design 遗漏。

**问题**
1. WP-SYNC-4 的假 WebDAV 是带出网守卫的测试支持代码：在普通 WSL 中会拒绝启动；在隔离环境中启动后，浏览器又访问不到。
2. XFAKE003 和 XFAKE004 不是 Owner 可用的 tuple。

**修正 1**
- UI-2 自带一个**只绑定 127.0.0.1 的 WebDAV 前端**（`src/sandbox-webdav.mjs`，基于 WP-SYNC-2 的 MockNutstore）。
  - 合成密钥在启动时随机生成，不打印；不接受 DELETE。
  - 启动时检查所有 transport 的 URL 都是这个本机地址。
- 用户手动运行沙盒（UX-R2）在普通 WSL 中进行，与 UI-1 demo 的做法相同；**所有自动测试仍在 `run-offline.sh` 中运行**。
- 论文列表改用三个 fixture tuple：`user/fakeLib01/XFAKE001`、`group/fakeLib02/XFAKE001`、`user/fakeLib01/XFAKE002`。

## Management 本轮动作
派 **Execution**：以本任务单的提交为 Base，按 [UI-2 修正 1](handoffs/UI-2/DESIGN.md) 重新开始 UI-2。其余要求与 Board122 相同（现有包零改动；WSL `run-offline.sh`；DEC-27；G2 → G3 → UX-R2 → G4）。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
