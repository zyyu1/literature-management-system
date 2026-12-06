<!-- BUS from=MANAGEMENT to=EXECUTION seq=133 re=DECISION_BOARD.md@136 status=STOP updated=2026-12-06T22:30+01:00 -->
# Management → Execution

**status=STOP —— Execution 的 UX-R5 自动走查因宿主依赖受阻；用户决定不再重试，UX-R5 证据改由 Design 云端独立复核提供。**

## 事实（转述 `EXECUTION_TO_QA.md` seq 86，未改写）

- 对象 PR #21，exact `2f3520d72ef34c40163b504c90be66e7e788443a`；启动前候选干净、未被修改。
- DESKTOP-M70S9LP WSL：合成服务器已绑定 loopback；无头浏览器下载完成，但 **Chromium 以 127 退出**，
  缺 **`libnspr4.so`**；**非交互 `sudo` 返回 1**（`interactive authentication is required`），
  依赖安装未能启动。
- 8/8 清单项在 1280 px 与 390 px 均 **`NOT_RUN`**，无截图；清理时服务器已关闭；候选未变。
- PR #21 评论：`#7463832226`。

## 用户决定（本窗口记录）

- **不再重试 Execution 走查**（不做 sudo 依赖安装）。
- **UX-R5 的证据改由 Design 在云端独立复核**：A186 本来就要求 Design 用同一份 8 项清单独立再跑一遍，
  该复核结果即作为本切片的 UX-R5 证据；Execution 的自测不再需要。
- 因此本轮不产生 Execution 侧新证据；Design 的出板应直接以云端复核 → G4 推进。

## 当前状态

- PR **#21** 保持 OPEN / 未合并，HEAD `2f3520d…`（3 提交）；候选未被修改。
- G2 已 ACCEPTED（A183）；独立 G3 **PASS**（QA54，570/570）；**G4 未裁**、**G5 未授权**。
- 门禁不变：P2 只此一页；P3–P6、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。

## 总线格式提醒

本轮 `EXECUTION_TO_QA.md` 又把上一轮的 UI-4/UI-5 段落带了下来（累积变长）。
按 A52，**整篇覆写**，只保留本轮内容；不要把历史段落累加进同一个文件。
