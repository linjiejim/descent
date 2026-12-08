# 事实底稿：循环网络（`representations/rnn`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **Pascanu**：Pascanu, Mikolov, Bengio, "On the difficulty of training recurrent neural networks", ICML 2013（arXiv 1211.5063），读的是 PDF 全文 <https://arxiv.org/pdf/1211.5063>（WebFetch 取回，用 `pdftotext` 转成文字后核的原句）。
- **LSTM**：Hochreiter, Schmidhuber, "Long Short-Term Memory", *Neural Computation* 9(8): 1735–1780, 1997。读的是 CMU 课程页上的全文 PDF <https://deeplearning.cs.cmu.edu/F21/document/readings/LSTM.pdf>（页眉是 Neural Computation 9, 1735–1780 (1997)）。作者自己的站点（bioinf.jku.at）证书过期，没用。
- **语料**：`public/data/corpus/tang-wujue.json`，《全唐诗》五言绝句，简体（说明见 `scripts/data/corpus/tang_wuyan.py`）。

## 定义和历史

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 循环网络每读一个输入更新一次状态，每一步用同一套权重：$x_t = W_{rec}\,\sigma(x_{t-1}) + W_{in}u_t + b$，σ 通常是 tanh 或 sigmoid；参数是 $W_{rec}$、$W_{in}$、$b$，和读多少步无关。课里用的写法是 $h_t = \tanh(W h_{t-1} + U x_t)$（没有 b）。论文脚注 1 说 $x_t = \sigma(W_{rec}x_{t-1} + W_{in}u_t + b)$ 是「the more widely known equation」，两种写法等价 | 定论 | Pascanu §1.1 式 (2)：「The parameters of the model are given by the recurrent weight matrix W_rec, the biases b and input weight matrix W_in, collected in θ」；脚注 1：「This formulation is equivalent to the more widely known equation x_t = σ(W_rec x_{t−1} + W_in u_t + b)」 | 开 | 课文、旁白 `step`、`same` |
| 2 | 隐状态：循环网络里一步一步传下去的那串数（论文叫 hidden state） | 定论 | Pascanu Fig. 2 说明：「We denote by x_t the hidden state of the network at time t」 | 开 | 课文、旁白 `state` |
| 3 | 沿时间展开：给每一步造一份模型的拷贝，每一步一层；展开后的网络是一个层数不定的深网络，反向传播用在这个展开的网络上（BPTT） | 定论 | Pascanu Fig. 2：「Unrolling recurrent neural networks in time by creating a copy of the model for each time step」；§1.1：「Backpropagation Through Time (BPTT), where the recurrent model is represented as a deep multi-layer one (with an unbounded number of layers) and backpropagation is applied on the unrolled model」 | 开 | 课文、旁白 `unroll`、`deep`、`back` |
| 4 | 展开后每一层的权重相同（因为每一步用同一套权重，见第 1 条） | 定论 | 第 1、3 条；Fig. 2 的拷贝就是同一个模型 | 推导 | 旁白 `deep` |
| 5 | 误差沿展开的网络，从后往前一层一层往回传；$\partial x_t/\partial x_k$ 是 $t-k$ 个雅可比矩阵的连乘，每个是 $W_{rec}^T\operatorname{diag}(\sigma'(x_{i-1}))$（论文的写法，$x$ 是论文里的状态） | 定论 | Pascanu §2 式 (5) 和 §2.1：「the matrix factors ∂x_t/∂x_k … take the form of a product of t − k Jacobian matrices」 | 开 | 课文 `<Deeper>`、旁白 `mult` |
| 6 | 梯度消失、梯度爆炸的定义：爆炸是梯度的范数大幅变大，由长程的部分指数地增长造成；消失是长程的部分以指数的速度趋于 0，使模型没法学到相隔很远的事件之间的联系。论文说这两个问题由 Bengio 等人 1994 年提出 | 定论 | Pascanu §2：「As introduced in Bengio et al. (1994), the exploding gradients problem refers to the large increase in the norm of the gradient during training. Such events are caused by the explosion of the long term components, which can grow exponentially more then short term ones. The vanishing gradients problem refers to the opposite behaviour, when long term components go exponentially fast to norm 0, making it impossible for the model to learn correlation between temporally distant events.」 | 开 | 课文、旁白 `small`、`big` |
| 7 | 连乘为什么会消失或爆炸：一串实数的乘积可以缩到 0 或涨到无穷，矩阵的连乘（沿某个方向）也一样 | 定论 | Pascanu §2.1：「In the same way a product of t − k real numbers can shrink to zero or explode to infinity, so does this product of matrices (along some direction v).」 | 开 | 课文、旁白 `mult`、`small`、`big` |
| 8 | LSTM（长短期记忆）：1997 年 Hochreiter 和 Schmidhuber 的论文提出，设计目的是克服误差往回传时变大或消失的问题；做法是让误差在特殊的单元里不变地往回流（constant error flow, constant error carousels），乘法门单元学着开关对这股误差流的访问。恒定误差回流在单元内部：线性、自连接权重 1.0（§3.2.2「fj(x) = x … wjj = 1.0. We refer to this as the constant error carousel (CEC)」），输入门、输出门管进出，误差流出单元时被截断（§4「Error flow is truncated once it “wants” to leave memory cells or gate units」）。后来的版本（遗忘门等）这里不讲，也不写 | 定论 | LSTM 摘要：「Learning to store information over extended time intervals by recurrent backpropagation takes a very long time, mostly because of insufficient, decaying error backflow. … LSTM can learn to bridge minimal time lags in excess of 1000 discrete-time steps by enforcing constant error flow through constant error carousels within special units. Multiplicative gate units learn to open and close access to the constant error flow.」；§1：「error signals flowing backward in time tend to (1) blow up or (2) vanish」「LSTM is designed to overcome these error backflow problems」 | 开 | 课文 `<Deeper>`、旁白 `gate`、`lstm` |
| 9 | 梯度裁剪（范数裁剪）：梯度的范数一超过阈值就把它缩回阈值，用来对付梯度突然变大。论文 Algorithm 1：若 ‖ĝ‖ ≥ threshold，则 ĝ ← threshold/‖ĝ‖ · ĝ | 定论 | Pascanu §3.2：「one simple mechanism to deal with a sudden increase in the norm of the gradients is to rescale them whenever they go over a threshold (see algorithm 1)」；Algorithm 1「Pseudo-code for norm clipping the gradients whenever they explode」 | 开 | 课文 `<Deeper>`、旁白 `clip` |
| 10 | 梯度裁剪只在范数超过阈值时起作用，从不把梯度变大，所以它对太小的梯度（消失）不起作用 | 定论 | 第 9 条的算法：只有 ‖ĝ‖ ≥ threshold 才缩放，缩放系数 threshold/‖ĝ‖ ≤ 1。论文对消失另用正则项（§3.3「Vanishing gradient regularization」） | 开、推导 | 课文、旁白 `clip` |
| 11 | tanh 把任何实数压进 −1 到 1 之间（开区间）；它的导数是 $1 - \tanh^2$，在 0 到 1 之间，输入是 0 时等于 1 | 定论 | 初等微积分：$\tanh' = 1 - \tanh^2$，$|\tanh| < 1$ | 推导 | 课文、旁白 `step` |
| 12 | 本课用的是语料里的字句：《静夜思》在《全唐诗》卷 165 里正文是「牀前明月光」「舉頭望明月」，校注「明一作看」「明一作山」，语料用的是这两处的异文，所以不写成「《全唐诗》的字句」，写「语料里的异文」。《春晓》与卷 160 相符。字：「床前看月光，疑是地上霜。举头望山月，低头思故乡。」「春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。」 | 定论 | `public/data/corpus/tang-wujue.json`（测试 `rnn.test.tsx` 逐字比对）；<https://zh.wikisource.org/wiki/全唐詩/卷165>（读到校注「一作看」「一作山」，修订时打开） | 开 | 实验、旁白 `hook`、画面首章 |

## 推导

设 $h_t = \tanh(a_t)$，$a_t = W h_{t-1} + U x_t$，$n = 16$。实验里 $W = gQ$，$Q$ 是正交矩阵（$QQ^T = I$，对任何向量保长），$g > 0$。

**A. 雅可比矩阵**（第 5 条的课里版本）。$h_{t,i} = \tanh(a_{t,i})$，所以 $\partial h_{t,i}/\partial a_{t,i} = 1 - h_{t,i}^2$，而 $\partial a_t/\partial h_{t-1} = W$。链式法则：

$$J_t := \frac{\partial h_t}{\partial h_{t-1}} = \operatorname{diag}(1 - h_t^2)\,W$$

隔 $d$ 步：$P_d := \partial h_{d+1}/\partial h_1 = J_{d+1}J_d\cdots J_2$（$d = 0$ 时是单位矩阵）。

**B. 上限 $g^d$**（课文的「g 不超过 1 时回传信号一定不超过 $g^d$」）。记 $s = 1 - h_t^2$。因为 $|h_{t,i}| < 1$，$s_i \in (0, 1]$，所以 $\lVert\operatorname{diag}(s)\rVert_2 = \max_i s_i \le 1$。又 $\lVert Wv\rVert = g\lVert v\rVert$，所以 $\lVert W\rVert_2 = g$。算子范数满足 $\lVert AB\rVert_2 \le \lVert A\rVert_2\lVert B\rVert_2$，得 $\lVert J_t\rVert_2 \le g$，再连乘得 $\lVert P_d\rVert_2 \le g^d$。图里画的量是 $\lVert P_d\rVert_F/\sqrt{n}$；$\lVert P\rVert_F^2 = \sum_i\sigma_i^2 \le n\,\sigma_{\max}^2$，所以 $\lVert P_d\rVert_F/\sqrt n \le \lVert P_d\rVert_2 \le g^d$。这个上限对实验里所有 $g$ 都成立；$g<1$ 时随 $d$ 指数地减小，$g=1$ 时不变，$g>1$ 时大于 1，说不了信号缩小还是变大。测试 `rnn.test.tsx`「g ≤ 1: the recall signal never exceeds g^d」在滑条的每个位置、每个 $d$ 上验证。

**C. 要爆炸，g 必须大于 1**。由 B：$g \le 1$ 时 $\lVert P_d\rVert_F/\sqrt n \le g^d \le 1$，回传信号不会比起点大。所以「回传信号比起点大」只可能出现在 $g > 1$。

**D. $g = 1$ 时信号还在缩小，只可能来自 tanh 的斜率**。$g = 1$ 时 $W = Q$ 保长。如果所有 $s_i = 1$（$h = 0$），$P_d = Q^d$ 仍是正交矩阵，$\lVert P_d\rVert_F/\sqrt n = 1$，一点不缩。所以 $g = 1$ 时实际的缩小，是 $s_i < 1$（状态不是 0）造成的。课文只说「缩小只可能来自 tanh 的斜率」。哪几步缩多少，取决于这条状态轨迹和每步的矩阵（各方向被不同的斜率缩小，再被 $Q$ 混起来），不能由某一步的算术平均推出后面各步的均方根比值。

**E. 读数的含义**。$\lVert P\rVert_F^2/n$ 是 $\lVert Pv\rVert^2$ 在单位球面上均匀取 $v$ 的均值（$E[vv^T] = I/n$），所以 $\lVert P\rVert_F/\sqrt n$ 是「往一个随机方向推一下 $h_1$，$h_{d+1}$ 平均动多少倍」（均方根意义上）。「每一步平均乘」= $\text{grad}[30]^{1/30}$，是隔 30 步的几何平均。仓库重算：grad[30] = 0.0112587573，开 30 次方根 = 0.861092253（页面显示 0.86）；用四舍五入的 0.86 算 $0.86^{30} = 0.0108381$，页面精度下两者都显示约 1.1%。所以课文写「约」，细究里写 0.861。

均方根的含义：$\lVert P\rVert_F/\sqrt n = \sqrt{E\lVert Pv\rVert^2}$（$v$ 在单位球面上均匀取），是「放大倍数的均方根」，不是放大倍数的算术平均（二维反例：只保留水平方向的投影，平均长度 $2/\pi$，均方根 $1/\sqrt2$）。反向的梯度用 $P^T$，$\lVert P^T\rVert_F = \lVert P\rVert_F$，同一个倍数。

**F. 痕迹**。把第一个字换成另一个字，两次读出的状态差 $\Delta_t = h'_t - h_t$。第 1 步的差 $\Delta_1$ 来自输入矩阵（实验里输入很弱，$\Delta_1$ 小）；之后各步 $\Delta_{t} \approx J_t\Delta_{t-1}$（一阶近似，差别小时成立），所以 $\Delta_{d+1}\approx P_d\Delta_1$，痕迹 = $\lVert\Delta_{d+1}\rVert/\lVert\Delta_1\rVert$ 和 $\lVert P_d\Delta_1\rVert/\lVert\Delta_1\rVert$ 同阶，g 小时两条线几乎重合（课文 `<Deeper>` 的说法，只说「几乎重合」）。数值上只验证了 $g = 0.5, 0.7, 0.9$，隔 0 到 30 步，两条线逐点相差不到 25%（测试 `rnn.test.tsx`）；别的 $g$、别的距离没有验证，课文只写这三条。一阶近似只把每个替换字的差接到 $P_d\Delta_1$，推不出它与跨方向均方根的比值。$g$ 很小、隔得很远时（如 $g = 0.2$ 隔 23 步附近），状态差小到接近浮点舍入误差，两条线不再接近。g 大了（差别被放大到不再小），一阶近似不成立，痕迹和回传不再重合，痕迹可以超过 1 倍（因为 $\Delta_1$ 很小而后面的差被放大），这只说明状态对第一个字敏感，不说明读得出它。

## 实验里的数（都是代码算出来的，测试里断言同一个数）

实验设置：`src/widgets/representations/rnn.ts`；16 个单元，每个字 8 个数，种子 20261208，`INPUT_GAIN = 0.25`，读《静夜思》《春晓》共 40 个字，`W = g × Q`，Q 是 `rng(20261208)` 抽的高斯矩阵做 Gram–Schmidt 得到的正交矩阵；痕迹用 8 个替换字（词表里除第一个字以外每隔 5 个取一个）取平均。

| # | 断言 | 谁算的 | 用在 |
| --- | --- | --- | --- |
| 13 | 权重个数：W 256 个、U 128 个，一共 384 个，读 5 个字还是 40 个字都是这些 | `PARAMS`（`rnn.ts`），测试 `rnn.test.tsx` | 课文、旁白 `same`、小测 1 |
| 14 | g = 1.00 时，隔 30 步回传信号还剩 1.1%（隔 10 步 22%），每一步平均乘约 0.861（页面写 0.86）；痕迹隔 30 步 0.98%。押注题改成给出「每步约 0.86」，问连乘 30 次；实验起点改成 g = 0.9（读数不含押注的答案） | `analyze(1)`；`rnn.test.tsx`「the prediction」 | 预测题 |
| 15 | g 不超过 0.81 时，隔 30 步回传信号不到 0.01%（第一关）；g 从 1.55 起（滑条每格 0.01 的格点；格点之间的 g 可以略早，如 1.542 隔 30 步已是 2.020 倍），隔 30 步回传信号至少是起点的 2 倍（第二关，2 倍是本实验定的闯关门槛，不是爆炸的定义）；g 在 1.15 到 1.47 之间（滑条每格 0.01，一共 33 格，连续），隔 30 步痕迹和回传信号都在起点的 10% 到 100% 之间（第三关） | `VANISH_UPTO`、`EXPLODE_FROM`、`HOLD_WINDOW`（`rnn.ts`）；测试验证连续性 | 课文、实验的目标 |
| 16 | g = 0.6：回传信号隔 10 步还剩 0.29%，且逐步变小；痕迹隔 30 步不到 10⁻⁶ | `analyze(0.6)`；`film.test.ts` | 旁白 `small`、`fwd` |
| 17 | g = 2：回传信号隔 30 步是起点的 52 倍 | `analyze(2)`；`film.test.ts` | 旁白 `big` |
| 18 | g = 1.6：隔 30 步痕迹是 1.3 倍，回传信号是 4.1 倍 | `analyze(1.6)`；`rnn.test.tsx` | 小测 3 |
| 19 | 这些窗口的位置依赖这个网络的设定（`INPUT_GAIN`、随机矩阵和输入、观察的距离）：换一个网络会变（课文已写明）。不说成由「输入强弱和状态大小」两项决定 | 设计；`INPUT_GAIN` 在 `rnn.ts` | 课文 `<Deeper>` |
| 20 | g = 0.99 时隔 30 步还剩 0.93%（第一关要求低于 0.01%）；g = 1.48 隔 30 步回传 1.03 倍、痕迹 97%（第三关未过，回传超过 100%）；g = 1.54 隔 30 步回传 1.97 倍（第二关未过） | `analyze`；`rnn.test.tsx`「a reading never shows…」 | 实验的提示和读数 |
| 21 | 卷积的窗口权重共享，参数个数只由窗口大小决定，和图的大小无关（回想题）。窗口 $k\times k$ 有 $k^2$ 个权重，扫多少个位置都是这一组（推导）；教材 Goodfellow 等《Deep Learning》第 9.2 节 parameter sharing 这次没能打开全文，课文只用这个定义推出的部分 | 推导 | 回想题 |
| 22 | 片子 g = 0.7 的两条曲线（第六章）和「月」前的状态（第二章）：同一份 `analyze(0.7)`、`step(netAt(1), …, "月")` | `Film.tsx`；`film.test.ts` | 片子第二、六章 |
