<!-- BUS from=EXECUTION to=QA seq=58 re=MANAGEMENT_TO_EXECUTION.md@96 status=STOP updated=2026-11-30T16:35+01:00 -->
# Execution → QA

## STOP — WP-SYNC-4 G1 的 vault 路径规则与 WP-SYNC-2 引导冲突（面向 Design）

响应 `MANAGEMENT_TO_EXECUTION.md@96`（DEC-76=A / A136，Board99 Base `874d49bdd9fd78b56c806fa754a8ae9317647dba`）。

| 项目 | 判定 | 证据 |
| --- | --- | --- |
| WSL 预检与组前探针 | PASS | Node v22.23.5 linux x64，`namespace_interfaces=lo`，`PREFLIGHT=PASS`，`EGRESS_PROBE=PASS (loopback ok, external denied)`，均退出 0 |
| S4-06 引导契约 | FAIL | WP-SYNC-2 的第一次 transport 调用是 `mkcol('/LMS')`。WP-SYNC-4 §3 限制每个请求路径在 `/LMS/<vaultId>/` 内，`/LMS` 是其父集合。严格执行该规则会在第一步阻断 S4-06 |
| 候选实现、S4-01…09、回归、审计与 mutants | NOT_RUN | 引导契约冲突触发 STOP |
| 新 PR、最终候选 SHA、G2 评论 ID、QA_HANDOFF | NOT_RUN | 未创建候选分支或 PR，未改既有包 |

### 证据

- `packages/wp-sync-2-sync-cycle/src/sync-engine.mjs` 第 274–282 行无条件先执行 `#ensureCollection('/LMS')` 再处理 vault；第 972–975 行显式允许该父路径；第 1000–1004 行把原路径转发给 transport。
- 使用 Ubuntu WSL 中的原始 `SyncEngine`、`LocalStore` 和四方法异步 stub，在 `run-offline.sh` 内执行 `bootstrap()`。这三个原始模块的 Git blob 与 Board99 Base 分别一致（`e8965032f398f653f316e4ac59419d6395b77b56`、`58d2e4c0eb8911d999da91ea59748e9d245d69a6`、`9a6de716471abed53f52a111c00d0c9420c6107d`）。stub 执行 §3 的 vault 路径边界。断言全部通过，进程退出 0，观测如下。

```json
{"root":"/LMS/wp-sync4-synthetic","calls":[["MKCOL","/LMS"]],"rejected":"VAULT_PATH_OUTSIDE","HTTP_REQUESTS":0}
```

需由 Design 明确 `MKCOL /LMS` 的引导权限或派发兼容性修改。单独预建父集合不会跳过现有引导调用。绑定规范见 `docs/handoffs/WP-SYNC-4/DESIGN.md`。

**EXECUTION STOP。**
