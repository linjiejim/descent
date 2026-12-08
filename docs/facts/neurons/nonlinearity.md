# 事实底稿：为什么要非线性（`neurons/nonlinearity`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 6 章「Deep Feedforward Networks」的网页版，<https://www.deeplearningbook.org/contents/mlp.html>。网页是排版后的 PDF 转成的 HTML，引文里的连字（ﬁ、ﬀ）和断字已按原文还原。
- **CS231n**：Stanford CS231n 课程笔记「Neural Networks Part 1: Setting up the Architecture」，<https://cs231n.github.io/neural-networks-1/>。
- **PyTorch**：PyTorch 2.15 文档：`torch.nn.Linear` <https://docs.pytorch.org/docs/2.15/generated/torch.nn.Linear.html>、`torch.nn.ReLU` <https://docs.pytorch.org/docs/2.15/generated/torch.nn.ReLU.html>、`torch.nn.Tanh` <https://docs.pytorch.org/docs/2.15/generated/torch.nn.Tanh.html>、`torch.nn.Sigmoid` <https://docs.pytorch.org/docs/2.15/generated/torch.nn.Sigmoid.html>（stable 版本的地址现在跳转到 2.15）。
- **引擎**：本课程的 `src/engine/`（`data.ts` 的 `circles`、`nn.ts` 的 `Linear`、`ops.ts` 的 `relu`/`tanh`/`crossEntropy`、`optim.ts` 的 `AdamW`）。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 一个神经元：输入和自己的权重做点积（每个输入乘一个权重再相加，即加权求和），加上偏置，再过一个非线性函数，这个函数叫激活函数 | 定论 | CS231n「Modeling one neuron」：「each neuron performs a dot product with the input and its weights, adds the bias and applies the non-linearity (or activation function)」；DLB 6.1：「an affine transformation controlled by learned parameters, followed by a fixed nonlinear function called an activation function」 | 开 | `<Recall>`；旁白 `hook`（「这道门，叫激活函数」）；第 1 章画面 |
| 2 | 神经元按层组织：同一层的神经元并排，一层的输出作为下一层的输入，层层相接成网络（前馈网络里没有环） | 定论 | CS231n「Layer-wise organization」：「the outputs of some neurons can become inputs to other neurons. Cycles are not allowed」「Neural Network models are often organized into distinct layers of neurons」「the most common layer type is the fully-connected layer in which neurons between two adjacent layers are fully pairwise connected」 | 开 | 旁白 `layer`；第 1 章画面 |
| 3 | 一层神经元一起算，就是一个矩阵乘输入再加一串数（偏置）：矩阵的每一行是一个神经元的权重 | 定论 | CS231n「Example feed-forward computation」：「All connection strengths for a layer can be stored in a single matrix」「every single neuron has its weights in a row of W1, so the matrix vector multiplication np.dot(W1,x) evaluates the activations of all neurons in that layer」，偏置 b1 是「the biases for all units」 | 开 | 旁白 `matrix`；课文「线性层就是乘一个矩阵，再加一串数」 |
| 4 | 「乘一个矩阵再加一串数」的层在 PyTorch 里叫 `nn.Linear`，文档写它是「affine linear transformation」，算的是 $y = xA^{\top} + b$。严格的数学叫法是仿射变换（affine）；神经网络里习惯叫线性层 | 定论 | PyTorch `nn.Linear`：「Applies an affine linear transformation to the incoming data: y = xA^T + b」；DLB 6.1 把同一件事叫「an affine transformation」，同时说「W provides the weights of a linear transformation and c the biases」 | 开 | 课文「线性层」的定义；`<Deeper>`「合成一层的式子」第 2 段；术语 `线性层`、`仿射变换` |
| 5 | 两层线性层连着算等于一层：$W_2(W_1x+b_1)+b_2=(W_2W_1)x+(W_2b_1+b_2)$；推广到任意多层，合成的矩阵是 $W_L\cdots W_2W_1$（后算的在左边） | 定论 | 推导 A。DLB 6.1（XOR 一节）：「if f(1) were linear, then the feedforward network as a whole would remain a linear function of its input. Ignoring the intercept terms for the moment, suppose f(1)(x) = W⊤x and f(2)(h) = h⊤w. Then f(x) = x⊤Ww. We could represent this function as f(x) = x⊤w′ where w′ = Ww.」；CS231n：「if we left it out, the two matrices could be collapsed to a single matrix, and therefore the predicted class scores would again be a linear function of the input」 | 开、推导 | 旁白 `merge2`、`stack`、`deep`；课文、`<Deeper>`、小测 1；实验一 |
| 6 | 片子的例子：先乘 2 加 1、再乘 3 减 4，等于乘 6 减 1：$3(2x+1)-4=6x-1$ | 定论 | 推导 A 的一维特例；`TOY_MERGED`（N1） | 推导 | 旁白 `one`、`merge1`；第 2 章画面；`<Deeper>` |
| 7 | 一个数进、一个数出时，每一层「乘几加几」画出来是一条直线，连起来还是一条直线 | 定论 | 推导 A（一维时 $y = ax + c$ 的图像是直线） | 推导 | 旁白 `graph` |
| 8 | 不管怎么加宽，没有门的网络能算的仍是同一类函数：合成的都是一个「输出个数 × 输入个数」的矩阵加一串数，所以最多和一层线性层一样（上限不变；中间有窄处时，加宽窄处可以让能算的变多，但不会超过这个上限） | 定论 | 推导 B | 推导 | 旁白 `wide`；`<Deeper>`；小测 1、小测 2 的 hints；「容易想错的地方」第 2 条 |
| 9 | 中间某一层比输入、输出都窄时，合成的矩阵更受限（秩不超过最窄那层的宽度）。例：2→1→2，乘出来的 2×2 矩阵两列在同一条直线上，平面落到一条线上（秩为 0 时缩成一点） | 定论 | 推导 B | 推导 | `<Deeper>`；小测 1 的「最多」和 hints；「容易想错的地方」第 2 条 |
| 10 | 输入是二维（两个坐标）、两类的分数直接是这两个坐标的加权和再加一个数、且两类权重之差不全为 0 时，两类分数相等的地方在平面上是一条直线；这是类别真的切换的位置（权重之差为 0 时没有切换：两个偏置不同则整个平面判成同一类，也相同则处处平分）。先把输入变成别的特征（比如半径平方）再打分，就不是这个情形 | 定论 | 推导 C | 推导 | 旁白 `why`、`deep`；第 3 章画面；课文、小测 2、小结 |
| 11 | softmax 不改变分数的大小顺序：分数大的类概率也大，所以判成哪一类、边界在哪，加不加 softmax 都一样。softmax 本身不是线性函数 | 定论 | 推导 D | 推导 | `<Predict>`；「容易想错的地方」第 1 条；小结 |
| 12 | 实验二的圆环：课程引擎的 `circles(200, 0.05, rng(3))`，标签 1 是中间的圆盘（半径 0 到 0.5），标签 0 是外面的环（0.8 到 1.1），各 100 个点，再加标准差 0.05 的噪声 | 定论 | 引擎 `src/engine/data.ts`：「A disc (label 1) inside a ring (label 0)」，`label === 1 ? random.uniform(0, 0.5) : random.uniform(0.8, 1.1)`，`label = i % 2`；测试断言 100 / 100 | 开 | 课文、旁白 `ring`、实验二、第 3、5 章画面 |
| 13 | 没有一条直线能把这份圆环的两类完全分开 | 定论 | 推导 E；`nonlinearity.test.tsx` 逐个检查每个内圈的点都在外环点的凸包里 | 推导 | 旁白 `ring`（「直线不管放在哪，都没法把两类完全分开」）；第 3 章画面 |
| 14 | ReLU 的定义：$\max(0, z)$，负数变成 0，正数原样不变；它对一层里的每个数分别作用 | 定论 | PyTorch `nn.ReLU`：「Applies the rectified linear unit function element-wise. ReLU(x) = (x)+ = max(0, x)」；DLB 6.1：「the rectified linear unit, or ReLU …, defined by the activation function g(z) = max{0, z}」；CS231n：「zero when x < 0 and then linear with slope 1 when x > 0」 | 开 | 旁白 `relu`、`plane`；课文、小测 3；术语 `ReLU` |
| 15 | ReLU 是常用的激活函数（2016 年的教材把它作为现代神经网络的默认推荐） | 定论 | DLB 6.1：「In modern neural networks, the default recommendation is to use the rectified linear unit, or ReLU」；DLB 6.4.1：「the now commonly used rectified linear unit」 | 开 | 旁白 `relu`（「一种常用的门」） |
| 16 | ReLU 由两段直线拼成（分段线性，两段），整体不是一条直线；把它用在线性变换的输出上，得到的变换是非线性的。注意：这只说它可以产生一层算不出的函数，不是「放了就一定合不成」：第一层输出 (x, −x)、各过 ReLU、第二层相减，得 max(0,x) − max(0,−x) = x，对所有实数成立，是一层能算的函数 | 定论 | DLB 6.1：「Applying this function to the output of a linear transformation yields a nonlinear transformation. The function remains very close to linear, however, in the sense that it is a piecewise linear function with two linear pieces.」 | 开 | 旁白 `nonlin`；课文；「容易想错的地方」第 3 条；小测 3 |
| 17 | 非线性：本课的口径是写不成「乘一个矩阵再加一串数」（本课把这样的一层叫线性层，严格说是仿射变换）的函数；一个数进、一个数出时，就是图拐了弯的函数（图是一条不过原点的直线时，严格数学上仍算非线性变换，但本课的线性层包括它） | 定论 | 定义（推导 F 的说明）；DLB 6.1 用「nonlinear function」指这一类，和第 4 条的仿射变换相对 | 推导 | 旁白 `nonlin`（「不是直线的，叫非线性」）；课文；术语 `非线性` |
| 18 | 在两层中间放 ReLU：$3\max(0, 2x+1)-4$，在 $x=-0.5$ 左边恒等于 −4（平的），右边是 $6x-1$；拐了一个弯，没有哪一个 $ax+c$ 能处处等于它 | 定论 | 推导 F；`toyRelu`、`TOY_KINK`、`TOY_FLAT`（N2） | 推导 | 旁白 `back`、`flat`；第 4 章画面；小测 3 的 explain |
| 19 | 一层有两个数时，先乘矩阵再过 ReLU：平面上有些直线会被折弯。条件：直线方向的两个分量都不为 0，并且在第一个坐标由负变正的那一点，第二个坐标仍为正（例：直线 (t, t) 的像是 (max(0,t), max(0,t))，仍是一条射线，负的一半缩到原点，没有被折弯） | 定论 | 推导 G | 推导 | 旁白 `plane`；第 4 章画面 |
| 20 | tanh 的值夹在 −1 与 1 之间，sigmoid 的值夹在 0 与 1 之间（对任意有限的数，严格在开区间内，极限才到端点；CS231n 的方括号是宽松写法），两者画出来都是弯的曲线，都是非线性函数；$\tanh z = 2\sigma(2z) - 1$ | 定论 | CS231n：「Sigmoid non-linearity squashes real numbers to range between [0,1]」「The tanh non-linearity squashes real numbers to range between [-1,1]」「tanh(x) = 2σ(2x) − 1」；PyTorch `nn.Sigmoid`：「Sigmoid(x) = σ(x) = 1/(1 + exp(−x))」，`nn.Tanh`：「Tanh(x) = tanh(x) = (exp(x) − exp(−x))/(exp(x) + exp(−x))」；DLB 6.3.2：「tanh(z) = 2σ(2z) − 1」 | 开 | 旁白 `others`；第 4 章画面 |
| 21 | 万能近似定理（DLB 的叫法）：输出层是线性的、至少一层隐藏层用了「压缩」型激活函数（如 sigmoid）的前馈网络，只要隐藏单元够多，就能逼近一大类函数（DLB 写的是 Borel 可测函数，那一版的误差按依测度的距离算，本课不用）；本课只用其中一支：闭的有界区域上的连续函数，给定想要的精度，隐藏单元够多时，网络在整个区域上都能达到这个精度（DLB：「any continuous function on a closed and bounded subset of R^n is Borel measurable」；一致逼近的版本，核查记录引 Cybenko 1989 定理 2、Hornik 等 1989 定理 2.4，修订时这两份 PDF 抓取失败，未独立重读，课文不写定理号）。注意：这是「给定函数和精度，选够多的单元」，不是事先选好固定宽度就能逼近所有函数；输出层若也强制过 ReLU 则不成立 | 定论 | DLB 6.4.1：「the universal approximation theorem (Hornik et al., 1989; Cybenko, 1989) states that a feedforward network with a linear output layer and at least one hidden layer with any "squashing" activation function (such as the logistic sigmoid activation function) can approximate any Borel measurable function from one finite-dimensional space to another with any desired nonzero amount of error, provided that the network is given enough hidden units」「any continuous function on a closed and bounded subset of R^n is Borel measurable」「universal approximation theorems have also been proved for a wider class of activation functions, which includes the now commonly used rectified linear unit (Leshno et al., 1993)」 | 开 | 旁白 `proof`；`<Deeper>`「为什么一道门就够」；「容易想错的地方」第 4 条；小结；术语 `万能近似定理` |
| 22 | 万能近似定理只说存在这样的网络：训练不一定找得到那组参数，可能因过拟合选错；它也不说网络要多大。教材（6.4.1）以任意 n 位布尔函数为例，说明某些任务所需的表示规模可能随输入维数呈指数增长（「可能需要」，不是对每个任务） | 定论 | DLB 6.4.1：「We are not guaranteed, however, that the training algorithm will be able to learn that function」「the optimization algorithm used for training may not be able to find the value of the parameters that corresponds to the desired function. Second, the training algorithm might choose the wrong function as a result of overfitting」「the theorem does not say how large this network will be」「in the worst case, an exponential number of hidden units … may be required」 | 开 | 旁白 `caveat`；`<Deeper>`；「容易想错的地方」第 4 条；小结 |
| 23 | ReLU 网络（层与层之间是 ReLU）算出的函数是分段线性的，每一块上两类分数之差是仿射函数，分界在每块里可能为空、为一段线段，或整块平分；tanh 网络算出的函数是光滑的，分数差为 0 且梯度不为 0 的地方，边界局部是光滑曲线。课文只说「实验二这一次的图里」ReLU 的边界是一段段直线、tanh 的是平滑的弧线 | 定论 | 推导 H | 推导 | `<Deeper>`「为什么一道门就够」第 3 段；实验二的画面 |
| 24 | （已撤）原条目是逻辑回归与单层网络的关系；这节课不再用「只用一层」或「逻辑回归」，该条删去，编号保留 | — | — | — | — |
| 25 | 实验二的模型给两类各打一个分，softmax 变成概率，训练压低平均交叉熵（正确那一类概率的负对数） | 定论 | 引擎 `ops.ts` 的 `crossEntropy`：「p = softmax(logits)」「this position's loss: −log p(correct token)」，`total / N`；用法同 `generalize/classification` | 开 | 课文「圆环分得开吗」开头；实验二 |
| 26 | 一层隐藏层、n 个 ReLU 单元的网络，能画出任何一条 n 段的折线（在一段有限的区间上）：片子第 5 章里逼近曲线的 3、6、12、24 段折线，每一条都恰好是一层 ReLU 能画出的 | 定论 | 推导 I；`film.test.ts` 按推导 I 搭出这一层，在 401 个点上和折线逐点相等 | 推导 | 第 5 章画面「一层 ReLU 拼出的折线：n 段」 |

写法提醒：

- 「门」是 OUTLINE 给 `neurons/neuron` 的说法（「加权求和再过一道门」），课文和片子都把激活函数叫「门」作比喻，术语是「激活函数」。`neurons/neuron` 还没合并，那一课如果用了别的叫法（比如只说「激活」），合并时对一下。
- 第 4 条：「线性层」是神经网络里的习惯叫法，数学上它是仿射变换。课文正文只说「线性层就是乘一个矩阵，再加一串数」，严格的叫法放在 `<Deeper>`，并说明合成一层的结论对仿射变换同样成立（推导 A′）。不要写成「线性层是线性变换」。
- 第 8、9 条：说「加宽不会让能算的函数变多」「最多和一层一样」，不说「加宽完全没有影响」：中间太窄会变少。
- 第 10 条：说「边界是一条直线」时，退化情形（两类权重完全一样，没有边界）只在推导里交代；课文和旁白说的「只能是一条直线」指有边界的时候。
- 第 13 条：旁白说「没法把两类完全分开」，不说「直线只能分对一半」：最好的直线能分对的远多于一半（决策边界那一课数过）。
- 第 15 条：只说「常用」，不说「最常用」「最好」。后面 Transformer 里的 GELU 这节课不提。
- 第 21 条：旁白和课文说「有限范围里的连续函数」（闭的有界区域），不说「任何函数」。名字「万能近似定理」是这门课对 universal approximation theorem 的译名（没有核对中文出版物的译法，所以术语表里把英文名一并写上）。历史归属（Hornik、Cybenko、Leshno）只在底稿里，课文只说「教材（DLB）把这个结论叫…」「后来证明的版本把 ReLU 也包括了进来」，不写人名年份。
- 第 22 条：「能表示，不等于学得会」的依据是 DLB 原文，不是我们的实验；实验二里三层 ReLU 网络学会了，只说「这一次」。
- 第 11 条是押注题押的误解：以为 softmax 是非线性的，网络就能画弯的边界。片子没有提 softmax，也没有画「没有门的三层网络在圆环上训练出来的边界」（第 3 章只画一条直线在圆环上转来转去、哪个位置都分不开，不出任何训练结果）。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/neurons/nonlinearity.ts` 算；测试在 `src/widgets/neurons/nonlinearity.test.tsx`（实验和课文）和 `src/films/neurons/nonlinearity/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 片子的例子：第一层乘 2 加 1，第二层乘 3 减 4，合成乘 6 减 1 | `TOY`、`TOY_MERGED = merge(TOY)` | 断言 W = 6、b = −1，并在 5 个点上和逐层算的相等 |
| N2 | 中间放 ReLU：拐弯处 $x = -0.5$，左边平在 −4；在 −3…3 里恰好拐 1 个弯 | `TOY_KINK`、`TOY_FLAT`、`countBends` | 断言 |
| N3 | 片子里两个 2×2 层：$W_1 = \begin{pmatrix}1&2\\-1&1\end{pmatrix}, b_1 = (1, 0)$；$W_2 = \begin{pmatrix}2&1\\0&-1\end{pmatrix}, b_2 = (0, 2)$；合成 $W = \begin{pmatrix}1&5\\1&-1\end{pmatrix}, b = (2, 2)$ | `FILM_PAIR`、`FILM_PAIR_MERGED` | 断言矩阵和偏置，并在 (1, 2) 上两种算法相等 |
| N4 | 实验一：6 组权重（种子 1、4、6、10、25、26），每组 2 到 5 层：不加门时实线和合成的直线最大相差小于 1e−9；加 ReLU 时至少拐 1 个弯、最大相差大于 0.3 | `stackView`、`readableSeed` | 逐组逐层断言 |
| N5 | 实验一打开时（种子 1、3 层）：矩阵形状 1×3 · 3×3 · 3×1，合成「乘 −1.11 加 0.25」；打开 ReLU 拐 6 个弯 | `stackView(1, 3, …)`、`shapes(3)` | 断言 |
| N6 | 实验二不加门：1、2、3、4 层训练 600 步，交叉熵都是 0.6863（三位小数 0.686），都分对 107 / 200，合成那一层的分数差都是 0.4975x₁ + 0.0778x₂ + 0.0042（四位小数） | `trainedRing("none", n)`、`mergedLine`；记录在 `RING_RESULTS.none` | 逐层重训断言 |
| N7 | 实验二不加门、3 层：交叉熵从第 26 步起（三位小数）一直是 0.686 | `RING_RESULTS.none.flatFrom` | 断言第 25 步不是、第 26 步到最后都是 |
| N8 | 实验二不加门：训练好的 3 层网络和它合成的那一层，在 200 个点上的分数差最大相差小于 1e−9 | `merge`、`scoreDiff` | 断言 |
| N9 | 实验二 3 层：ReLU 第 35 步起、tanh 第 47 步起 200 个点全分对，一直到 600 步 | `allRight(trainedRing(gate, 3))`，记录在 `RING_RESULTS` | 重训断言 |
| N10 | 实验二 2 层、4 层加 ReLU 或 tanh，600 步后也全分对 | `trainedRing` | 断言 |
| N11 | 实验二的画面用的前向（普通数组、float64）和引擎的前向（float32）在 200 个点上的分数差相差小于 1e−4 | `scoreDiffFn`、`RingRun.engineScores` | 断言 |
| N12 | 片子第 5 章就是实验二里 ReLU、3 层的那一次训练：画面上的边界、步数、分对的个数都取自它（第 0 到 40 步和第 600 步的权重）；念到「全分对了」时画面在第 35 步、200 / 200；步数只增不减 | `ringSnapshots("relu", 3, …)`、`trainedRing("relu", 3).rights`、`filmStepAt` | `film.test.ts` 断言 |
| N13 | 片子第 2 章：x = 1 过第一层得 3，过第二层得 5，(1, 5) 在 6x − 1 上；两层 2×2 合成的矩阵和那一串数，屏幕上的算式「第二层 × (1, 0) + (0, 2) = (2, 0) + (0, 2) = (2, 2)」 | `FILM_NUMBERS` | `film.test.ts` 断言 |
| N14 | 片子第 3 章那条转来转去的直线：每个位置都按「分对更多」的那一边判，屏幕上数的是这时分错的点；任何直线都分不开（第 13 条），这个数不会是 0 | `lineThrough`（Film.tsx） | 由第 13 条的测试兜底 |

## 推导

### 推导 A：线性层合成一层（第 5、6、7 条）

一层线性层是 $f_i(h) = W_i h + b_i$。两层连着算：
$f_2(f_1(x)) = W_2(W_1x + b_1) + b_2 = W_2W_1x + W_2b_1 + b_2$（矩阵乘法对加法的分配律）。令 $W = W_2W_1$，$b = W_2b_1 + b_2$，就是一层 $Wx + b$。$W_2$ 是 $m\times k$、$W_1$ 是 $k\times n$ 时，$W$ 是 $m\times n$：进 $n$ 个数、出 $m$ 个数，和原来一样。

$L$ 层：对层数归纳。前 $L-1$ 层合成 $W'x + b'$，再接第 $L$ 层，按上式合成 $(W_LW')x + (W_Lb' + b_L)$。展开 $W = W_L\cdots W_2W_1$（矩阵乘法有结合律，先乘哪两个都一样）。

一维（$m = k = n = 1$）时每层是 $y = a x + c$，图像是一条斜率 $a$、截距 $c$ 的直线；合成后 $a = a_2a_1$、$c = a_2c_1 + c_2$，还是一条直线。片子的例子：$a_1 = 2, c_1 = 1, a_2 = 3, c_2 = -4$，$a = 6$，$c = 3\times1 - 4 = -1$。

### 推导 A′：仿射变换连着做还是仿射变换（第 4 条）

$x \mapsto Wx + b$ 叫仿射变换；$b = 0$ 时是线性变换，满足 $f(\alpha u + \beta v) = \alpha f(u) + \beta f(v)$，于是 $f(0) = 0$（原点不动）。$b \ne 0$ 时 $f(0) = b$，原点挪到 $b$。直线 $p + t\,d$ 映成 $(Wp + b) + t\,(Wd)$，仍是直线（$Wd = 0$ 时缩成一点），所以网格线不弯。两个仿射变换的复合由推导 A 仍是仿射变换。

### 推导 B：加宽不多、变窄会少（第 8、9 条）

不论中间多宽，推导 A 合成的 $W$ 都是 输出个数 × 输入个数 的矩阵，$b$ 是一串输出个数的数：能算出的函数恰好落在「一层线性层」这一类里，所以最多和一层一样。

反过来，一层线性层能算的每个函数，多层也都能算：中间宽度不小于输入个数时，前面几层取恒等（把输入原样传下去，多出来的位置填 0），最后一层取想要的 $W$、$b$ 即可。所以中间够宽时两者一样多。

中间有一层宽度 $k$ 比输入 $n$、输出 $m$ 都小：$W = W_L\cdots W_1$ 里夹着一个 $k$ 行的矩阵，秩 $\operatorname{rank}(AB) \le \min(\operatorname{rank}A, \operatorname{rank}B)$，所以 $\operatorname{rank} W \le k < \min(m, n)$，有些 $m\times n$ 的矩阵（比如满秩的）就合不出来。例：2→1→2，$W_2$ 是 $2\times1$、$W_1$ 是 $1\times2$，$W = W_2W_1$ 的两列都是 $W_2$ 这一列的倍数，在同一条直线上，行列式为 0（测试用随机权重断言了行列式小于 1e−12），整个平面映到一条线上。

### 推导 C：两类分数是加权和时，边界是直线（第 10 条）

两类分数 $s_0 = w_0\cdot x + c_0$，$s_1 = w_1\cdot x + c_1$。边界是 $s_1 = s_0$，即 $(w_1 - w_0)\cdot x + (c_1 - c_0) = 0$。$x$ 有两个数、$w_1 \ne w_0$ 时，这是平面上的一条直线；$w_1 = w_0$ 时，要么处处 $s_1 - s_0$ 等于同一个常数（整个平面判成同一类，没有边界），要么常数也相等（处处并列）。没有门的多层网络由推导 A 合成一层，两类分数正是这种形式，所以边界是直线。实验二画的虚线就是 $(w_1 - w_0)\cdot x + (c_1 - c_0) = 0$。

### 推导 D：softmax 不改变谁大（第 11 条）

softmax：$p_k = e^{s_k}/\sum_j e^{s_j}$。分母对每一类相同，$e^{s}$ 随 $s$ 严格增大，所以 $s_1 > s_0 \iff p_1 > p_0$：判成哪一类、边界在哪（$p_1 = p_0 \iff s_1 = s_0$）和只看分数一样。softmax 不是线性函数：比如两类分数 $(0, 0)$ 时概率 $(0.5, 0.5)$，分数乘 2 还是 $(0, 0)$、概率不变；分数 $(0, 1)$ 时 $p_1 = e/(1+e) \approx 0.731$，乘 2 变成 $(0, 2)$ 时 $p_1 \approx 0.881$，不是 2 倍（概率加起来总是 1，也不可能跟着放大）。

### 推导 E：圆环没有直线分得开（第 13 条）

一条直线把平面分成两个半平面，半平面是凸的：里面任意两点连成的线段整条都在里面，所以一群点在同一个半平面里，它们的凸包也整个在里面。要用直线把两类完全分开，外环的点全在一边，外环的凸包就全在这一边；可这份数据里每一个内圈的点都在外环点的凸包里面（测试逐点检查），它也就在这一边，和外环同类。所以没有直线能完全分开。

### 推导 F：中间放 ReLU 的例子（第 17、18 条）

$g(x) = 3\max(0, 2x+1) - 4$。$2x + 1 < 0$，即 $x < -0.5$ 时，$\max(\cdot) = 0$，$g(x) = -4$；$x \ge -0.5$ 时 $g(x) = 3(2x+1) - 4 = 6x - 1$。两段在 $x = -0.5$ 处相接（都等于 −4），斜率从 0 变成 6。假如有 $a, c$ 使 $ax + c = g(x)$ 处处成立，由左边一段得 $a = 0$、$c = -4$，可右边 $x = 0$ 时 $g(0) = -1 \ne -4$，矛盾。所以它写不成「乘几加几」，画出来不是一条直线，是非线性函数。

### 推导 G：ReLU 把平面上的直线折弯（第 19 条）

两个数时 ReLU 把 $(u, v)$ 变成 $(\max(0,u), \max(0,v))$。取一条直线 $(u, v) = p + t\,d$，方向 $d$ 的两个数都不为 0（不与坐标轴平行）。$u$ 在某个 $t_u$ 处由负变正：$t < t_u$ 的那段 $u$ 被换成 0（落到纵轴上），$t > t_u$ 的那段不变。在 $t_u$ 两边，像的方向分别是 $(0, d_2)$ 和 $(d_1, d_2)$（$v > 0$ 时），不共线，所以像在 $t_u$ 处拐了弯。片子里先用一个旋转矩阵把网格转一个角度，再过 ReLU，网格线都不与坐标轴平行，跨过坐标轴的那些就被折弯；完全在第一象限里的那些不动（所以旁白说「不少直线被折弯了」，不说「全部」）。

### 推导 H：ReLU 网络是分段线性的，tanh 网络是光滑的（第 23 条）

ReLU 网络：每个隐藏单元的输入是上一层输出的仿射函数；如果上一层的输出在一块区域里是 $x$ 的仿射函数，过 ReLU 以后，在这块区域被「这个单元的输入 = 0」切开的每一小块里，输出要么是 0、要么原样，仍是仿射的。从第一层归纳，整个网络在有限个区域的每一块上都是仿射函数（分段线性）。两类分数之差在每一块上是 $w\cdot x + c$，它等于 0 的部分在每一块里是一段直线，所以边界由一段段直线连成。

tanh 网络：仿射函数和 tanh 都无限次可导，复合也无限次可导。分数差 $z(x)$ 光滑，在 $z = 0$ 且梯度不为 0 的地方，由隐函数定理，$z = 0$ 局部是一条光滑曲线。实验二的画面里看到的是这样的曲线。

### 推导 I：一层 ReLU 画出任意折线（第 26 条）

区间 $[x_0, x_n]$ 上的一条折线，在 $x_0 < x_1 < \dots < x_n$ 处转折，第 $i$ 段的斜率是 $s_i$。取 n 个隐藏单元 $h_i = \max(0, x - x_i)$（$i = 0, \dots, n-1$，权重 1、偏置 $-x_i$），输出层
$f(x) = y_0 + s_0 h_0 + \sum_{i=1}^{n-1} (s_i - s_{i-1})\, h_i$。在第 $k$ 段里（$x_k \le x \le x_{k+1}$），$h_0, \dots, h_k$ 等于 $x - x_i$，其余为 0，$f$ 的斜率是 $s_0 + \sum_{i=1}^{k}(s_i - s_{i-1}) = s_k$；又 $f(x_0) = y_0$，所以 $f$ 和折线处处相等。片子里的折线是在曲线上等距取 n + 1 个点连起来的；测试按这个式子搭出网络，用课程的 `forward` 在 −2…2 的 401 个点上逐点比对。


## 修订补充（2026-12-08）

- 推导 B 补：只能推出「没有门时能算的都是仿射函数」这个上限，推不出任意两种宽度能力相同。2→1→2 的合成矩阵秩最多为 1；同样两头的 2→2→2，两层都取单位阵就能原样输出整个平面。所以瓶颈加宽后能算的变多，上限仍是一层线性层。秩为 0（例如 W₂ 或 W₁ 为零）时整个平面缩成一点。
- 推导 C 补：两类分数之差是 (w₁−w₀)·x + (c₁−c₀)。只有 x 是两个坐标、且 w₁−w₀ 不为零向量时，零集才是直线；系数全零时没有类别切换（常数不为 0 则处处同类，为 0 则处处平分）。若先把半径平方这样的特征算出来再线性打分，在原平面上画得出圆，所以「直线」限于直接对输入坐标打分。
- 推导 G 补：直线 p + t·d，d₁、d₂ 都不为 0。设 u 在 t_u 由负变正，且 t_u 处 v 为正。t_u 之前像是 (0, v)，方向 (0, d₂)；之后像是 (u, v)，方向 (d₁, d₂)。两个方向不共线，所以拐弯。反例：(t, t) 的像是 (max(0,t), max(0,t))，两侧方向是 (0,0) 和 (1,1)，仍是一条射线。
- 推导 H 补：ReLU 网络每一块上分数差 w·x + c 可能整块为 0（整块平分）；tanh 网络的分数差也能有多条零线（例：h(t)=tanh(1+t)+tanh(1−t) 是偶函数，随 |t| 严格下降，取分数差 h(x)−h(y)，零集是两条对角线）。
- 数值补（N15–N17）：
  - N15 实验一：权重在 ±1.2、偏置在 ±1 内均匀抽（带种子）；换权重的 6 组种子 1、4、6、10、25、26 是从种子 1 往后挑的，条件：2 到 5 层时不加门的斜率绝对值至少 0.25（24 种设置里最小 0.2616，`stackView`），加 ReLU 时在 −3…3 至少拐 1 个弯、高低差不小于 0.5。最大相差和拐弯数都按 1201 个采样点估（`SAMPLES`）。打开时（种子 1、3 层）虚线精确系数是 −1.10803481 和 0.24686771，页面写成约 −1.11 和 0.25。
  - N16 实验二：中间每层 8 个数，引擎 AdamW，学习率 0.03，不衰减权重，初始权重种子 1，每步用全部 200 个点，训练 600 步；训练和计分用的是同一批 200 个点（训练点）。
  - N17 三层不加门的交叉熵：第 25、26、27、600 步是 0.68653172、0.68638867、0.68630576、0.68626869。三位小数下，第 26 步起一直显示 0.686；各深度第 600 步的显示值相同，合成直线的完整系数略有差别（例如两层的第一个系数 0.4974561823，四层 0.4974559802），所以课文说「几乎重合」，不说「同一条」。
  - N18 ReLU 三层训练中，分对的个数不单调（第 3 步 171 个，第 4–7 步降回 100 个），第 35 步首次 200 个，之后到第 600 步保持。
