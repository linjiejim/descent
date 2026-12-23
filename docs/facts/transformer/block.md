# transformer/block 事实底稿

来源缩写：
- [V] Vaswani 等，Attention Is All You Need，2017，https://arxiv.org/html/1706.03762v7
- [R] Radford 等，Language Models are Unsupervised Multitask Learners（GPT-2 报告），2019，https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
- [X] Xiong 等，On Layer Normalization in the Transformer Architecture，2020，https://arxiv.org/abs/2002.04745
- [E] Elhage 等，A Mathematical Framework for Transformer Circuits，2021，https://transformer-circuits.pub/2021/framework/index.html
- [G] Hendrycks、Gimpel，Gaussian Error Linear Units，2016，https://arxiv.org/abs/1606.08415
- [L] Ba、Kiros、Hinton，Layer Normalization，2016，https://arxiv.org/abs/1607.06450
- [码] 本仓库 `src/engine/gpt.ts`、`ops.ts`
- [算] `src/widgets/transformer/block-model.ts`，模型 `public/data/start/tang-wujue-gpt.bin`（种子 1），由 `block.test.tsx` 断言

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Transformer 由同一种结构叠多层。原论文的编码器层有两个子层（自注意力、前馈），解码器层有三个（掩码自注意力、交叉注意力、前馈），每个子层带残差连接和层归一化。本课的小 GPT 每个 block 只有两个写回残差流的子层：注意力和 MLP | 定论 | [V] 3.1；[码] `block-forward` | 开 | 片 `open`–`stack`，正文开头，术语 block |
| 2 | 原论文的放法是 LayerNorm(x + Sublayer(x)) | 定论 | [V] 3.1 | 开 | 片 `post`，细究 |
| 3 | 前馈网络对每个位置单独、同样地计算；两层线性变换中间夹一个激活函数（原论文用 ReLU，内层比外层宽） | 定论 | [V] 3.3 | 开 | 片 `mlp`–`own`，细究，小测 1 |
| 4 | 原论文只有解码器的掩码自注意力限制方向（编码器的自注意力能看两侧）。本课模型的注意力是这一种：一个位置只从自己和前面的位置取 | 定论 | [V] 3.1；[码] `causalSelfAttention` | 开 | 片 `att`，预测题 |
| 5 | GPT-2 把层归一化挪到每个子层的输入端，并在最后一个 block 之后多加一次 | 定论 | [R] 2.3 | 开 | 片 `pre`、`last`，细究 |
| 6 | 2020 年 Xiong 等人分析认为：后置在初始化时靠输出一侧的参数梯度在期望意义下偏大；前置下同样的量尺度随层数增加而受控。实验上作者在所测任务里改用前置，省掉学习率预热也取得可比结果（理论结论和实验结论分开说） | 一项研究的分析和实验 | [X] 第 3.3 节（定理 1）、第 4.2 节 | 开：摘要「the expected gradients of the parameters near the output layer are large」「the warm-up stage can reach comparable results」，定理 1 在 3.3，实验在第 4 节 | 片 `why`，细究（带归属） |
| 7 | 残差流这个说法：注意力和 MLP 层都从它读，再把结果线性投影后加回去 | 定论（叫法） | [E] High-Level Architecture | 开 | 片 `stream`–`add`，术语 残差流 |
| 8 | GELU 是 xΦ(x)；常用的 tanh 近似是 0.5x(1 + tanh[√(2/π)(x + 0.044715x³)]) | 定论 | [G] 第 2 节 | 开：「GELU(x) = xP(X ≤ x) = xΦ(x)」，同节给出这个近似 | 细究，术语 |
| 9 | 层归一化对单个样本的一层里所有数算均值和方差，之后乘可学习的倍数、加可学习的偏移（每个数各一组）。本课模型里「一层里所有数」是一个位置的 64 个数，逐位置单独算 | 定论 | [L] 第 3 节（统计范围）、式 (5) 一节（bias 和 gain）；[码] `layer-norm`（逐位置） | 开：「we ... compute the layer normalization statistics over all the hidden units in the same layer」「adaptive bias b and gain g for each neuron after the normalization」 | 片 `how`–`gain`，单步推演 |
| 10 | 本课模型：2 个 block、4 个头、64 维、中间层 256、前置归一化、GELU 的 tanh 近似、最后一次归一化、输出层和字向量表共用 | 定论 | [码]、[算] | 开 | 全课 |
| 11 | 残差和归一化为什么好训没有定论。那一课讲的研究（批归一化的两种解释、残差论文的假设）各有自己的对象，本课不把它们外推到这里的层归一化 | 有争议 | 见 `docs/facts/training/deep-nets.md`，本课只指过去 | 开 | 片 `res`，哪里会错 |
| 12 | 第 1 层逗号位置：进来的长度 1.20，注意力加上 0.76，相加后 1.41；标准差 0.15，归一化（含倍数、偏移）后 0.82；首个数进来 −0.075，归一化后 −0.491，MLP 读到的（注意力加回、再归一化）是 −0.253 | 实测 | [算] `block-numbers.ts` | 推导 | 片 `len`–`std` |
| 13 | (x − 均值) / 标准差 之后均值 0、方差 1（忽略 1e-5） | 数学 | 下面推导 1 | 推导 | 片 `std` |
| 14 | 第 1 层逗号的权重（4 个头平均）最高在换行（0.22），其次「月」（0.20） | 实测 | [算] | 推导 | 片 `weights` |
| 15 | 向量相加，长度一般不等于两个长度相加 | 数学 | 三角不等式，同向时才取等号 | 推导 | 片 `sum` |
| 16 | 把「前」换成「头」：第 1 层里只有「头」及其后面位置的向量改变；MLP 不增加新的改变位置 | 实测＋数学 | 推导 2；测试 `swapping one character` | 推导 | 预测题，实验后正文 |
| 17 | 第一批留出诗上只拆任意一样损失都涨，拆第 1 层 MLP 涨得最多，超过均匀分布的损失 ln 3590 ≈ 8.19；7 批排第一的都是它（主笔一次性核过，测试守第一批） | 实测 | [算] | 推导 | 实验读数 |
| 18 | 拆两样时比原样多出的损失，不一定等于两样单独拆各自多出的损失之和。反例（第一批）：原样 5.1926，同拆第 1 层注意力和 MLP 为 8.2172（多 3.0246）；单拆分别是 6.4253、9.4215（多出之和 5.4616） | 数学＋实测 | 网络是非线性的，没有可加性保证；[算] `meanLoss` | 推导 | 哪里会错 |
| 19 | 第 1 层逗号位置，MLP 加的一笔比它加之前的向量长 | 实测 | [算]，测试守着 | 推导 | 哪里会错 |
| 20 | 多头注意力：各头的输出拼接起来，再做一次线性变换。本课模型 4 个头，每头 16 个数，拼成 64 个 | 定论 | [V] 3.2.2；[码] `block-forward`（`projW`） | 开：「These are concatenated and once again projected」 | 回想题解释，单步第 3 步，片 `weights` 屏幕字 |
| 21 | 每个头的权重是 softmax 的结果，一行加起来是 1（显示值舍入后可能合计 1.01） | 定论 | [V] 3.2.1；[码] `causalSelfAttention` | 开 | 单步第 3 步表头 |
| 22 | 留出的 366 首没有参与算梯度，但训练脚本每 50 步在它们上面量损失，保留损失最低那一步的权重 | 定论（代码事实） | [码] `scripts/data/start/train-play.ts` | 开 | 实验二开头和数值来源，片 `lab2` |
| 23 | 实验二的计分：模型读换行加整首诗，对之后的每个字和标点以及结尾换行算交叉熵（每首 25 个目标），按字平均；真实下一个字分到的概率越低罚得越多；给 3590 个字同样的概率时损失是 −ln(1/3590) ≈ 8.19。366 首分 7 批、每批 48 首，只轮到 336 首，剩下 30 首不轮入 | 定论（代码事实） | [算] `poemLoss`、`batchPoems` | 推导 | 实验二 |

## 推导

1. 令 m、v 是 x 的均值和（有偏）方差，y_i = (x_i − m)/√(v+ε)。均值 = 0；方差 = v/(v+ε)。v ≈ 0.14927² ≈ 0.022282，ε = 1e-5，v/(v+ε) ≈ 0.99955，约等于 1（标准差约 0.99978）。倍数和偏移乘加上去以后（本例标准差 0.82）不再是 1。
2. 第 t 位的注意力输出只依赖第 0…t 位归一化后的向量（因果遮挡），层归一化和 MLP 都是逐位置的函数。输入里只改第 p 位时：t < p 的位置所有中间量不变；t ≥ p 的位置注意力输出可能改变；MLP 只读本位置的向量，t < p 仍不变。
