# 事实底稿：小批量与随机性（`fit/sgd`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/fit/sgd.test.tsx`、`src/films/fit/sgd/film.test.ts`）。

来源都在 2026-12-08 由主笔打开读过（curl 取回整页，抽出正文逐句读；引号里是原文）：

- **DLB**：Goodfellow、Bengio、Courville，*Deep Learning*，MIT Press 2016，第 8 章 Optimization for Training Deep Models，<https://www.deeplearningbook.org/contents/optimization.html>（网页版，§8.1.3 Batch and Minibatch Algorithms 在第 275–279 页，§8.3.1 Stochastic Gradient Descent 在第 290–291 页）。
- **d2l 9.2**：Zhang 等，*Dive into Deep Learning*，§9.2 Stochastic and Minibatch Gradient Descent，<https://d2l.ai/chapter_optimization/sgd.html>（在线版，2026-12-08 读到的版本）。
- **d2l 9.8**：同书 §9.8 Batch Size，<https://d2l.ai/chapter_optimization/batch-size.html>。
- **d2l 2.1 / 2.3**：同书 §2.1.2.3 Minibatch Stochastic Gradient Descent，<https://d2l.ai/chapter_linear-regression/linear-regression.html>；§2.3.2.2 Minibatches，<https://d2l.ai/chapter_linear-regression/linear-regression-scratch.html>。

本课的数据、直线和均方误差和梯度下降一节是同一份（`src/widgets/fit/descent.ts`），所以 [fit.md](../fit.md) 里已经核过的条目直接引用，不重抄。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 用全部训练数据算梯度、每步处理所有样本的做法叫批量（batch）或确定性梯度方法；上一节的梯度下降就是这样：每一步把 12 个点全算一遍 | 定论 | DLB §8.1.3：「Optimization algorithms that use the entire training set are called batch or deterministic gradient methods, because they process all the training examples simultaneously in a large batch.」；`descent.ts` 的 `engineStep` 每步对全部 12 个点做前向 | 开 | 旁白 `hook`；术语「小批量」 |
| 2 | 精确地算整批的梯度很贵：要在数据集的每一个样本上把模型算一遍。实际中可以随机抽少量样本，只在它们上面求平均来估计 | 定论 | DLB §8.1.3：「Computing this expectation exactly is very expensive because it requires evaluating the model on every example in the entire dataset. In practice, we can compute these expectations by randomly sampling a small number of examples from the dataset, then taking the average over only those examples.」 | 开 | 旁白 `many`、`grab`；片子第 1 章 |
| 3 | 每一步随机抽一小批样本，只在这一批上平均梯度，再按学习率更新参数，叫小批量随机梯度下降；一批的大小叫批大小（batch size） | 定论 | d2l §2.1.2.3：「At each step t, we draw a small random minibatch … of \|B\| examples, average the loss gradients over B_t alone, and update the parameters with a positive learning rate」；DLB §8.1.3：「it is common to use the term "batch size" to describe the size of a minibatch.」 | 开 | 旁白 `name`、`sgd`；正文；术语「小批量」「批大小」 |
| 4 | 叫法：每次只用一个样本的方法叫随机（stochastic）或在线方法；用多于一个、少于全部样本的，传统上叫小批量（随机）方法，现在通常直接叫随机方法；随机梯度下降（SGD）可以只用一个样本，也可以用一小批 | 定论 | DLB §8.1.3：「Optimization algorithms that use only a single example at a time are sometimes called stochastic and sometimes online methods.」「These were traditionally called minibatch or minibatch stochastic methods, and it is now common to call them simply stochastic methods.」；d2l §9.2：「stochastic gradient descent (SGD) estimates the gradient from a single randomly sampled example or a small minibatch of b examples」 | 开 | 旁白 `sgd`；术语「随机梯度下降」 |
| 5 | 一批的损失是这几个点的均方误差，它的梯度是这几个点各自梯度的平均；一个点的梯度是 $2(\hat y_i - y_i)(x_i, 1)$ | 定论 | 推导 A；[fit.md](../fit.md) 推导 B（n = 1 时的式子）；测试拿引擎在整批上算的梯度和平均值对照 | 推导 | 正文细究一；实验一的 `Source` |
| 6 | 均匀随机抽的一批，梯度是整批梯度的无偏估计：所有抽法平均起来，正好是整批的梯度。单看一批会偏 | 定论 | d2l §2.1.2.3：「Because B_t is sampled uniformly from the training set, the minibatch gradient is an unbiased estimator of the true full-batch gradient, with standard error decaying as 1/√\|B\|.」；推导 B | 开 | 旁白 `avg`；正文、细究一、小结、小测二的提示；实验一的 `LabNote`；片子第 2 章 |
| 7 | 估计的误差（标准误）随样本数按平方根缩小，多用样本的回报不到线性：用 10000 个样本估计梯度比用 100 个多算 100 倍，标准误只小 10 倍 | 定论 | DLB §8.1.3：「The denominator of √n shows that there are less than linear returns to using more examples to estimate the gradient.」「The latter requires 100 times more computation than the former but reduces the standard error of the mean only by a factor of 10.」；d2l §2.1.2.3（同第 6 条） | 开 | 旁白 `bigger`（只说「散得越小、要算的越多」，不报倍数）；正文、细究一、小测一、小结 |
| 8 | 从 n 个里不重复抽 B 个时，小批梯度偏离整批梯度的均方值是 $\frac{\mathrm{tr}\,\Sigma}{B}\cdot\frac{n-B}{n-1}$，所以散开程度（均方根）是批大小 1 时的 $\sqrt{\frac{n-B}{(n-1)B}}$ 倍；B = n 时为 0。这个倍数随 B 单调变小 | 定论 | d2l §9.2.2.3 式 (9.2.12)：「multiplying the minibatch gradient variance Equation 9.2.8 by the finite-population correction factor」「when b = n, the variance vanishes as required for full-batch gradient descent」；推导 C | 开 | 正文细究一；小测一的解释（0.426）；旁白 `bigger`（「散得越小」） |
| 9 | 一轮（epoch）是把训练集完整过一遍；常见的做法是每一轮开始把数据随机重排，再按顺序切成互不重叠的小批 | 定论 | d2l §2.3.2.2：「The first pass (one epoch) yields all 32 minibatches as expected」「draws a fresh random permutation of the indices 0, …, n − 1 at the start of each epoch and yields successive slices of size batch_size」；d2l §9.2.2.3：「they randomly permute the dataset at the start of each epoch and partition it into disjoint minibatches of size b」 | 开 | 旁白 `epoch`（只说「这节课里这样抽」）；正文「轮」；术语「轮」 |
| 10 | 全批量一轮只走一步，批大小 B 一轮走 12/B 步 | 定论 | 定义（第 1、9 条）；`sgd.ts` 的 `stepsPerEpoch` | 推导 | 旁白 `count`；实验二的读数 |
| 11 | 这组数据上全批量的学习率超过 $2/\lambda_{\max}$ = 0.263 就发散；把 0.1 加大 12 倍是 1.2，远超这条界线 | 定论 | [fit.md](../fit.md) 第 5 条；`LANDSCAPE.threshold` | 推导 | 旁白 `cap`；实验二全批量发散时的 `LabNote` |
| 12 | 快到谷底时整批的梯度趋于零，所以固定学习率的梯度下降步子会自己变小；全批量可以一直用固定的学习率 | 定论 | [fit.md](../fit.md) 第 11 条 (g)；DLB §8.3.1：「By comparison, the true gradient of the total cost function becomes small and then 0 when we approach and reach a minimum using batch gradient descent, so batch gradient descent can use a fixed learning rate.」 | 开 | 旁白 `trouble`；回想题；正文细究二 |
| 13 | 在谷底，整批的梯度为零，可每个点的梯度 $2(\hat y_i - y_i)(x_i, 1)$ 不全为零（12 个点不在一条直线上，最低损失 0.05942 大于 0）；本课数据上，谷底处任何一种不到 12 个点的抽法，梯度都不为零（最短的长度 0.0034，在批大小 4；批大小 1 最短 0.065）。所以学习率固定时，小批量的步子在谷底不会缩到零 | 定论 | 推导 D；[fit.md](../fit.md) 第 11 条 (f)；测试逐个抽法检查 | 推导 | 旁白 `notzero`、`jitter`；正文、细究二、小结；实验一、二的 `LabNote` |
| 14 | 小批量梯度的噪声到了极小点也不会消失，所以实际中要让学习率随时间逐步变小 | 定论 | DLB §8.3.1：「In practice, it is necessary to gradually decrease the learning rate over time」「This is because the SGD gradient estimator introduces a source of noise (the random sampling of m training examples) that does not vanish even when we arrive at a minimum.」 | 开 | 旁白 `decay`；正文细究二；术语「学习率衰减」 |
| 15 | 学习率固定时，随机梯度下降的参数不收敛到一个点，而是在一个范围里来回晃（d2l 称「噪声球」）；要消掉这层噪声，就要让学习率随时间衰减 | 定论 | d2l §9.2：「with a constant learning rate η, iterates do not converge to a point minimum but fluctuate inside a stationary noise ball.」；§9.2.1.3：「Eliminating the noise floor requires decaying the learning rate η_t over time.」 | 开 | 旁白 `jitter`、`decay`；正文、小结；术语「学习率衰减」 |
| 16 | 学习率越小，晃动的范围越小，但前面收敛得也越慢；批越大，范围越小。学习率较小时（ηλ ≪ 1），平均多出来的损失约为 $\eta\,\mathrm{tr}\,\Sigma/(4b)$：和学习率成正比、和批大小成反比 | 定论 | d2l §9.2.1.3：「a smaller learning rate η shrinks the noise ball ∝ η but slows down initial convergence」；§9.2.2.1：「doubling the batch size b has the same effect on the noise floor as halving the learning rate η.」；§9.2.2.2 式 (9.2.11) | 开 | 旁白 `width`；正文细究二 |
| 17 | 常见的衰减办法之一是按步数线性减小到一个固定值，DLB 建议最后的值取起始值的 1% 左右；本课实验的「学习率逐步减小」就是从选定的值线性减到它的 1%（第一步用选定的值，最后一步用 1%） | 定论 | DLB §8.3.1：「In practice, it is common to decay the learning rate linearly until iteration τ」「Usually ε_τ should be set to roughly 1 percent the value of ε_0.」；`sgd.ts` 的 `rateAt`、`DECAY_TO` | 开 | 正文细究二；实验二开关的说明 |
| 18 | 批很小时，因为梯度估计的方差大，可能要用更小的学习率才能保持稳定 | 定论 | DLB §8.1.3：「Training with such a small batch size might require a small learning rate to maintain stability because of the high variance in the estimate of the gradient.」 | 开 | 旁白 `smallb`（「可能就要」）；正文「代价和失效方式」、小测二、小结（「往往」） |
| 19 | 一批里的样本通常并行处理；批太小用不满多核硬件 | 定论 | DLB §8.1.3：「Multicore architectures are usually underutilized by extremely small batches.」「If all examples in the batch are to be processed in parallel (as is typically the case)」 | 开 | 正文「代价和失效方式」 |
| 20 | 批大到小批梯度已经很接近整批梯度以后，再加大批，需要的步数减少得越来越少，计算量却按批大小线性增加 | 定论 | d2l §9.8：「Once b is large enough that the minibatch gradient closely approximates the true full-batch gradient, further increasing b yields diminishing reductions in S(b) while multiplying the data and compute cost E(b) linearly.」 | 开 | 正文「代价和失效方式」 |
| 21 | 很多数据集按某种顺序存放，相邻样本高度相关，按原样取批会使每批有偏；要先打乱。从不打乱可能严重降低算法的效果 | 定论 | DLB §8.1.3：「Many datasets are most naturally arranged in a way where successive examples are highly correlated.」「Failing to ever shuffle the examples in any way can seriously reduce the effectiveness of the algorithm.」 | 开 | 正文「代价和失效方式」 |
| 22 | 本课的 12 个点按 x 从小到大存放（`makeData` 每次在下一段区间里取一个 x） | 定论 | `descent.ts` 的 `makeData`；测试断言 `XS` 递增 | 代码 | 正文「代价和失效方式」 |
| 23 | 一个方向和整批梯度的点积为负（即和下坡方向夹角大于 90°）时，沿它走足够小的一步，全部数据上的损失会变大（「指向上坡」）；在谷底（唯一最低点）往任何方向走一步，损失都会变大 | 定论 | 推导 E；[fit.md](../fit.md) 推导 A、第 3 条 | 推导 | 旁白 `uphill`；实验一的红线、读数「指向下坡」、`LabNote` |
| 24 | 实验一的数：起点 A 处整批梯度大小 6.098；批大小 1 的 12 种抽法里 8 种指向下坡、4 种指向上坡，散开程度 9.456；批大小 4 时 4.032，是 0.426 倍（= $\sqrt{8/44}$）；所有抽法平均起来等于整批梯度；谷底处整批梯度 0，批大小 1 的散开程度 1.063。「半路上」是整批梯度下降（学习率 0.1）从 A 走到损失第一次低于 0.5 的地方（第 24 步） | 定论 | `sgd.ts` 的 `spread`、`SPOTS`；`SgdNumbers.tsx` | 代码 | 旁白 `full`、`one`、`uphill`、`avg`；正文、细究一、小测一；实验一 |
| 25 | 实验二那次出问题的训练（批大小 1、学习率 0.1 固定、第 3 组随机顺序、20 轮）：最后一轮损失在 0.06017 到 0.2711 之间，最后是 0.1773；同样的设置只打开逐步减小，最后一轮在 0.05955 到 0.06024 之间 | 定论 | `sgd.ts` 的 `RECORD`、`train`、`judge` | 代码 | 正文；实验二 |
| 26 | 目标线 0.0644 是损失一节的「谷底」：最低均方误差加 0.005，取三位有效数字 | 定论 | `loss.ts` 的 `LOSS_GOALS.bottom`；[loss.md](loss.md) 第 18 条 | 代码 | 实验二的目标、正文 |
| 27 | 预测题：全批量、学习率 0.251（上一节理论上最优的固定学习率 0.2508 取三位）从 A 走 20 步，损失每一步都降（低于界线 0.263，[fit.md](../fit.md) 第 11 条 (d)），20 步后是 0.1597；降到 0.0644 以下要 36 步 | 定论 | `SgdNumbers.tsx` 的 `FULL_LR`、`fullFinal`、`fullSteps`；`descent.ts` 的 `advance`、`stepsToReach` | 代码 | 预测题 |
| 28 | 片子第 3 章：从 A 出发、学习率 0.1，全批量 5 步后损失 1.869（「一点八七」）；批大小 1 走 5 轮（60 步），第 1 到第 100 组随机顺序，损失最高 0.442，都在 0.45 以下 | 定论 | `film.test.ts`（`trainFast`，测试另查它和引擎一致） | 代码 | 旁白 `race`、`race2` |
| 29 | 细究二的扫描：滑条上每隔 8 格取一个学习率、每个换 20 组随机顺序、20 轮：学习率固定时，任何一种设置最多过关 3 次（20 次里；测试断言不超过 4 次）；逐步减小时，批大小 1、2、3 都有一段学习率 20 次全过；全批量一次也没过 | 定论 | `SgdNumbers.tsx` 的 `sweep`；`sgd.test.tsx` | 代码 | 正文细究二（「零星几次」「次次过关」「一次也过不了」） |
| 30 | 小测二：全批量、学习率 0.2 损失每一步都降（[fit.md](../fit.md) 第 11 条 (d)），20 步后 0.178；批大小 1、同样 0.2、第 3 组随机顺序，最后一轮损失最高 18.72，比起点 5.023 还高；学习率 0.05 时最高 0.1006 | 定论 | `SgdNumbers.tsx` 的 `QUIZ`、`quizBigMax`、`quizSmallMax`、`quizFullBig` | 代码 | 小测二 |
| 31 | 「我的模型」六站：一条线 → 分类器 → 小网络 → Transformer → 小 GPT → 微调一次；本课是第一站「一条线」 | 定论（课程设计） | `src/lab/MyModel.tsx` 的 `MY_MODEL_STAGES`；OUTLINE「我的模型」的成长 | 代码 | 旁白 `save` |

「要是有一百万个点」（旁白 `many`）是假设，不是关于哪个数据集的断言，不需要条目。

### 推导 A：一批的梯度是各点梯度的平均

一批 $B$ 的损失 $L_B = \frac{1}{|B|}\sum_{i\in B}(w x_i + b - y_i)^2$。求导是线性的：$\nabla L_B = \frac{1}{|B|}\sum_{i\in B}\nabla \ell_i$，$\ell_i = (w x_i + b - y_i)^2$，$\nabla \ell_i = 2(w x_i + b - y_i)(x_i, 1) = 2(\hat y_i - y_i)(x_i, 1)$。$|B| = n$ 时就是 [fit.md](../fit.md) 推导 B 的整批梯度。

### 推导 B：无偏

从 $n$ 个里等可能地抽 $B$ 个（不重复），每个点进入这一批的概率都是 $B/n$。$E[\nabla L_B] = \frac1B\sum_i P(i\in B)\,\nabla\ell_i = \frac1B\cdot\frac Bn\sum_i\nabla\ell_i = \nabla L$。实验一把 $\binom{12}{B}$ 种抽法全部列出，等可能地平均，所以平均值和整批梯度精确相等（测试检查到浮点误差）。

### 推导 C：不重复抽的方差

记 $d_i = \nabla\ell_i - \nabla L$，$\sum_i d_i = 0$，$\sigma^2 = \frac1n\sum_i\lVert d_i\rVert^2$。$\nabla L_B - \nabla L = \frac1B\sum_{i\in B}d_i$。$E\lVert\cdot\rVert^2 = \frac{1}{B^2}\big[\sum_i P(i\in B)\lVert d_i\rVert^2 + \sum_{i\ne j}P(i,j\in B)\,d_i\cdot d_j\big]$，$P(i\in B)=B/n$，$P(i,j\in B) = \frac{B(B-1)}{n(n-1)}$，$\sum_{i\ne j}d_i\cdot d_j = \lVert\sum d_i\rVert^2 - \sum\lVert d_i\rVert^2 = -n\sigma^2$。代入得 $\frac{\sigma^2}{B}\big(1 - \frac{B-1}{n-1}\big) = \frac{\sigma^2}{B}\cdot\frac{n-B}{n-1}$，和 d2l 式 (9.2.12) 一致。均方根是批大小 1 时的 $\sqrt{\frac{n-B}{(n-1)B}}$ 倍；对 B 求导，$\frac{n-B}{B}$ 随 B 减小，所以单调变小。n = 12、B = 4：$\sqrt{8/44} = 0.4264$。

### 推导 D：谷底处的小批梯度

谷底 $\theta^*$ 处 $\sum_i\nabla\ell_i = 0$（整批梯度为零）。若所有 $\nabla\ell_i = 0$，则所有误差 $\hat y_i - y_i = 0$，最低损失为 0，和 [fit.md](../fit.md) 第 11 条 (f)（本数据最低 0.05942 > 0）矛盾。所以有不为零的单点梯度；一批的梯度是其中几个的平均，一般不为零。本数据上的具体情况由测试逐个抽法检查（B = 1 到 6，每种抽法的梯度长度都大于 0.003；有的抽法很接近零，比如批大小 6 时一批和它的补集的梯度正好相反，因为两者加起来是整批梯度的两倍，也就是零）。学习率 η 固定时一步的长度是 $\eta\lVert\nabla L_B\rVert$，不随步数趋于零；这一步把参数挪出谷底，而谷底是唯一最低点，所以全部数据上的损失变大（推导 E）。

### 推导 E：指向上坡

由 [fit.md](../fit.md) 推导 A 的一阶近似：沿方向 $u$ 走小步 $t$，$L(\theta + t u) \approx L(\theta) + t\,\nabla L\cdot u$。$\nabla L\cdot u \gt 0$ 时步子足够小损失变大。小批给的方向是 $u = -\nabla L_B$，所以 $\nabla L_B\cdot\nabla L \lt 0$ 时这一批指向上坡（对全部数据）。实验一的「指向下坡」数的是 $\nabla L_B\cdot\nabla L \gt 0$ 的抽法。谷底处 $\nabla L = 0$，一阶项为零，但直线配均方误差是严格凸的二次函数（[fit.md](../fit.md) 第 3 条），离开唯一最低点任何一步都让损失变大。

## 课文对照

| 课文里的说法 | 底稿 |
| --- | --- |
| 上一节每走一步要把 12 个点全算一遍；要是有一百万个点，走一步就要先算一百万个（假设） | 1、2 |
| 小批量、批大小 | 3 |
| 随机梯度下降 | 3、4 |
| 单点 12 根箭头，4 根指向上坡；平均起来正好是整批的那一根；单看一批会偏，平均下来不偏 | 5、6、23、24 |
| 一批放的点越多，散得越小、估计越准；要算的也越多 | 7、8 |
| 散开程度按平方根缩小；100 倍的批只小 10 倍；批大小 1 到 4 是 0.426 倍 | 7、8、24 |
| 一轮；每一轮打乱、按顺序分批 | 9 |
| 一轮里全批量走一步、批大小 1 走 12 步 | 10 |
| 全批量没法把学习率加大十二倍：过了界线会发散 | 11 |
| 5 轮后全批量 1.87、批大小 1 都在 0.45 以下 | 28 |
| 快到谷底梯度变得很小，步子自己变小；全批量可以用固定学习率 | 12 |
| 小批的梯度到了谷底不是零；参数在谷底周围打转；损失成了一条带子 | 13、15 |
| 学习率越小、批越大，带子越窄；学习率太小前面走得慢；较小时和 η、1/b 成正比 | 16 |
| 学习率衰减；线性减到 1% | 14、15、17 |
| 批越小，可能要用更小的学习率才稳得住 | 18 |
| 硬件并行、批太小用不满算力 | 19 |
| 批太大，准不了多少，计算成倍增加 | 7、20 |
| 不打乱；这 12 个点按 x 从小到大存 | 21、22 |
| 那次训练的数、只开逐步减小就救回来的数 | 25、26 |
| 预测题 | 11、27 |
| 细究二的扫描 | 29 |
| 小测二 | 18、30 |
| 「我的模型」第一站，往后变成分类器、小网络、小 GPT | 31 |
| 回想题：步长 = 学习率 × 梯度的大小，快到谷底梯度很小 | [fit.md](../fit.md) 第 1 条、第 11 条 (g) |

## 衔接

- 回想题考的是 `fit/gradient-descent` 的「步长 = 学习率 × 梯度的大小，快到谷底步子自己变小」，那一节已合并，叫法（学习率、收敛、发散、界线、谷底、起点 A）照它。
- 下一节是 `generalize/classification`（从数字到类别），本课不预告它的内容。片子最后一句只说「我的模型」往后会变成分类器、小网络、小 GPT。
- 「散开程度按平方根缩小」链到 [`math/statistics`](/learn/math/statistics)（抽样与估计）：那一节在写，合并后要对一遍它是不是讲了样本均值的误差随样本数按平方根缩小。
