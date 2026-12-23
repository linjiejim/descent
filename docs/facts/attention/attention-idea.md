# 事实底稿：按内容取信息（`attention/attention-idea`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。`开` 表示打开了来源（2026-12-23，PDF 用 pdftotext 读）。

来源简称：

- **V**：Vaswani 等, "Attention Is All You Need", <https://arxiv.org/pdf/1706.03762>。
- **B**：Bahdanau、Cho、Bengio, "Neural Machine Translation by Jointly Learning to Align and Translate", <https://arxiv.org/pdf/1409.0473>。
- **数据**：`public/data/representations/char-vectors.json`（脚本 `scripts/data/representations/train_char_vectors.py`，训练见 [embeddings 底稿](../representations/embeddings.md)）。
- **代码**：`src/widgets/attention/attention-idea.ts`，数由 `attention-idea.test.tsx` 和片子的 `film.test.ts` 断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 注意力函数的输出是各个值的加权和，每个值的权重由一个相容性函数（本课用点积）根据查询和对应的键算出；本课不分三者，都用同一个向量 | 定论 | V 3.2 节：「The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function of the query with the corresponding key.」不分三者是本课的简化（课文和片子末尾明说下一节分开） | 开 | 全课 |
| 2 | 自注意力：让同一个序列里不同位置互相联系的注意力 | 定论 | V 2 节：「Self-attention, sometimes called intra-attention is an attention mechanism relating different positions of a single sequence in order to compute a representation of the sequence.」 | 开 | 片子 `self`；术语 |
| 3 | 翻译里解码器用的那个注意力：上下文向量是各位置注解的加权和 | 定论 | B 3.1 节：「The context vector ci is, then, computed as a weighted sum of these annotations」；详见 [seq2seq 底稿](../representations/seq2seq.md) | 开 | 回想题 |
| 4 | softmax 的输出各项为正、和为 1，所以输出是向量的加权平均；打分越高权重越大 | 定论 | 推导 A | 推导 | 片子 `sum` `flat`；小结 |
| 5 | 所有打分加同一个常数，权重不变 | 定论 | 推导 B；测试断言 | 推导 | 第一个押注题 |
| 6 | 打分全一样时权重全相等，加权平均就是简单平均；简单平均对所有位置给出同一个向量 | 定论 | 推导 A：$s_j=c$ 时 $\alpha_j=1/n$，输出 $\frac1n\sum x_j$ 与提问者无关 | 推导 | 片子 `plain` `flat` |
| 7 | 长度为 1 的两个向量，点积是夹角的余弦，所以方向越像点积越大；自己和自己是 1 | 定论 | 推导 C；数据里每个字向量缩成长度 1（测试断言） | 推导 | 片子 `dot` `top` |
| 8 | 实验二和片子用的字向量：唐诗上训练的 64 维向量 | 定论 | 数据的 `dim`、`corpus`、`seed`；训练脚本 | 开 | 片子 `vec`、实验二 |
| 9 | 「霜」提问、原顺序、打分 = 点积 × 4：打分依次 0.73、0.43、0.94、1.17、1.92、1.43、0.30、0.54、0.53、4.00；权重 霜 68%、光 9%、疑 5%，其余都比疑小；指数和 79.8 | 定论（这份数据上） | 代码 `attendSentence`；片子 `numbers.ts`，`film.test.ts` 和数据逐个对 | 推导 | 片子 `times`–`share` |
| 10 | 不加位置向量、没有掩码（每个位置都能参与）时，把位置换个顺序（提问的字不变），每个字的权重跟着字走，输出向量不变 | 定论 | 推导 D；测试对 20 种打乱顺序和 10 个提问字断言 | 推导 | 实验二、第二个押注题、细究 |
| 11 | 2017 年那篇论文的模型没有循环和卷积，为了用上顺序信息，把位置编码加到向量上；论文用正弦和余弦函数 | 定论 | V 3.5 节：「Since our model contains no recurrence and no convolution, in order for the model to make use of the order of the sequence, we must inject some information about the relative or absolute position of the tokens in the sequence.」；公式 $PE_{(pos,2i)}=\sin(pos/10000^{2i/d})$、$PE_{(pos,2i+1)}=\cos(\cdot)$ | 开 | 细究、实验二的开关和 Source |
| 12 | 本课把位置向量缩到长度 1 再相加（论文没有这一步，是本课的做法）；加了以后换顺序，权重和输出会变 | 定论（这份数据上） | 代码 `positionVector`；测试：打乱顺序种子 1、霜提问，权重最多变 0.047，输出最多变 0.25 | 推导 | 实验二、细究 |
| 13 | 实验一：向量是 3 个类别位（自己那类是 2）加 1 个数字位，提问向量数字位是 0；同类打分 4、异类 0；每题 2–3 个同类；点积结果与正确答案差小于 0.2，「只给一个（同类里最接近答案的）」（用正确答案在同类条目里挑）差至少 1，五个平均差至少 1.2（200 个种子上断言） | 定论（本课构造） | 代码 `makeRound` `solveRound`；测试 | 推导 | 实验一、课文 |
| 14 | 权重是加权平均里的系数，不等于模型依据了那个位置；能不能当解释，研究者有争论 | 有争议 | [attention 底稿](../attention.md) 第 9 条：Jain 和 Wallace（<https://arxiv.org/abs/1902.10186>）；Wiegreffe 和 Pinter（<https://arxiv.org/abs/1908.04626>），；原文位置（2026-12-24 打开 ar5iv 网页版）：Jain 和 Wallace §6（存在给出等价预测的别的权重；只考察了少数几种注意力和输出无结构的任务），Wiegreffe 和 Pinter §2.1、§5、§6（是不是解释取决于解释的定义；存在别的解释不说明这一个是假的；研究对象是 LSTM 分类模型） | 开 | 片子 `coef`；「一个常见的误解」；小测二 |

## 推导

A. $\alpha_j=e^{s_j}/\sum_m e^{s_m}$：分子分母都为正，$\sum_j\alpha_j=1$；$s_j$ 越大分子越大，分母相同，所以权重越大。输出 $\sum_j\alpha_j x_j$ 是系数非负、和为 1 的组合，即加权平均。

B. $e^{s_j+c}/\sum_m e^{s_m+c}=e^c e^{s_j}/(e^c\sum_m e^{s_m})=\alpha_j$。

C. $u\cdot v=|u||v|\cos\theta$，$|u|=|v|=1$ 时等于 $\cos\theta$，最大值 1（$\theta=0$）。

D. 设新顺序是原顺序的置换 $\pi$：$x'_p=x_{\pi(p)}$，提问向量 $x_a$ 不变。打分 $s'_p=x_a\cdot x_{\pi(p)}=s_{\pi(p)}$，分母对全部位置求和，不随次序变，所以 $\alpha'_p=\alpha_{\pi(p)}$；输出 $\sum_p\alpha'_p x'_p=\sum_j\alpha_j x_j$。因果掩码会按位置挡住一部分，有遮挡时不再保证（本节没有掩码，题干、正文、小结和细究里已限定）。
