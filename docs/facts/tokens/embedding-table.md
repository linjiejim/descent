# 事实底稿：向量表（`tokens/embedding-table`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。主笔 2026-12-24 写；`开` 的当天打开来源读过。

来源简称：

- **PyTorch**：`torch.nn.Embedding` 文档（2.16），<https://docs.pytorch.org/docs/2.16/generated/torch.nn.Embedding.html>。
- **Vaswani**：*Attention Is All You Need*，<https://arxiv.org/pdf/1706.03762>，§3.4。
- **Press–Wolf**：Press、Wolf，*Using the Output Embedding to Improve Language Models*，<https://arxiv.org/pdf/1608.05859>。
- **Llama 配置**：Hugging Face Transformers v4.57.1，`configuration_llama.py`，<https://github.com/huggingface/transformers/blob/v4.57.1/src/transformers/models/llama/configuration_llama.py>。
- **引擎**：`src/engine/`（`gpt.ts`、`ops.ts`、`tokenizer.ts`、`train.ts`、`optim.ts`）。
- **本课代码**：`src/widgets/tokens/embedding-table.ts`、`embedding-table-stats.ts`，测试 `embedding-table.test.tsx`。

## 断言

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 向量表是一张查找表：输入是编号的列表，输出是对应的向量；权重形状是（词表大小，向量宽度），是可学习的参数 | 定论 | PyTorch：「A simple lookup table that stores embeddings of a fixed dictionary and size.」「the learnable weights of the module of shape (num_embeddings, embedding_dim)」 | 开 | 课文、片子第 2 章、术语「向量表」、小结 |
| 2 | 查第 i 行等于长度为词表大小的 one-hot 向量乘这张表 | 定论 | 推导 A；Press–Wolf 第 2 节用 one-hot 编码表示输入词，乘词向量矩阵 U（「the one-hot encoding is used to represent the input c and U ∈ IR^{C×H}」）。测试「looking a row up is a one-hot vector times the table」 | 开、推导 | `<Deeper>`、片子 `onehot` `onehot2`、小测 2、术语 |
| 3 | 这个小模型一个字算一个 token，编号按字符的编码顺序给 | 定论 | 引擎 `tokenizer.ts`：「Vocabulary = the distinct characters of text, sorted by code point」 | 开 | 片子 `enc` `order`、小测 1 的提示 |
| 4 | 编号只用来取行（以及在出口标出是哪个分数），大小不参与模型的计算 | 定论 | 引擎 `gpt.ts`：`embedding(this.wte, idx)` 是编号唯一进入前向计算的地方；`ops.ts` 的 `embedding` 只做按行拷贝。测试「moving the rows with the numbers changes no score」 | 开、推导 | 片子第 1 章、课文、小结 |
| 5 | 编号打乱、表的行跟着搬：每个 token 的分数不变；只改编号不搬行：取到别的字的行，分数几乎全变 | 定论 | 推导 B；`run()` 现场算，测试对 3 个种子断言 0 个变化、超过 3500 个变化。只对跟编号绑定的东西只有这张表的模型成立（本课模型：位置表按位置取，不按编号） | 推导 | 实验二、`<Predict>` 解释、课文、小结 |
| 6 | 向量表开始是随机数，和别的参数一起按损失的梯度更新 | 定论 | 引擎 `gpt.ts`：`this.wte = p(…, normal(V * C, 0.02), …)`，`parameters()` 含它；`train.ts` 的 `train-step` 对所有参数求梯度并更新 | 开 | 片子第 3 章、课文、小结 |
| 7 | 训练任务是猜下一个字（平均交叉熵） | 定论 | 引擎 `data.ts`、`train.ts`；同 `start/play` 底稿第 15 条 | 开 | 片子 `grad` |
| 8 | 梯度说明每个数往哪边改、损失怎么变；沿负梯度方向小步改，损失变小 | 定论 | 推导：梯度是损失对每个数的偏导 | 推导 | 片子 `what` |
| 9 | 出口：最后的向量和表里每一行做点积得到分数，再过 softmax 得到概率（加起来是 1，分数越高概率越大） | 定论 | 引擎 `gpt.ts`：`linear(h, this.wte, null) // shared table: logit_v = h · wte[v]`；测试「a score is the last vector dotted with the token's row」；softmax 的每项 $e^{z_v}/\sum_u e^{z_u}$ | 开、推导 | 片子第 4 章、实验二、术语「权重共享」 |
| 10 | 原始 Transformer 让两个嵌入层和 softmax 前的线性层共享一个权重矩阵，并在嵌入层把它乘以 $\sqrt{d_{model}}$ | 定论 | Vaswani §3.4：「we share the same weight matrix between the two embedding layers and the pre-softmax linear transformation … In the embedding layers, we multiply those weights by √dmodel.」 | 开 | `<Deeper>` |
| 11 | 本课的模型没有乘这个系数 | 定论 | 引擎 `gpt.ts` 的 `gpt-forward`：取行后直接和位置向量相加 | 开 | `<Deeper>` |
| 12 | 不是所有模型都共享：Hugging Face 的 Llama 配置默认两张表分开 | 定论（一家实现的默认值） | Llama 配置：`tie_word_embeddings (bool, optional, defaults to False)` | 开 | `<Deeper>`、片子 `share` |
| 13 | 共享两张表在语言模型上是一篇论文建议的做法 | 定论 | Press–Wolf 摘要：「we recommend tying the input embedding and this output embedding」 | 开 | 仅底稿（课文只说「也有模型不共享」） |
| 14 | 取行以后，本课模型还会加上位置向量 | 定论 | 引擎 `gpt.ts`：`let x = add(tok, pos)` | 开 | `<Deeper>` |
| 15 | 共享时，损失对第 v 行的梯度在出口这一头是 $(p_v - y_v)h$，对每个位置求和（再取平均）；每个 $p_v>0$，所以每一行一般都有非零梯度 | 定论 | 推导 C；测试「the output side gives every row a gradient」 | 推导 | `<Deeper>`、片子 `every`、小测 3、`<Predict>` |
| 16 | 训练语料里没出现过的字，入口没有梯度，只有 $p_v h$；AdamW 按梯度历史缩放步长，权重衰减缩小起始值，这可以解释它们的行挤到一起 | 推断（按公式的解释） | 推导 C；引擎 `optim.ts` 的 AdamW（解耦权重衰减）。测试断言两行的梯度余弦 > 0.99、训练后两行余弦 > 0.99。课文写「按公式可以解释」，没有做去掉某一项的对照训练 | 推导 | `<Deeper>` |

写法提醒：

- 近邻、「常挨着的字排得远」、没出现过的字挤在一起，都是这个小模型一次训练（种子 1）的实测，课文和片子带「这个小模型」「这一次」。
- 「近」只说行的方向接近，不说意思相同。

## 推导

**A。** $e_i$ 第 $i$ 位是 1、其余是 0。$(e_i^\top E)_c = \sum_j (e_i)_j E_{jc} = E_{ic}$。

**B。** 设新编号 $i' = \pi(i)$，新表 $E'_{\pi(i)} = E_i$。输入端取到 $E'_{\pi(i)} = E_i$，之后各层不看编号，最后的向量 $h$ 不变；出口分数 $z'_{\pi(i)} = h \cdot E'_{\pi(i)} = z_i$。只改编号不改表时，输入取到 $E_{\pi(i)}$，一般不等于 $E_i$。

**C。** $z_v = h\cdot E_v$，$p = \mathrm{softmax}(z)$，$L=-\log p_t$。$\partial L/\partial z_v = p_v - y_v$，$\partial z_v/\partial E_v = h$，所以出口这一头 $\partial L/\partial E_v = (p_v-y_v)h$。没当过输入也没当过答案的行，$y_v$ 恒为 0，各位置的梯度是 $p_v h$。

## 实验和课文里的数（代码算，测试守着）

全部由 `embedding-table-stats.ts` 的 `computeData` 从 `public/data/start/tang-wujue-gpt.bin` 和语料算出，`scripts/data/tokens/embedding-table-data.ts` 写进 `embedding-table-data.ts`；测试「embedding-table-data.ts is current」重算逐项比对。

- 词表 3590、宽 64、表 229,760 个数、模型共 331,904 个参数、占 69%。
- 「床」916、「前」300。
- 「二」训练语料里出现 32 次；训练前最近三行 点 0.42、惨 0.40、胜 0.39；训练后 六 0.78、八 0.76、七 0.63。训练前的表是引擎用同一个种子重新生成的起始权重（`rng(1).fork()`，和 `GPTTrainer` 一致）。
- 训练语料里没出现过的汉字 99 个，两两余弦最低 0.992；「亢」最近三行 0.998。
- 出现至少 100 次的 139 个字：每个字最常挨着的 3 个字里，平均 2.2 个排在 30 名以外。
- 打乱（种子 1）：行跟着搬，3590 个分数变 0 个；不搬行，3590 个全变。
