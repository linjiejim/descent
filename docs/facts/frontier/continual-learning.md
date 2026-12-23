# frontier/continual-learning 事实底稿（写于 2026-12）

- [E] Kirkpatrick 等 2016 年公开、2017 年正式发表（EWC），https://arxiv.org/abs/1612.00796v1 、https://pubmed.ncbi.nlm.nih.gov/28292907/
- [T] Ilharco 等 2022（任务向量），https://arxiv.org/abs/2212.04089
- [R] Meng 等 2022（ROME），https://arxiv.org/abs/2202.05262
- [C] Cohen 等 2023（RippleEdits），https://arxiv.org/html/2307.12976
- [算] `src/widgets/frontier/continual-learning-core.ts`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 灾难性遗忘：学新任务时旧任务的知识突然丢失 | 定论 | [E] 引言 | 开：「the tendency for knowledge of previously learnt task(s) (e.g. task A) to be abruptly lost」 | 片 name，细究 |
| 2 | EWC 按参数对旧任务的重要性放慢它们的学习 | 论文方法 | [E] | 开：「slows down learning on certain weights」 | 片 ewc，细究 |
| 3 | 从同一个预训练模型分别微调，任务向量 = 微调后减微调前。论文中调整权重后相加可改进多项任务，反向往往降低该任务成绩 | 一项研究 | [T] 摘要、实验 | 开（摘要即结果陈述） | 片 merge，细究 |
| 4 | ROME 在中间层前馈模块改写一条事实 | 一项研究 | [R] 摘要 | 开 | 片 edit，细究 |
| 5 | 改一条事实后相关推论常没跟着改；上下文编辑的简单基线得分最高 | 一项研究 | [C] 摘要、结果 | 开：「fail to introduce consistent changes」 | 片 ripple，细究，小测 |
| 6 | 部署后模型参数一般不随对话改变；可从外部记忆把旧信息带回新对话的上下文 | 主流做法 | 前面课 pretraining/in-context 已讲 | 推理 | 片 frozen，哪里会错 |
| 7 | 从 5 个旧点有放回抽 16 次，占每批 32 个的一半，甲回升但比学完甲时低超过 10 个百分点（两个种子） | 实测 | [算] `run` | 推导（测试断言） | 押注题 |
| 8 | 让大模型边用边学而不忘是公开难题 | 未知 | 无单一来源；写成未定论 | 推理 | 哪里会错 |

## 口径

两个任务共用同一个 AdamW。只抽乙时这批损失不计甲的错误，更新仍受历史梯度影响（见 [算] 的 run、train）。

答对率 = 另一条随机流抽的 1000 个测试点里判对的比例；训练点和测试点不重合（测试守着）。页面和测试用种子 1、2，现场训练。
