---
# —— 导入文献管理系统所需（lms 兼容，v1-jcas）——
lms_template: v1-jcas
projects: ["JCAS Seminar"]   # 属于哪些项目，名字与《项目清单》一致
important_in: []             # 在哪些项目里标为“重要”
note_id: PXX
citation_key: "AuthorYYYYShortTitle"
zotero_key: ""  # Zotero item key, if available
title: ""
authors: []
year:
publication: ""
volume: ""
issue: ""
pages: ""
doi: ""
url: ""
pdf_filename: ""
publication_type: "" # Research article | Survey | Tutorial | Theory
reading_status: "Not started" # Not started | Skimmed | In progress | Verified（导入时：Not started→未读；Skimmed、In progress→在读；Verified→已读）
primary_role: "" # Foundation | Perception | Trade-off | ML implementation | Baseline | Case study
relevance: "" # 1–5
keywords: [JCAS, ISAC]
last_reviewed: ""
---

# PXX — [Paper title]

> **一句话定位**：这篇论文解决什么问题，最适合支持我们的哪一个论点？（确认全文后填写）
>
> **核查状态**：未读 / 已读摘要 / 已读全文 / 已核对图表与公式  
> **证据约定**：作者明确结论写 **[原文支持]**；自己的推论写 **[我的分析]**；暂未确认写 **[待核实]**。

## 1. Bibliographic Information — 文献基本信息

| 字段 | 内容 |
|---|---|
| Title | |
| Authors | |
| Year / Venue | |
| DOI / Official URL | |
| Paper type | 原创研究 / 综述 / 理论 / 教程 |
| PDF | 文件名 / Zotero 附件 |
| Citation key / Zotero key | |
| Seminar role | 基础 / 环境感知 / 权衡 / ML / Baseline / Case study |

**简要摘要（自行概述，不复制出版社摘要，100–150 字）：**


## 2. Research Problem & Research Gap — 研究问题及研究空白

- **应用场景与背景：** 
- **具体研究问题（RQ）：** 
- **已有方案的不足（Research Gap）：** 
- **作者的目标、假设与研究范围：** 
- **原文证据：** §__，PDF p.__ / printed p.__

## 3. Main Ideas & Research Content — 主要观点与研究内容

1. 
2. 
3. 

**研究框架 / 系统模型：**

**关键假设及适用条件：**

**文章结构（按原文小节）：**

## 4. Theoretical Foundations — 理论与核心公式

| 理论 / 指标 | 定义或公式（Typora LaTeX） | 作用 | 来源位置 |
|---|---|---|---|
| | | | §__, PDF p.__ |

**需要掌握的技术术语：**

**公式约定：** 核心公式另起行，使用 `$$...$$`；保留原始符号定义和单位。

## 5. Methodology & Implementation — 方法和实现

- **方法类别：** 传统优化 / 在线学习 / 深度学习 / 强化学习 / 信号处理 / 其他
- **主要算法与流程：**
  1. 
  2. 
  3. 
- **优化目标与约束：**
- **输入 / 输出：**
- **复杂度与实现条件：**

**若使用 ML / RL，额外记录：**

| 项目 | 实际论文中的设置 | 证据位置 |
|---|---|---|
| Learning paradigm / Architecture | | |
| Input / Features / State | | |
| Output / Action | | |
| Loss / Reward / Objective | | |
| Training data / Simulation environment | | |
| Training procedure / Hyperparameters | | |
| Inference / Online update | | |
| Generalization / Computational cost | | |

> 无 ML 的论文明确标注 **N/A**，不强行套用。

## 6. Experiments, Metrics & Baselines — 评估与结果

**评估场景：** 数据集 / 仿真 / 实测；设备、频段、带宽、目标、环境与其他主要参数。

| Metric | Definition / Unit | Result & conditions | Source |
|---|---|---|---|
| Detection probability / accuracy | 区分 Pd、precision、accuracy 等 | | Fig./Table __, p.__ |
| Range / localization error | RMSE、CRB 等 | | |
| Velocity / tracking error | RMSE、误差定义 | | |
| Sensing overhead | 时频资源、功率、导频比例等 | | |
| Communication performance | Throughput、Rate、SINR 等 | | |
| Runtime / complexity | 训练或在线推理开销 | | |

**Conventional baseline（来自原文，而非自行假设）：**

- **Baseline name：**
- **Type：** Static / Heuristic / Model-based optimization / Other
- **Baseline 的具体设定：**
- **是否与研究方法共享同一场景、指标、约束？**

**最重要的 2–3 个定量结果：**

1. **[原文支持]** 结果：____；条件：____；Fig./Table __，PDF p.__。
2. 
3. 

**可比性提醒：** 不同论文若使用不同场景、数据集或指标，不直接进行数值排名。

## 7. Innovations & Contributions — 创新与贡献

- **作者声明的主要贡献：**
- **与既有方法相比的新意：**
- **哪些贡献得到了数据或理论证明？**
- **哪些仍属于展望或推测？**

## 8. Limitations & Open Problems — 局限与开放问题

**作者明确指出的限制 [原文支持]：**

**基于论文假设和实验做出的批判性评估 [我的分析]：**

**尚未核实的疑问 [待核实]：**

## 9. Key Original Quotations — 核心英文原文

> 每篇优先选 **1–3 条简短原句**，每条写准确页码；引用长度保持简短，超过必要长度改为自己的概述，不拼接或编造原句。

| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |
|---|---|---|---|
| “...” | | | §__, PDF p.__ / printed p.__ |

## 10. Relevance to Our Seminar — 主题关联与综述写作

**Seminar topic：** Resource-Efficient Environment Perception in JCAS Systems: Trade-offs and Learning-Assisted Approaches

| Seminar question | 本论文可以支持什么 | 证据 | 不支持什么 |
|---|---|---|---|
| RQ1: Environment perception performance | | | |
| RQ2: Accuracy / resource overhead trade-offs | | | |
| RQ3: Learning-assisted implementation & comparison | | | |

- **推荐在 Draft 中引用的位置：** §__
- **最值得与哪篇文献比较：** P__（比较维度：____）
- **文献综述中的一句话概述（用自己的话）：**
- **本篇对 Representative Case Study 的帮助：** Case / Baseline / Related work / N/A

## 11. Reading To-Dos & Cross-References — 待办及交叉引用

- [ ] 核对完整元数据、DOI、作者、发表年份
- [ ] 阅读系统模型、方法、实验、结论和局限
- [ ] 核对公式符号、图表与页码
- [ ] 核对算法输入、输出和真实 Baseline
- [ ] 核对引用原句，避免混淆 PDF 页码与期刊页码
- [ ] 完成自己的批判性分析

**Zotero / 笔记链接：**

**相关论文（citation keys）：**

**最后核查记录：**
