# 事实底稿：从数字到类别（`generalize/classification`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读页面，引号里是原文；页面工具只给 20 字左右的原文片段，长句只摘到能对上的那一段）。`推导` 里写了「代码」的，表示这个数由本课的代码当场算出，条目里列出入口、种子和复算结果，测试断言同一个数（`src/widgets/generalize/classification.test.tsx`、`src/films/generalize/classification/film.test.ts`）。

来源简称：

- **d2l**：Zhang 等，*Dive into Deep Learning*，「Softmax Regression」一节，<https://d2l.ai/chapter_linear-classification/softmax-regression.html>（页面上的节号是 3.1，下面照页面写）。
- **PT-Softmax**：PyTorch 2.15 `torch.nn.Softmax` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.Softmax.html>。
- **PT-CE**：PyTorch 2.15 `torch.nn.CrossEntropyLoss` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.CrossEntropyLoss.html>。
- **DLMF**：NIST《数字数学函数库》，[式 4.2.11](https://dlmf.nist.gov/4.2.E11) 给出 e 的值，[式 4.8.9](https://dlmf.nist.gov/4.8.E9) 给出自然对数和指数的反函数关系（复核时打开）。
- **Guo 2017**：Guo, Pleiss, Sun, Weinberger, *On Calibration of Modern Neural Networks*, ICML 2017，<https://arxiv.org/abs/1706.04599>（读的是 arXiv v2 的全文 PDF）。
- **Google 术语表**：Google Machine Learning Glossary，<https://developers.google.com/machine-learning/glossary#accuracy>。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 本课讲的是从几个类别里选一个的分类问题，例如判断邮件是不是垃圾邮件、在猫和狗之间选一类 | 定论（范围、举例） | d2l §3.1 开头：「a spam filter sorts email into two classes」；§3.1.1.1 Class Labels 用 cat、chicken、dog 三类作例子 | 开 | 片子 `kinds`；术语「分类」 |
| 2 | 本课的 A、B、C 是无序类别，没有高低：把它们编成 0、1、2 只是起名字，换个编号，哪两类近、哪两类远就变（A=0、B=1、C=2 时 A–C 差 2；B=0、A=1、C=2 时 B–C 差 2、A–C 差 1），所以不该当成数去拟合。类别有自然顺序的问题（如等级）另当别论，本课不讲 | 定论 | d2l §3.1：「Because integer codes for unordered categories are arbitrary names, not numerical quantities」；§3.1.1.1：「To represent unordered categories without imposing a false numerical ordering, statisticians use a one-hot encoding」 | 开 | 片子 `codes`、`names`；术语「分类」 |
| 3 | 线性分类器（softmax 回归）给每一类一个自己的仿射函数，算出一个分数；这个分数常叫 logit，没有归一化 | 定论 | d2l §3.1.1.2：「softmax regression assigns each class」…「its own affine function of the input features.」「computes three unnormalized scores (logits)」；PT-CE：「The input is expected to contain the unnormalized logits for each class」 | 开 | 片子 `score`、屏幕「每一类一个，也叫 logit」；正文细究；术语「分数」 |
| 4 | 本课的模型：每一类 2 个权重 + 1 个偏置，分数 = 权重 × 横坐标 + 权重 × 纵坐标 + 偏置（偏置是直接加上的那个数），三类共 9 个旋钮 | 定论 | 代码：`classification.ts` 的 `Model`、`scoresAt`；引擎 `Linear(2, 3)`（`src/engine/nn.ts`）；复算：9 个数就是训练后的 `W`、`b` | 推导 | 片子 `score`（「三个旋钮」）；正文细究；实验一的 `Source` |
| 5 | 本课的模型选分数最高的那一类；softmax 不改变大小顺序，所以概率最大的也就是分数最高的 | 定论 | d2l §3.1.1.3：「softmax preserves the order of the logits, so the most probable class is always the class with the largest logit」；推导 A | 开 | 片子 `score`、屏幕「判成 B 类」；正文细究；术语 |
| 6 | 分数可以是负的、没有上限，所以不是概率；概率要每个在 0 到 1 之间、加起来是 1 | 定论 | d2l §3.1.1.3：softmax 的结果是「a valid probability distribution」「(q positive numbers summing to 1)」；PT-Softmax：「Rescales them so that the elements of the n-dimensional output Tensor lie in the range [0,1] and sum to 1.」 | 开 | 片子 `need`、`want` |
| 7 | softmax 以 $e \approx 2.718$ 为底、每个分数作指数，再除以这些结果的总和，$p_k = e^{z_k}/\sum_j e^{z_j}$；结果都是正数、加起来是 1 | 定论 | d2l §3.1.1.3；PT-Softmax 公式；DLMF 4.2.11；推导 A | 开 | 片子 `soft`、`norm`；正文细究；术语「softmax」 |
| 8 | 所有分数加同一个数，概率不变：只有分数之间的差有意义 | 定论 | d2l §3.1.1.3：「Shift invariance (only differences between logits matter):」；推导 A | 开 | 片子 `shift`；正文细究、小结；术语 |
| 9 | 两类的概率之比 = e 的（分数差）次方：分数高 1，概率是 e ≈ 2.718 倍（片子说「两点七倍左右」） | 定论 | d2l §3.1.1.3：「the difference between any two logits is the log-odds ratio of their predicted probabilities」；推导 A | 推导 | 片子 `ratio`；正文细究、小结；术语 |
| 10 | 分数唯一最高的那一类，和其余每一类的差一起拉大，它的概率增大并趋于 1；所有分数乘同一个正数，大小顺序不变（判成的类、准确率不变），乘的数越大，唯一最高的那一类概率越大（并列最高的 m 类，极限是各分 1/m），乘得越小越往平均靠；其余的类概率不一定单调（例：(−0.1, −0.8) 的 A 类分数排第二，概率从 ×1 的 0.414 先升到 ×1.5 的 0.438） | 定论 | 推导 B；d2l §3.1.3.2：temperature「while leaving the ranking of the logits (and therefore the classifier's accuracy) unchanged.」「sharpens the distribution toward a one-hot argmax as」…「flattens it toward the uniform distribution」 | 开 | 片子 `ratio`；正文第二节开头、实验二的 `LabNote`、预测题二 |
| 11 | 交叉熵损失（一个样本）：目标 $q$ 是一组概率时 $-\sum_k q_k \ln p_k$；本课每个点只有一个正确类，$q$ 只在这一类上是 1，就是 $-\ln$（正确那一类的概率），也就是负对数似然 | 定论 | d2l §3.1.2.1：式 (3.1.7) $l(\mathbf{y},\hat{\mathbf{y}}) = -\sum_j y_j\log\hat y_j = -\log\hat y_y$，「This objective is the cross-entropy loss.」；PT-CE：「This criterion computes the cross entropy loss between input logits and target.」，逐项 $l_n=-w_{y_n}\log\frac{\exp(x_{n,y_n})}{\sum_c\exp(x_{n,c})}$，「equivalent to applying LogSoftmax on an input, followed by NLLLoss」 | 开 | 片子 `how`；正文细究；术语「交叉熵损失」 |
| 12 | 这里用自然对数。对 $p>0$，$\ln p$ 是满足 $e^x=p$ 的 $x$。换成以 2 为底只差一个常数倍 $1/\ln 2$ | 定论 | 引擎 `crossEntropy`（`src/engine/ops.ts`，`Math.log`）；[PyTorch `torch.log`](https://docs.pytorch.org/docs/2.15/generated/torch.log.html)；DLMF 4.8.9；d2l §3.1.2.3；推导 C | 开 | 片子 `lnLine`；正文细究 |
| 13 | 正确类的概率为 1 时损失是 0；0.5 → 0.693；0.1 → 2.303；0.01 → 4.605；1/3 → ln 3 = 1.0986；越接近 0 越大，没有上限：给正确类的概率越低，损失越大。（「最大概率越高、罚得越重」不成立：三类里真类为 B 时，(0.70, 0.20, 0.10) 损失 1.609，(0.60, 0.01, 0.39) 损失 4.605，后者最大概率更低，损失却更大——两个例子的次序由正确类的概率定，不由最大概率定，课文旁白不写「错得越有把握」） | 定论 | 推导 C；d2l §3.1.2.1：「It approaches 0 as ŷ_y → 1」，趋于 0 时「diverges to +∞」「(heavily penalizing confident mistakes)」 | 开 | 片子 `vals`、`worst`（「错得越有把握，罚得越重」）、`third`；正文、小结、小测一；术语 |
| 14 | 三类各给三分之一时，每个样本的损失都是 ln 3 ≈ 1.10，平均也是：交叉熵基线。只比这批点的交叉熵：平均交叉熵比它还高，就比每类都给三分之一还差。这是损失的比较，不是准确率的比较 | 定论 | 推导 C | 推导 | 片子 `third`；实验二的参考线和 `LabNote`；正文 |
| 15 | 本课训练用的损失是所有样本损失的平均（PyTorch 默认 `reduction='mean'`，也可选求和等别的归约；本课的训练和引擎都取平均） | 定论 | PT-CE：「If reduction is not 'none' (default 'mean'), then」，「'mean': the weighted mean of the output is taken」；引擎 `crossEntropy` 返回 `total / N` | 开 | 片子 `mean`；正文细究 |
| 16 | 交叉熵对这个点的分数的偏导是 概率 − 正确与否（是记 1，否则 0）：$\partial\ell/\partial z_k = p_k - [k=y]$。只把这个点的三个分数当独立变量时，一步梯度下降把正确类的分数往上推、别的往下压；真正训练时分数由 9 个共用旋钮算出，一步按全部点平均的梯度挪，单个点的分数不一定都照这个方向变（按本课引擎重跑第 1 步：三角 (0.68, −0.73) 的 C 分数从 −1.30265 降到 −1.33079） | 定论 | d2l §3.1.2.2：「the gradient with respect to the natural parameters o is simply prediction minus observation」，「one gradient descent step boosts the chicken's logit while pushing down the cat and dog logits」；推导 D；引擎 `crossEntropy` 的反向（`(softmax − onehot) / N`），测试对过 | 开 | 正文细究 |
| 17 | 只有两类时，第一类的概率是 sigmoid 作用在两个分数的差上：$p_1 = 1/(1+e^{-(z_1-z_2)})$，另一类是 $1-p_1$；任意两类的概率之比恒为 $e^{z_i-z_j}$，绝对概率还要看总和 | 定论 | d2l §3.1：「Two-class softmax regression is thus identical to classic logistic regression」；推导 A | 开 | 正文细究 |
| 18 | 准确率：分对的样本数除以全部样本数 | 定论（定义） | Google 术语表 accuracy：「The number of correct classification predictions divided by the total number of predictions.」 | 开 | 片子 `acc`；正文；术语「准确率」 |
| 19 | 准确率随参数一级一级地变（分段为常数）：参数动一点点，没有点换边时不变；当有点从判错变判对、或反过来时才可能跳（从一个错类换到另一个错类，正确数不变；多个点同时换边可能相抵或一次跳多格）；平的地方导数是 0，梯度下降拿不到方向，所以本课不直接拿它训练，改用平滑的交叉熵；分类器的成绩仍常用准确率看（d2l 排除的是直接对零一错误求导，不是「用准确率评估就必须用交叉熵训练」） | 定论 | d2l §3.1.3.1：「we cannot train by differentiating the zero-one error directly.」「whose derivative is zero everywhere it exists」，交叉熵是「a smooth, strictly decreasing convex surrogate」；「Although we evaluate classifiers by」（accuracy）；推导 E | 开 | 片子 `nudge`、`stairs`；正文、小测二、小结；术语「准确率」 |
| 20 | 交叉熵对参数可导；在本课的模型（仿射分数接交叉熵，固定特征的线性模型）上是凸的，凸的可导函数只在最低点梯度为 0，所以在这个模型上「没到最低点，梯度就不是 0，顺着负梯度走足够小的一步，损失就降」。不推广到别的模型：可导函数一般也可以有梯度为 0 的鞍点 | 定论 | d2l §3.1.3.1「a smooth, strictly decreasing convex surrogate」；推导 F | 推导 | 片子 `smooth`；正文回想题解释、小测二 |
| 21 | 本课的模型只设了 A、B、C 三类，概率加起来总是 1，只在这三类之间分：没有「都不是」这一项（要有这一项，得在类别里加一类，加了之后也一样加起来为 1） | 定论 | 第 6、7 条；推导 A | 推导 | 片子 `sumone`；正文「这个概率说明不了什么」；预测题一的解释 |
| 22 | 校准：对模型选中的那一类（最高的概率）考察——概率是 p 的那些预测，是不是约 p 的比例对（说 0.8 的 100 个预测里约 80 个对）；有限数据按概率分组估计，每一组要有足够多的例子；要在没参与训练、和要用的场景相近的数据上检验；概率高不等于校准得好 | 定论（定义） | Guo 2017 §2 Definitions：「given 100 predictions, each with confidence of 0.8, we expect that 80 should be correctly classified.」完美校准定义为 $P(\hat Y = Y\mid \hat P = p) = p$；d2l §3.1.3.2：「predicted probabilities match true empirical accuracy」「is an empirical question we test on held-out data in」 | 开 | 片子 `calib`；正文、小测三；术语「校准」 |
| 23 | 温度缩放：训练完以后只调一个数（所有分数除以 T，本课说成乘一个倍数），在一份验证数据上让交叉熵（负对数似然）最低；它不改最大的那一类，所以不改准确率 | 定论 | Guo 2017 §4.2：「Temperature scaling, the simplest extension of Platt scaling, uses a single scalar parameter T > 0 for all classes.」「T is optimized with respect to NLL on the validation set. Because the parameter T does not change the maximum of the softmax function, the class prediction」…「temperature scaling does not affect the model's accuracy.」 | 开 | 正文细究「为什么训练出来的倍数正好最低」 |
| 24 | 在训练用的数据上，如果训练真的到了交叉熵的最低点，把所有分数（9 个旋钮）一起乘以 $c$，$c=1$ 处交叉熵最低。本课的训练固定 600 步，最后梯度长度 8.83×10⁻⁷、没到严格的 0：连续地看，最低点在 $c≈1.0000124$（$c=1$ 处导数约 −3.277×10⁻⁶）；0.0005 步长的网格和页面的 12 个档位里，最低都是 ×1 | 定论 | 推导 G；代码：`bestScale` 在 0.5–2 之间每隔 0.0005 试，最低在 1（测试断言误差小于 0.001） | 推导 | 正文、实验二、细究 |
| 25 | 本课数据：三团各 20 个点，中心在半径 1.6 的圆上（A 左下、B 右下、C 正上），每个坐标是中心加标准差 1 的正态随机数，取两位小数，种子 5 | 定论 | `classification.ts` 的 `DATA_RECIPE`、`makeData` | 推导 | 实验的 `Source`；片子 `toy` |
| 26 | 本课的训练：课程引擎的 `Linear(2, 3, rng(105))`（权重按 PyTorch 文档给出的 Linear 默认均匀范围抽样，课程随机种子 105），全部 60 个点的平均交叉熵，梯度下降 600 步、学习率 2；最后梯度的长度 8.83×10⁻⁷，小于 1e−5；交叉熵从 1.116（片子说 1.12）降到 0.236（片子说 0.24），分对的点从 19 到 53；第 2 步时分对 55 个，是整个训练里最多的 | 定论 | `classification.ts` 的 `TRAIN`、`train`；`ClassifyNumbers.tsx` 的 `bestDuringTraining` | 推导 | 片子 `run`；正文「交叉熵最低不等于准确率最高」；实验的 `Source` |
| 27 | 片子和实验一的示例点 (0.14, −1.04)，B 类：分数 −0.46、1.17、−1.20；e 的分数次方 0.633、3.229、0.300，总和 4.162；概率 0.152、0.776、0.072（片子说 0.15、0.78、0.07）；损失 0.254。挑法：判对的点里，最小的那个概率最大的一个 | 定论 | `demoIndex`、`readPoint`；`ClassifyNumbers.tsx` | 推导 | 片子 `demo`；正文细究；实验一的初始状态 |
| 28 | 分数都加 10（9.54、11.17、8.80），三个概率不变；B 的分数加 2，B 的概率从 0.78 升到 0.96 | 定论 | `Film.tsx` 的 `FILM_NUMBERS.shifted`、`climb`；推导 A | 推导 | 片子 `shift`、`ratio` 的画面 |
| 29 | 损失最大的点 (0.68, −0.73)：C 类，模型判成 B（0.935），C 只分到 0.055，损失 2.897（片子说 2.9） | 定论 | `worstIndex`、`readPoint` | 推导 | 片子 `worst`；正文；小测三的提示 |
| 30 | 预测题一的右下角 (4.5, −4.5)：离最近的数据点 3.28（页面都写 3.28）；B 类的分数 15.04，比另两类高 25.45 和 30.12；B 的概率和 1 只差 8.9 × 10⁻¹²（页面写「≈ 1」，不写 1.000）。左上角 (−4.5, 4.5)：A、C 两类的分数相对接近，最大的概率只有 0.883；这个位置和别的方向比，只说这一个读数，不说它沿着分界走 | 定论 | `FAR`、`nearestDistance`、`readPoint`；推导 H | 推导 | 预测题一、实验一的 `LabNote`、正文 |
| 31 | 分数是坐标的一次函数；沿一条射线 $\mathbf x_0+t\mathbf u$ 往外走，两类分数之差是 $t$ 的一次式，常数 + $t\,(\mathbf w_i-\mathbf w_j)\cdot\mathbf u$。只有走得足够远（$t$ 足够大）、且沿这个方向增长最快的类唯一时，这一类对其余每一类的差才都趋于正无穷，它的概率才趋于 1；中途差可以先缩后长（一次式的绝对值先减后增）。本课课文只说右下角那一处的两个差（25.45、30.12），不写通则 | 定论 | 推导 H | 推导 | 预测题一的解释；正文实验一之后（「也可以接近 1」）；小结 |
| 32 | 实验二：分数都乘以 0.1–10，准确率始终 53/60（88.3%）；交叉熵在页面的 12 个档位里 ×1 时 0.236 最低（连续曲线的最低点在约 ×1.0000124，见推导 G），×3 时 0.400（分错的 7 个点占 95%，判对的点损失都变小、判错的涨得更多），×10 时 1.205，高过 ln 3 = 1.099 | 定论 | `readSet`、`lossCurve`、`scaleNote`；推导 B、G | 推导 | 预测题二、实验二、正文 |
| 33 | 片子第 4 章拧的旋钮是 C 类的偏置，在训练值 ±1 的 801 个取值上算：分对的点只在 8 处变化（相邻取值之间），每次变 1 个；从训练值往下拧到约 −0.2 一直是 53 个，再过去变成 54 个；交叉熵平滑；在这 801 个取值的采样里最低在训练值处（连续最低点偏移约 +0.000004219）| 定论 | `biasSweep`；测试 「the film's knob」 | 推导 | 片子 `nudge`、`stairs`、`smooth` 的画面 |
| 34 | 这门课后面训练的小 GPT：在每个位置给词表里的每个候选字符算一个分数，过 softmax，用训练文本里的下一个字符算交叉熵（词表按 Unicode 码点建立，含训练文本里的标点和空白） | 定论 | `src/engine/gpt.ts` 的 `forward` 计算词表分数和交叉熵；`src/engine/data.ts` 的 `getBatch` 将目标错开一个字符；`src/engine/tokenizer.ts` 的 `CharTokenizer.fromText` 用 `Array.from` 遍历 Unicode 码点建词表 | 推导 | 正文细究 |
| 35 | 回想题：梯度下降每一步只用当前位置的梯度，沿反方向走一小步；梯度里没有谷底在哪的信息 | 定论 | [fit.md](../fit.md) 第 1、2、12 条 | 开 | 回想题 |
| 36 | 前面几节的模型：直线，给一个输入算出一个预测值；片子第 1 章的 12 个点和直线就是那一组数据和均方误差最低的直线，x = 2 时预测 3.50 | 定论 | `src/widgets/fit/descent.ts` 的 `XS`、`YS`、`BEST` | 推导 | 片子 `hook` |
| 37 | 小测一的算术：−ln 0.7 = 0.357，−ln 0.2 = 1.609，−ln 0.9 = 0.105，−ln 0.01 = 4.605 | 定论 | 推导 C；测试「the first quiz's arithmetic」 | 推导 | 小测一 |

### 推导 A：softmax 的几条性质

$p_k = e^{z_k}/S$，$S=\sum_j e^{z_j}$。
- $e^{x}\gt 0$，所以 $p_k\gt 0$；$\sum_k p_k = S/S = 1$。
- $e^x$ 单调增，所以 $z_i\gt z_j \Leftrightarrow p_i\gt p_j$：大小顺序不变，概率最大的就是分数最高的。
- 每个 $z$ 加 $c$：分子分母都乘 $e^c$，$p_k$ 不变。
- $p_i/p_j = e^{z_i-z_j}$：差 1 时是 $e = 2.71828\ldots$。
- 只有两类：$p_1 = e^{z_1}/(e^{z_1}+e^{z_2}) = 1/(1+e^{-(z_1-z_2)})$，就是 sigmoid 作用在分数差上。
- 概率只在给定的 $K$ 类之间分，总和固定为 1，所以没有「都不是」。

测试对每条做了数值检查（「softmax is e to each score…」「two scores 1 apart…」）。

### 推导 B：乘一个正数

所有 $z$ 乘 $c\gt 0$：顺序不变（判成的类、准确率不变）。设 $z_y$ 是最大的那个、且唯一，$p_y = 1/(1+\sum_{j\ne y} e^{c(z_j-z_y)})$，每个指数是负数乘 $c$，$c$ 增大时每项减小，$p_y$ 增大、趋于 1；$c\to 0$ 时每项趋于 1，$p_y\to 1/K$。所以判对的点（正确类分数最高）乘的数越大损失越小；判错的点，正确类不是最高，随 $c\to\infty$ 损失约为 $c\,(z_{\max}-z_y)$，越来越大。本课数据上乘 3 时，判错的 7 个点损失的增量大于判对的 53 个点的减量，测试逐点检查了这一点。

### 推导 C：交叉熵的数值

$\ell = -\ln p_y$。$p_y = 1$：0。$-\ln 0.5 = \ln 2 = 0.6931$；$-\ln 0.1 = \ln 10 = 2.3026$；$-\ln 0.01 = 4.6052$；$-\ln(1/3) = \ln 3 = 1.0986$；$-\ln 0.7 = 0.3567$；$-\ln 0.2 = 1.6094$；$-\ln 0.9 = 0.1054$。$p_y\to 0$ 时 $-\ln p_y\to+\infty$。每类都给 $1/K$ 时每个样本都是 $\ln K$，平均还是 $\ln K$。$\log_2 x = \ln x/\ln 2$，换底只差常数倍。和数学预备里交叉熵 $H(q,p) = -\sum_k q_k\log p_k$ 的关系：$q$ 是「正确类为 1、其余为 0」时，和式只剩 $-\log p_y$。

### 推导 D：交叉熵对分数的偏导

$\ell = -z_y + \ln\sum_j e^{z_j}$，$\partial\ell/\partial z_k = -[k=y] + e^{z_k}/\sum_j e^{z_j} = p_k - [k=y]$。这是对这个点的分数求的偏导。正确类的偏导 $p_y - 1\lt 0$，把这个点的分数当独立变量时梯度下降让它变大；别的类 $p_k\gt 0$，梯度下降让它变小。测试用引擎的反向对示例点检查。

### 推导 E：准确率是台阶

准确率 = 判对的点数 / 60，只取 $0, 1/60, \ldots, 1$ 这些值。参数连续变化时，它只在某个点的最高分换了类别（两类分数相等）时才变，其余地方是常数，导数为 0；变的地方不连续，没有导数。本课的旋钮（C 类的偏置）在 ±1 内 801 个取值，只在 8 处变（第 33 条）。

### 推导 F：交叉熵可导、凸，不在最低点就有坡

$\ell(z) = \ln\sum_j e^{z_j} - z_y$ 是 log-sum-exp 减一个线性函数，对 $z$ 光滑、凸；$z$ 是参数的线性函数（本课的模型），凸函数复合仿射仍凸，平均之后还是凸的、光滑的。凸的可导函数梯度为 0 的点就是最低点，所以不在最低点时梯度不为 0，沿负梯度走一小步损失下降（fit.md 推导 A）。

### 推导 G：乘以 $c$ 时 $c=1$ 最低

记训练到最低点的参数为 $\theta^*$（9 个旋钮）。所有分数乘 $c$ 等于参数变成 $c\,\theta^*$（分数对参数是线性的，偏置也一起乘）。$g(c) = L(c\,\theta^*)$，$g'(1) = \nabla L(\theta^*)\cdot\theta^* = 0$（最低点梯度为 0）。$L$ 凸，$g$ 是凸函数在一条直线上的限制，也是凸的，所以 $c=1$ 是 $g$ 的最低点。本课的训练固定 600 步，停在梯度长度 8.83×10⁻⁷ 处，没有严格到 0：$g'(1)\approx -3.277\times10^{-6}$，$g$ 凸，所以连续的最低点在 $c\approx 1.0000124$，网格和滑条档位上看是 $c=1$（第 24 条）。只对训练用的这 60 个点成立：换一批数据，$L$ 换了，最低点也可以不在 1（温度缩放就是在验证数据上另找这个数，第 23 条）。

### 推导 H：离数据很远时

$z_i - z_j = (\mathbf w_i-\mathbf w_j)\cdot\mathbf x + (b_i-b_j)$。沿 $\mathbf x = \mathbf x_0 + t\,\mathbf u$，差等于常数加 $t\,(\mathbf w_i-\mathbf w_j)\cdot\mathbf u$；只要 $(\mathbf w_i-\mathbf w_j)\cdot\mathbf u \ne 0$，$t$ 走得足够远之后差的绝对值才越来越大（同一路上可以先缩后长）。若某一类 $i$ 对另外两类都有 $(\mathbf w_i-\mathbf w_j)\cdot\mathbf u\gt 0$，它的概率随 $t\to\infty$ 趋于 1（推导 A，$p_i = 1/(1+\sum_{j\ne i} e^{z_j-z_i})$）。注意：非零斜率只保证差的绝对值「走得足够远」后变大，同一路上可以先缩后长（一次式的绝对值先减后增）；最大概率趋于 1 还要求这一类对其余每一类的差都趋于正无穷，即沿这个方向增长最快的类唯一。左上角 (−4.5, 4.5) 不是「沿分界走」：从原点走到那里，A/C 分数差从 −1.321 变成 2.021，只是这个位置上 A、C 两类的分数相对接近、最大的概率 0.883（第 30 条）。这些量只和权重、坐标有关，和附近有没有训练数据无关。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 前面的模型输出一个数；预测值 3.50 | 36 |
| 分类、垃圾邮件、猫还是狗 | 1 |
| 类别没有高低，换编号会改变数轴上的远近 | 2 |
| 每一类三个旋钮算一个分数（logit），最高的就是判成的类 | 3、4、5 |
| 分数可负、无上限；概率在 0 和 1 之间、加起来是 1 | 6 |
| softmax 两步：取指数、除以总和 | 7 |
| 示例点的分数、e 的分数次方、总和、概率 | 27 |
| 都加 10 不变；高 1 是 2.7 倍；最高的拉开就集中 | 8、9、10、28 |
| 交叉熵的定义、自然对数、和数学预备里交叉熵的关系 | 11、12 |
| 1 → 0、0.5 → 0.69、0.1 → 2.3、三分之一 → 1.1，正确类的概率越低，损失越大 | 13、14 |
| 三角那个点：C 只分到 0.055，损失 2.9 | 29 |
| 平均起来是训练要压低的数 | 15 |
| 梯度是概率减正确与否；两类时是 sigmoid；小 GPT 也是这一套 | 16、17、34 |
| 准确率的定义；台阶；平的地方梯度为 0 | 18、19、33 |
| 交叉熵平滑，不在最低点就有坡可下 | 20 |
| 训练 600 步，1.12 → 0.24，53/60；第 2 步 55 个 | 26 |
| 概率加起来总是 1，只能在给定的类里分 | 21 |
| 说九成不等于九成会对；校准；要拿没参与训练的数据量 | 22 |
| 预测题一中，右下角离数据很远，最大概率接近 1 | 30、31 |
| 预测题二和实验二中，乘 3 准确率不变、交叉熵上升，×1 在滑条档位里最低，×10 高过 ln 3 | 10、24、32 |
| 温度缩放 | 23 |
| 小测一的算术 | 37 |
| 回想题 | 35 |
| 数据和训练的设置（两个实验的 `Source`） | 25、26 |

## 衔接

- 回想题用的是已经合并的 `fit/gradient-descent`（前置课），不是大纲上的前一节 `fit/sgd`：本课「为什么不直接用准确率」靠的正是「梯度下降只看脚下的坡」。`fit/sgd` 合并后，主理人可以决定换不换。
- 片子开头「前面几节的模型，输出一个数：给一个输入，直线算出一个预测值」照 `fit/loss`、`fit/gradient-descent` 的直线写；`fit/model` 还没合并。
- 下一节 `decision-boundary` 讲「一条直线分不开怎么办」：本课没有把「决策边界」当术语加粗，只在片子和实验里看到分界（片子说「分界」，实验说「底色」「地盘」）。实验一的底色、片子第 4 章的区域和分界线，可以给下一节接着用。
- `math/probability`、`math/logs-entropy` 在并行写：正文开头链过去，没有重讲概率和交叉熵；术语表里我加的是「交叉熵损失」，不重复 `math/logs-entropy` 的「交叉熵」。
