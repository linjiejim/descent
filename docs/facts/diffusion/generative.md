# diffusion/generative 事实底稿

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 生成模型学数据的分布，再从中取样得到新样本 | 定论 | https://arxiv.org/abs/1406.2661 （摘要：生成器学数据分布） | 开 | 全课 |
| 2 | 自回归路线按顺序一次预测一部分（PixelCNN 逐像素预测图像） | 定论 | https://arxiv.org/abs/1601.06759 摘要 "predicts the pixels in an image sequentially" | 开 | 路线表、片子 ar |
| 3 | 变分自编码器：编码器（识别模型）和解码器（生成模型）；潜变量 z 有先验 p(z)，生成是先抽 z 再由 p(x给定z) 给出 x | 定论 | https://arxiv.org/html/1906.02691 §1.1、§1.7.2（p(x给定z)p(z) 的贝叶斯网络） | 开 | 路线表、片子 vae |
| 4 | 生成对抗网络：生成器与判别器同时训练，判别器分辨真假，生成器让它出错 | 定论 | https://arxiv.org/abs/1406.2661 摘要 | 开 | 路线表、片子 gan |
| 5 | 扩散：先逐步破坏数据里的结构，再学一个反向过程把结构恢复出来 | 定论 | https://arxiv.org/abs/1503.03585 摘要 "systematically and slowly destroy structure"、"learn a reverse diffusion process"；https://arxiv.org/html/2006.11239 §2 | 开 | 路线表、片子 diff |
| 6 | 本课程序章的小 GPT 一个字一个字生成，属于自回归 | 定义 | 本仓库 `src/widgets/start/play-model.ts` | 开 | 片子 gpt |
| 7 | −log2 p 的平均是交叉熵的样本估计 | 推导 | 见下 | 推导 | Deeper |
| 8 | 模型可能复现训练数据 | 定论 | https://arxiv.org/abs/2301.13188 摘要 "diffusion models memorize individual images from their training data and emit them at generation time" | 开 | 哪里会错 |

推导 7：交叉熵 H(p, q) = E_{x~p}[−log q(x)]。新点独立地来自 p，样本平均是这个期望的无偏估计。

实验数值：`src/widgets/diffusion/generative-core.ts` 的 `roundNumbers("moons")`（种子 11 给 40 个点，111 给 200 个新点，999 给真分布的 10 万个点）：只记住 40 点涂 20 格，接住 146/200，5.97 比特；真分布 5.09；一格不涂 log2 108 = 6.75。`generative.test.tsx` 断言同一组数。格子、泄漏 10% 是本课定的打分规则。
