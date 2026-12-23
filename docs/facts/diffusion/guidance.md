# diffusion/guidance 事实底稿

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 无分类器引导：一个网络同时训练有条件和无条件两种，训练时按概率把条件换成空 | 定论 | https://arxiv.org/html/2207.12598 摘要和 §3.2（p_uncond） | 开 | 片子 ch2、Deeper |
| 2 | 论文式子 (1+w)ε(z,c) − w·ε(z) | 定论 | 同上 式 (6) | 开 | Deeper |
| 3 | 本课式子 ε∅ + g(εc − ε∅) 等于论文式子，g = 1+w | 推导 | ε∅ + (1+w)(εc−ε∅) = (1+w)εc − wε∅ | 推导 | 全课 |
| 4 | 强度加大：单张逼真度升、多样性降 | 定论（该论文的实验） | 同上 摘要 "decreasing sample variety and increasing individual sample fidelity" | 开 | Deeper |
| 5 | 之前的分类器引导要另训一个分类器，用其梯度 | 定论 | 同上 摘要与 §1 | 开 | Deeper、片子 cfg |
| 6 | 引导采样每步要对网络做两次前向 | 推导 | 由式 2，两个猜测各要一次；论文 §5 提到可合成一批 | 推导 | 片子 price、小测 |
| 7 | g = 0 时只剩无条件猜测 | 推导 | 由式 3 | 推导 | 片子 zero、小测 |

实验数值（`scripts/data/diffusion/train.py` 种子 7 的一次训练）：`guidance-core.ts` 的 `hitRate(g)`（十个数字各 24 张，噪声种子 100+d，20 步）：g=0 13%，g=1 93%，g=3 100%。分类器 MNIST（14×14）测试集准确率 95.9%。二维 `GuidanceCloudLab` 的 `guided`（200 点，种子 4，30 步）：环 g=3 盖住 100%，g=8 盖住 83%；「盖住」指环上 80 个取样点里 0.15 以内有点的比例。`guidance.test.tsx` 断言这几个数。
