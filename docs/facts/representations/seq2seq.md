# 事实底稿：representations/seq2seq（瓶颈与注意力的由来）

读到的来源（2026-12-08 下载 arXiv PDF 后用 pdftotext 读原文，句子是原文的）：

- [S] Sutskever, Vinyals, Le，*Sequence to Sequence Learning with Neural Networks*，arXiv:1409.3215v3（[原文](https://arxiv.org/pdf/1409.3215v3)）。
- [C] Cho, van Merriënboer, Bahdanau, Bengio，*On the Properties of Neural Machine Translation: Encoder–Decoder Approaches*，arXiv:1409.1259v2（[原文](https://arxiv.org/pdf/1409.1259v2)；修订时重开，用 pdftotext 读）。
- [B] Bahdanau, Cho, Bengio，*Neural Machine Translation by Jointly Learning to Align and Translate*，arXiv:1409.0473（[v7 原文](https://arxiv.org/pdf/1409.0473v7)，2016 年；v1 为 2014 年 9 月 1 日；ICLR 2015 论文）。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 编码器–解码器：编码器把源句读成一个固定长度的向量，解码器从这个向量写出译文 | 定论 | [B] 引言："An encoder neural network reads and encodes a source sentence into a fixed-length vector. A decoder then outputs a translation from the encoded vector." | 开 | 片子「读完再写」「瓶颈」，正文 |
| 2 | Sutskever 等人的做法里，这个固定维度的向量就是 LSTM 读完输入后的最后一个隐状态，解码器的初始隐状态设为它 | 定论 | [S] §2："obtaining the fixed-dimensional representation v of the input sequence … given by the last hidden state of the LSTM, and then computing the probability … whose initial hidden state is set to the representation v" | 开 | 正文「最后那一个向量」；本课实验的不回看模型同此做法 |
| 3 | 名字：这类结构常被叫作 seq2seq，是「序列到序列」的缩写；Sutskever 等人的论文题目是 Sequence to Sequence Learning with Neural Networks | 定论（命名习惯） | [S] 标题；三篇论文正文里都没有出现缩写 "seq2seq"，课文只把它当通用叫法，不归给某篇论文。seq2seq 指序列到序列的任务或建模方式，编码器–解码器是常见的搭法（[D2L §12.2](https://d2l.ai/chapter_recurrent-modern/seq2seq.html)；[PyTorch 教程](https://docs.pytorch.org/tutorials/intermediate/seq2seq_translation_tutorial.html) 也用 Seq2Seq 称呼带注意力的翻译模型）；课文因此写「本课先看的固定向量做法」，不把整个 seq2seq 等同于它 | 开（标题） | 片子「编码器、解码器」，术语表 |
| 4 | Cho 等人 2014 的分析：翻译质量在短句上还行，句子变长时明显变差 | 定论（实验观察） | [C] **§5.1**（第 5 页）："First, we look at how the BLEU score … changes with respect to the length of the sentences (see Fig. 4 (a)–(b)). Clearly, both models perform relatively well on short sentences, but suffer significantly as the length of the sentences increases."；对象是英法翻译测试（原文两处说法不一：引言写 French to English，§4.1 写 English-to-French，故课文不写方向）里的 RNNenc 和 grConv 两个模型，纵轴 BLEU，图 4 在第 7 页（曲线经过平滑）。Sutskever 同年固定向量 LSTM 的论文 §3.7 说 "the LSTM did well on long sentences"，对长句的说法不同，课文因此写「Cho 等人在英法翻译测试里看到，两种模型句子较长时翻译评分总体下降」，不写成普遍规律 | 开 | 片子「Cho 等人 · 2014」 |
| 5 | Cho 等人对原因的说法是一个猜测（"most obvious explanatory hypothesis"）：固定长度向量的容量不够编码长句 | 有争议或未知 | [C] §5.1（第 5 页）："The most obvious explanatory hypothesis is that the fixed-length vector representation does not have enough capacity to encode a long sentence with complicated structure and meaning." | 开 | 片子「他们猜」，术语「瓶颈」，正文「装不下只是一种解释」 |
| 6 | Bahdanau 等人推测固定长度向量是瓶颈（"we conjecture … is a bottleneck"），并提出让模型自动（软）搜索源句中相关的部分 | 定论（论文自己的说法） | [B] 摘要："we conjecture that the use of a fixed-length vector is a bottleneck … and propose to extend this by allowing a model to automatically (soft-)search for parts of a source sentence that are relevant to predicting a target word" | 开 | 片子「同一年」，正文 |
| 7 | 年份：S、C、B 三篇都是 2014 年 9 月上传 arXiv（S 的 v3 为 12 月修订，B 在 ICLR 2015 发表）。课文说「2014 年」「同一年」，指 arXiv 首发 | 定论 | arXiv 摘要页：[B] 首版 1 Sep 2014；[C] arXiv:1409.1259，PDF 页脚 v2 7 Oct 2014；[S] arXiv:1409.3215 | 开 | 片子 `cho`、`fix`，正文 |
| 8 | 注意力的算法：编码器给每个位置一个向量 h_j（论文叫 annotation）；第 i 步的上下文向量是它们的加权和 c_i = Σ_j α_ij h_j；α_ij = exp(e_ij)/Σ_k exp(e_ik)；e_ij = a(s_{i-1}, h_j)，a 是和整个系统一起训练的前馈网络 | 定论 | [B] §3.1，式 (5)(6)："The context vector c_i is, then, computed as a weighted sum of these annotations h_i"；"We parametrize the alignment model a as a feedforward neural network which is jointly trained with all the other components" | 开 | 片子「编码器读到每个位置…」，正文 `<Deeper>`，术语「注意力」 |
| 9 | 论文把解码器的这个机制称为注意力（"this implements a mechanism of attention in the decoder"） | 定论 | [B] §3.1 | 开 | 片子 `name`，术语「注意力」 |
| 10 | 打分、权重、加权平均的数学性质：softmax 之后的权重都不小于 0 且对 j 求和为 1；上下文向量是各位置向量的加权平均 | 定论 | 推导：exp 恒正，分母是分子之和，故 α_ij > 0（不小于 0）、Σ_j α_ij = 1；c_i 是以 α_i· 为权的 h_j 的加权平均 | 推导 | 片子 `weights` `mix`，正文，测试断言行和约 1 |
| 11 | 论文的编码器是双向 RNN，每个位置的向量同时带着前后文；本课实验的编码器是单向 GRU | 定论 | [B] §3.2："we propose to use a bidirectional RNN … the annotation h_j contains the summaries of both the preceding words and the following words."；本课实验见 `scripts/data/representations/seq2seq.py`（`nn.GRU(EMB, d, batch_first=True)`，单向） | 开 | 正文 `<Deeper>` |
| 12 | 论文结果：基本的编码器–解码器（RNNencdec）的得分随句长增大"dramatically drops"；加回看的 RNNsearch-30 和 RNNsearch-50 对句长更稳；RNNsearch-50 在 50 词及以上的句子上"no performance deterioration"（图 2 在第 5 页，纵轴 BLEU，英译法，WMT'14 测试集按句长分组；课文只说「没有出现作者说的明显下滑」，并注明这是翻译评分，不是抄数字的比例） | 定论（实验观察） | [B] **§5.1** 末尾（第 6 页；§5.2.1 讲的是样例对齐）："the performance of RNNencdec dramatically drops as the length of the sentences increases. On the other hand, both RNNsearch-30 and RNNsearch-50 are more robust to the length of the sentences. RNNsearch-50, especially, shows no performance deterioration even with sentences of length 50 or more." 图 2 | 开 | 片子 `paper`，正文 |
| 13 | 论文的任务是英译法（WMT'14） | 定论 | [B] §4："We evaluate the proposed approach on the task of English-to-French translation." | 开 | 正文 `<Deeper>`（「在英译法上测」） |
| 14 | 回看每写一步要给每个源位置打一次分，源句越长算得越多 | 定论 | 推导：式 (6) 对 k = 1..T_x 求和，每个目标位置 i 都要算一遍，打分次数 = T_x × T_y | 推导 | 片子 `cost`，正文「代价」 |
| 15 | 权重是加权平均里的系数，不等于「模型依据了那个位置」。反例：c = Σ α_j h_j，两个位置的权重同为 0.4、h 不同，对 c 的贡献就不同；把权重重新分配、同时调整被乘的向量，可以得到同一个 c | 定论（本课口径，见 AUTHORING） | 同 qkv 课的说法；[B] 只说 α 是"importance of the annotation"和"probability that the target word is aligned to"，课文不采用「依据」一说 | 推导（不是事实断言，是对系数含义的限制；反例见左） | 片子 `coef`，正文，术语 |

## 实验里的数（全部由代码算出）

数据：`scripts/data/representations/seq2seq.py`（PyTorch 2.15，种子 = 1000×d + n，同一设置的两个模型同种子，没有挑种子），输出 `public/data/representations/seq2seq.json` 和 `src/widgets/representations/seq2seq-data.ts`（后者由脚本生成，测试读它）。任务：抄 n 个随机数字（0–9）；d = 4、8、16、32，n = 2、4、6、8、12、16，共 24 种设置，每种两个模型（只给最后一个向量；解码每一步回看全部位置，打分用 [B] 的加法式 e = vᵀ tanh(W s + U h)），各训练一次；GRU 编码器和解码器，隐藏层都是 d，词向量 8 维；Adam，学习率 0.005，3000 步，每批 64 条，梯度裁剪到 1；测试 2000 条数字串，用另一个随机种子（999+n）抽取（同一个 n 所有模型用同一批）。**不是「没见过」**：训练用的随机串也是同一分布抽的，短串会重复。重算：2 位、4 位串 2000/2000 条在训练抽到的串里（d=8 和 d=16 都是），d=32、6 位 342/2000，d=8、6 位 341/2000，d=8、16 位 0/2000。

| # | 数 | 取自 | 用在 |
| --- | --- | --- | --- |
| E1 | 向量 16、不回看：4 个数字 99.5%，8 个 51.4%（整串全对 16.9%），12 个 16.8%；8 个数字时第一个位置 85.3%、最后一个 26.6% | `run(16, n, "plain")` | `<Predict>`、正文 |
| E2 | 向量 8、不回看：2 个 100%，4 个 98.6%，6 个 27.3% | `run(8, n, "plain")` | 片子 `eight` |
| E3 | 向量 32、不回看：6 个 95.5%，8 个 71.6%，16 个 19.5% | `run(32, n, "plain")` | 片子 `wider` |
| E4 | 同一长度，向量越大抄对比例不减（所有 n 上逐档不降）；没有一个大小在 16 个数字上过 95% | 全网格 | 正文，测试 |
| E5 | 回看：向量 8、16 个数字 100%（2000 条全对）；向量 16、32 同样；向量 4、16 个数字 13.4%，4 个数字 76.1% | `run(d, n, "attn")` | 片子 `result` `cost`，Quiz |
| E6 | 回看模型比同大小的不回看模型参数多：向量 16、8 个数字时 4146 对 2834 | `run(16, 8, *).params` | 正文 `<Deeper>`、Source 说明 |
| E7 | 向量 8、8 个数字的回看模型，第一条测试句子，写第 3 个数字的权重：0.06, 0.18, 0.58, 0.15, 0.02, 0.01, 0.00, 0.00（和 1.00） | `run(8, 8, "attn").examples[0].attention[2]` | 片子 `real`、正文 |

诚实说明：每个设置只训练了一次，不是平均；「抄对」的误差里包含「解码时前面写错，后面跟着错」，没有把它和「装不下」分开，所以课文不把「装不下」写成唯一原因；不回看的模型在 d = 8、n = 6 处的陡降也可能部分是训练没训到，同样的 3000 步下的结果。

| # | 数和做法 | 取自 | 用在 |
| --- | --- | --- | --- |
| E8 | 第一步都输入起始标记（BOS）。训练时之后每步喂标准答案，测试时喂模型上一步选出的数字；两种模式都用编码器的最后隐状态初始化解码器，并且每步更新解码器状态。教材也区分训练和生成（[D2L §12.2.1](https://d2l.ai/chapter_recurrent-modern/seq2seq.html)） | `seq2seq.py:52–84` | 正文细究，术语「解码器」 |
| E9 | 两套模型各自从头训练，优化器更新全部参数；不是把同一个已训练好的编码器复用。回看版多打分网络，并加宽解码器输入：向量 16、8 个数字时 2834 → 4146，多 46.3%（4146/2834 = 1.463） | `seq2seq.py:34–46,87–98,138–142`；`run(16,8,*).params` | 片 `after`，实验 Source |
| E10 | 逐字指标：对所有样例位置取平均；整串指标：该条全部位置都对。向量 16、长度 8（不回看）第 1 位 85.3%，第 8 位 26.6%，整串 16.9%。随机猜一个数字的期望是 10%（均匀猜 0–9）。向量 4、长度 16 回看逐字 13.38%（页面 13.4%）；向量 16 不回看从长度 12 到 16 是 16.78% 到 17.16%（所以不能说「长度一增准确率就必降」） | `seq2seq.py:102–106`，`run()` | 正文，Quiz，片 `eight` `cost` |
| E11 | 权重在脚本里先舍入到两位小数再入库；实验图只画权重不小于 0.08 的线。数学上 softmax 各项严格为正，0.00 是舍入的结果 | `seq2seq.py:111–115`，`BottleneckLab.tsx` 的 `Picture` | 正文、片子 `real` |
| E12 | 向量 32、6 个数字：逐字 95.53%、整串 88.55%；片中左边那条例子（第一条测试串）输入 9 5 3 3 3 8，输出 9 3 5 5 3 1，只对 2 位 | `run(32,6,"plain")`，`examples[0]` | 片 `wider` |
