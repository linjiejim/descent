# tokens/position 位置：事实底稿

来源缩写（PDF 经 WebFetch 打开后用 pdftotext 读原文）：

- **V**：Vaswani 等，《Attention Is All You Need》，https://arxiv.org/pdf/1706.03762
- **H**：Haviv、Ram、Press、Izsak、Levy，《Transformer Language Models without Positional Encodings Still Learn Positional Information》，Findings of EMNLP 2022，https://arxiv.org/pdf/2203.16634 （v2，2022-12-05；首版 2022-03-30）
- **Su**：Su 等，《RoFormer: Enhanced Transformer with Rotary Position Embedding》，https://arxiv.org/pdf/2104.09864
- **Press**：Press、Smith、Lewis，《Train Short, Test Long》，ICLR 2022，https://arxiv.org/pdf/2108.12409
- **Chen**：Chen 等，《Extending Context Window of Large Language Models via Positional Interpolation》，https://arxiv.org/pdf/2306.15595
- **引擎**：本仓库 `src/engine/gpt.ts`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 模型先把每个 token 换成向量：按编号从向量表里取一行 | 定论 | 引擎 `forward` 的 `gpt-forward` 段（`embedding(this.wte, idx)`）；V §3.4 | 开 | 旁白 `vec`、正文 |
| 2 | 注意力的输出是值向量的加权和，权重由查询和键算出 | 定论 | V §3.2："The output is computed as a weighted sum of the values" | 开 | 旁白 `attn` `score` |
| 3 | 没有位置信息时，打分只取决于各位置的内容；同一内容换个位置，分数不变 | 定论 | 推导 A；H §1："The attention mechanism ... is agnostic to the position and order of tokens in the input sequence" | 推导 | 旁白 `score`、章节说明 |
| 4 | 没有位置编码、也没有因果掩码时，打乱输入，各层输出按同样的方式换序；最后一个位置不动、只打乱它前面的，它的输出不变 | 定论 | 推导 A | 推导 | 旁白 `perm` `last` `bag`、细究、片子第 1 章 |
| 5 | 把位置信息加进输入的向量（和向量表同样宽，逐个数相加），这类做法叫位置编码；可以学出来，也可以固定 | 定论 | V §3.5："we add positional encodings to the input embeddings ... There are many choices of positional encodings, learned and fixed" | 开 | 旁白 `fix` `add` `name`、正文、术语表 |
| 6 | 学出来的位置向量是一张按位置编号的表，和其他参数一起训练；本课引擎的 GPT 用的是它 | 定论 | H §2 "Learned"："Embeddings trained to represent absolute positions"；引擎 `wpe` | 开 | 旁白 `learned`、正文 |
| 7 | 因果掩码：解码器里每个位置只能看自己和前面的位置 | 定论 | V §3.2.3："allow each position in the decoder to attend to all positions in the decoder up to and including that position" | 开 | 旁白 `mask` `leak`、正文、术语 |
| 8 | 带因果掩码时，各位置能看到的个数不同，位置信息由此漏进来一部分 | 主流解释 | H 摘要："We conjecture that causal attention enables the model to infer the number of predecessors that each token can attend to, thereby approximating its absolute position." 单层时最后一个位置仍然换序不变（推导 B），所以只写「一部分」 | 开 | 旁白 `leak`、细究 |
| 9 | H 训练了不加显式位置编码的因果语言模型，在其实验里与加位置编码的模型相比仍有竞争力 | 定论（该实验） | H 摘要："LMs without any explicit positional encoding are still competitive with standard models" | 开 | 旁白 `paper`、细究 |
| 10 | H 里「完全分不出顺序」只对不带因果掩码的情况成立：不带掩码的 MLM 去掉位置信息后无法收敛；H 打乱不带位置编码的因果模型所读的前文，逐 token loss 从约 4 升到约 11 | 定论（该实验） | H §1："bidirectional models fail to converge when position information is absent"；§5："average token-level loss increases dramatically (from ∼4 to ∼11)" | 开 | 旁白 `caveat`、细究 |
| 11 | V 用不同频率的正弦和余弦按公式算位置编码；也试过学出来的，结果几乎一样 | 定论 | V §3.5（公式；"the two versions produced nearly identical results"） | 开 | 旁白 `sin`、细究 |
| 12 | RoPE：在自注意力里把查询和键按自己的位置旋转（m 号位置转 m 倍的角度），点积里位置只以 n − m 出现；不是把向量加到字向量上 | 定论 | Su §3.2 式 (16)：q_m^T k_n = x^T W_q^T R_{n−m} W_k x_n；"our approach is multiplicative" | 开 | 旁白 `rope` `turn` `dot`、实验二、细究 |
| 13 | RoPE 把向量分成两两一组分别旋转，各组角速度不同 | 定论 | Su §3.2.2，θ_i = 10000^{−2(i−1)/d} | 开 | 实验二的来源说明、细究 |
| 14 | 超过训练长度：学出来的位置表只有训练时那么多行（本课引擎超过 blockSize 直接报错） | 定论 | 引擎 `forward`："sequence length … is longer than blockSize" | 开 | 旁白 `long`、细究 |
| 15 | V 选正弦是因为它「可能」外推到更长的序列（假设） | 定论（归属） | V §3.5："because it may allow the model to extrapolate" | 开 | 细究 |
| 16 | Press 在 WikiText-103 上的实验里：正弦位置的模型外推很弱；旋转的好一些但仍不理想；超出训练长度后困惑度变差 | 定论（该实验） | Press §2："sinusoidal position method ... has very limited extrapolation capabilities. Though the rotary position method improves over the sinusoidal one, it still does not achieve satisfying results"；图 1 | 开 | 旁白 `long2`、细究 |
| 17 | Chen 指出直接把 RoPE 外推到训练长度之外可能导致注意力分数极大；他们改为缩小位置编号（插值）再微调 | 定论（该论文） | Chen 摘要："rather than extrapolating beyond the trained context length which may lead to catastrophically high attention scores" | 开 | 细究 |
| 18 | 实验一：四个小 GPT（1 层、2 层 × 有无位置向量），结构（宽 48、4 头、上下文 32、字表 2000）、语料、初始权重、批次、步数（1500）、种子（1337）相同；不带位置的那个把位置表固定为 0 | 定论（本课实验） | `scripts/data/tokens/position.py`；`position.test.tsx` "same shape and vocabulary" | 开 | 实验一、正文、细究 |
| 19 | 实验一单层的各局：不带位置的模型打乱前后分布相同（差小于 1e-5），带位置的相差大于 0.1；两层的各局（挑的是整句诗）两个模型打乱前后都相差超过 0.2 | 定论（本课实验） | `position.test.tsx`（`play`、`ROUNDS`） | 开 | 实验一、正文 |
| 20 | 单层、带掩码、无位置编码时，最后一个位置对前文换序不变 | 定论 | 推导 B | 推导 | 实验一的说明、细究、预测题 |
| 21 | 实验二：查询 (1,0)、键 (0.8,0.6)、每位 30°，第 1 和第 3 位、第 6 和第 8 位的点积都是 −0.12 | 定论 | `ropeDot`；cos(atan(0.75) + 60°) = −0.1196；`position.test.tsx`、`film.test.ts` | 推导 | 旁白 `show`、实验二 |
| 22 | 旋转位置编码（RoPE）由 Su 等人在 2021 年的论文中提出 | 定论（归属） | Su 摘要："we propose a novel method named Rotary Position Embedding (RoPE)"；arXiv 编号 2104（2021 年 4 月首版） | 开 | 术语表 |

## 推导

**A（无掩码、无位置编码）**。记输入向量 x_1…x_T，P 是一个置换。一层自注意力里 q_i = W_q x_i，k_i、v_i 同理；位置 i 的输出 o_i = Σ_j softmax_j(q_i·k_j / √d) v_j。把输入换成 x_{P(i)}：q、k、v 跟着换，o'_i = Σ_j softmax_j(q_{P(i)}·k_{P(j)}) v_{P(j)}，对 j 求和与归一化都遍历全部位置，换求和次序得 o'_i = o_{P(i)}。残差、LayerNorm、前馈都是逐位置的，所以整层、进而任意多层都保持：输出按 P 换序。若 P 保持最后一个位置不动，o'_T = o_T。

**B（带掩码、单层）**。位置 T 能看全部 j ≤ T，o_T 是对集合 {(k_j, v_j)} 的归一化加权和，与 j < T 的次序无关；它的残差 x_T 和之后的 LayerNorm、前馈只用位置 T 自己。所以最后一个位置的 logits 对前 T − 1 个输入的任意换序不变。两层时，第 2 层在位置 T 读到的 o_s^{(1)}（s < T）由 {x_1…x_s} 决定，换序改变这些集合，结论不再成立（实验一两层各局看得到）。浮点求和次序可能带来末位误差，测试用 1e-5 的容差。

**C（二维旋转的点积）**。R(a) 是旋转矩阵，(R(mθ)q)·(R(nθ)k) = q^T R(mθ)^T R(nθ) k = q^T R((n − m)θ) k。
