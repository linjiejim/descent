# 事实底稿：interpretability/sae

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 稀疏自编码器是一种字典学习，从模型激活里学出比神经元更单义的特征；Bricken 等 2023 用它分析单层 Transformer（「we use a weak dictionary learning algorithm called a sparse autoencoder to generate learned features from a trained model」） | 定论（方法） | https://transformer-circuits.pub/2023/monosemantic-features | 开 | 片子、Deeper |
| 2 | 同样数据换种子学出不同特征；Llama 3 8B 某层 131K 特征的设置里只有 30% 重合，作者认为它是实用的切分而非完整清单 | 论文结论 | https://arxiv.org/html/2501.16615 | 开 | Deeper |
| 3 | 稀疏自编码器在探测任务上没能稳定胜过简单基线 | 论文结论 | https://arxiv.org/abs/2502.16681 | 开 | Deeper |
| 4 | 结构与损失：ReLU 编码、线性解码、平方误差加 L1 | 定论 | `scripts/data/interpretability/sae-train.py` | 开 | Deeper、片子 |
| 5 | 本课实测：256 个特征，留出诗上还原平方误差占各向量相对均值向量的平方偏差总和的 13.8%，每位置平均亮 10.4 个，训练集至少亮一次的 247 个，亮超过 20 次的 202 个。其中 32 个在种子 2 中找到余弦大于 0.9 的方向（约 16%，据发布记录，未发布种子 2 权重） | 本课实测 | `sae.json`，`sae.test.tsx` | 开 | 正文、片子、实验 |

示例取前 600 首训练诗，每首只取最亮的一处，再取前 6 处（片中取前 4 处）。猜测题从留出诗中取 3 处强度至少为最强示例的 1/5、3 处强度为零的位置。特征 1 在全部留出诗上亮了 525 处，均为句号，732 个句号中漏了 207 个。见 `sae-core.ts`、`sae.test.tsx`。

特征的名字是本课起的猜测，不是事实。四个特征是挑的。
