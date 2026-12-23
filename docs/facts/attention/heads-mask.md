# 事实底稿：多头与因果掩码（`attention/heads-mask`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md)。查询、键、值和缩放点积注意力沿用 [attention.md](../attention.md) 的第 1–5、9 条。

论文 P = Vaswani 等, "Attention Is All You Need", arXiv 1706.03762v7, <https://arxiv.org/html/1706.03762v7>（2026-12-24 打开）。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 多头注意力：把查询、键、值分别做 h 次不同的学出来的线性投影，各自做注意力，结果拼起来再投影一次 | 定论 | P 3.2.2 节 | 开 | 片子 2 章、细究 |
| 2 | 论文给的理由：原句「Multi-head attention allows the model to jointly attend to information from different representation subspaces at different positions」「With a single attention head, averaging inhibits this.」 | 主流解释（作者的说法） | P 3.2.2 节 | 开 | 片子 `paper`、`avg`，细究 |
| 3 | 论文取 h = 8，d_k = d_v = d_model/h = 64；原句「Due to the reduced dimension of each head, the total computational cost is similar to that of single-head attention with full dimensionality」 | 定论 | P 3.2.2 节 | 开 | 片子 `cost`、`orig`，细究 |
| 4 | 本课写法（q、k、v 合成一个 C→3C 的线性层，输出 C→C，带偏置）里，一层注意力参数 3C² + 3C + C² + C，和头数无关；C = 64 时 16640。整个模型的参数量 1 头和 4 头相同 | 定论 | 推导见下；`countParams`，`heads-mask.test.tsx`、`film.test.ts` | 推导 | 片子 `params`、`same`，细究，小测 1 |
| 5 | 因果掩码：softmax 之前把不允许的连接设成 −∞。原句「We need to prevent leftward information flow in the decoder to preserve the auto-regressive property」「masking out (setting to −∞) all values in the input of the softmax which correspond to illegal connections」 | 定论 | P 3.2.3 节 | 开 | 片子 `mask`，细究 |
| 6 | 论文编码器的每个位置能读上一层的所有位置 | 定论 | P 3.2.3 节「each position in the encoder can attend to all positions in the previous layer of the encoder」 | 开 | 细究 |
| 7 | 有掩码时，第 t 个位置的输出只由 0…t 决定；所以一次前向就能同时给出每个位置的下一个 token 预测，删掉后面的 token 前面位置的预测不变 | 定论 | 推导见下；`predictAt` 的测试 | 推导 | 片子 4、5 章，小测 2 |
| 8 | 同一层的各个头读同一份输入、各自归一：关掉一个头，同层别的头的权重不变；更后面层的输入变了 | 定论（在本课的结构里） | 推导见下；`heads-mask.test.tsx` | 推导 | `<Predict>` |
| 9 | Michel、Levy、Neubig（2019）：训练时用多头的模型，推理时去掉很大比例的头，性能没有明显下降 | 一项研究的结果 | <https://arxiv.org/abs/1905.10650> 摘要「a large percentage of attention heads can be removed at test time without significantly impacting performance」 | 开（摘要页原句） | 细究 |
| 10 | Voita 等（2019）：在翻译模型里剪掉绝大多数头性能没有严重下降；重要的头常有稳定、可解释的角色 | 一项研究的结果 | <https://arxiv.org/abs/1905.09418> 摘要「removes the vast majority of heads without seriously affecting performance」 | 开（摘要页原句） | 细究 |
| 11 | 写诗小模型在三批各 96 首留出诗上：单关第 1 层第 4 个头损失涨得最多，第 2 层第 2 个头最少；第 1 批分别 +0.81、+0.01 | 一个模型、一个种子的测量 | `heads-mask-data.ts` 的 `meanLoss`；测试断言 | 推导（现算） | 细究 |
| 12 | 两份训练记录：第 1000 步训练损失（最近 25 步平均）甲 4.87、乙 0.30；留出诗上（固定 16 批）甲 5.30、乙 0.38 | 一次训练、种子 1 | `scripts/data/attention/heads_mask_train.py`，`record.json` | 推导（可重跑） | 实验二（从数据渲染） |
| 13 | 乙没有掩码：第 1 层有两个头把几乎全部权重放在下一个字上；整首诗喂进去时下一个字猜得准，只喂到当前字时猜不中。甲两种喂法结果相同 | 这一次训练的现象 | `caseAttention`、`predictAt` 的测试 | 推导（现算） | 实验二揭晓 |
| 14 | 续写：乙在前 5 首换题里反复重复字，甲写出带标点的句子（不代表写得好） | 这一次训练的现象 | `caseWrite` 的测试 | 推导（现算） | 实验二 |

## 推导

**第 4 条。** q、k、v 三套矩阵合成一个线性层，权重 3C × C，偏置 3C；输出线性层权重 C × C，偏置 C。头数只决定怎么把 3C 列分组，不改变任何一个矩阵的大小。C = 64：12288 + 192 + 4096 + 64 = 16640。论文没有偏置项，写法不同，数就不同，课里只说本课写法里相等。

**第 7 条。** 掩码让第 t 行 softmax 只含 s ≤ t，所以第 t 个位置的注意力输出只依赖 0…t 的值和键；层归一化、MLP、输出层都逐位置计算。逐层归纳，第 t 个位置的 logits 只依赖输入的 0…t。

**第 8 条。** 头 h 的权重只由本层输入经该头的 q、k 列得到，和同层其他头的输出无关。关头是把该头在拼接输出里的几列置 0，发生在本层权重算完之后。

## 口径

- 损失全部是每个字的平均交叉熵（自然对数），含结尾换行。
- 实验一的留出诗：序章训练脚本的划分（引擎的 `rng(1)`）。实验二的留出诗：`heads_mask_train.py` 自己的划分（Python 的 `random.Random(1)`），两者不是同一批。
- 实验二曲线里的「训练」是最近 25 步各批损失的平均，「没训练过的诗」是固定的 16 批。
