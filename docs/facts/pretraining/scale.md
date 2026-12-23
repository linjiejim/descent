# pretraining/scale 事实底稿

2026-12-24。「开」附读到的原句；「代码」指 `scripts/data/pretraining/scale-run.py` 的结果（`public/data/pretraining/scale/runs.json`），`scale.test.tsx` 断言。

来源：[Kaplan 等 2020（arXiv 2001.08361）](https://arxiv.org/html/2001.08361)；[Hoffmann 等 2022（arXiv 2203.15556）](https://arxiv.org/html/2203.15556)；[Pearce、Song 2024（arXiv 2406.12907）](https://arxiv.org/abs/2406.12907)；[Porian 等 2024（arXiv 2406.19146）](https://arxiv.org/abs/2406.19146)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 损失随模型大小、数据量、训练算力按幂律变化（在他们测的范围里） | 实验结果 | Kaplan 摘要：“The loss scales as a power-law with model size, dataset size, and the amount of compute used for training” | 开 | 旁白 `power` |
| 2 | 训练算力约 6ND（原文 6NBS，N 不含向量表参数） | 定论（估算） | Kaplan §1.3 | 开 | 旁白 `six`，`<Deeper>` |
| 3 | Kaplan 认为省算力的做法是很大的模型配相对少的数据 | 该论文结论 | 摘要：“optimally compute-efficient training involves training very large models on a relatively modest amount of data” | 开 | 旁白 `kap` |
| 4 | Hoffmann 训练 400 多个模型，结论是模型翻倍、训练 token 也翻倍，当时大模型训练不足 | 该论文结论 | 摘要：“for every doubling of model size the number of training tokens should also be doubled”、“current large language models are significantly undertrained” | 开 | 旁白 `hof` |
| 5 | 经验公式 L(N,D)=E+A/N^α+B/D^β | 定论（该论文的拟合形式） | Hoffmann §3.3 式 2 | 开 | `<Deeper>`，实验 |
| 6 | 后来研究对分歧的解释：参数计法与小规模；最后一层算力、预热长度、优化器调参 | 仍在讨论 | Pearce、Song 摘要（“Kaplan counting non-embedding rather than total parameters”）；Porian 摘要（“last layer computational cost, warmup duration, and scale-dependent optimizer tuning”） | 开 | 旁白 `why`，`<Deeper>` |
| 7 | 本课：7 种宽度、3 档预算（N·D = 4×10^9、1.6×10^10、6.4×10^10）、2 个种子；最低处依次 1.4 万、3.1 万、5.1 万参数；大预算下 37 万参数损失 5.07、5.1 万参数 4.46 | 代码 | `runs.json` | 代码 | 页面、正文 |
| 8 | 大预算的小模型读语料多遍 | 代码 | tokens / trainTokens | 代码 | 代价 |
