# 事实底稿：注意力（`attention`）

格式和规则见 [AUTHORING.md](../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。

## `qkv`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 缩放点积注意力的公式：$\mathrm{Attention}(Q,K,V) = \mathrm{softmax}\!\big(QK^{\top}/\sqrt{d_k}\big)\,V$ | 定论 | Vaswani 等, "Attention Is All You Need", arXiv 1706.03762（v1：2017-06-12），式 (1), <https://arxiv.org/abs/1706.03762> | 开 | `qkv` |
| 2 | 论文对注意力的表述：把一个查询和一组键值对映射成一个输出；输出是各个值的加权和，每个值的权重由查询和对应的键算出（原文叫相容性函数） | 定论 | 同上，3.2 节开头 | 开 | `qkv` |
| 3 | 查询、键、值是同一批向量各自乘上一个学出来的矩阵得到的：$W^Q$、$W^K$ 把 $d_{\text{model}}$ 维变成 $d_k$ 维，$W^V$ 变成 $d_v$ 维；每个头有自己的三套矩阵 | 定论 | 同上，3.2.2 节：「linearly project the queries, keys and values h times with different, learned linear projections」 | 开 | `qkv`、`heads-mask` |
| 4 | 原论文的取值：8 个头，$d_k = d_v = d_{\text{model}}/h = 64$（$d_{\text{model}} = 512$） | 定论 | 同上，3.2.2 节 | 开 | `heads-mask`（`qkv` 里不需要） |
| 5 | 为什么除以 $\sqrt{d_k}$：论文说的是「我们猜测」$d_k$ 大时点积数值变大，把 softmax 推进梯度极小的区域。脚注给了理由：$q$、$k$ 各分量独立、均值 0、方差 1 时，点积的均值是 0、方差是 $d_k$ | 主流解释 | 同上，3.2.1 节正文和脚注 | 开 | `qkv` |
| 6 | 点积的方差是 $d_k$ | 定论（在第 5 条的假设下） | 推导：$\mathrm{Var}(\sum_i q_i k_i) = \sum_i \mathrm{Var}(q_i k_i) = d_k$，因为各项独立且 $\mathrm{E}[q_i k_i]=0$、$\mathrm{E}[q_i^2 k_i^2]=1$ | 推导 | `qkv` |
| 7 | 把注意力用到神经机器翻译上的是 Bahdanau、Cho、Bengio 的论文（arXiv 2014-09-01，ICLR 2015）。动机：把整句话压进一个定长向量是瓶颈，让模型在生成每个词时自己去源句里找相关的部分 | 定论 | Bahdanau 等, "Neural Machine Translation by Jointly Learning to Align and Translate", arXiv 1409.0473, <https://arxiv.org/abs/1409.0473> | 开 | `seq2seq`、`attention-idea`；`qkv` 里只需一句 |
| 8 | 2017 年那篇论文的贡献是完全去掉循环和卷积、只用注意力搭出整个模型，不是发明注意力 | 定论 | 第 1、7 条的两篇论文；第 1 条论文摘要的原话是 dispensing with recurrence and convolutions entirely | 开 | `attention-idea`、`qkv` |
| 9 | 注意力权重能不能当成「模型依据了哪个词」的解释，有争议。一方：注意力权重常常和基于梯度的重要性度量不相关，不同的注意力分布可以给出相同的预测（Jain 和 Wallace，NAACL 2019）。另一方：这取决于「解释」怎么定义，并给出四种检验，认为前者没有否定注意力对解释的用处（Wiegreffe 和 Pinter，EMNLP 2019） | 有争议 | <https://arxiv.org/abs/1902.10186>（2019-02-26）；<https://arxiv.org/abs/1908.04626>（2019-08-13） | 开 | `qkv` 的「一个常见的误解」 |
| 10 | 除以 $\sqrt{d_k}$ 以后，点积的方差回到 1（在第 5 条的假设下） | 定论（在第 5 条的假设下） | 推导：$\mathrm{Var}(X/c) = \mathrm{Var}(X)/c^2$，取 $c=\sqrt{d_k}$、$\mathrm{Var}(X)=d_k$（第 6 条）得 1 | 推导 | `qkv`（主笔补，2026-12-05） |
| 11 | softmax 的输出每一项都是正的，加起来等于 1，所以注意力的输出是各个值的加权平均（权重非负、和为 1） | 定论 | 推导：$\mathrm{softmax}(s)_j = e^{s_j}/\sum_m e^{s_m}$，分子分母都为正，各项之和为 1；结合第 1、2 条 | 推导 | `qkv`（主笔补，2026-12-05） |

写法提醒：

- **不要写**「查询、键、值这套说法是这篇论文发明的」。键值式的注意力和记忆网络在它之前就有，底稿里没有核实过谁最先用这套术语。写「这篇论文用查询、键、值来表述注意力」。
- 第 5 条是论文自己的猜测，课文里写成「论文给的理由是……」，不要写成已经证明的结论。第 6 条的方差是数学事实，可以让读者在实验里亲眼看到：维度越大、不缩放时 softmax 越接近「只看一个」。
- 第 9 条的两篇论文都发表于 2019 年。Wiegreffe 和 Pinter 的摘要明说研究的是循环网络模型；Jain 和 Wallace 用的是哪些模型和任务，这次只读了摘要，没核实正文，课文里不要具体描述他们的实验设置。结论只能写到「有争议」，不要外推成「已经证明 Transformer 的注意力不能解释」。
- 样板课用的小模型是为这节课专门训练的单头模型，它的注意力图看起来很「干净」。课文要明说：这个模型只有一个头、只学一件事，所以图这么干净，不能拿它去推断真实语言模型里的头。
- 写 `attention/attention-idea` 时，回头核对 `qkv` 开头回想题的说法（取回来的是各位置向量的加权平均，越相关的位置权重越大）是否和它一致。
