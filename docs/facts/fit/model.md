# 事实底稿：模型就是带旋钮的函数（`fit/model`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。`推导` 包括用独立脚本重算的数：2026-12-08 修订时，凭引擎、数据重跑过的条目都标 `推导`，括注写了重算的结果。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读页面；PDF 用 `pdftotext` 抽出正文，引号里是原文）。数由本课的代码当场算出，测试断言同一个数（`src/widgets/fit/model.test.tsx`、`src/films/fit/model/film.test.ts`）。

本课的 12 个点、直线和均方误差和损失、梯度下降两节是同一份（`src/widgets/fit/descent.ts`），数据怎么生成的见 [loss.md](loss.md) 第 17 条；直线配均方误差、学习率低于阈值时每一步损失都下降见 [fit.md](../fit.md) 第 11 条 (d)。这里直接引用，不重抄。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 机器学习里的模型是一个程序，它的行为由一些能调的数（参数）决定，这些参数像能拧的旋钮；参数定下来，这个程序就叫模型；拧旋钮能得到的全部输入输出关系叫一个模型族；用数据去拧旋钮的程序叫学习算法；训练是让数据把旋钮一步步引向有用的值的循环。**范围**：这是「按固定结构、只训练参数」的模型的定义；近邻法训练时保留样本（scikit-learn 近邻页：「they simply "remember" all of its training data」），BatchNorm 训练中还更新不是可学习参数的运行统计量（PyTorch BatchNorm2d 文档：「during training this layer keeps running estimates of its computed mean and variance」）。课文里「学习改的只有参数的值」都限于这个实验（固定式子、只训练 w、b） | 定论 | Zhang 等，*Dive into Deep Learning*，Introduction › A Motivating Example，<https://d2l.ai/chapter_introduction/index.html>：「adjustable numerical parameters, which act like knobs that we can turn」「Once the parameters are fixed, we call the program a _model_;」「the set of all mappings reachable by turning the knobs is a model family」「the meta-program that adjusts the knobs using data is a learning algorithm」「_Training_ is the iterative loop by which data guide the knobs toward useful values」 | 开 | 课题（标题）；片子 `io`、`knobs`、`param`、`learn`；正文开头、细究「两个数装不下这些点」里转述 d2l 的一段；小结；术语「模型」「参数」「学习」 |
| 2 | 模型用输入算出输出（一个输入输出关系）；输入和输出可以各是一个数，也可以各是一组：直线课里两者都是一个数；语言模型的输入是一串字，输出是下一个字（由它算出的一组概率再取样得到）。「预测是对 y 的估计」只对本课直线（有监督回归）这一例成立 | 定论 | 第 1 条（「mappings」）；d2l §2.1.1.2：有监督模型是「a parameterized family of functions mapping features to predictions」（<https://d2l.ai/chapter_linear-regression/linear-regression.html>）；GPT-3 论文摘要「an autoregressive language model」（<https://arxiv.org/abs/2005.14165>）；仓库 `src/engine/sampling.ts`（由一组概率取样出下一个字） | 开 | 片子 `io`、`pred`、`predname`；第 1 章 `why`；术语「模型」「预测」 |
| 3 | 函数：每个允许的输入，恰好对应一个输出。可以用公式、表、图来给出，本课用的是式子 | 定论（定义） | OpenStax *Calculus Volume 1* §1.1 Review of Functions（<https://openstax.org/books/calculus-volume-1/pages/1-1-review-of-functions>）：「A function f consists of a set of inputs, a set of outputs, and a rule for assigning each input to exactly one output.」；同页：函数可以用表、图或公式表示（一手教材）。次要参考：Wikipedia「Function (mathematics)」首句 | 开 | 片子 `func`、`funcdef`；正文；术语「函数」 |
| 4 | 线性回归：用输入的仿射组合（各输入乘权重相加，再加一个数）做预测；一个输入时 $\hat y = wx + b$；w 叫权重，b 叫偏置（也叫 offset、intercept）；b 是所有输入为 0 时的预测；严格说这是仿射函数（线性函数加一个常数）；找最好的预测就是找参数 | 定论 | d2l §2.1 Linear Regression：「where the prediction is an affine combination of the inputs」；§2.1.1.2 The Linear Model：「are the weights, and b is the bias (also called the offset or intercept).」「Each weight sets the marginal influence of its feature」「the bias b anchors the prediction when all features are zero」「is an affine function of the features (a linear map plus a constant translation)」「Searching for the best linear predictor now reduces to finding the parameters」 | 开 | 正文细究「斜率、截距和线性回归」；术语「线性回归」 |
| 5 | w 和 b 是模型的参数，由训练（优化）学出来；框架里线性层的 weight、bias 就是可学习的参数 | 定论 | d2l §2.1.2.3：「w and b are model parameters learned by optimization」；PyTorch 2.15 `nn.Linear` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.Linear.html>：「Applies an affine linear transformation to the incoming data.」「the learnable weights of the module」「the learnable bias of the module」 | 开 | 片子 `param`；正文；小结 |
| 6 | 直线 $\hat y = wx + b$：(a) x 每大 1，预测大 w；(b) x = 0 时预测是 b，也就是直线和竖轴相交的高度；(c) 只拧 w，x = 0 处的预测不变，直线绕着 (0, b) 转；(d) 只拧 b，每个 x 的预测都变同样多，直线上下平移；(e) w 为负时直线往下斜，为 0 时是平的 | 定论 | 推导 A | 推导 | 片子 `turnw`、`turnb`；实验一的 `LabNote`；正文；细究；小结 |
| 7 | 小测一：b = 0.5 不动，w 从 1 拧到 2，x = 3 处的预测从 3.5 变成 6.5，大 3；不是翻倍（7），也不是大 1 | 定论 | 推导 A | 推导 | 小测一 |
| 8 | 片子第 1、2 章的数（第 1 章的示例点 (2.16, 4.11) 是数据里第 9 个点，来自 `descent.ts` 的 `XS[8]`、`YS[8]`）：直线 (1, 1) 在 x = 2 处预测 1 × 2 + 1 = 3；拧到 (2, 1)、(−1, 3.5) 后，x = 2 处的预测是 5 和 1.5；第 2 章拧完正好停在起点 A (−1, 3.5) | 定论 | `Film.tsx` 的 `FILM_NUMBERS`；推导 A | 推导 | 片子 `func`、`diff` 的画面 |
| 9 | 本课的「学习」是课程引擎的梯度下降：从起点 A (−1, 3.5) 出发，学习率 0.13，200 步，每一步 Linear 做预测、mse 算均方误差、backward 求梯度、sgdStep 更新 w 和 b。学习率 0.13 低于 $1/\lambda_{\max}$ = 0.1316（在弯得最急的方向上不越过谷底），也低于发散的界线 0.263，所以**在精确（实数）算术里**，每一步的均方误差都下降。三组点的 x 相同，二阶导数矩阵只由 x 决定，三组都适用。**实际轨迹**：课程引擎用 Float32，读数偶有微升（修订时重跑：主组 15 步，下斜组、弯点组也有若干步；主组第 169→170 步从 0.0594212748 升到 0.0594212823，约 1e-8）；用双精度代入同样的 w、b 重算，三组 200 步每一步都降（0 步上升）。起止读数照用：均方误差主组 5.023 → 0.0594，下斜组 0.528 → 0.0698，弯点组 1.927 → 1.078。**课堂上只说「目标是把这个分数降下来」，不说「每一步都变小」**；「更贴近每个点」也不成立（主组第 1 步，最左点的竖差从 2.630 增到 2.957），「贴近」只指整批点的误差合成的那个分数 | 定论 | `model.ts` 的 `LEARN`、`learnStep`；`descent.ts` 的 `LANDSCAPE.overshoot`、`threshold`；[fit.md](../fit.md) 第 11 条 (b)(d)、推导 B | 推导 | 实验二的 `Source`、`LabNote`；正文；细究；片子 `run` |
| 10 | **在这个实验里**，每一步只更新两个用于预测的参数 w、b（梯度每步先清零再重算，是中间量，不参与预测）：数据不变（测试断言学习前后 y 一样），式子 $\hat y = wx+b$ 不变（同一段代码）。不推广到「所有学习都只改参数」（第 1 条的范围说明） | 定论 | `model.ts` 的 `learnStep` 里唯一被 `sgdStep` 更新的是 `model.W.data`、`model.b.data`；`model.test.tsx`「only ever changes w and b」 | 推导 | 片子 `still`、`look`、`two`；正文；实验二；小结；小测二 |
| 11 | 这 12 个点学 200 步：w 从 −1 变成 1.473，b 从 3.5 变成 0.556（片子里取两位：1.47、0.56）；和用公式解出的最小二乘解相差不到 0.0005；最后一步 w、b 的变化都小于 0.00001 | 定论 | `model.ts` 的 `LEARNED.main`、`leastSquares`；`descent.ts` 的 `BEST` | 推导 | 片子 `values`、`two`；正文；预测题；小测二 |
| 12 | 学好的直线在 x = 2 处的预测：1.473 × 2 + 0.556 = 3.502；数据里没有 x = 2 的点，最近的两个是 1.83 和 2.16；算这个预测只用 x、式子和 w、b，把 12 个点拿走它不变；没有点就没法再学（学习的每一步要用这些点算均方误差）。实验里的「拿走这些点」是**模拟**：开关只是把点藏起来并停用「开始学习」（`RUNS` 和 `DATASETS` 仍在内存里，关掉开关点就回来）；「回到起点」把 w、b 拧回 A，预测变成 −1 × 2 + 3.5 = 1.5。内部值 w = 1.473006368、b = 0.556183815，预测 3.502196550、x = 10 处 15.286247492；片中两位小数 1.47、0.56 代入 x = 2 得 3.50，页面三位显示 3.502 | 定论 | `model.ts` 的 `predict`、`PROBE_NEIGHBOURS`；`LearnLab` 的 `learnNote`；推导 B | 推导 | 预测题；实验二；小测二 |
| 13 | 往下斜的 12 个点（同样的 x，y = −1.2x + 4.4 加标准差 0.3 的正态噪声，种子 11，取两位小数），从同一个起点学 200 步，得到 w = −1.272、b = 4.547（片子里 −1.27、4.55）：w 是负的 | 定论 | `model.ts` 的 `DOWN_RECIPE`、`LEARNED.down` | 推导 | 片子 `down`；正文；实验二 |
| 14 | 弯的 12 个点（同样的 x，y = 1.6(x − 1.5)² + 0.8 加标准差 0.15 的正态噪声，种子 12，取两位小数）：不管 w、b 取什么，总有一个点和直线竖着差 1.5528 以上（课文写「1.55 以上」）；有一条直线正好做到 1.5528，三个点和它都差这么多；学 200 步得到的直线（w = 0.085、b = 1.749）最远的点差得更多 | 定论 | 推导 C；`model.ts` 的 `bestWorstGap`、`minimaxLine`、`CURVE_GAP`；测试用细网格和整张图的粗网格核对没有直线做得更好 | 推导 | 片子 `straight`、`gap`；正文「代价和失效方式」；实验二的 `LabNote` |
| 15 | 学习只在式子能画出的那些直线里挑（模型族）；直线是直的，弯不了 | 定论 | 第 1 条（模型族是拧旋钮能得到的全部输入输出关系，学习算法拧的是旋钮）；推导 A | 开 | 片子 `shape`、`choose`；正文；小结 |
| 16 | 线性模型表达不了很多关系；多层感知机在中间插入隐藏层来克服这个限制。**条件**：隐藏层之间要有非线性（激活函数）；只有乘权重、加偏置的层叠起来，仍合成一个仿射变换（后面讲神经网络时换「能画弯线的式子」） | 定论 | d2l §4.1 Multilayer Perceptrons（<https://d2l.ai/chapter_multilayer-perceptrons/mlp.html>）：「Yet many real relationships are non-monotonic」「overcomes both limitations by inserting one or more hidden layers that transform raw inputs」；§4.1.2.2：「Substituting H into the output equation collapses the two layers back into a single affine transformation」「Without a nonlinearity, stacking any number of fully connected layers never expands the family of functions beyond a single linear layer」；课程大纲 2.1（`neurons`）| 开 | 片子 `choose`（「后面几章会换」）；正文「代价和失效方式」 |
| 17 | 很多组不同的点学出同一对 w、b：给 y 加上一组和为 0、又和 x 不相关的挪动，最小二乘的直线不变。课文用的那组按一条抛物线挪（两头往上、中间往下），最多挪 1.226；从起点 A 学 200 步，得到的 w、b 和原来一样（到三位小数）。所以**只凭 w、b，无法唯一还原这批点**（只说这套拟合；不能推到「大模型记不住训练原文」：Carlini 等在 GPT-2 的输出里确认了数百段训练原文，USENIX Security 2021，<https://www.usenix.org/system/files/sec21-carlini-extracting.pdf> §1、§4） | 定论 | 推导 D；`model.ts` 的 `sameLineOtherData`；`model.test.tsx` | 推导 | 正文细究「两个数装不下这些点」 |
| 18 | GPT-3：Brown 等 2020 年的论文 *Language Models are Few-Shot Learners*（arXiv 2005.14165，v1 2020-05-28）里的模型，1750 亿（175 billion）个参数；参数指可训练的参数（§2.1、表 2.1 的 nparams：「Here nparams is the total number of trainable parameters」；论文 <https://arxiv.org/abs/2005.14165>）；结构是作者定的（沿用 GPT-2 的模型和结构，改了注意力的稀疏模式），训练出参数的值 | 定论 | 摘要：「we train GPT-3, an autoregressive language model with 175 billion parameters」；§2.1 Model and Architectures：「We use the same model and architecture as GPT-2 [RWC+ 19], including the modified initialization, pre-normalization, and reversible tokenization described therein, with the exception that we use alternating dense and locally banded sparse attention patterns」「Here nparams is the total number of trainable parameters」 | 开 | 片子 `big`、`gpt`；正文细究 |
| 19 | 大模型也是「写好的计算 + 很多参数」，训练改的是参数的值 | 定论 | 第 1 条（d2l 的框架适用于书里所有模型）；第 18 条（GPT-3 的结构是写定的，参数是训练出来的） | 开 | 片子 `big`、`gpt`；正文细究；第 4 章 `why` |
| 20 | 数据外面模型照样给出数：12 个点的 x 在 0.16 到 2.91 之间，学好的直线在 x = 10 处给出 1.473 × 10 + 0.556 = 15.286；这些点里没有 x 这么大的，核对不了 | 定论 | `model.ts` 的 `X_SPAN`、`FAR_X`；推导 A | 推导 | 正文「代价和失效方式」 |
| 21 | 比较两条直线谁更好，要先把「错了多少」变成一个数（损失）；下一节讲损失，再下一节讲梯度下降怎么一步步让它变小 | 定论 | [loss.md](loss.md) 第 2 条；[fit.md](../fit.md) 第 1 条；课程大纲 1.1 的顺序 | 开 | 片子 `next`；正文「代价和失效方式」、细究 |
| 22 | 回想题：《先玩五分钟》（`start/play`）里的模型只会接下一个字：每一步看着前面的字，给出下一个字。**现状**：`start/play.mdx` 目前还是占位课文，大纲只证明计划做接字实验；片子开头已改成自足的讲法（「先看一个你可能见过的模型」），不依赖读者玩过。回想题按大纲出，`start/play` 合并后要对一遍 | 定论 | 课程大纲 `start/play`「一个只会接下一个字的模型是什么样」 | 开 | 回想题；片子 `hook`（按大纲出，`start/play` 合并后要对一遍） |
| 23 | 实验一的数：起点 A (−1, 3.5)，x = 2 时预测 −1 × 2 + 3.5 = 1.5；滑条范围 w −2 到 5、b −3.5 到 4.5（和损失一节同一张图的范围），x 0 到 3.2 | 定论 | `model.ts` 的 `START`、`X_RANGE`；`loss.ts` 的 `W_RANGE`、`B_RANGE` | 推导 | 实验一 |
| 24 | 片子第 5 章拧过的两个位置 (0.9, 0.6)、(−0.7, 2.9) 和学出来的那条直线，最远的点都差得比 1.5528 多（画面上显示当场算出的差） | 定论 | `Film.tsx` 的 `FILM_NUMBERS.wanderWorst`；`film.test.ts` | 推导 | 片子 `gap` 的画面 |

| 25 | 屏幕上的其他数，出处：(a) 第 1 章示例点 x = 2.16、y = 4.11（`XS[8]`、`YS[8]`，取两位）；(b) 第 4 章「示意：这里只画了 176 个」，22 列 × 8 行，是**示意的选择**，不是任何模型的真实参数个数；(c) 第 6 章手拧到 (1.5, 0.55)，是演示动作，不是学出来的值；(d) 第 5 章「差最多的点」的读数（学出来的线约 1.99，两处试探 2.34 附近、最后 1.55）是按屏幕上那条线**当场算**的动态读数，函数是 `Film.tsx` 的 `worstOf`，学出的线 w = 0.085、b = 1.749 对应 1.9877，最后一条（w ≈ 0.058、b ≈ 2.188）对应下界 1.5528 | 定论 | 修订时重算：学出来的弯点线最大竖差 1.987677；`minimaxLine` = (0.0582, 2.1879)，最大竖差 1.552818 | 推导 | 片子第 1、4、5、6 章画面 |
| 26 | 屏幕和课文的显示精度：片子取两位小数（1.47、0.56），页面取三位（1.473、0.556），计算用的是 Float32 引擎保留的全部位数。实验一滑条的 w、b、x 是两位小数，乘积 + b 显示三位，有舍入时页面用「≈」（如 1.23 × 1.23 + 0.50 = 2.0129 显示为 ≈ 2.013） | 定论 | 修订时重算：1.23 × 1.23 + 0.50 = 2.0129 | 推导 | 实验一、课文、片子字幕 |
| 27 | x = 10 处的数 15.286 是**直接代入学好的式子**算出的，实验里没有控件能输入 10（实验一的 x 到 3.2，实验二固定在 2）；数据的 x 范围 0.16–2.91 | 定论 | 修订时重算：1.473006368 × 10 + 0.556183815 = 15.286247 | 推导 | 课文「数据外面」；片子 `outside` |

### 推导 A：直线的两个旋钮

$\hat y(x) = wx + b$。(a) $\hat y(x+1) - \hat y(x) = w$。(b) $\hat y(0) = b$，直线过 (0, b)。(c) w 变成 w′：$\hat y(0)$ 仍是 b，其余各点 $\hat y(x)$ 变化 $(w'-w)x$，与 x 成正比，所以直线绕 (0, b) 转。(d) b 变成 b + d：每个 $\hat y(x)$ 都加 d，直线平移 d。(e) w 的符号就是 $\hat y$ 随 x 变化的方向。小测一：$1\times3+0.5=3.5$，$2\times3+0.5=6.5$，差 $3 = (2-1)\times 3$；$2\times3.5=7\ne6.5$。片子：$1\times2+1=3$，$2\times2+1=5$，$-1\times2+3.5=1.5$。数据外面：$\hat y(10)=10w+b$，直线在任何 x 都有定义，式子里没有任何东西限定 x 的范围。

### 推导 B：预测只用式子和两个数

学完的模型在 x 处的预测是 $w x + b$，只依赖 w、b 和 x，不含任何 $(x_i, y_i)$。删掉数据不改变 w、b，所以预测不变。学习的一步要算 $\partial L/\partial w$、$\partial L/\partial b$（[fit.md](../fit.md) 推导 B），式子里有 $x_i$、$y_i$；没有数据，这一步无从算起。

### 推导 C：直线离弯的点最近能有多近

要的是 $E^* = \min_{w,b}\max_i \lvert wx_i + b - y_i\rvert$（让最远的点尽量近）。直线是二维的「哈尔子空间」，有限个点上的最佳一致逼近满足切比雪夫交错定理：$E^*$ 等于所有三个点的子集上 $E^*$ 的最大值（参考集定理，de la Vallée Poussin）。三个点 $x_i \lt x_j \lt x_k$ 上，**固定残差 = 预测 − 实际**。最好的直线让三处的残差大小相等、正负交错。设中间点的弦高 $c$（过 $(x_i, y_i)$、$(x_k, y_k)$ 的弦在 $x_j$ 处的高度）比 $y_j$ 高 $d = c - y_j > 0$（本课的三个点就是这种）：弦在外侧两点的残差是 0，在中间点是 $+d$；把弦整体下移 $d/2$，外侧两点残差都是 $-d/2$，中间点是 $+d/2$，交错成 $-e, +e, -e$，$e = d/2$。也可以直接用下界：任何直线，在中间横坐标处的高度，是它在两端高度的同一个线性插值；若两端残差的绝对值都至多 $E$，则该直线与弦在中间的差至多 $E$，所以中间点的残差至少 $d - E$ 的绝对值；要它也至多 $E$，须 $d \le 2E$，即 $E \ge d/2$。本课：$d = 3.105636$，$E^* \ge 1.552818$；弦下移 1.552818 后三处残差为 −1.552818、+1.552818、−1.552818。`bestWorstGap` 对 220 组三点取这个量的最大值，得 1.5528；`minimaxLine` 给出对应的直线，测试检查它在 12 个点上最远的差正好是 1.5528，并且在它周围 0.002 一格的细网格和整张图 0.05 一格的粗网格上，没有直线的最远差更小。课文和片子写「1.55 以上」（向下取两位）。

### 推导 D：不同的点，同一对 w、b

最小二乘的 $w^* = \sum_i (x_i-\bar x)(y_i - \bar y)/\sum_i (x_i-\bar x)^2$，$b^* = \bar y - w^*\bar x$（[loss.md](loss.md) 推导 D）。给 y 加上挪动 $s_i$，若 $\sum_i s_i = 0$ 且 $\sum_i s_i(x_i-\bar x) = 0$，则 $\bar y$ 不变、分子不变，$w^*$、$b^*$ 都不变。`sameLineOtherData` 取 $s_i = q_i - \bar q - c\,(x_i-\bar x)$，$q_i = (x_i-\bar x)^2$，$c = \sum (q_i-\bar q)(x_i-\bar x)/\sum (x_i-\bar x)^2$：第一项和为 0，减去 $c(x_i - \bar x)$ 让它和 x 不相关，结果是 x 的二次函数（抛物线），两头为正、中间为负。最大的挪动 1.226。梯度下降收敛到最小二乘解（直线配均方误差只有一个最低点，[fit.md](../fit.md) 第 3 条），测试检查学 200 步的结果和原来一样到三位小数。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 模型：带旋钮（参数）的函数；不管多大，都是给输入算出输出 | 1、2、3 |
| 预测 ŷ = wx + b；预测是模型对 y 的猜测 | 4、5 |
| x 每大 1 预测大 w；w 为负往下斜；b 是 x = 0 时的预测；拧 w 绕竖轴上那一点转、拧 b 上下平移 | 6 |
| 小测一的算术 | 7 |
| 片子第 1、2 章的 3、5、1.5 | 8 |
| 学习也叫训练：把整批点的误差合成一个分数，旋钮一步步拧，目标是把分数降下来（不说每一步都降，也不说每个点都更近） | 1、9 |
| 在这个实验里，学习改的只有 w、b，点不动，式子不变 | 10、1 |
| w −1 → 1.473（1.47），b 3.5 → 0.556（0.56）；学到的全部就是两个数 | 11、10 |
| 预测题：拿走点（模拟），x = 2 的预测不变（约 3.502）；回到起点后变成 1.5；最近的点 1.83、2.16；拿走以后学不了 | 12 |
| 往下斜的点学出 −1.272、4.547 | 13 |
| 弯的点：直线怎么拧都贴不上，同一个 x 下总有一个点竖着差 1.55 以上 | 14、15、25 |
| 学习只在式子画得出的直线里挑；要能弯，换式子（后面几章） | 15、16 |
| 很多组点学出同一对 w、b，最多挪 1.226 | 17 |
| GPT-3，2020 年，1750 亿个参数；大模型也是写好的计算加很多参数 | 18、19 |
| 数据外面：x 在 0.16 到 2.91 之间，x = 10 给出 15.286 | 20 |
| 后面两节：先把错了多少变成一个数，再让它变小 | 21 |
| 实验里学习的做法（梯度下降、0.13、200 步） | 9 |
| 回想题、片子第一句 | 22 |
| 线性回归、权重、偏置、仿射 | 4 |

## 和后面两节的衔接

损失一节的回想题「上一节说，模型是带旋钮的函数。所谓「学习」，改的是什么？」（答案「旋钮的值：直线的 w 和 b」；解释「数据不动，函数的式子（这里是 ŷ = wx + b）也不变」）和片子第一句「上一节的模型，是一条直线，带着两个旋钮。旋钮拧到不同位置，就是不同的直线」：本课的模型就是直线 ŷ = wx + b，两个旋钮叫 w 和 b（片子第 2 章、实验一），「学习改的是旋钮的值、数据和式子不变」是第 3 章和实验二的主题，片子第 2 章原话就有「旋钮拧到不同位置，就是不同的直线」。起点 A (−1, 3.5) 和两节的实验一致；本课不讲损失和梯度怎么算，只说「后面两节讲」。
