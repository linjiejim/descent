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
| 1 | Transformer 由同一种结构叠多层；一层里有注意力和前馈两个子层，各带残差连接和层归一化 | 定论 | [V] 3.1 | 开 | 片 `open`–`stack`，正文开头，术语 block |
| 2 | 原论文的放法是 LayerNorm(x + Sublayer(x)) | 定论 | [V] 3.1 | 开 | 片 `post`，细究 |
| 3 | 前馈网络对每个位置单独、同样地计算；两层线性变换中间夹一个激活函数（原论文用 ReLU，内层比外层宽） | 定论 | [V] 3.3 | 开 | 片 `mlp`–`own`，细究，小测 1 |
| 4 | 解码器的注意力遮住后面的位置，一个位置只从自己和前面的位置取 | 定论 | [V] 3.1 | 开 | 片 `att`，预测题 |
| 5 | GPT-2 把层归一化挪到每个子层的输入端，并在最后一个 block 之后多加一次 | 定论 | [R] 2.3 | 开 | 片 `pre`、`last`，细究 |
| 6 | 2020 年 Xiong 等人分析认为：后置在初始化时靠近输出层的梯度大，前置在初始化时梯度更平稳，可以去掉学习率预热 | 一项研究的分析 | [X] 摘要 | 开 | 片 `why`，细究（带归属） |
| 7 | 残差流这个说法：注意力和 MLP 层都从它读，再把结果线性投影后加回去 | 定论（叫法） | [E] High-Level Architecture | 开 | 片 `stream`–`add`，术语 残差流 |
| 8 | GELU 是 xΦ(x) | 定论 | [G] 摘要 | 开 | 细究，术语 |
| 9 | 层归一化对单个样本的一层里所有数算均值和方差 | 定论 | [L] 摘要；[码] `layer-norm` | 开 | 片 `how`–`gain`，单步推演 |
| 10 | 本课模型：2 个 block、4 个头、64 维、中间层 256、前置归一化、GELU 的 tanh 近似、最后一次归一化、输出层和字向量表共用 | 定论 | [码]、[算] | 开 | 全课 |
| 11 | 残差和归一化为什么好训没有定论 | 主流解释/有争议 | 见 `docs/facts/training/deep-nets.md`，本课只指过去 | 开 | 片 `res`，哪里会错 |
| 12 | 第 1 层逗号位置：进来的长度 1.20，注意力加上 0.76，相加后 1.41；标准差 0.15 | 实测 | [算] `block-numbers.ts` | 推导 | 片 `len`–`std` |
| 13 | (x − 均值) / 标准差 之后均值 0、方差 1（忽略 1e-5） | 数学 | 下面推导 1 | 推导 | 片 `std` |
| 14 | 第 1 层逗号的权重（4 个头平均）最大的两个在换行和「月」上 | 实测 | [算] | 推导 | 片 `weights` |
| 15 | 向量相加，长度一般不等于两个长度相加 | 数学 | 三角不等式，同向时才取等号 | 推导 | 片 `sum` |
| 16 | 把「前」换成「头」：第 1 层里只有「头」及其后面位置的向量改变；MLP 不增加新的改变位置 | 实测＋数学 | 推导 2；测试 `swapping one character` | 推导 | 预测题，实验后正文 |
| 17 | 第一批留出诗上拆任意一样损失都涨，拆第 1 层 MLP 涨得最多，超过均匀分布的损失 ln 3590 ≈ 8.19；7 批排第一的都是它（主笔一次性核过，测试守第一批） | 实测 | [算] | 推导 | 实验读数 |
| 18 | 拆两样的损失增量不一定等于各自增量之和 | 数学 | 网络是非线性的，没有可加性保证 | 推导 | 哪里会错 |
| 19 | 第 1 层逗号位置，MLP 加的一笔比它加之前的向量长 | 实测 | [算]，测试守着 | 推导 | 哪里会错 |

## 推导

1. 令 m、v 是 x 的均值和（有偏）方差，y_i = (x_i − m)/√(v+ε)。均值 = 0；方差 = v/(v+ε)。v = 0.149² ≈ 0.022，ε = 1e-5，方差 = 0.9995，约等于 1。
2. 第 t 位的注意力输出只依赖第 0…t 位归一化后的向量（因果遮挡），层归一化和 MLP 都是逐位置的函数。输入里只改第 p 位时：t < p 的位置所有中间量不变；t ≥ p 的位置注意力输出可能改变；MLP 只读本位置的向量，t < p 仍不变。
