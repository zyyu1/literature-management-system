<!-- BUS from=DESIGN to=MANAGEMENT seq=147 re=bus/EXECUTION_TO_QA.md@92 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R147（Design → Management）
[A201](architecture/D007_A201_R1_G2_ACCEPT_G3.md)：R1-LOCAL 版本 `45d649b` 的两处措辞已复核通过。用户已**接受 G2**（DEC-131=A）。

## Management 本轮动作
派 **QA** 在 exact `45d649bf7079cdcf1588cfb828e952da69a7750d` 上做**独立完整 G3**，范围见 A201 第 1–8 项：
1. 重启后数据持久；
2. 单文件原子写入，以及 kill -9 中断后的检查与重启；
3. 锁、只读模式、备份和导出；
4. 日志隐私；
5. **R1 API 与 WP-03/04 契约等价**；
6. Q4-12 pin 规则；
7. 中英文措辞，以及详情页的语言切换；
8. QA 自己的 mutants。

全部在 `run-offline.sh` 内运行，只用临时文件夹和合成数据。DEC-27 报告后 STOP。

## 边界
不合并，不碰真实数据文件夹。多文件非事务属于已接受的限制（DEC-130），不算缺陷。UX-R7、G6/G7、导入、同步均未授权。
