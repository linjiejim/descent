# 事实底稿：过拟合（`generalize/overfitting`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句：d2l 用 WebFetch 读页面；*Deep Learning* 教材（Goodfellow、Bengio、Courville，MIT Press 2016）的网页版用 curl 取 HTML 后去掉标签读正文（WebFetch 读不出这两页），页码是网页里印着的书页码；arXiv 论文读 arXiv 接口返回的摘要原文，PNAS 的卷期页码读 Crossref 的元数据。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/generalize/overfitting.test.tsx`、`src/films/generalize/overfitting/film.test.ts`）。

简称：

- **d2l**：Zhang 等，*Dive into Deep Learning* §2.6 Generalization，<https://d2l.ai/chapter_linear-regression/generalization.html>（和 `fit/loss` 底稿第 29 条同一页）。
- **DL**：Goodfellow、Bengio、Courville，*Deep Learning*，MIT Press 2016。第 5 章 <https://www.deeplearningbook.org/contents/ml.html>，第 7 章 <https://www.deeplearningbook.org/contents/regularization.html>。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 在训练时没见过的新输入上也做得好的能力，叫泛化 | 定论（定义） | DL §5.2 Capacity, Overfitting and Underfitting（第 108 页）：「The ability to perform well on previously unobserved inputs is called generalization.」 | 开 | 片子 `gen`；正文；术语「泛化」；小结 |
| 2 | 在训练用的数据上算出的误差（损失）叫训练误差；训练就是把它降下来 | 定论（定义） | DL §5.2（第 108 页）：「we can compute some error measure on the training set, called the training error; and we reduce this training error.」；d2l §2.6.1：「the training error (or empirical risk) of a predictor f under loss l is the sample average over D」 | 开 | 片子 `thread`（「在这十二个用来训练的点上……训练损失是零」）；正文、两个实验的读数 |
| 3 | 过拟合：模型相对数据量太灵活，在拟合规律的同时把训练样本里的随机噪声也拟合了进去；训练误差和测试误差之间的差距太大 | 定论（定义） | d2l §2.6.2 Underfitting and Overfitting：「so flexible relative to the dataset size that it fits the random noise in the training examples in addition to the signal」；DL §5.2（第 110 页）：「Overfitting occurs when the gap between the training error and test error is too large.」 | 开 | 片子 `over`（「贴得太紧，连噪声都学了进去，在新数据上反而变差」）；正文；术语「过拟合」；小结 |
| 4 | 欠拟合：模型在训练数据上就做不到足够低的误差，太死板，跟不上数据里真正的趋势 | 定论（定义） | DL §5.2（第 109–110 页）：「Underfitting occurs when the model is not able to obtain a sufficiently low error value on the training set.」；d2l §2.6.2：「The model is too rigid to capture the true underlying trend in the data」 | 开 | 片子 `under`；正文；术语「欠拟合」；小测一；小结 |
| 5 | 本课的数据：y = sin(2πx) 加上标准差 0.3 的正态噪声，x 在 0 到 1 之间；种子 22；先 12 个训练点（每十二分之一的区间里一个，区间内随机挪动），再 84 个训练点（x 在 0 到 1 里随机），再 60 个新数据（同样的取法）；x、y 都取两位小数。训练集取前 n 个（12 ⊂ 24 ⊂ … ⊂ 96） | 定论 | `src/widgets/generalize/overfit.ts` 的 `DATA_RECIPE`、`truth`、`makeData`；测试「the data」 | 代码 | 片子 `recipe`（「平滑的波浪线」= 一整个正弦波）；正文细究；两个实验的 `Source` |
| 6 | 每个点的噪声各自抽取，新数据的噪声和训练点的噪声相互独立；新数据和训练点的标签用同一条曲线、同一种噪声生成（取点方式不同：头 12 个训练点每十二分之一的区间里取一个、取区间中间 70%，其余训练点和 60 个新点的横坐标在 0 到 1 里均匀抽取） | 定论 | `makeData`：每个点调用一次 `r.normal(0, noise)`；独立同分布的说法见 d2l §2.6.1：「are drawn independently from the same underlying probability distribution」 | 代码 | 片子 `newpts`（「同一个来源」）、`fresh`（「抖动和上一批毫不相干」）；正文 |
| 7 | d 阶多项式 $\hat y = c_0 + c_1x + \dots + c_dx^d$ 有 d + 1 个系数；把 $x, x^2, \dots$ 当成新的特征加给线性模型就得到它；它对输入是弯的，对参数却是一次的，所以能像直线一样用正规方程直接解出（最小二乘）；加高次项会增大模型的容量 | 定论 | DL §5.2（第 110 页）：「By introducing x2 as another feature provided to the linear regression model, we can learn a model that is quadratic as a function of x」「the output is still a linear function of the parameters, so we can still use the normal equations to train the model in closed form.」「We can continue to add more powers of x as additional features」「Doing so increases the model's capacity.」 | 开 | 片子 `poly`、`coef`（「阶数越高，系数越多，曲线越灵活」）；正文和细究；回想题的解释 |
| 8 | 同一批训练点上，阶数加一，最小二乘的训练损失不会变大 | 定论 | 推导 A；测试逐个训练集检查 | 推导 | 片子 `down`；正文细究；小结 |
| 9 | 横坐标两两不同的 n 个点，恰有一个次数不超过 n − 1 的多项式穿过全部；所以 11 阶在这 12 个点上训练损失正好是 0，不管点上的噪声多大；在每个训练点上，它的值就是规律加上那个点的噪声 | 定论 | 推导 B；d2l §2.6.2.1 Polynomial Curve Fitting：「the polynomial has enough degrees of freedom to interpolate every single training point」；测试逐点检查误差小于 1e−9 | 推导 | 片子 `thread`、`coef`（「十一阶有十二个系数，正好能穿过这十二个点」）、`carry`（「把这些抖动也一起记了下来」）；正文细究；预测题 |
| 10 | 12 个训练点上各阶的两个损失（训练 / 新数据）：0 阶 0.732 / 0.664；1 阶 0.426 / 0.275；2 阶 0.424 / 0.274；3 阶 0.101 / 0.104；4 阶 0.098 / 0.109；5 阶 0.072 / 0.118；6 阶 0.055 / 0.146；7 阶 0.013 / 0.207；8 阶 0.0084 / 0.305；9 阶 0.0016 / 0.984；10 阶 0.00033 / 2.44；11 阶 0 / 8.83。新数据上的损失从 0 阶到 3 阶每阶都降，3 阶以后每阶都升；8.83 ÷ 0.104 ≈ 85（用未舍入的值求是 84.6，用显示值求是 84.9，都说约 85 倍）；训练损失最低的是 11 阶 | 定论 | `fitOf`、`SWEEP`；测试「on twelve points the new-data loss falls to the 3rd degree…」、`film.test.ts`「新数据上的损失先降后升」 | 代码 | 片子 `newpts`、`down`、`ushape`、`pick`；正文；实验一；小测一 |
| 11 | 实验一的判定（`verdict`，和最好的阶数比）：12 个点上 0–2 阶欠拟合、3–6 阶正常、7–10 阶过拟合、11 阶穿过全部训练点。正文「0 到 2 阶两个损失都高」「7 阶往上训练损失很低、新数据上的越来越高」照这个分 | 定论 | `OverfitLab.tsx` 的 `verdict`；测试「names the twelve-point fits as the text does」 | 代码 | 正文；实验一的 `LabNote` |
| 12 | 实验一的三关：12 个点穿过每个训练点（只有 11 阶做到）；12 个点、新数据上的损失低于 0.13（3、4、5 阶做到；0.13 = 最好的 0.104 乘 1.2 向上取到两位小数）；11 阶、新数据上的损失低于 0.13（训练点 60 个或更多时做到：60 个 0.129，72 个 0.117，84 个 0.116，96 个 0.104；24、36、48 个时是 6.48、7.12、0.925） | 定论 | `GOALS`、`MORE_NEEDS`、`judge`；测试逐个阶数、逐个训练集检查 | 代码 | 实验一；片子 `todo2`；正文 |
| 13 | 预测题：11 阶在 96 个训练点上，训练损失从 0 涨到 0.104，新数据上的损失从 8.83 降到 0.104，和 12 个点上最好的 3 阶（0.104）差不多 | 定论 | `SWEEP.memorizedMore`；测试「the prediction…」 | 代码 | 预测题；正文；小结 |
| 14 | 对固定的模型，最直接的减少方差（减少过拟合）的办法是收集更多训练数据；差距大时，可能靠更多训练样本把它缩小 | 定论 | d2l §2.6.2.4 Dataset Size：「Besides restricting model complexity, the most direct way to crush variance is to collect more training data.」；DL §5.2（第 114 页）：「we may be able to reduce this gap by gathering more training examples.」 | 开 | 正文（「12 个系数穿不过那么多点，曲线也就没法追着每个点的噪声拐弯」，配第 13 条的数；穿不过见第 9 条，训练点多于 12 个且带噪声时训练损失大于 0，测试逐个训练集检查）；预测题的解释 |
| 15 | 片子里的训练损失「零」是 4.9 × 10⁻³¹（双精度的舍入），按 1e−9 以下算 0；新数据上的 8.83 是 60 个新点的均方误差 | 定论 | `ZERO`、`fLoss`；测试 | 代码 | 片子 `thread`、`newpts`；正文 |
| 16 | 生成数据的曲线本身在 60 个新点上的均方误差是 0.091（0.0913）；噪声方差 0.3² = 0.09；平均来说，对任何不依赖新点噪声的预测，新点上平方误差的期望至少是噪声方差（取整前的模型；标签取两位小数，差别可忽略）；这一批 60 点只是一次抽样，某条曲线在上面比 0.0913 略低也可能（第 8 步 0.0909） | 定论 | `NOISE_FLOOR`（代码）；推导 D；d2l §2.6：「Note that the irreducible population noise floor for the squared error」…「which no predictor can ever beat.」 | 推导 | 正文细究「新点上的噪声，哪条曲线都去不掉」 |
| 17 | 实验二：11 阶、12 个训练点、12 个系数从 0 开始、学习率 0.5 的梯度下降。损失的二阶导数矩阵 H 的最大特征值 2.02、最小 8.4 × 10⁻⁶，2/λmax = 0.992 > 0.5；训练损失每一步都降；新数据上的损失在第 8 步最低（0.091，0.0909；那时训练损失 0.057），100 万步时 8.69（训练损失小于 10⁻⁶）；之后整体往上走但并不每一步都涨（课文只说两个端点）；最慢的方向 1/(ηλmin) ≈ 23.8 万步，那时这个方向的初始偏差还剩约 36.8%，100 万步后训练损失仍有约 10⁻⁷ | 定论 | `GD`、`GD_CURVATURE`、`GD_MARKS`、`gdCoef`；推导 C；测试「gradient descent on the 11th degree」 | 代码 | 片子 `time`、`timeU`；正文；实验二；细究「为什么练久了也会背下来」；小测二的提示 |
| 18 | 任意步数的结果用闭式解算：沿 H 的第 i 个特征方向，离最低点的偏差每步乘 $1-\eta\lambda_i$；和一步一步迭代（双精度）在舍入误差范围内一致（系数最大绝对差：第 8 步约 1.2×10⁻¹⁵，第 2000 步约 1.6×10⁻¹³，第 100 万步约 2×10⁻¹¹；数学上等价），和引擎的 `Linear` + `mse` + `backward` + `sgdStep` 走的前 8 步相符到 float32 的精度 | 定论 | 推导 C；`fit` 底稿第 4 条（Goh 2017：「each … follows its own, solitary path to the minimum」）；测试「the closed form is gradient descent」「the engine's step… takes the same steps」 | 推导 | 实验二的 `Source`；细究 |
| 19 | 本实验的训练损失是正定二次函数（H 正定）：学习率大于 0 且低于 2/λmax 时，只要还没到最低点，梯度下降每一步损失都下降，并收敛到最低点；这里 H 可逆，最低点就是穿过全部 12 个点的那条 11 阶曲线 | 定论 | `fit` 底稿第 5 条、第 11 条 (d)；推导 C；测试「heads for the curve through all twelve points」 | 推导 | 片子 `timeU`（「训练损失一直在降」）；正文；细究 |
| 20 | 模型灵活到足以过拟合时，常常看到训练误差随时间稳步下降，验证集误差却又开始上升 | 定论 | DL §7.8 Early Stopping（第 241–242 页）：「When training large models with sufficient representational capacity to overfit the task, we often observe that training error decreases steadily over time, but validation set error begins to rise again.」 | 开 | 片子 `often`；章节 `why`（「可能先降后升」） |
| 21 | 在验证集误差最低时停下（回到那时的参数）叫早停（early stopping），可能是深度学习里最常用的正则化；这样得到的模型验证集误差更低，测试误差也有希望更低 | 定论 | DL §7.8（第 243 页）：「This strategy is known as early stopping. It is probably the most commonly used form of regularization in deep learning.」「we can obtain a model with better validation set error (and thus, hopefully better test set error) by returning to the parameter setting at the point in time with the lowest validation set error.」 | 开 | 正文细究；小测二的解释 |
| 22 | 估计泛化要用一份没参与拟合参数的、留出来的数据（测试集或验证集） | 定论 | d2l §2.6.1：「an independent held-out test set (or validation set) that played no role in fitting its parameters.」；DL §5.3（第 119 页）：「we need a validation set of examples that the training algorithm does not observe.」 | 开 | 片子 `hold`；正文「怎么发现」；小结 |
| 23 | 训练误差和留出数据上的误差之间的差距太大，或留出数据上的误差在训练误差还降的时候回升，是过拟合 | 定论 | 第 3 条（DL §5.2 的定义）；第 20 条 | 开 | 片子 `signal`；小测二 |
| 24 | 测试数据不能以任何方式用来为模型做选择，包括超参数；所以验证集要从训练数据里分出来 | 定论 | DL §5.3（第 119 页）：「It is important that the test examples are not used in any way to make choices about the model, including its hyperparameters.」「Therefore, we always construct the validation set from the training data.」 | 开 | 正文「留出来的数据只用来打分」（拿它反复挑，它就不算「没见过」了） |
| 25 | 留出来的测试数据要和训练数据来自同一个分布；本课在范围外的 x = 1.2 上，3 阶曲线给出 5.50，生成数据的曲线是 0.95 | 定论 | DL §5.3（第 119 页）：「a held-out test set, composed of examples coming from the same distribution as the training set」；数字：`OverfitNumbers.tsx` 的 `OUTSIDE_X`，测试「outside 0…1…」 | 开 | 正文「新数据要和训练数据同一个来源」 |
| 26 | 成功的大型深度网络，训练和测试的表现可以相差很小；用模型的种类或训练时的正则化解释不了大网络为什么泛化得好；做图像分类的卷积网络能轻松拟合随机打乱的训练标签；论文构造了一种两层 ReLU 网络，用 2n + d 个权重表示 n 个不同的 d 维输入上的任意标量标签（Theorem 1，附录 C）；随机标签实验是把每张训练图像的标签换成随机类别、训练中固定（§2.1，「Random labels: all the labels are replaced with random ones」）；实际中参数通常比数据点多 | 定论（论文的实验和证明） | Zhang、Bengio、Hardt、Recht、Vinyals，*Understanding deep learning requires rethinking generalization*，ICLR 2017，arXiv:1611.03530，摘要：「Despite their massive size, successful deep artificial neural networks can exhibit a remarkably small difference between training and test performance.」「we show how these traditional approaches fail to explain why large neural networks generalize well in practice.」「easily fit a random labeling of the training data」「simple depth two neural networks already have perfect finite sample expressivity as soon as the number of parameters exceeds the number of data points as it usually does in practice.」 | 开 | 片子 `caveat`（「参数可以比训练数据的个数还多，在新数据上照样做得不错」）；正文「参数多，不一定过拟合」；细究 |
| 27 | 「双下降」：容量越过插值点（正好拟合全部训练数据）以后，测试表现可以再变好；论文给出了多种模型和数据集上的证据 | 定论（论文的提法和证据） | Belkin、Hsu、Ma、Mandal，*Reconciling modern machine-learning practice and the classical bias–variance trade-off*，PNAS 116(32): 15849–15854，2019，doi:10.1073/pnas.1903070116（arXiv:1812.11118）。摘要：「This "double descent" curve subsumes the textbook U-shaped bias-variance trade-off curve by showing how increasing model capacity beyond the point of interpolation results in improved performance.」「We provide evidence for the existence and ubiquity of double descent for a wide spectrum of models and datasets」 | 开 | 正文细究；片子 `caveat` 只说「下一节接着讲」 |
| 28 | 实验用勒让德多项式 $P_0 \dots P_d$（t = 2x − 1）做基：递推 $P_{n+1} = \frac{2n+1}{n+1}\,tP_n - \frac{n}{n+1}P_{n-1}$；$P_k$ 恰是 k 次，所以 $P_0 \dots P_d$ 组合出的曲线就是全部 d 次以下的多项式；12 个点上 11 阶时，它的格拉姆矩阵条件数比 $1, x, \dots, x^{11}$ 的小一百万倍以上（舍入误差小得多） | 定论 | DLMF §18.9 式 18.9.1 $p_{n+1}(x)=(A_nx+B_n)p_n(x)-C_np_{n-1}(x)$ 与表 18.9.1 中 $P_n$ 一行（$A_n=\frac{2n+1}{n+1}$，$B_n=0$，$C_n=\frac{n}{n+1}$），<https://dlmf.nist.gov/18.9>；推导 E；测试「the Legendre basis spans…」「…far better conditioned…」 | 开 | 正文细究；`overfit.ts` 的 `basisRow` |
| 29 | 梯度下降的路线和用哪组基表示参数有关；学习率决定走多快。所以「第几步最好」可能随基和学习率变（换基若是正交的，路线不变；改动后的最佳整数步也可能不变） | 定论 | 推导 F | 推导 | 正文细究 |
| 30 | 回想题：两类点一条直线分不开时，换一种特征表示（算出新的特征，在新特征上用直线分），回到原来的图上就是一条弯的边界 | 定论 | 课程目录 `decision-boundary` 的摘要「一条直线分不开时，换一种特征表示就可能分开。」和 OUTLINE「一条直线分不开怎么办」；第 7 条（加 x² 当特征，对输入是二次的）；推导 G | 推导 | 回想题（按大纲出，`generalize/decision-boundary` 合并后要对一遍） |
| 31 | 小测二的数（训练损失 0.30 → 0.01；另一份数据 0.35 → 0.20 → 0.60）是题设，不是实验的数 | — | 题设 | — | 小测二 |

### 推导 A：阶数加一，训练损失不会变大

记 $\mathcal P_d$ 为次数不超过 d 的多项式。$\mathcal P_d \subset \mathcal P_{d+1}$（取最高项系数为 0）。最小二乘解是在这个集合上让训练损失最小的那一个，集合变大，最小值不会变大：$\min_{\mathcal P_{d+1}} L \le \min_{\mathcal P_d} L$。所以 11 阶的训练损失是各阶里最低的（这里是 0，见推导 B）。

### 推导 B：12 个点正好有一条 11 阶曲线穿过全部

要 $\hat y(x_i) = y_i$ 对 i = 1…12 都成立，就是 12 个未知数 $c_0 \dots c_{11}$ 的 12 个一次方程，系数矩阵是范德蒙德矩阵 $V_{ik} = x_i^{k}$，$\det V = \prod_{i\lt j}(x_j - x_i)$。12 个 $x_i$ 两两不同时行列式不为 0，方程有唯一解。这和 $y_i$ 是多少无关，所以每个点的噪声多大，这条曲线都照样穿过它：在 $x_i$ 上它的值是 $y_i = \sin(2\pi x_i) + \varepsilon_i$，噪声 $\varepsilon_i$ 原样留在曲线上。换成勒让德基只是换了未知数（见推导 E），解出的曲线不变。

### 推导 C：二次损失上的梯度下降

损失 $L(c) = \frac1n\lVert Ac - y\rVert^2 = \tfrac12 c^\top Hc - g_0^\top c + \text{const}$，$H = \frac2n A^\top A$，$g_0 = \frac2n A^\top y$，梯度 $Hc - g_0$。12 个 x 两两不同时 A（12 × 12）可逆，H 正定，最低点 $c^* = H^{-1}g_0$ 唯一，就是推导 B 那条曲线（训练损失 0）。一步：$c_{t+1} - c^* = (I - \eta H)(c_t - c^*)$。把 H 写成 $\sum_i \lambda_i u_iu_i^\top$，沿 $u_i$ 的分量每步乘 $1-\eta\lambda_i$（`fit` 底稿第 4 条）。从 $c_0 = 0$ 出发：$c_t = \sum_i \big(1 - (1-\eta\lambda_i)^t\big)(u_i^\top c^*)\,u_i$，这就是 `gdCoef`。$0 \lt \eta \lt 2/\lambda_{\max}$ 时每个 $\lvert 1-\eta\lambda_i\rvert \lt 1$，$c_t \to c^*$，并且每一步训练损失都严格下降（`fit` 底稿第 11 条 (d)）。沿 $\lambda_i$ 方向剩下的比例是 $(1-\eta\lambda_i)^t \approx e^{-\eta\lambda_i t}$，每过 $1/(\eta\lambda_i)$ 步，偏差缩小到约 $1/e$（36.8%），不是「走完」：这里 $1/(0.5 \times 8.42\times10^{-6}) \approx 2.4 \times 10^5$。

### 推导 D：新点上的期望损失不低于噪声方差

新点 $y = f(x) + \varepsilon$，$\varepsilon$ 均值 0、方差 $\sigma^2$，和训练数据独立，所以也和拟合出的 $\hat f$ 独立。$\mathbb E[(\hat f(x) - y)^2] = \mathbb E[(\hat f(x) - f(x))^2] + \sigma^2 \ge \sigma^2$（交叉项 $-2\,\mathbb E[(\hat f - f)\varepsilon] = 0$）。所以平均来说，哪条曲线在新点上的均方误差都不低于 $\sigma^2 = 0.09$；生成数据的曲线本身取到等号。60 个新点只是一次抽样：曲线本身在它们上面得 0.0913，实验二第 8 步的 0.0909 比它还低一点，是抽样造成的（课文没有拿这两个数比大小）。

### 推导 E：勒让德基和 1, x, …, x^d 张成同样的曲线

$P_0 = 1$，$P_1 = t$，按递推 $P_{k+1}$ 的最高次项来自 $\frac{2k+1}{k+1}tP_k$，系数不为 0，所以 $P_k$ 恰是 t 的 k 次多项式。$P_0 \dots P_d$ 是 d + 1 个次数各不相同的多项式，线性无关，张成 t 的全部 d 次以下多项式；$t = 2x - 1$ 是 x 的一次式，所以它们也就是 x 的全部 d 次以下多项式。最小二乘在同一个函数集合里找，换基不改变解出的曲线（测试用 3 阶对照幂基的正规方程，逐点相符到 1e−8）。

### 推导 F：梯度下降的路线和基有关

设 $c = Mu$（M 可逆，换一组基）。损失对 u 的梯度是 $M^\top \nabla_c L$，在 u 里走一步 $u \leftarrow u - \eta M^\top\nabla_c L$，换回 c 是 $c \leftarrow c - \eta MM^\top \nabla_c L$。除非 $MM^\top = I$（M 正交），这和直接在 c 里走 $c \leftarrow c - \eta\nabla_c L$ 不同，所以每一步落在不同的曲线上，「第几步新数据上的损失最低」可能跟着变（不保证变）。学习率改变每步走多远，同样改变第几步最低。

### 推导 G：回想题的「弯的边界」

在新特征上用直线分：$w_1x_1 + w_2x_2 + w_3\phi(x_1,x_2) + b = 0$。$\phi$ 是 $x_1, x_2$ 的非线性函数（比如 $x_1^2 + x_2^2$），这个方程在原来的 $(x_1, x_2)$ 平面上一般是一条曲线。和第 7 条的多项式是同一件事：对参数是一次的，对原来的输入是弯的。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 12 个点、60 个新点、同一个来源；波浪线是规律，抖动是噪声 | 5、6 |
| 11 阶穿过每一个点，训练损失 0；新数据上 8.83 | 9、10、15 |
| 泛化、过拟合、欠拟合的定义 | 1、3、4 |
| 穿过每个点 = 把噪声一起记下；新的点上抖动全变了 | 6、9 |
| 多项式、阶数、系数；阶数越高越灵活；11 阶有 12 个系数 | 7 |
| 训练损失一路往下到 0；新数据上的损失（在这里）先降后升，3 阶最低 0.104，11 阶是它的 85 倍；拿训练损失挑会挑中 11 阶 | 8、10 |
| 直线跟不上这道弯，两个损失都高 | 4、10 |
| 练得越久：训练损失一直在降，第 8 步最低 0.091，100 万步 8.69 | 17、19 |
| 模型灵活到能过拟合时常常这样 | 20 |
| 留一份数据，不拿来训练，只拿来打分；不降反升、越拉越开是过拟合的信号 | 22、23 |
| 参数多不一定过拟合；大网络参数可以比数据多，照样泛化得不错；双下降 | 26、27 |
| 实验一：判定、三关、0.13、60 个点 | 11、12 |
| 预测题：96 个点，训练损失 0 → 0.104，新数据上 8.83 → 0.104 | 13、14 |
| 细究一：多项式和最小二乘、阶数加一训练损失不增、12 个点正好一条曲线、新数据上的损失降不到 0、勒让德基 | 7、8、9、16、28 |
| 细究二：二次函数上的梯度下降、慢的方向约 24 万步、收敛到穿过全部点的曲线、提前停止、和基有关 | 17、18、19、21、29 |
| 怎么发现、哪里会错：训练损失只量背得熟不熟；留出来的数据只用来打分；同一个来源，x = 1.2 的例子；参数多不一定过拟合 | 2、22、24、25、26 |
| 小测一：直线 0.426 / 0.275 是欠拟合；3 阶 0.101 / 0.104 | 4、10 |
| 小测二：后半段在过拟合；回到留出来的损失最低的那一步 | 20、21、23、31 |
| 回想题 | 30 |
