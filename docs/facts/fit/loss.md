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
| 6 | 误差直接平均是 $w\bar x+b-\bar y$：(a) 高度为 $\bar y$ 的水平线上正好是 0；(b) 所有满足 $b=\bar y-w\bar x$ 的直线都是 0，往下斜的也有；(c) 直线往下挪（b 变小），这个数一直变小，没有最低点 | 定论 | 推导 A | 推导 | 片子 `cancel`、`flat`；正文小结；实验一「直接平均」裁判和虚线丙 |
| 7 | 平方和绝对值都不小于零；一个误差变成两倍，它的平方变成四倍、绝对值变成两倍；一个大小为 2 的误差的平方，等于四个大小为 1 的误差的平方之和 | 定论 | 推导 B | 推导 | 片子 `never`、`big`、`onebig`、`mae`；小结；押注题 |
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
| 18 | 本课的数：均方误差最低 0.05942，在 (1.473, 0.556)；起点 A (−1, 3.5) 是 5.023；平均绝对误差最低 0.1871；高度 2.78 的水平线均方误差 1.6 | 定论 | `loss.ts`：`MIN_SQUARE`、`BEST_ABS`、`FLAT`；`LossNumbers.tsx` 渲染进正文 | 代码 | 正文、细究、小测二、实验二第一局 |
| 19 | 平均绝对误差的地形由一块块平面拼成（凸、分段线性），等高线是折线；最低的地方里总有一处是两个误差同时为 0，也就是穿过某两个数据点的直线 | 定论 | 推导 F | 推导 | 细究「为什么平方会改判」（地形由平面拼成） |
| 20 | 均方误差最好的直线的 $w^*$、$b^*$ 是各个 $y_i$ 的线性函数：一个点的 y 挪 d，$w^*$、$b^*$ 按固定比例挪，没有上限 | 定论 | 推导 G | 推导 | 细究「均方误差的式子」 |
| 21 | 平均绝对误差：一个点落到最好的那条直线下面以后，再往下挪多远，最好的直线都不变 | 定论 | 推导 H | 推导 | `glossary` 里不再写；细究里只用「y 上挪远不改差距」（第 34 条） |
| 22 | 实验一每一局的数（两条线、两种损失、正方形面积、远点挪动后的判决）都由这一局的点现算。种子 1–600：两条线在图内最大间距不小于 0.3，均方误差之比 1.12–1.8；有远点的局里均方误差判贴线和判让步线各占四到六成；「贴着点多」「总距离小」「最大错小」三种办法命中均方误差判决都不超过七成 | 定论 | `loss-rounds.ts`；`loss.test.tsx`「rounds of 两条线，谁错得少」 | 代码 | 实验一 |
| 23 | 越靠近谷底，均方误差的碗越平缓（梯度趋于 0）；平均绝对误差的地形由平面拼成，每一块上倾斜的方向和大小都不变（梯度分段为常数），一直到谷底都不变缓；走到折线上，倾斜会突然变（不可导），谷底是尖角 | 定论 | [fit.md](../fit.md) 第 11 条 (g)（均方误差）；推导 F（平均绝对误差）；d2l §2.1.3.3：「Because \|ŷ − y\| has a sharp corner at zero where its derivative jumps between −1 and +1,」 | 推导 | 细究「为什么平方会改判」 |
| 24 | Huber 损失：误差小时按平方，误差大时按绝对值（线性）涨，对离群点没有均方误差敏感；平方的那一段让它在误差为 0 附近是光滑的；因为绝对值在 0 处有尖角，实际中常用它做折中 | 定论 | PyTorch `nn.HuberLoss` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.HuberLoss.html>：「Creates a criterion that uses a squared term if the absolute element-wise error falls below delta」「the delta-scaled L1 region makes the loss less sensitive to outliers than MSELoss」「while the L2 region provides smoothness over L1Loss near 0.」（2026-12-08 修订时打开）；d2l §2.1.3.3：「Because \|ŷ − y\| has a sharp corner at zero where its derivative jumps between −1 and +1,」「practitioners often use the Huber loss, which splices a quadratic bowl for small residuals」 | 开 | 正文细究 |
| 25 | 最小二乘对离群点很敏感，一两个离群点就能把结果带偏 | 定论 | NIST e-Handbook §4.1.4.1 Linear Least Squares Regression，<https://www.itl.nist.gov/div898/handbook/pmd/section1/pmd141.htm>：「it is very sensitive to the presence of unusual data points in the data used to fit a model.」「One or two outliers can sometimes seriously skew the results of a least squares analysis.」；d2l §2.1.3.3：「a mean follows one enormous value, and a median ignores it.」 | 开 | 片子 `outlier`、`pull`；正文「代价和失效方式」（「就可能……拉走」）；术语「离群点」 |
| 26 | 离群点：离同一批数据里别的值特别远的观测；离群点常常是坏数据。「记错了的数据」是课文举的例子，不是 NIST 的话：NIST 只说「often bad data points」；「记错」对应 d2l 说的 corrupted label / corrupted measurements | 定论 | 定义和「坏数据」：NIST e-Handbook §7.1.6 What are outliers in the data?，<https://www.itl.nist.gov/div898/handbook/prc/section1/prc16.htm>：「An _outlier_ is an observation that lies an abnormal distance from other values in a random sample from a population.」「Of course, outliers are often bad data points.」。例子：d2l §2.1.1.3：「so a single corrupted label can dominate the fit.」；§2.1.3.3：「If occasional corrupted measurements produce wild outliers,」（2026-12-08 修订时打开） | 开 | 片子 `outlier`；正文；术语 |
| 27 | 选哪种损失，就定了模型去预测 y 的哪个统计量（平方对应均值，绝对值对应中位数）；换了损失，最好的参数可能跟着变 | 定论 | d2l §2.1.3.3：「Choosing a loss therefore means choosing which statistic of y the model predicts, whatever the noise turns out to be.」；本课数据上两条最好的直线不同（第 18 条） | 开 | 片子 `choose`；小测一的解释；小结 |
| 28 | y 换单位（乘 c），每个误差乘 c，均方误差乘 $c^2$（米换厘米，乘 10000） | 定论 | 推导 B | 推导 | 正文「代价和失效方式」 |
| 29 | 训练数据上的损失低，不等于在新数据上准：把训练误差压到 0，可能让新数据上的预测更差 | 定论 | d2l §2.6.2 Underfitting and Overfitting，<https://d2l.ai/chapter_linear-regression/generalization.html>：「driving training error to zero can make predictions on new data _worse_」 | 开 | 正文「代价和失效方式」 |
| 30 | 片子里的离群点（第 6 个点抬高 3）：对原来那条最好的直线，它的误差平方是另外 11 个点之和的 13.46 倍（「十三倍多」），绝对值是 1.33 倍（「一点三倍」）；按均方误差重新找谷底，直线整条往上（b 从 0.556 到 0.832） | 定论 | `loss.ts` 的 `filmOutlier`；`film.test.ts` | 代码 | 片子 `huge`、`pull`、`absless` |
| 31 | 片子里的其他数：第 1–3 章那条直线 (0.9, 1.2) 的误差直接平均 −0.221、均方误差 0.3414；第 4 章拧过的四个位置的均方误差 5.023、0.8775、0.7869、0.3414；加粗的等高线 1.059；谷底 0.059（0.05942 取三位） | 定论 | `Film.tsx` 的 `FILM_NUMBERS`，由 `loss.ts`、`descent.ts` 的函数算 | 代码 | 片子画面 |
| 32 | 押注题的算术：11 个 0 加 1 个 2，均方误差 4/12 ≈ 0.333、平均绝对误差 2/12 ≈ 0.167；12 个 0.5，均方误差 0.25、平均绝对误差 0.5；2² = 16 × 0.5² | 定论 | 推导 B；`loss.test.tsx` 最后一条 | 推导 | 押注题 |
| 33 | 回想题：学习改的是参数（旋钮的值）；数据和函数的式子（形式）不变 | 定论 | 第 2 条（训练是对参数求最优）；OUTLINE `fit/model`「「学习」到底在改什么」 | 开 | 回想题（按大纲出，`fit/model` 合并后要对一遍） |
| 34 | 一个点往外挪 d（挪之前和挪之后都在两条线的同一侧）：两条线对它的绝对误差各多 d，平均绝对误差之差不变；平方各多 2\|e\|d + d²，原来离得远的那条涨得快。均方误差在挪动中可能改判（不是一定） | 定论 | 推导 I；`loss.test.tsx` 对 120 个种子、滑条每一格检查 | 推导 | 实验一「挪远点」的说明、细究「为什么平方会改判」、小测一、小结 |
| 35 | 梯度下降每一步按损失在当前位置的梯度走：梯度给出往哪边斜（上升最快的方向）、斜多少 | 定论 | [fit.md](../fit.md) 第 1、2 条 | 开 | 实验二后的点破（「直接算出该往哪边拧」） |
| 36 | 一个点的 x 离别的点特别远时，平均绝对误差最好的直线也可能被它带偏（杠杆点） | 定论 | 推导 J | 推导 | 细究「为什么平方会改判」 |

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

### 推导 I：点往外挪，绝对值的差距不变

两条线对被挪的点的误差是 $e_1$、$e_2$，挪之前同号（点在两条线同一侧）。点再往外挪 $d$，两个误差的大小各加 $d$：$\lvert e\rvert+d$。平均绝对误差各多 $d/n$，差不变。平方各多 $2\lvert e\rvert d+d^2$，两者之差是 $2d(\lvert e_1\rvert-\lvert e_2\rvert)$，原来离得远的那条涨得快。点落到两条线之间或换了侧，这个结论不成立，页面那句话只在同侧时出现。

### 推导 J：x 上的离群点

平均绝对误差对 b、w 的一个次梯度是 $\frac1n\sum \mathrm{sign}(e_i)$ 和 $\frac1n\sum \mathrm{sign}(e_i)x_i$。第二式里每个点的权是它的 $x_i$：一个点的 $x$ 离得特别远，它这一项在斜率上的权可以压过其余所有点之和，最好的直线就得穿过它，跟着它走。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 误差 = 预测 − 真实值，直线比点高为正 | 1 |
| 损失：合成的一个数，越小越好；训练是找让它尽量小的旋钮位置 | 2 |
| 误差直接平均会正负抵消；明显不对的线也能得 0（实验一的丙） | 6 |
| 两种常见的做法：绝对值、平方 | 5 |
| 均方误差、平均绝对误差的定义 | 3、4 |
| 平方不小于零、两倍变四倍、一个 2 抵得上四个 1；绝对值两倍只两倍 | 7、8 |
| 正方形的面积是误差的平方，均方误差是面积的平均 | 3、7 |
| 损失地形、等高线、谷底 | 9、10 |
| 谷底的均方误差 0.059 不是零，最好的直线也有误差 | 11、18、31 |
| 最小二乘、公式解、谷底误差加起来为 0、处处可导、正态噪声与最大似然、½ | 12–16 |
| 数据是怎么生成的 | 17 |
| 实验一每一局的判决和面积；远点挪动后的判决 | 22、34 |
| 押注题的算术 | 32 |
| 平均绝对误差的地形由平面拼成、尖角；Huber | 19、23、24 |
| 离群点（记错的数据是举例）、平方让大的误差在损失里占大头、一个点的平方是另外 11 个之和的 13 倍多、绝对值 1.3 倍、直线被往上拉 | 8、25、26、30 |
| y 上挪远时绝对值的差距不变；x 上的离群点仍可能带偏绝对值 | 34、36 |
| 换裁判赢家可能换；选损失就是定什么样的错更要紧 | 27、34 |
| 实验二：只有一个数也能摸着往下走；下一节算出往哪边拧 | 10、35 |
| 单位换算，均方误差乘 10000 | 28 |
| 损失只量这一批数据 | 29 |
| 回想题 | 33 |

## 和梯度下降一节的衔接

[fit.md](../fit.md)「衔接提醒」要求本课画出 (w, b) 平面上的损失等高线、让读者手动找最低点：实验二「蒙着眼，把损失拧低」两样都做了（先蒙眼拧两个旋钮，揭晓时画等高线和走过的路；第一局和梯度下降一节是同一组点、同一个起点 A、同一组级别），叫法一致（均方误差、谷底、等高线、损失地形、旋钮 w 和 b）。梯度下降一节的回想题「地形的最低点代表什么」对得上。
