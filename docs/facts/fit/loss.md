# 事实底稿：损失（`fit/loss`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。来源都在 2026-12-07 由主笔打开读过，条目后附读到的原句（WebFetch 读页面，引号里是原文）。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/fit/loss.test.tsx`、`src/films/fit/loss/film.test.ts`）。

本课的数据、直线和均方误差和梯度下降一节是同一份（`src/widgets/fit/descent.ts`），所以 [fit.md](../fit.md) 里已经核过的第 3 条、推导 B、第 11 条 (f)(g) 直接引用，不重抄。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 一个点上的误差 = 预测 − 真实值（ŷ − y），本课和引擎都这么算；直线比点高为正，比点低为负 | 定论（约定） | PyTorch `nn.MSELoss` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.MSELoss.html>：逐项损失「ln=(xn−yn)2」，x 是模型输出、y 是目标；引擎 `src/engine/ops.ts` 的 `mse` 区段算 `pred.data[i] - target[i]`。术语的英文只写 Error，不写 residual：残差的通行约定是观测值减拟合值（NIST e-Handbook §4.4.4，$e_i = y_i - f(\vec{x}_i;\hat{\vec\beta})$，核查 #18），和本课的符号相反 | 开 | 片子 `err`、`sign`；正文「误差」；术语 |
| 2 | 损失把预测和真实值的差距变成一个不小于零的数，越小越好、完全对上时是 0；训练就是解「让损失最小」的优化问题 | 定论 | Zhang 等，*Dive into Deep Learning* §2.1.1.3 The Squared Loss，<https://d2l.ai/chapter_linear-regression/linear-regression.html>：「assigns a nonnegative penalty to the gap between prediction」「Training the model means solving the optimization problem」 | 开 | 片子 `one`、`train`；正文、小结；术语「损失」 |
| 3 | 均方误差 = 各个误差平方的平均，$\frac1n\sum(\hat y_i-y_i)^2$ | 定论 | PyTorch `nn.MSELoss` 文档（同上）：「Creates a criterion that measures the mean squared error (squared L2 norm) between each element in the input」，默认 `reduction='mean'`：「The mean operation still operates over all the elements, and divides by N」 | 开 | 片子 `mse`；正文细究的式子；术语 |
| 4 | 平均绝对误差 = 各个误差绝对值的平均，$\frac1n\sum\lvert\hat y_i-y_i\rvert$ | 定论 | PyTorch `nn.L1Loss` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.L1Loss.html>：「Creates a criterion that measures the mean absolute error (MAE) between each element in the input x and target y」，逐项「ln=∣xn−yn∣」，默认 `'mean'` | 开 | 片子 `mae`；正文；术语 |
| 5 | 取绝对值、取平方是去掉正负号的两种常见做法（两者都是主流框架的内置损失） | 定论 | 第 3、4 条的两页文档；d2l §2.1.1.3「For regression, the standard choice is the _squared error_:」 | 开 | 片子 `dropsign` |
| 6 | 误差直接平均是 $w\bar x+b-\bar y$：(a) 高度为 $\bar y$ 的水平线上正好是 0；(b) 所有满足 $b=\bar y-w\bar x$ 的直线都是 0，往下斜的也有；(c) 直线往下挪（b 变小），这个数一直变小，没有最低点 | 定论 | 推导 A | 推导 | 片子 `cancel`、`flat`；正文；实验「直接平均」的地形和目标三 |
| 7 | 平方和绝对值都不小于零；一个误差变成两倍，它的平方变成四倍、绝对值变成两倍；一个大小为 2 的误差的平方，等于四个大小为 1 的误差的平方之和 | 定论 | 推导 B | 推导 | 片子 `never`、`big`、`onebig`、`mae`；小结；小测一 |
| 8 | 平方让大误差比小误差贵得多 | 定论 | d2l §2.1.1.3：「while large misses are penalized much more heavily than small ones」 | 开 | 片子 `big`、`outlier` |
| 9 | 数据不动时，损失是参数 (w, b) 的函数；把每组 (w, b) 的损失画在平面上，等高线连起损失相同的点 | 定论（定义） | 推导 C | 推导 | 片子 `func`、`map`；正文「损失地形」；术语 |
| 10 | 直线配均方误差是一个碗，x 不全相同时只有一个最低点 | 定论 | [fit.md](../fit.md) 第 3 条、推导 B | 推导 | 片子 `terrain`、`best`；正文 |
| 11 | 数据点不全在一条直线上时，最低的均方误差大于 0 | 定论 | [fit.md](../fit.md) 第 11 条 (f) | 推导 | 片子 `notzero`；正文、小结；梯度下降一节的回想题 |
| 12 | 均方误差的最低点可以直接解出：$w^*=\frac{\sum(x_i-\bar x)(y_i-\bar y)}{\sum(x_i-\bar x)^2}$，$b^*=\bar y-w^*\bar x$；在那里误差加起来等于 0 | 定论 | 推导 D | 推导 | 正文细究 |
| 13 | 让误差（偏差）的平方和最小来定参数，叫最小二乘法 | 定论 | NIST/SEMATECH *e-Handbook of Statistical Methods* §4.4.3.1 Least Squares，<https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd431.htm>：「finding numerical values for the parameters that minimize the sum of the squared deviations」 | 开 | 正文细究；术语 |
| 14 | 均方误差是 (w, b) 的二次多项式，处处可导 | 定论 | 推导 D | 推导 | 正文细究 |
| 15 | 数据由一条直线加上相互独立、同方差（方差相同）的正态噪声生成时，让均方误差最小的参数就是最大似然估计，与噪声方差多大无关。限定语「相互独立、方差相同」课文必须带上：噪声相关或大小不一时，最大似然是加权的最小二乘 | 定论 | d2l §2.1.3.2 Maximum Likelihood（同上页）：「minimizing the squared error loss produces the」…「under independent homoscedastic Gaussian noise, regardless of the value of」；推导 E | 开 | 正文细究（2026-12-08 按核查 #2 补上限定语，不再用「误差」指噪声） |
| 16 | 有的教材每项多乘 ½，只为求导时约掉 2，最低点的位置不变 | 定论 | d2l §2.1.1.3：「is purely a cosmetic convenience」「leaving the location of the minimum unchanged」 | 开 | 正文细究 |
| 17 | 这 12 个点按直线 y = 1.5x + 0.5 加标准差 0.35 的正态噪声生成（种子 7，x 在 0 到 3 之间）：每个点单独抽一次噪声（`r.normal(0, noise)`，同一个标准差），x、y 再取两位小数 | 定论 | `src/widgets/fit/descent.ts` 的 `DATA_RECIPE`、`makeData` | 代码 | 正文细究；两个实验的 `Source` |
| 18 | 本课实验里的数：均方误差最低 0.05942，在 (1.473, 0.556)；起点 A (−1, 3.5) 是 5.023；离谷底那条直线最近的点差 0.027；只在穿过两个点的直线里挑，均方误差最低 0.0621；平均绝对误差最低 0.1871，在 (1.500, 0.565)；高度 2.78 的水平线均方误差 1.6；目标二的线 0.0644 | 定论 | `loss.ts`：`MIN_SQUARE`、`BEST`、`NEAREST`、`THROUGH_TWO`、`MIN_ABS`、`BEST_ABS`、`FLAT`、`LOSS_GOALS`；`LossNumbers.tsx` 渲染进正文 | 代码 | 正文、预测题一、实验 |
| 19 | 平均绝对误差的地形由一块块平面拼成（凸、分段线性），等高线是折线；最低的地方里总有一处是两个误差同时为 0，也就是穿过某两个数据点的直线 | 定论 | 推导 F | 推导 | 正文细究；预测题一的解释（「换成平均绝对误差，一定能找到一条穿过两个点的最好的直线」）；实验的 `LabNote` 和 `Source` |
| 20 | 均方误差最好的直线的 $w^*$、$b^*$ 是各个 $y_i$ 的线性函数：一个点的 y 挪 d，$w^*$、$b^*$ 按固定比例挪，没有上限 | 定论 | 推导 G | 推导 | 正文、细究、小测二的提示 |
| 21 | 平均绝对误差：一个点落到最好的那条直线下面以后，再往下挪多远，最好的直线都不变 | 定论 | 推导 H | 推导 | 预测题二、细究、正文；术语「平均绝对误差」 |
| 22 | 本课实验二：最右边的点往下挪 5，均方误差最好的直线斜率从 1.473 降到 0.651；平均绝对误差最好的直线先跟着转，点挪过 0.44（0.4441，滑条一格 0.1，所以滑条上从 0.5 起）后斜率停在 1.302（从 1.500 降下来），之后不变。挪 0 时两条线的斜率 1.473 和 1.500，只是这一组数据上的结果 | 定论 | `loss.ts`：`outlierFits`、`ABS_SETTLES`、`ABS_FINAL`、`SQUARE_FINAL`、`DROPS`；测试逐个滑条值检查，并断言 `DROPS` 里第一个不小于 `ABS_SETTLES` 的值是 0.5 | 代码 | 预测题二、实验、小测二、正文 |
| 23 | 越靠近谷底，均方误差的碗越平缓（梯度趋于 0）；平均绝对误差的地形由平面拼成，每一块上倾斜的方向和大小都不变（梯度分段为常数），一直到谷底都不变缓；走到折线上，倾斜会突然变（不可导），谷底是尖角 | 定论 | [fit.md](../fit.md) 第 11 条 (g)（均方误差）；推导 F（平均绝对误差）；d2l §2.1.3.3：「Because \|ŷ − y\| has a sharp corner at zero where its derivative jumps between −1 and +1,」 | 推导 | 正文细究、实验的 `LabNote` |
| 24 | Huber 损失：误差小时按平方，误差大时按绝对值（线性）涨，对离群点没有均方误差敏感；平方的那一段让它在误差为 0 附近是光滑的；因为绝对值在 0 处有尖角，实际中常用它做折中 | 定论 | PyTorch `nn.HuberLoss` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.HuberLoss.html>：「Creates a criterion that uses a squared term if the absolute element-wise error falls below delta」「the delta-scaled L1 region makes the loss less sensitive to outliers than MSELoss」「while the L2 region provides smoothness over L1Loss near 0.」（2026-12-08 修订时打开）；d2l §2.1.3.3：「Because \|ŷ − y\| has a sharp corner at zero where its derivative jumps between −1 and +1,」「practitioners often use the Huber loss, which splices a quadratic bowl for small residuals」 | 开 | 正文细究 |
| 25 | 最小二乘对离群点很敏感，一两个离群点就能把结果带偏 | 定论 | NIST e-Handbook §4.1.4.1 Linear Least Squares Regression，<https://www.itl.nist.gov/div898/handbook/pmd/section1/pmd141.htm>：「it is very sensitive to the presence of unusual data points in the data used to fit a model.」「One or two outliers can sometimes seriously skew the results of a least squares analysis.」；d2l §2.1.3.3：「a mean follows one enormous value, and a median ignores it.」 | 开 | 片子 `outlier`、`pull`；正文「代价和失效方式」（「就可能……拉走」）；术语「离群点」（「可能被它明显拉走」）；小测二 |
| 26 | 离群点：离同一批数据里别的值特别远的观测；离群点常常是坏数据。「记错了的数据」是课文举的例子，不是 NIST 的话：NIST 只说「often bad data points」；「记错」对应 d2l 说的 corrupted label / corrupted measurements | 定论 | 定义和「坏数据」：NIST e-Handbook §7.1.6 What are outliers in the data?，<https://www.itl.nist.gov/div898/handbook/prc/section1/prc16.htm>：「An _outlier_ is an observation that lies an abnormal distance from other values in a random sample from a population.」「Of course, outliers are often bad data points.」。例子：d2l §2.1.1.3：「so a single corrupted label can dominate the fit.」；§2.1.3.3：「If occasional corrupted measurements produce wild outliers,」（2026-12-08 修订时打开） | 开 | 片子 `outlier`；正文；术语 |
| 27 | 选哪种损失，就定了模型去预测 y 的哪个统计量（平方对应均值，绝对值对应中位数）；换了损失，最好的参数可能跟着变 | 定论 | d2l §2.1.3.3：「Choosing a loss therefore means choosing which statistic of y the model predicts, whatever the noise turns out to be.」；本课数据上两条最好的直线不同（第 18 条） | 开 | 片子 `choose`；小测二的解释；小结 |
| 28 | y 换单位（乘 c），每个误差乘 c，均方误差乘 $c^2$（米换厘米，乘 10000） | 定论 | 推导 B | 推导 | 正文「代价和失效方式」 |
| 29 | 训练数据上的损失低，不等于在新数据上准：把训练误差压到 0，可能让新数据上的预测更差 | 定论 | d2l §2.6.2 Underfitting and Overfitting，<https://d2l.ai/chapter_linear-regression/generalization.html>：「driving training error to zero can make predictions on new data _worse_」 | 开 | 正文「代价和失效方式」 |
| 30 | 片子里的离群点（第 6 个点抬高 3）：对原来那条最好的直线，它的误差平方是另外 11 个点之和的 13.46 倍（「十三倍多」），绝对值是 1.33 倍（「一点三倍」）；按均方误差重新找谷底，直线整条往上（b 从 0.556 到 0.832） | 定论 | `loss.ts` 的 `filmOutlier`；`film.test.ts` | 代码 | 片子 `huge`、`pull`、`absless` |
| 31 | 片子里的其他数：第 1–3 章那条直线 (0.9, 1.2) 的误差直接平均 −0.221、均方误差 0.3414；第 4 章拧过的四个位置的均方误差 5.023、0.8775、0.7869、0.3414；加粗的等高线 1.059；谷底 0.059（0.05942 取三位） | 定论 | `Film.tsx` 的 `FILM_NUMBERS`，由 `loss.ts`、`descent.ts` 的函数算 | 代码 | 片子画面 |
| 32 | 小测一的算术：12 个 0.3 的误差，均方误差 0.09、平均绝对误差 0.3；11 个 0 加 1 个 2，均方误差 4/12 ≈ 0.333、平均绝对误差 2/12 ≈ 0.167 | 定论 | 推导 B；`loss.test.tsx` 最后一条 | 推导 | 小测一 |
| 33 | 回想题：学习改的是参数（旋钮的值）；数据和函数的式子（形式）不变 | 定论 | 第 2 条（训练是对参数求最优）；OUTLINE `fit/model`「「学习」到底在改什么」 | 开 | 回想题（按大纲出，`fit/model` 合并后要对一遍） |
| 34 | 本课实验二，点挪过 0.44 以前：平均绝对误差最好的直线一直穿过被挪的点和从左数第 3 个点（x = 0.67），绕第 3 个点转，点每挪 1 斜率降 1/(2.91 − 0.67) = 0.446；均方误差的线每挪 1 斜率降 (x₁₂ − x̄)/Σ(x − x̄)² = 0.164（推导 G）。所以挪得不远时平均绝对误差的线转得更快（挪 0.1：−0.045 对 −0.016；挪 0.4：−0.179 对 −0.066）。转着的线在挪 0.44 时碰到第 8 个点，之后停在穿过第 3、第 8 个点的线上 | 定论 | `loss.ts`：`ABS_PIVOT`、`ABS_RATE`、`SQUARE_RATE`、`ABS_MEETS`；推导 I；`loss.test.tsx`「before it stops…」逐个滑条值检查 | 代码 | 正文、预测题二的解释、细究「为什么一个跟着走、一个停住」、`OutlierLab` 的 `LabNote`、小结 |
| 35 | 梯度下降每一步按损失在当前位置的梯度走：梯度给出往哪边斜（上升最快的方向）、斜多少 | 定论 | [fit.md](../fit.md) 第 1、2 条 | 开 | 正文细究（「下一节的梯度下降，每一步就是看地形在脚下往哪边斜、斜多少来走的」） |

### 推导 A：误差直接平均

$\frac1n\sum_i (wx_i+b-y_i) = w\bar x + b - \bar y$，对 (w, b) 是一次函数（一个斜面）。
- (a) $w=0,\ b=\bar y$：值为 0。
- (b) 值为 0 的点组成直线 $b=\bar y-w\bar x$；取 $w\lt 0$ 也在上面，所以有往下斜的直线得 0。等高线 $w\bar x+b-\bar y=c$ 是一族平行直线，地图上斜率 $-\bar x$。
- (c) 对 b 的偏导恒为 1，b 越小值越小，没有下界，所以没有最低点；往 w 变小的方向也在变小（$\bar x\gt 0$）。实验里「越往左下越负」即此。

### 推导 B：平方和绝对值

$e^2\ge 0$，$\lvert e\rvert\ge 0$；$(2e)^2=4e^2$，$\lvert 2e\rvert = 2\lvert e\rvert$；$2^2=4=4\times 1^2$。y 乘 c 时，同一组参数对应的预测也乘 c 才对得上（最好的 w、b 都乘 c），误差 $c\,e$，平方 $c^2e^2$，最低的均方误差乘 $c^2$。小测一：$0.3^2=0.09$；$2^2/12=0.333$；$2/12=0.167$。

### 推导 C：损失地形

数据 $(x_i, y_i)$ 固定，$L(w,b)=\frac1n\sum(wx_i+b-y_i)^2$ 只随 (w, b) 变，是一个两元函数；在 (w, b) 平面上把 $L=c$ 的点连起来就是等高线（定义）。实验和片子用同一组等高线级别（`plots.tsx` 的 `LEVELS`，最低点之上 0.05 到 64），横纵轴同一比例。

### 推导 D：最低点的公式

$\partial L/\partial b=\frac2n\sum(wx_i+b-y_i)=0 \Rightarrow b=\bar y-w\bar x$，也就是谷底那条线的误差加起来等于 0。代入 $\partial L/\partial w=\frac2n\sum(wx_i+b-y_i)x_i=0$：$\sum(w(x_i-\bar x)-(y_i-\bar y))x_i=0$，因 $\sum(x_i-\bar x)\bar x=0$，得 $w\sum(x_i-\bar x)^2=\sum(x_i-\bar x)(y_i-\bar y)$。$L$ 是 (w, b) 的二次多项式，处处可导；它是凸的（fit.md 推导 B），所以导数为 0 的点就是最低点。`loss.test.tsx` 检查公式解和梯度下降一节的 `BEST` 一致，且细网格上没有更低的点。

### 推导 E：正态噪声和最大似然

设 $y_i=wx_i+b+\varepsilon_i$，$\varepsilon_i$ 独立、都服从 $N(0,\sigma^2)$。数据出现的概率密度 $\prod_i \frac{1}{\sqrt{2\pi}\sigma}\exp\!\big(-\frac{(y_i-wx_i-b)^2}{2\sigma^2}\big)$，取负对数得 $\frac n2\ln(2\pi\sigma^2)+\frac{1}{2\sigma^2}\sum(y_i-wx_i-b)^2$。第一项与 (w, b) 无关，第二项是均方误差乘一个正数，所以让密度最大的 (w, b) 就是均方误差最小的，与 $\sigma$ 无关。这和 d2l §2.1.3.2 的说法一致。

### 推导 F：平均绝对误差的形状和最低点

每一项 $\lvert wx_i+b-y_i\rvert$ 在直线 $wx_i+b=y_i$（(w, b) 平面上的一条线）两侧各是一个平面，所以和是由一块块平面拼成的凸函数（凸函数之和），等高线是折线。它的梯度在每一块里是常数 $\frac1n\sum_i \mathrm{sign}(e_i)\,(x_i, 1)$，不像均方误差那样越近谷底越小；在折线上不可导，谷底是尖角。

最低点：x 不全相同时，往任何方向走远，函数都趋于无穷，所以最低点存在，而且最低的那一片（一个点、一段或一块多边形）的顶点都是两条折线的交点，即两个误差同时为 0 的 (w, b)：一条穿过两个数据点的直线（这一片若有一条边或一块面，在上面走函数不变；沿着它走到端点，端点是两条折线相交处）。所以在所有「穿过两个点」的直线（12 个点 66 条，x 两两不同）里挑平均绝对误差最小的，就得到一个最低点。`loss.test.tsx` 用 280 × 280 的网格检查没有更低的点，并检查滑条上每个挪动距离下，打平的两点直线都是同一条（最低点唯一）。

### 推导 G：均方误差最好的直线跟着点走

由推导 D，$w^*=\sum_i \frac{x_i-\bar x}{S_{xx}}\,y_i$（因 $\sum(x_i-\bar x)\bar y=0$），$S_{xx}=\sum(x_i-\bar x)^2$；$b^*=\bar y-w^*\bar x$。两者都是 $y_i$ 的线性组合，系数只由 x 决定。第 k 个点的 y 减 d，$w^*$ 变化 $-d\,(x_k-\bar x)/S_{xx}$，与 d 成正比，没有上限。最右边的点 $x_k-\bar x\gt 0$，所以斜率随 d 一直变小。测试逐个滑条值检查斜率是 d 的一次函数。

### 推导 H：平均绝对误差最好的直线停住

设挪了 d 时最好的直线是 $\ell$，点 k 在它下面：$\hat y_k(\ell)\gt y_k-d$。再往下挪 $\delta\gt0$：对 $\ell$，第 k 项正好多出 $\delta$；对任何直线 $m$，$\lvert \hat y_k(m)-(y_k-d-\delta)\rvert\le \lvert\hat y_k(m)-(y_k-d)\rvert+\delta$（三角不等式），别的项不变。所以 $\ell$ 的总和多 $\delta/n$，任何别的直线最多多 $\delta/n$，$\ell$ 仍然最好。实验里点挪到 $d^*$ = 0.44（点落到最终那条线 (1.302, 0.698) 下面的距离，`ABS_SETTLES`）以前，最好的直线穿过第 3 个点和这个点本身、跟着转；之后停在 (1.302, 0.698)。

### 推导 I：停住以前，平均绝对误差的线转得更快

挪 0 时最好的直线穿过第 3 个点和第 12 个点（被挪的点，`BEST_ABS.through` = [2, 11]）。挪 d 以后，穿过这两个点的直线斜率是 $(y_{12}-d-y_3)/(x_{12}-x_3)$，对 d 的变化率是 $-1/(x_{12}-x_3) = -1/2.24 = -0.446$。测试逐个滑条值（0.1–0.4）检查：最好的直线一直是穿过这两个点的那条，斜率是 d 的一次函数，降得比均方误差的线（$-(x_{12}-\bar x)/S_{xx} = -0.164$，推导 G）快。被挪的点挪到 $d^*$ = 0.4441 时，它正好落在穿过第 3、第 8 个点的直线 (1.302, 0.698) 上，转着的线和这条线重合；再往下挪，点在这条线下面，由推导 H，线不再动。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 误差 = 预测 − 真实值，直线比点高为正 | 1 |
| 损失：合成的一个数，越小越好；训练是找让它尽量小的旋钮位置 | 2 |
| 误差直接平均会正负抵消；平均高度的横线得 0；地形没有谷底；往下斜也能得 0 | 6 |
| 两种常见的做法：绝对值、平方 | 5 |
| 均方误差、平均绝对误差的定义 | 3、4 |
| 平方不小于零、两倍变四倍、一个 2 抵得上四个 1；绝对值两倍只两倍 | 7、8 |
| 正方形的面积是误差的平方，均方误差是面积的平均 | 3、7 |
| 损失地形、等高线、谷底 | 9、10 |
| 谷底的均方误差 0.059 不是零，最好的直线也有误差 | 11、18、31 |
| 最小二乘、公式解、谷底误差加起来为 0、处处可导、正态噪声与最大似然、½ | 12–16 |
| 数据是怎么生成的 | 17 |
| 预测题一：一个点也没穿过，最近 0.027；两点直线最好 0.0621；换成平均绝对误差，一定有一条穿过两个点的最好的直线 | 18、19 |
| 平均绝对误差的地形是折的、谷底尖、到谷底都不变缓；66 条两点直线里挑；梯度下降看脚下往哪斜、斜多少 | 19、23、35 |
| 离群点（记错的数据是举例）、平方让大的误差在损失里占大头、一个点的平方是另外 11 个之和的 13 倍多、绝对值 1.3 倍、直线被往上拉 | 8、25、26、30 |
| 预测题二、实验二：均方误差的线一直跟着走；平均绝对误差的线挪得不远时转得更快，挪过 0.44（滑条上从 0.5 起）以后停住 | 20、21、22、34 |
| Huber 损失：谷底附近光滑、对离群点不那么敏感，因尖角而常用 | 24 |
| 选损失就是定什么样的错更要紧；换了损失最好的直线可能变 | 27、18 |
| 单位换算，均方误差乘 10000 | 28 |
| 损失只量这一批数据 | 29 |
| 小测一的算术 | 32 |
| 回想题 | 33 |

## 和梯度下降一节的衔接

[fit.md](../fit.md)「衔接提醒」要求本课画出 (w, b) 平面上的损失等高线、让读者手动找最低点：实验一「拧两个旋钮，找谷底」两样都做了（等高线和梯度下降一节的同一张图、同一组级别，目标二是拧到最低点之上 0.005 以内），叫法也一致（均方误差、谷底、等高线、损失地形、旋钮 w 和 b、起点 A）。梯度下降一节的回想题「地形的最低点代表什么」和片子开头「你拧着两个旋钮，看着地形图，找到了损失最低的谷底」都对得上。
