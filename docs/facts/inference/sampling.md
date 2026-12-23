# 事实底稿：inference/sampling

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 语言模型对下一个 token 给出整张概率表，从中挑一个（采样）再接上 | 定论 | 引擎 `src/engine/gpt.ts` `generate` | 开 | 正文、片子 |
| 2 | 温度：分数除以 T 再 softmax；T<1 更尖，T>1 更平，T>0 时名次不变；T 趋向 0 时最高分独占 | 定论 | 推导见下 | 推导 | 正文、片子、Deeper |
| 3 | top-k：只从最可能的 k 个里按相对概率抽（Holtzman 2019 §3.2「the top k possible next tokens are sampled from according to their relative probabilities」） | 定论 | https://arxiv.org/html/1904.09751 | 开 | 正文、片子 |
| 4 | top-p（核采样）：按分布形状决定留哪些，候选集随分布变大变小（§3.1） | 定论 | 同上 | 开 | 正文、片子 |
| 5 | 核采样由 Holtzman 等 2019 年提出；只追求最大似然的解码会导致重复和过于泛泛的文字（§7「likelihood maximizing decoding causes repetition and overly generic language usage」） | 定论 | 同上 | 开 | Deeper |
| 6 | 本课引擎的顺序是温度、top-k、top-p | 定论 | `src/engine/sampling.ts` | 开 | Deeper |
| 7 | 数字：春风后第一名「吹」T=0.5/1/2 为 51%/6.2%/0.7%；top-p 0.8 时春风留 350 个字、床前留 478 个；床前第一名 1.5%；50 首里 T=0 只有 1 种、都合格式，T=1 50 种、39 首合格式，T=2 只有 1 首合格式 | 本课实测 | `scripts/data/inference/sampling-numbers.ts`（批次种子 1），`sampling.test.tsx` | 开 | 正文、片子、实验 |

数只属于这一个小模型（约 34 万参数的唐诗小 GPT）和这一组种子，不是通则。

## 推导（#2）

$p_i = e^{z_i/T}/\sum_j e^{z_j/T}$。$p_i/p_j = e^{(z_i-z_j)/T}$：T>0 时符号只由 $z_i-z_j$ 决定，名次不变；T 增大时指数趋向 0，比值趋向 1（越平）；T 减小时 $z_i>z_j$ 的比值趋向无穷（最高分独占，并列的平分）。
