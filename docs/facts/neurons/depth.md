# 事实底稿：宽度与深度（`neurons/depth`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（论文 PDF 用 `pdftotext` 读全文，网页读正文）。`代码` 表示这个数由本课的代码算出，测试断言同一个数（`src/widgets/neurons/depth.test.tsx`、`src/films/neurons/depth/film.test.ts`）。

来源简称：

- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 6 章「Deep Feedforward Networks」网页版，<https://www.deeplearningbook.org/contents/mlp.html>。
- **Montúfar**：Montúfar, Pascanu, Cho, Bengio, "On the Number of Linear Regions of Deep Neural Networks", arXiv 1402.1869（v1：2014-02-08），读的是 PDF 全文 <https://arxiv.org/pdf/1402.1869>。
- **Telgarsky15**：Telgarsky, "Representation Benefits of Deep Feedforward Networks", arXiv 1509.08101（v1：2015-09-27），PDF 全文 <https://arxiv.org/pdf/1509.08101>。
- **Telgarsky16**：Telgarsky, "Benefits of depth in neural networks", arXiv 1602.04485（v1：2016-02-14，arXiv 注「To appear, COLT 2016」），读的是摘要（arXiv API）。
- **H&R**：Hanin, Rolnick, "Deep ReLU Networks Have Surprisingly Few Activation Patterns", arXiv 1906.00904（v1：2019-06-03，journal ref「NeurIPS 2019」），PDF 全文 <https://arxiv.org/pdf/1906.00904>。
- **Leshno**：Leshno, Lin, Pinkus, Schocken, "Multilayer feedforward networks with a non-polynomial activation function can approximate any function"，NYU Stern 工作论文 IS-92-13（1992 年 3 月），摘要页 <https://archive.nyu.edu/handle/2451/14329>。期刊版（*Neural Networks* 6(6), 1993）在 ScienceDirect，这次打不开（403），年份 1993 以 DLB 的引用「Leshno et al., 1993」为准。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | ReLU：$g(z)=\max\{0,z\}$，加权求和小于零输出零，大于零原样输出 | 定论 | DLB 6.1：「the rectified linear unit, or ReLU … defined by the activation function g(z) = max{0, z}」 | 开 | 片子 `relu`；正文 |
| 2 | 一个神经元先算加权求和（输入和权重的点积加偏置），再过激活函数 | 定论 | DLB 6.1：「h_i = g(x⊤W:,i + c_i)」；（`math/vectors` 底稿第 17 条 CS231n 同一句） | 开 | 正文第一段；片子 `relu`、`each` |
| 3 | 层与层之间没有非线性时，几层「乘矩阵、加偏置」合起来仍是「乘一个矩阵、加一个偏置」，等于一层；严格的数学名称是仿射变换（带偏置的变换不是严格意义上的线性变换），PyTorch 文档称 `Linear` 计算仿射变换 | 定论 | 推导 A；PyTorch `nn.Linear` 文档「applies an affine linear transformation」 | 推导 | `<Recall>`；片子 `hook` |
| 4 | 一个 ReLU 神经元的输出画在输入平面上：在加权求和小于零的半平面上是 0（平的），另一半是一个斜面；分界是直线 $w\cdot x+b=0$ | 定论 | Montúfar 2.2：「Rectifier units have two types of behavior; they can be either constant 0 or linear, depending on their inputs. The boundary between these two behaviors is given by a hyperplane」；推导 B | 开、推导 | 片子 `sheet`、`crease`；术语「折痕」 |
| 5 | 「折痕」是这门课的叫法：一个神经元的加权求和等于零的那些输入。H&R 把它叫「bent hyperplane」 | 叫法 | H&R 2.1：「The sets Hz(θ) can be thought of as “bent hyperplanes”」，$H_z=\{x: z(x;\theta)=b_z\}$ | 开 | 正文；片子；术语 |
| 6 | 一层的宽度是这一层神经元的个数；输入是平面上的点、又在第一层时，每个神经元的折痕是一条直线（权重向量非零），条数最多等于宽度，折痕可以重合或落在画外（H&R 2.2 Lemma 4） | 定论 | DLB 第 6 章开头：「The dimensionality of these hidden layers determines the width of the model. Each element of the vector may be interpreted as playing a role analogous to a neuron.」 | 开 | 片子 `wide`；正文；术语 |
| 7 | 深度：这门课数输入和输出之间有几层神经元（隐藏层的层数）；DLB 把整条链的长度叫深度，输出层也算在内 | 定论（叫法） | DLB 第 6 章开头：「The overall length of the chain gives the depth of the model.」；链是 $f^{(3)}(f^{(2)}(f^{(1)}(x)))$，最后一层叫 output layer | 开 | 片子 `deep`；正文；`<Deeper>` 末句；术语 |
| 8 | 只有一层隐藏层（二维输入）时，每个神经元的折痕是一条直线，所有折痕组成一组直线，把平面切成若干块；每一块里所有神经元的开关不变，输出是一个平面（ReLU 网络是分段线性函数） | 定论 | Montúfar 2.2：「the collection of all the hyperplanes coming from all units in a rectifier layer forms a hyperplane arrangement」；H&R 1：「N computes a continuous and piecewise linear function」；推导 C | 开、推导 | 片子 `sum`、`pieces`；正文 |
| 9 | 分类看输出大于 0 还是不大于 0。每一块里，分界线（输出等于零）若出现，是一段直线；可以没有（输出在这一块里恒正、恒负，或恒为零时由相邻侧决定），整体可以断成多条（反例 $f=\mathrm{relu}(x)+\mathrm{relu}(-x)-1$ 的分界是两条平行线）；拐弯只在折痕上 | 定论 | 推导 C | 推导 | 片子 `edge`；第一道小测 |
| 10 | $n$ 条直线在一般位置（两两相交、没有三条交于一点）时把平面切成 $1+n+n(n-1)/2$ 块，这是 $n$ 条直线能切出的最多块数；一层 $n$ 个 ReLU、两个输入的网络最多这么多块。6 个：22，10 个：56，32 个：529 | 定论 | Montúfar 2.2：「An arrangement of n1 hyperplanes in R^n0 has at most Σ_{j=0}^{n0} (n1 choose j) regions. Furthermore, this number of regions is attained if and only if the hyperplanes are in general position. This implies that the maximal number of linear regions of functions computed by a shallow rectifier network with n0 inputs and n1 hidden units is Σ_{j=0}^{n0} (n1 choose j)」；推导 D；数 N9 | 开、推导 | 片子 `count`；`<Deeper>`；第三道小测的提示 |
| 11 | 第二层以后的神经元：它的折痕画回输入平面，在前面各层切出的每一块里是直线，只在碰到前面层的折痕时可以拐弯 | 定论 | H&R 2.2 Lemma 4：「for each neuron z in layer j, the set Hz(θj) coincides with a single hyperplane in the interior of each activation region of N_{j−1}」，并说「the hyperplane Hz(θ) can only bend only when it meets a bent hyperplane Hzb(θ) corresponding to some neuron zb in an earlier layer」 | 开 | 片子 `bend`；正文；实验提示 |
| 12 | 「所有神经元开关状态都相同」的一块（激活区域）是凸的；线性区域（输出沿用同一个平面的最大连通区域）的个数不超过激活区域；两者不是一回事（一层的 $\mathrm{relu}(x)-\mathrm{relu}(-x)$ 两侧开关不同、输出是同一个平面）。课里的「块」都指激活区域 | 定论 | H&R Lemma 1：「each activation region R(A; θ) is convex」；Lemma 3：「the number of linear regions in N at θ is always bounded above by the number of activation regions」；B.4 的说明：「generically … the number of linear regions is generically very similar to the number of activation regions」 | 开 | `<Deeper>`（实验数的是激活区域） |
| 13 | 一个输入时，一层 $n$ 个 ReLU 的输出最多 $n+1$ 段直线；64 段要一层至少 63 个 | 定论 | 推导 E | 推导 | 片子 `vsWide`、第 4 章的锯齿；`<Guess>` 解释；实验二 |
| 14 | Telgarsky 的 mirror map：$f_m(x)=\sigma(2\sigma(x)-4\sigma(x-\tfrac12))$，在 $[0,1]$ 上是先升后降的尖（$2x$，再 $2(1-x)$）；套 $k$ 次得到 $2^k$ 段的锯齿 | 定论 | Telgarsky15 2.2：「fm(x) = σr(2σr(x) − 4σr(x − 1/2))」，「fm(x) := 2x when 0 ≤ x ≤ 1/2, 2(1 − x) when 1/2 < x ≤ 1」；Lemma 2.4 给出 $f_m^k$ 的形式；推导 F | 开、推导 | 实验二；片子 `double`；`<Deeper>` |
| 15 | 这个尖把 $x$ 和 $1-x$ 送到同一个值（纸条对折，左右两半落在一起）；在它后面算的东西，在两半上各出现一次（镜像） | 定论 | Telgarsky15 2.2：「post-composition … has the effect of reflecting (or folding) the graph of g around the horizontal line through 1/2 and then rescaling by 2」，「pre-composition first scales horizontally by 1/2 and then reflects around the vertical line at 1/2」；DLB 图 6.5 说明：「An absolute value rectification unit has the same output for every pair of mirror points in its input … A function computed on top of that unit … will be a mirror image」 | 开 | 片子 `strip`、`mirror` |
| 16 | Montúfar 等把这种现象说成：每一层把上一层的空间折叠一次，后面算出的东西在每一片折到一起的区域里都复制一份 | 定论（论文的解释） | Montúfar 2.4：「Each hidden layer of a deep neural network can be associated with a folding operator. Each hidden layer folds the space of activations of the previous layer.」「any partitioning of the last layer’s image-space is replicated in all input-space regions which are identified by the succession of foldings」 | 开 | `<Deeper>`；片子 `deep` 一章的标题「把空间折起来」 |
| 17 | Telgarsky 2015：在 $2^k$ 个类别左右交替的点上，原文构造每两层一个 mirror map、共 $2k$ 层、每层 2 个，能全部分对；对每个固定的浅网层数 $l$，每层宽度 $m\le2^{(k-3)/l-1}$ 时至少分错六分之一（所需宽度下界随 $k$ 指数增长）。本课在 $[0,1]$ 上把外层 ReLU 并进下一层，每次对折用一层 | 定论 | Telgarsky15 摘要：「all shallow networks with fewer than exponentially (in k) many nodes exhibit error at least 1/6, whereas a deep network with 2 nodes in each of 2k layers achieves zero error」；Theorem 1.1 的条件 $m\le 2^{(k-3)/l-1}$ | 开 | `<Deeper>` |
| 18 | 有的函数，深的网络用很少的神经元就能算出，浅的要多得多；深度的一个好处是省神经元 | 定论（存在性） | Telgarsky16（COLT 2016 全文 <https://proceedings.mlr.press/v49/telgarsky16.pdf>）摘要：「there exist neural networks with Θ(k³) layers, Θ(1) nodes per layer … which can not be approximated by networks with O(k) layers unless they are exponentially large --- they must possess Ω(2^k) nodes」；DLB 6.4.1：「In many circumstances, using deeper models can reduce the number of units required to represent the desired function」 | 开 | 片子 `save`；小结 |
| 19 | Montúfar 等 2014：输入维数固定时，深的整流网络最多能有的线性区域个数可以随层数按指数增长；同样多的神经元放进一层，只按多项式增长 | 定论 | Montúfar 3.2 Corollary 5 后：「the number of linear regions of deep models grows exponentially in L and polynomially in n, which is much faster than that of shallow models with nL hidden units」；「Assuming that n0 = O(1)」 | 开 | 片子 `bound`；`<Deeper>` |
| 20 | 他们的定理 4（存在这样的搭法；每层重复因子 $\lfloor n/2\rfloor^2$，每层 2 或 3 个时为 1）：两个输入、$L$ 层、每层 $n_i\ge2$ 个时，最多块数至少是 $\big(\prod_{i<L}\lfloor n_i/2\rfloor^2\big)\cdot(1+n_L+n_L(n_L-1)/2)$。4 层每层 8 个：$(4^2)^3\times37=151552$，至少 15 万块 | 定论 | Montúfar 3.2 Theorem 4：「The maximal number of linear regions of the functions computed by a neural network with n0 input units and L hidden layers, with ni ≥ n0 rectifiers at the i-th layer, is lower bounded by (∏_{i=1}^{L−1} ⌊ni/n0⌋^{n0}) Σ_{j=0}^{n0} (nL choose j)」；推导 G | 开、推导 | 片子 `example`；`<Deeper>` |
| 21 | Hanin 和 Rolnick 2019：常见的随机初始化下，ReLU 网络激活区域的平均个数（每单位体积，规定大小的输入方框内）有一个只和神经元总数、输入维数有关的上界，不含深度（上界还依赖权重和偏置分布的常数；二维时大致按总数平方）；他们的实验（图 3–6）里，这个量在初始化时和训练过程中都差不多达到，没有涨到指数级。本课固定窗口里 16 个神经元训完的平均块数 64、81、29 是本课自己的读数，不是这个定理的量。课里只说「平均块数有个上限，输入个数固定时上限里没有层数」 | 主流解释（一篇论文的定理加实验） | H&R 摘要：「the average number of activation patterns for ReLU networks at initialization is bounded by the total number of neurons raised to the input dimension. We show empirically that this bound, which is independent of the depth, is tight both at initialization and during training」；1 节：「This bound holds in particular for deep ReLU nets at initialization, and is in sharp contrast to the maximum possible number of activation patterns, which is exponential in depth」；图 3 说明：「This value changes little during training … but never increasing exponentially」 | 开 | 片子 `typical`；「代价和失效方式」第一条；第三道小测 |
| 22 | H&R 的引言提到：Ba 和 Caruana 用深网的输出作目标训练浅网，浅网在论文的若干任务上接近部分深网（课里只写「有实验用深网的输出教浅网，得到相近结果」）；深的网络为什么在实践中常常更好，是深度学习理论里一个基本问题 | 有争议或未知 | H&R 1：「authors such as Ba and Caruana have called into question this point of view [2], observing that shallow networks can often be trained to imitate deep networks」；「A fundamental question in the theory of deep learning is why deeper networks often work better in practice than shallow ones」 | 开 | `<Deeper title="还没有定论…">` |
| 23 | 万能近似定理：一层隐藏层只要神经元够多，就能在任意给定的闭且有界的区域上，把任何连续函数的最大误差压到任意小（早期一类结果是对 sigmoid 这类挤压型激活函数证明的：Cybenko 1989 定理 2；Hornik、Stinchcombe、White 1989）；开区间上无界的连续函数（如 $1/x$ 在 $(0,1)$）不行 | 定论 | DLB 6.4.1：「the universal approximation theorem (Hornik et al., 1989; Cybenko, 1989) states that a feedforward network with a linear output layer and at least one hidden layer with any “squashing” activation function … can approximate any Borel measurable function … provided that the network is given enough hidden units」，「any continuous function on a closed and bounded subset of R^n is Borel measurable」 | 开 | 片子 `uat`；`<Deeper>`；小结 |
| 24 | 对 ReLU 也成立：Leshno 等 1993（*Neural Networks* 6(6)，作者存档全文 <https://pinkus.net.technion.ac.il/files/2021/02/neural.pdf>）证明，有偏置、输出线性相加的单隐藏层网络，激活函数不是多项式（一般版本有函数类和「几乎处处」的条件，课里不写一般版）时能在紧集上逼近任何连续函数；ReLU 满足 | 定论 | Leshno 摘要（工作论文版）：「a standard multilayer feedforward network with a locally bounded piecewise continuous activation function can approximate any continuous function to any degree of accuracy if and only if the network's activation function is not a polynomial」；DLB 6.4.1：「Leshno et al. (1993) demonstrated that shallow networks with a broad family of non-polynomial activation functions, including rectified linear units, have universal approximation properties」 | 开 | `<Deeper>` |
| 25 | 定理不保证需要多少个神经元，也不保证训练找得到那组权重 | 定论 | DLB 6.4.1：「a feedforward network with a single layer is sufficient to represent any function, but the layer may be infeasibly large and may fail to learn and generalize correctly」；「We are not guaranteed, however, that the training algorithm will be able to learn that function」 | 开 | `<Deeper>`；片子 `start`（「能表达，不等于训得出来」） |
| 26 | 一层只有两个 ReLU（二维输入）时，网络把哪一类分在哪里，每一类的地盘里没有封闭的一块：圆盘那一类的地盘总会一直伸出去，跨过外圈 | 定论 | 推导 H | 推导 | `<Predict>`；`<Deeper>` |
| 27 | 三个 ReLU 就能在中间围出一块封闭的多边形，装下半径 0.5 的圆盘、碰不到半径 0.8 以外 | 定论 | 推导 I | 推导 | `<Predict>` 解释；`<Deeper>` |
| 28 | 训练从一组随机的权重开始（引擎的 `Linear` 按 PyTorch 默认，权重和偏置都从 $U(-1/\sqrt{n_\text{in}},1/\sqrt{n_\text{in}})$ 抽）；课里把这组权重叫「起点」，种子 n 抽出起点 n | 定论（课程引擎） | `src/engine/nn.ts` 的 `Linear` 构造函数注释「PyTorch's default nn.Linear init: weight and bias ~ U(−1/√nIn, 1/√nIn)」；`depth.ts` 的 `startRun` | 开 | 片子 `start`；实验 |
| 29 | 一维时，片子和实验二里的折线、段数都是引擎的 MLP 前向算出来的；分段是逐个神经元精确切出来的 | 定论（课程代码） | `src/widgets/neurons/fold.ts`、`regions.ts` 的 `partition1` | 开 | 实验二的 `<Source>` |

写法提醒：

- 第 5 条：「折痕」是这门课自己起的名字，正文和片子都说「这节课叫它折痕」。不要说成「论文叫折痕」。
- 第 7 条：课里的「层数」「深度」都数隐藏层；`<Deeper>` 末尾交代有的书把输出层也算进去。
- 第 10、19、20 条都是**最多**能切多少块。第 20 条是「至少能做到」（定理 4 是对最大值的下界），所以片子和课文说「按论文的构造，至少能切出 15 万块」，不说「四层每层 8 个能切出 15 万块」。
- 第 21 条带三个限定：「常见的初始化下」「大致」「在他们的实验里，训练以后也一样」。不要写成「训练出来的网络块数都不多」这样的通则，也不要写成「深度没用」。
- 第 22 条是「还没有定论」：正文只在 `<Deeper title="还没有定论：…">` 里讲，不下结论。
- 第 18 条是存在性的结论：「有的函数」，不写「深的网络总是更省」。片子说「理论上，它的一个好处是省」：「一个」不能丢（DLB 还提到了统计上的理由，第 22 条也说明实践中的原因没定论）。
- 第 26 条讲的是**围不住**（数学上成立）。「200 个点全部分对」是另一件事：分界线可能从圆环的点缝里钻过去，这个没有证明，课文只报实验里最好的一次（错 27 个）。`<Predict>` 的题目因此问「能不能把圆盘整个围起来」，不问「能不能全对」。
- 不说「ReLU 是最常用的激活函数」：DLB 说的是「default recommendation」，而现在的大模型多用 GELU 一类。片子只说「这节课用的是 ReLU」。
- 「起点」和梯度下降一节的「起点 A」是同一个意思：训练出发时参数的取值。

## 实验和片子里的数（代码算，测试守着）

数据：`depth.ts` 的 `dataset(id)`，引擎的 `circles`、`moons`、`spirals` 各 200 个点、种子 7，噪声 0.05 / 0.08 / 0.03。训练：`trainFull` = 引擎 `MLP(sizes, rng(seed), "relu")`，全部 200 个点一起算，`bceWithLogits` 做损失，`AdamW`（权重衰减 0，即 Adam），学习率 0.03，1000 步。块数：`picture(run)` = `regions.ts` 的 `partition` 在画面的方框里精确切出的块（激活区域）。逐起点的结果由 `scripts/data/neurons/depth-sweeps.ts` 生成到 `src/widgets/neurons/depth-sweeps.ts`，`depth.test.tsx` 每次重训全部 100 次并逐个比对。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 圆环、一层 2 个，起点 1–20：没有一次全对；分错最少的一次 27 个（准确率 86.5%） | `SWEEP_RESULTS["circles:1x2"]` → `depthNumbers().ringTwoBestWrong` | `depth.test.tsx`：27、「86.5%」 |
| N2 | 圆环、一层 3 个，起点 1–20：8 次全对；起点 1 分错 65 个，起点 2 全对 | `"circles:1x3"`；`judge(trainFull("circles", 3, 1, s))` | 8；起点 2 达成、起点 1 不达成 |
| N3 | 螺旋、16 个神经元，起点 1–20 全对的次数：一层 16 个 10 次，两层各 8 个 11 次，四层各 4 个 0 次；四层各 4 个有 10 次把 200 个点全分成同一类 | `"spirals:1x16"`、`"spirals:2x8"`、`"spirals:4x4"`；同一类 = 分到第 1 类的点数是 0 或 200 | 10、11、0、10；片子 `rows` |
| N4 | 同上三种网络，画面里平均块数：64、81、29 | 同上 `pieces` 的平均，四舍五入 | `[64, 81, 29]` |
| N5 | 螺旋目标（不超过 12 个）两种做法都在前 5 个起点里能达成：一层 12 个、两层各 6 个 | `judge(...).spiral` | `firstOk` 都有值 |
| N6 | 一维对折：$k$ 层每层 2 个 → $2^k$ 段（1–6 层：2、4、8、16、32、64）；同样 $2k$ 个放一层 → $2k+1$ 段 | `fold.ts` 的 `foldPieces`、`widePieces`（`partition1` 精确切分，再合并斜率相同的相邻段） | 逐层断言；折线就是 tent 套 $k$ 次 |
| N7 | 片子的锯齿：5 层每层 2 个 = 10 个神经元，32 段；一层要 32 段至少 31 个（页面押数题问 6 层，64 段，片子不摆这个答案）；第 13 条 | `pieces(foldNet(5))` | `film.test.ts` |
| N8 | 片子的 10 道直线：方向均匀、都和同一个圆相切的 10 条线（任三条不共点、任两条不平行），在画出的方框里精确数出 56 块 | `partition(TEN_LAYERS, ±7)` | `tenPieces` = 56 |
| N9 | 一层最多块数：6 → 22，10 → 56，32 → 529；随机权重的一层 6 个、10 个在足够大的方框里正好切出 22、56 块 | `maxPiecesOneLayer`；`partition` | `depth.test.tsx` |
| N10 | 4 层每层 8 个（两个输入）按定理 4 至少 151552 块，页面正文（细究）写精确的 151552，片子说「至少 15 万」；`depthNumbers` 另有「15.2 万」的格式，页面不用 | `montufarPieces([8,8,8,8])` | 151552、「15.2 万」 |
| N11 | 片子第 4 章的折线图：神经元总数 8、16、24、32 时，一层的最多块数 37、137、301、529；每层 8 个按构造 37、592、9472、151552 | `CHART` | 末点 `{32, 529, 151552}`；加深那条每一步涨得更快 |
| N12 | 片子「一层，越宽越准」：一条连续曲线用 3、6、24 段折线去贴，最大偏差一次比一次小 | `fitGap` | `film.test.ts` |
| N13 | 片子第 2、3 章的网络：月牙上一层 6 个（起点 11）画面里 6 道折痕；两层各 6 个（起点 2），第二层的折痕在画面里有拐弯 | `NET1`、`NET2`；`BENDS` | `net1Creases` = 6、`bends` > 0 |

## 组件行为（核查 #33 补）

| # | 断言 | 来源 |
| --- | --- | --- |
| C1 | 闯关「圆环」：数据选圆环、1 层、每层不超过 3 个、训满 1000 步、200 个点全对；「螺旋」：数据选螺旋、神经元一共不超过 12 个、训满 1000 步、200 个点全对 | `depth.ts` 的 `GOALS`、`judge` |
| C2 | 「有 n 个神经元在全部点上都关着」的提示 | `depth.ts` 的 `silentNeurons` |
| C3 | 训练结束时 200 个点都分到同一类，提示里只说这个现象，不判定优化状态 | `DepthLab.tsx` 的 `note` |
| C4 | 画面里的块、折痕、分界线由 `regions.ts` 从权重做几何切分：极小的块丢掉，斜率相同的相邻段按容差合并；一维曲线用 1025 个等距的前向输出连成。不是采样的说法只对块、折痕、分界线 | `regions.ts`、`FoldLab.tsx` |
| C5 | 训练时每帧重算分类，图每约 90 ms 重切一次；读数、底色里的错点和块数取同一个快照（`Shot`） | `DepthLab.tsx` |

## 推导

### 推导 A：没有非线性，几层等于一层（第 3 条）

两层：$h=W_1x+b_1$，$y=W_2h+b_2=W_2W_1x+(W_2b_1+b_2)$，是一个矩阵 $W_2W_1$ 加一个偏置的形式，和一层一样。层数多时逐层合并。

### 推导 B：一个 ReLU 神经元在平面上（第 4 条）

$z(x)=w\cdot x+b$ 是 $x$ 的一次函数。$\{z<0\}$ 和 $\{z>0\}$ 是直线 $w\cdot x+b=0$（$w\ne0$）两侧的半平面。前者上 $\mathrm{relu}(z)=0$，后者上 $\mathrm{relu}(z)=z$，是一个平面，沿 $w$ 方向的斜率是 $\lVert w\rVert$。片子第 1 章把高度画成 $\mathrm{relu}(z)/\lVert w\rVert$，所以斜面和横轴成 45°（横轴是离折痕的距离），和 ReLU 的图一样。

### 推导 C：一层时网络是一块块平面（第 8、9 条）

输出 $f(x)=c+\sum_i v_i\,\mathrm{relu}(w_i\cdot x+b_i)$。在这些直线切出的任一块里，每个 $w_i\cdot x+b_i$ 的正负不变，所以 $f(x)=c+\sum_{i\in\text{开}}v_i(w_i\cdot x+b_i)$，是一次函数，图是一个平面。一次函数等于 0 的点在一块凸区域里是一段直线（或空、或整块）。各块的平面不同，所以分界线整体是折线，方向只在块的边界（折痕）上改变。

### 推导 D：$n$ 条直线最多切 $1+n+n(n-1)/2$ 块（第 10 条）

加第 $k$ 条直线时，它和前面 $k-1$ 条各最多交于一点，被分成最多 $k$ 段；每一段把它穿过的那一块一分为二，所以块数最多多出 $k$。从 1 块开始：$1+\sum_{k=1}^n k=1+n+n(n-1)/2$。两两相交且没有三线共点时每一步都取到最大值。6：$1+6+15=22$；10：$1+10+45=56$；32：$1+32+496=529$。

### 推导 E：一个输入时一层 $n$ 个 ReLU 最多 $n+1$ 段（第 13 条）

一个输入时 $\mathrm{relu}(w_ix+b_i)$ 只在 $x=-b_i/w_i$ 一处折（$w_i=0$ 时是常数，不折）。$f$ 是它们的加权和加常数，只可能在这至多 $n$ 个点折，所以至多 $n+1$ 段。64 段要至少 63 个拐点，也就是至少 63 个神经元。实验二里「加宽」那一边把 $2k$ 个拐点都放在 0 到 1 之间（$j/(2k+1)$），所以正好 $2k+1$ 段。

### 推导 F：对折 $k$ 次得 $2^k$ 段（第 14 条）

在 $[0,1]$ 上，$2\,\mathrm{relu}(x)-4\,\mathrm{relu}(x-\tfrac12)$ 在 $x\le\tfrac12$ 时等于 $2x$，在 $x>\tfrac12$ 时等于 $2x-4x+2=2-2x$，值都在 $[0,1]$，所以外面那层 $\sigma$ 不改变它（实验里因此每层只用 2 个神经元：下一层读 $2a-4b$）。这个尖 $T$ 把 $[0,\tfrac12]$ 和 $[\tfrac12,1]$ 各线性地拉满 $[0,1]$。若 $T^{k}$ 有 $2^k$ 段且每段线性地拉满 $[0,1]$，则 $T^{k+1}=T\circ T^k$ 在每一段上又被 $T$ 分成两段、各自拉满 $[0,1]$，共 $2^{k+1}$ 段。$k=1$ 成立，归纳得证。相邻两段斜率一正一负，所以合并后段数不变。

### 推导 G：定理 4 的算术（第 20 条）

$n_0=2$，$L=4$，$n_1=n_2=n_3=n_4=8$：$\prod_{i=1}^{3}\lfloor 8/2\rfloor^{2}=16^3=4096$，$\sum_{j=0}^{2}\binom{8}{j}=1+8+28=37$，乘积 $151552$。折线图里 $N=8,16,24$ 分别是 $L=1,2,3$：$37$、$16\times37=592$、$256\times37=9472$。

### 推导 H：两个 ReLU 围不住（第 26 条）

$f(x)=c+v_1\,\mathrm{relu}(u_1)+v_2\,\mathrm{relu}(u_2)$，$u_i=a_i\cdot x+b_i$，分类看 $f>0$ 还是 $f\le0$（和实验一致，等于零归后一类）。要证：平面上任一点，在它所属那一类里都有一条射线伸到无穷远。

- $a_1,a_2$ 线性相关（含有零向量）：有方向 $d\ne0$ 使 $a_1\cdot d=a_2\cdot d=0$，$f(x+td)=f(x)$，整条直线都在同一类。
- 线性无关：$(u_1,u_2)$ 是平面的仿射坐标。保持 $u_2$ 不动，$f=\text{常数}+v_1\,\mathrm{relu}(u_1)$ 是 $u_1$ 的单调函数：$v_1\ge0$ 时 $u_1\to+\infty$ 方向 $f$ 不减、$u_1\to-\infty$ 方向不增；$v_1<0$ 反之。点属于 $f>0$ 就朝 $f$ 不减的方向走，属于 $f\le0$ 就朝不增的方向走，类不变，且走向无穷远。

所以每一类里没有有界的连通块；圆盘里的点所在那一类的地盘从圆盘伸到无穷远，必须穿过外圈圆环所在的环带。这说明理想形状下「围不住」；带噪声的 200 个点是否碰巧全对，推导不涵盖，课文只报实验里的数（N1）。（旧版用「最大值点只能落在折痕上」，漏了整块恒为常数的情形，核查 #4 指出后改成本证明。）

### 推导 I：三个 ReLU 围得住（第 27 条）

取单位向量 $a_1,a_2,a_3$ 互成 120°，偏置 0，$f(x)=c-\sum_i\mathrm{relu}(a_i\cdot x)$，$c>0$。对 $x=r\,u$，$S(u)=\sum_i\mathrm{relu}(a_i\cdot u)$ 满足 $\tfrac{\sqrt3}{2}\le S(u)\le1$（最大 1 在 $u$ 与某个 $a_i$ 同向或在两个正中间，最小 $\cos30°=\tfrac{\sqrt3}{2}$ 在离某个 $a_i$ 30° 处）。$f=c-rS(u)$：$r<c$ 时 $f\ge c-r>0$；$r>2c/\sqrt3$ 时 $f\le c-r\sqrt3/2<0$。沿一个方向的边界半径是 $c/S(u)$，介于 $c$ 与 $2c/\sqrt3$。取 $c=0.6$：半径 0.6 以内必为正，$2c/\sqrt3\approx0.69282$，0.70 以外必为负；半径 0.691、方向 30° 处 $f\approx0.0016>0$（核查复算），所以旧版「0.69 以外都为负」是错的，已改。装下半径 0.5 的圆盘，碰不到半径 0.8 的圆环。
