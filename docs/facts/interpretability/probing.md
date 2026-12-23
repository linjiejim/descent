# 事实底稿：interpretability/probing

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 探针：单独训练的线性分类器，读模型某一层的特征，不参与模型本身的训练（Alain & Bengio 2016 摘要：「linear classifiers, which we refer to as "probes", trained entirely independently of the model itself」） | 定论 | https://arxiv.org/abs/1610.01644 | 开 | 正文、片子 |
| 2 | 控制任务给每个词型随机指定输出（Hewitt & Liang 2019：「control tasks, which associate word types with random outputs」）；选择性 = 任务正确率减控制任务正确率 | 定论 | https://arxiv.org/html/1909.03368 | 开 | Deeper、片子 |
| 3 | logit lens 把中间层隐藏状态用模型自己的输出矩阵直接解码成词表分布；nostalgebraist 2020 年提出（据 Belrose 等 2023 的引述） | 定论 | https://arxiv.org/html/2303.08112 | 开 | 正文、片子 |
| 4 | 它在 BLOOM、OPT 125M 等模型上常读不出像样的预测，很多层的第一名就是输入 token | 定论 | 同上 | 开 | 正文、片子 |
| 5 | Elazar 等 2020（Amnesic Probing）在 BERT 上去掉某项性质再看影响：「conventional probing performance is not correlated to task importance」 | 论文结论 | https://arxiv.org/abs/2006.00995 | 开 | 正文 |
| 6 | 线性读出用岭回归闭式解 | 推导 | `probing-core.ts` `fitProbe` | 推导 | Deeper |
| 7 | 数字：句中第几个字 99%/99%/98%（进第 1 层前、第 1 层后、第 2 层后）；前一个字是不是景物字 63%/67%/68%；logit lens「春风」后第一名 风 47.9%、风 3.2%、吹 6.2% | 本课实测 | `probing-core.ts`、`probing-lens.ts`，`probing.test.tsx` | 开 | 正文、片子、实验 |

数只属于这一个两层小模型、这批诗、这一种探针。第 4 题测试样本 260 个，几个点的差别不当回事。
