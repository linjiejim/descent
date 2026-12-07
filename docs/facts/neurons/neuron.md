# 事实底稿：一个神经元在算什么（`neurons/neuron`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天用 WebFetch 打开来源读到了后面附的原句（WebFetch 对超过 125 个字符的句子只给片段，片段照原样附上）。

来源简称：

- **CS231n**：Stanford CS231n 课程笔记「Neural Networks Part 1: Setting up the Architecture」，<https://cs231n.github.io/neural-networks-1/>（`math/vectors` 的第 17 条用的是同一页）。
- **D2L-LR**：Zhang、Lipton、Li、Smola，*Dive into Deep Learning* 网页版 2.1 节「Linear Regression」，<https://d2l.ai/chapter_linear-regression/linear-regression.html>。
- **D2L-MLP**：同一本书 4.1 节「Multilayer Perceptrons」，<https://d2l.ai/chapter_multilayer-perceptrons/mlp.html>。

没用上的：Rosenblatt 1958 年的感知机论文（*Psychological Review* 65(6)）这次打不开一手全文（几个镜像都是 403 或要登录），所以课文里不写感知机和任何历史归属；`curriculum.ts` 的关键词里有「感知机」，交付说明里提了。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 神经网络由许多神经元连成 | 定论 | CS231n「Layer-wise organization」第一句：「Neural Networks are modeled as collections of neurons that are connected in an acyclic graph.」 | 开 | 旁白 `hook`，第 1 章 `why`，片子开头的网络图（示意） |
| 2 | 一个神经元先把输入和自己的权重做点积，加上偏置，再过一个非线性函数 | 定论 | CS231n「Modeling one neuron」：「each neuron performs a dot product with the input and its weights, adds the bias and applies the non-linearity」 | 开 | 旁白 `inputs`、`sum`、`dot`、`gate`，课文开头，小结 |
| 3 | 这个非线性函数叫激活函数 | 定论 | CS231n 同节：「we model the firing rate of the neuron with an activation function f」 | 开 | 旁白 `act`，课文开头、`<Deeper>`「三种门的式子」，术语表 |
| 4 | 「神经网络」这个领域最初想给生物的神经系统建模，后来转向了工程上的效果 | 定论 | CS231n「Biological motivation and connections」第一段：「The area of Neural Networks has originally been primarily inspired by the goal of modeling biological neural systems,」「but has since diverged and become a matter of engineering and achieving good results in Machine Learning tasks.」 | 开 | 旁白 `borrow`（名字借自神经细胞），「哪里会错」第三条，小测 2 的选项和 hints |
| 5 | 人工神经元只是生物神经细胞一个很粗的模型：真的神经细胞种类很多、各有不同；树突自己就在做复杂的非线性计算；突触也不只是一个权重 | 定论 | CS231n「Coarse model」一段：「It's important to stress that this model of a biological neuron is very coarse:」「For example, there are many different types of neurons, each with different properties.」「The dendrites in biological neurons perform complex nonlinear computations.」「The synapses are not just a single weight, they're a complex non-linear dynamical system.」同段末：「be prepared to hear groaning sounds」「from anyone with some neuroscience background if you draw analogies between Neural Networks and real brains.」 | 开 | 旁白 `borrow`（比真的神经细胞简单得多），片子第 1 章的字，「哪里会错」第三条，小测 2 |
| 6 | 加权求和：每个输入乘上自己的权重，加起来，再加偏置。**本课把加上偏置之后的整个 $z=\mathbf w\cdot\mathbf x+b$ 叫加权求和**（课程的叫法，课文、旁白、实验、术语表一致）；它等于输入和权重的点积再加偏置 | 定论 | D2L-LR 2.1.4「Linear Regression as a Neural Network」：「which sums the weighted inputs, adds the bias \(b\), and emits」；点积的定义见 `math/vectors` 底稿第 4 条。推导 A | 开、推导 | 旁白 `sum`、`dot`，课文，`<Deeper>`，术语表 |
| 7 | 线性回归可以画成只有一个神经元（不过门）的网络；一个输入时，加权求和就是 ŷ = wx + b 那条直线 | 定论 | D2L-LR 图 2.1.7 的图注：「Linear regression is a single-layer neural network (a single artificial neuron).」推导 A | 开、推导 | 旁白 `line`，课文第一节，实验一「不过门」，小测 3 |
| 8 | sigmoid：$\sigma(z)=1/(1+e^{-z})$，把任何实数压到 0 和 1 之间（不含两端）；$\sigma(0)=0.5$；$z$ 越大越接近 1，越小越接近 0 | 定论 | CS231n：「The sigmoid non-linearity has the mathematical form σ(x) = 1 / (1 + e^{-x})」「it takes a real-valued number and "squashes" it into range between 0 and 1.」D2L-MLP 4.1.4：「The logistic sigmoid σ(z) = 1/(1 + e^{-z}) ∈ (0, 1)」。$\sigma(0)$ 和两端的极限：推导 B | 开、推导 | 旁白 `sig`，片子第 2 章，`<Deeper>` 的表，实验一、二 |
| 9 | ReLU：$\max(0, z)$，负数变成 0，正数原样通过 | 定论 | CS231n：「It computes the function f(x) = max(0, x).」「In other words, the activation is simply thresholded at zero」；D2L-MLP 4.1.2.2：「ReLU(z) = max(z, 0)」 | 开 | 旁白 `relu`，片子第 2、4 章，`<Deeper>` 的表，实验 |
| 10 | 阶跃：加权求和大于 0 输出 1，不然输出 0（$z=0$ 时取 0 是本课的约定） | 定论 | 定义（本课的约定，不是事实性断言） | 推导 | 旁白 `step`，`<Deeper>` 的表，实验 |
| 11 | 神经元的输出只由加权求和这一个数决定：加权求和一样，输出就一样（不管输入是什么） | 定论 | 输出 $=f(z)$，由第 2 条的结构直接得出 | 推导 | 旁白 `only`，片子第 2 章，实验一的提示 |
| 12 | 去掉门，神经元接得再多，算出来的还是原输入的一个加权求和（加一个常数） | 定论 | 推导 C；CS231n 同一个意思（讲两层时）：「if we left it out, the two matrices could be collapsed to a single matrix」「the predicted class scores would again be a linear function of the input」 | 推导、开 | 旁白 `why`，片子第 2 章末 |
| 13 | 两个输入、两个权重不全为 0 时，加权求和等于 0 的点是平面上一条直线；线的一边加权求和为正，另一边为负。输入多于两个时，是一个平的面 | 定论 | 推导 D | 推导 | 旁白 `zero`，`<Deeper>`，小结 |
| 14 | 沿着这条线走，加权求和不变，每一步和权重的点积是 0，所以线和权重（排成的箭头）垂直 | 定论 | 推导 D；点积为 0 就是垂直：`math/vectors` 底稿第 7 条 | 推导 | 旁白 `perp`，`<Deeper>`，`<Recall>` 的解释，实验二的箭头 |
| 15 | 权重的箭头转向，线跟着转；只改偏置，线平移（方向不变）；线离原点 $|b|/\lVert\mathbf w\rVert$ | 定论 | 推导 D | 推导 | 旁白 `move`，`<Deeper>` |
| 16 | 两个权重和偏置都乘以同一个正数：线不动，每个点判成什么不变，阶跃门的输出一点不变；每个点的加权求和放大同样倍数，sigmoid 在线两边变陡。乘负数：线不动，两边对调 | 定论 | 推导 E | 推导 | 小测 1，`<Deeper>` |
| 17 | 本课三种门都不减（加权求和变大，输出不会变小），所以「输出高过门在 0 处的值」正好是「加权求和大于 0」：阶跃输出 1、sigmoid 过半、ReLU 大于 0 是同一件事 | 定论 | 推导 F | 推导 | `<Deeper>`「三种门的式子」，实验二表格下的说明，课文 |
| 18 | 输出画成高度时：阶跃是一道陡直的台阶，sigmoid 是一道平滑的坡，ReLU 是沿着线折起的斜面；三种门转弯的地方都在加权求和 = 0 那条线上；顺着线的方向，高度不变 | 定论 | 推导 F | 推导 | 旁白 `tilt`、`along`，片子第 4 章 |
| 19 | 换门（任何门）都不会把线弄弯：输出相等的点总是一条或几条和分界线平行的直线。用本课这三种门，一个神经元判 1 判 0 的分界只能是一条直线 | 定论 | 推导 F | 推导 | 旁白 `unbent`，片子第 4 章的字，课文，「哪里会错」第一条，小结 |
| 20 | 「与」（两个都是 1 才是 1）：权重 (1, 1)、偏置 −1.5，四个角全对，线切掉 (1, 1) 那个角；「或」（有一个是 1 就是 1）：偏置改成 −0.5，线往 (0, 0) 那边平移，四个角全对 | 定论 | 代码 N4；推导 G | 推导 | 旁白 `andor`，片子第 4 章，实验二 |
| 21 | 「异或」（两个不一样才是 1）没有一条直线能分开；一个神经元（本课三种门）最多判对 4 个角里的 3 个 | 定论 | 推导 H；D2L-MLP 4.1：「we prove that no linear model can solve the four-point XOR problem」，图 4.1.2 的图注：「so no straight line separates the classes」。代码 N5 | 推导、开 | `<Predict>`，`<Deeper>`，实验二的提示，课文 |
| 22 | 门要是中间高、两边低，一个神经元判 1 的地方可以是两条平行线之间的带子，异或就分得开 | 定论 | 推导 I | 推导 | `<Deeper>`（说明第 21 条的条件） |
| 23 | 把几个神经元接起来能分开异或（一种办法）；把输入换成别的特征也能（`generalize/decision-boundary` 的做法） | 定论 | 推导 J；换特征：`generalize/decision-boundary` 的小测（特征 $(x_1-x_2)^2$，阈值 0.5），推导 J 也验了一遍 | 推导 | 旁白 `more`，「哪里会错」第一条，`<Deeper>` |
| 24 | 阶跃门的斜率在 0 处没有定义，别处都是 0：梯度下降算出的梯度都是 0，指不出往哪拧 | 定论 | 推导 K | 推导 | 「哪里会错」第二条 |
| 25 | sigmoid 处处有不为 0 的斜率（$\sigma' = \sigma(1-\sigma)$）；ReLU 在加权求和大于 0 的一侧斜率是 1（小于 0 的一侧是 0） | 定论 | D2L-MLP 4.1.4：「has derivative σ'(z) = σ(z)(1 - σ(z)) ≤ 1/4」；推导 K | 开、推导 | 「哪里会错」第二条 |
| 26 | 一个输入时，加权求和在 $x=-b/w$ 处等于 0（门在那里转弯）；权重的正负定哪边输出高；sigmoid 从 0.1 升到 0.9，$z$ 要走 $2\ln 9\approx4.39$，$x$ 要走 $4.39/|w|$，权重离 0 越远越陡；ReLU 过了门槛斜率是 $|w|$ | 定论 | 推导 L；代码 N6 | 推导 | 课文第一节，`<Deeper>`，实验一的读数和提示 |
| 27 | `<Recall>`：(3, 1) 和 (−1, 3) 的点积是 0（垂直）；和 (1, 3) 是 6；和 (−3, −1) 方向相反，点积是 −10 | 定论 | 推导 M；点积为 0 就是垂直、方向相反点积为负：`math/vectors` 底稿第 7 条 | 推导 | `<Recall>` |

写法提醒：

- 第 6 条是课程的叫法：「加权求和」包括加上偏置这一步（片子：「再加一个和输入无关的数，叫偏置。这一步叫加权求和」），全课保持这个意思；不要一会儿指含偏置、一会儿指不含。
- 第 19、21 条的条件要说出口：「用这三种门」「本课这三种门」。换门不会把线弄弯对任何门都成立（推导 F），「只能一条直线分两半」只对不减的门成立（推导 I 的反例）。片子屏幕上写「这三种门的神经元，只能用一条直线分两半」。
- 第 23 条：接起来是「一种办法」，不是唯一办法（换特征也行），旁白和课文都这么说。
- 第 15 条：「拧权重，线就转」不对：两个权重同比例放大、偏置不变时，线是平移的（离原点 $|b|/\lVert\mathbf w\rVert$ 变了）。所以说「权重的箭头转向，线跟着转」。
- 第 26 条：「权重越大越陡」不对（负的权重绝对值越大越陡），写「权重离 0 越远」。阶跃门没有「陡不陡」，课文说「sigmoid 和 ReLU 转得越陡」。
- 第 4、5 条：说「名字和最初的灵感来自神经细胞」「很粗的模型」，不说「模拟大脑」，也不说「和大脑没关系」。
- 第 21 条是 `<Predict>` 押的：片子讲了「门不弯线」「这三种门的神经元只能用一条直线分两半」，演示了与、或，但不讲异或分不分得开、最多几个（`film.test.ts` 断言旁白和字幕里没有）。
- 不写感知机、McCulloch–Pitts、Minsky–Papert 这些历史：一手来源这次打不开。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/neurons/neuron.ts` 算；测试在 `src/widgets/neurons/neuron.test.tsx`（实验和课文）和 `src/films/neurons/neuron/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 片子和课文的例子：权重 (1, 1)，偏置 −1.5，输入 (1, 0)：$1\times1+0\times1+(-1.5)=-0.5$ | `weightedSum(AND_W, EXAMPLE_X, AND_B)`；`neuronValue("exWork")` | 两个测试文件都断言 |
| N2 | −0.5 过三种门：阶跃 0，sigmoid $1/(1+e^{0.5})\approx0.3775$，显示 0.38，ReLU 0 | `gate(…, -0.5)`，`f2` | 两个测试文件 |
| N3 | 四个角的加权求和：(0, 0) −1.5，(0, 1) −0.5，(1, 0) −0.5，(1, 1) 0.5；(1, 0)、(0, 1) 一样 | `weightedSum` | `film.test.ts` |
| N4 | 「与」：(1, 1, −1.5) 判对 4 个，只有 (1, 1) 在加权求和大于 0 的一边；「或」：(1, 1, −0.5) 判对 4 个，只有 (0, 0) 在另一边 | `score`、`says` | 两个测试文件 |
| N5 | 「异或」：实验二三个滑条（各 −3 到 3，一格 0.1，共 61³ = 226,981 种设置）全部试一遍，最多判对 3 个；「与」「或」最多 4 个。「或」的设置判「异或」正好 3 个 | `bestOnSliders`，`XOR_BEST = 3` | `neuron.test.tsx` |
| N6 | 实验一开始时权重 2、偏置 −2：门槛 $x=1$；sigmoid 从 0.1 到 0.9，$z$ 走 $2\ln9 = 4.394$（显示 4.39），$x$ 走 $4.394/2=2.197$（显示 2.20）；测试还验了这两点的 sigmoid 正好是 0.1 和 0.9 | `threshold`，`sigmoidWidth` | `neuron.test.tsx` |
| N7 | 小测 1：权重和偏置乘以 10，(1, 1) 的加权求和从 0.5 变成 5，sigmoid 从 $0.6225$（0.62）变成 $0.9933$（0.99）；分界线两端点、每个角判成什么、阶跃的输出都不变 | `neuronValue("topSig")` 等，`boundary` | `neuron.test.tsx` |
| N8 | 实验二开始：目标「与」，权重 (1, 1)，偏置 −0.5（「或」的设置），判对 2 个，(0, 1)、(1, 0) 判错 | `START2`，`score` | `neuron.test.tsx` |
| N9 | 分界线和权重垂直：几组 (w, b) 下，`boundary` 两端点的加权求和都是 0，两端点之差和权重的点积是 0；原点到线的垂足离原点 $|b|/\lVert\mathbf w\rVert$ | `boundary`，`footOfOrigin` | 两个测试文件 |
| N10 | 片子第 3 章「权重转向」「拧偏置」时的设置：权重 (1.6, 0.45)，偏置 −0.8；线仍和权重垂直 | `Film.tsx` 的 `neuronAt` | `film.test.ts` 验这几组 |

## 推导

### 推导 A：加权求和就是点积加偏置（第 6、7 条）

$n$ 个输入 $\mathbf x=(x_1,\dots,x_n)$、权重 $\mathbf w=(w_1,\dots,w_n)$、偏置 $b$：$z = w_1x_1+\dots+w_nx_n+b$。前面的和正是点积 $\mathbf w\cdot\mathbf x$（同一个位置相乘再相加），所以 $z=\mathbf w\cdot\mathbf x+b$。一个输入时 $z = w x + b$，和 `fit/model` 的直线 $\hat y = wx+b$ 是同一个式子；不过门（输出 $=z$）的神经元就是这条直线。

### 推导 B：sigmoid 的几个值（第 8 条）

$\sigma(0)=1/(1+e^0)=1/2$。$z\to+\infty$ 时 $e^{-z}\to0$，$\sigma\to1$；$z\to-\infty$ 时 $e^{-z}\to\infty$，$\sigma\to0$。$e^{-z}>0$，所以 $0<\sigma(z)<1$。$\sigma(-0.5)=1/(1+e^{0.5})=1/2.6487=0.3775$。

### 推导 C：去掉门，接多少层还是一个加权求和（第 12 条）

一层不过门的神经元，第 $j$ 个输出是 $h_j=\mathbf w_j\cdot\mathbf x+b_j$。下一层（也不过门）的一个神经元算 $y=\sum_j v_jh_j+c=\sum_j v_j(\mathbf w_j\cdot\mathbf x+b_j)+c=\big(\sum_j v_j\mathbf w_j\big)\cdot\mathbf x+\big(\sum_j v_jb_j+c\big)$，还是原输入 $\mathbf x$ 的一个加权求和加一个常数。层数再多，每次代进去都是这个形状（归纳）。

### 推导 D：分界线是直线、和权重垂直、偏置平移（第 13–15 条）

$w_1,w_2$ 不全为 0 时，$w_1x_1+w_2x_2+b=0$ 是平面上一条直线（一次方程）。$z$ 是 $\mathbf x$ 的连续函数，在线上为 0，线的两侧分别为正、为负（$z$ 沿 $\mathbf w$ 方向每走单位长度增加 $\lVert\mathbf w\rVert$）。

取线上两点 $p,q$：$\mathbf w\cdot p+b=0=\mathbf w\cdot q+b$，相减得 $\mathbf w\cdot(p-q)=0$。$p-q$ 是沿线走的一步；它和 $\mathbf w$ 的点积为 0，两者都不是零向量，所以垂直。

线的方向由「和 $\mathbf w$ 垂直」决定，所以 $\mathbf w$ 的箭头转了，线跟着转；只改 $b$，方向不变，线平移。原点到线的垂足是 $-b\,\mathbf w/\lVert\mathbf w\rVert^2$（代进去 $z=-b+b=0$，且它和 $\mathbf w$ 共线），离原点 $|b|/\lVert\mathbf w\rVert$。同比例放大 $\mathbf w$、$b$ 不变，这个距离变小：线平移而不是转，所以不能说「拧权重线就转」。

输入多于两个时，$\mathbf w\cdot\mathbf x+b=0$ 是 $n$ 维空间里的一个超平面（「平的面」），同样和 $\mathbf w$ 垂直。

### 推导 E：三个数同乘一个数（第 16 条）

$(c\mathbf w)\cdot\mathbf x+cb=c\,z$。$c>0$：$cz=0\iff z=0$，线不变；$cz>0\iff z>0$，判成什么不变；阶跃只看正负，输出不变。离线同样远的点，$|z|$ 变成 $c$ 倍，sigmoid 更接近 0 或 1：(1, 1) 处 $z=0.5$，$\sigma(0.5)=0.6225$；乘以 10 后 $z=5$，$\sigma(5)=0.9933$。$c<0$：线不变，$cz$ 和 $z$ 异号，两边对调。

### 推导 F：门只改线两边的输出，不弯线（第 17–19 条）

输出 $=f(z)$ 只依赖 $z$；$z$ 在每条和分界线平行的直线上是常数（推导 D：沿线方向 $z$ 不变），所以输出在这些直线上也是常数：画成高度时，顺着线的方向高度不变；转折（阶跃的跳变、sigmoid 的拐点 $z=0$、ReLU 的折痕）都在 $z=0$ 那条线上。对任何门，「输出 $=c$」的点集是 $\{\mathbf x: z\in f^{-1}(c)\}$，即若干条和分界线平行的直线：门不会把线弄弯。

三种门都不减。阶跃：$z\le0$ 时 0，$z>0$ 时 1；sigmoid 严格递增（推导 K 的 $\sigma'>0$）；ReLU：$z\le0$ 时 0，$z>0$ 时等于 $z$。于是 $f(z)>f(0)\iff z>0$：阶跃 $f(0)=0$，输出 1 当且仅当 $z>0$；sigmoid $f(0)=0.5$，过半当且仅当 $z>0$；ReLU $f(0)=0$，大于 0 当且仅当 $z>0$。判 1 的区域都是 $z>0$ 那一侧的半平面，分界只能是一条直线。

### 推导 G：与、或（第 20 条）

$\mathbf w=(1,1)$，$b=-1.5$：四个角 $z$ 分别是 $-1.5,-0.5,-0.5,0.5$，只有 (1, 1) 大于 0，正是「与」。$b=-0.5$：$z$ 是 $-0.5,0.5,0.5,1.5$，只有 (0, 0) 不大于 0，正是「或」。$b$ 从 $-1.5$ 变到 $-0.5$，线 $x_1+x_2=-b$ 从 $x_1+x_2=1.5$ 移到 $x_1+x_2=0.5$，朝 (0, 0) 那边（左下）平移。

### 推导 H：异或最多对 3 个（第 21 条）

假设某组 $w_1,w_2,b$ 四个角全对：(0, 0) 判 0：$b\le0$；(0, 1) 判 1：$w_2+b>0$；(1, 0) 判 1：$w_1+b>0$；(1, 1) 判 0：$w_1+w_2+b\le0$。中间两式相加：$w_1+w_2+2b>0$，即 $w_1+w_2+b>-b\ge0$，和最后一式矛盾。所以不存在。（推导 F：这三种门判 1 判 0 都按 $z>0$，所以对三种门都成立。）3 个做得到：$\mathbf w=(1,1)$、$b=-0.5$（「或」）在 (0, 0)、(0, 1)、(1, 0) 上对，只错 (1, 1)。代码 N5 在实验的全部滑条设置上验证了最多 3 个。

### 推导 I：中间高的门能做异或（第 22 条）

取门 $f(z)=e^{-z^2}$（中间高、两边低，不是本课的门），$\mathbf w=(1,1)$，$b=-1$，判 1 的条件定为 $f(z)>0.5$。四个角 $z=-1,0,0,1$，$f=0.37,1,1,0.37$：只有 (0, 1)、(1, 0) 大于 0.5，正是异或。判 1 的区域 $|z|<\sqrt{\ln2}$ 是两条平行线之间的带子。

### 推导 J：接起来、换特征都能做异或（第 23 条）

接起来（都用阶跃门）：$h_1=\text{step}(x_1+x_2-0.5)$（「或」），$h_2=\text{step}(x_1+x_2-1.5)$（「与」），$y=\text{step}(h_1-h_2-0.5)$。四个角：(0, 0)：$h=(0,0)$，$y=\text{step}(-0.5)=0$；(0, 1)、(1, 0)：$h=(1,0)$，$y=\text{step}(0.5)=1$；(1, 1)：$h=(1,1)$，$y=\text{step}(-0.5)=0$。正是异或。

换特征：用 $u=(x_1-x_2)^2$ 当唯一的输入，四个角 $u=0,1,1,0$，一个神经元 $\text{step}(u-0.5)$ 就分开了。

### 推导 K：三种门的斜率（第 24、25 条）

阶跃在 $z\ne0$ 处是常数，导数 0；在 $z=0$ 处不连续，没有导数。用它的神经元，损失对权重的偏导 $\partial L/\partial w_i=\partial L/\partial\text{out}\cdot f'(z)\cdot x_i$，在 $z\ne0$ 处 $f'(z)=0$，所以是 0：梯度下降每一步都不动（指不出方向）；把权重拧一点点，$z$ 不过 0 时输出不变，过 0 时突然跳。sigmoid：$\sigma'(z)=e^{-z}/(1+e^{-z})^2=\sigma(z)(1-\sigma(z))$，两个因子都在 0 和 1 之间（不含两端），所以处处大于 0。ReLU：$z>0$ 时导数 1，$z<0$ 时 0（$z=0$ 处没有导数）。

### 推导 L：一个输入的门槛和陡度（第 26 条）

$z=wx+b=0\iff x=-b/w$（$w\ne0$；$w=0$ 时 $z=b$ 处处一样，没有门槛）。$w>0$ 时 $x$ 越大 $z$ 越大，门槛右边输出高；$w<0$ 时反过来。$\sigma(z)=0.1\iff z=-\ln9$，$\sigma(z)=0.9\iff z=\ln9$，宽 $2\ln9=4.394$；$z=wx+b$，$x$ 的宽度 $4.394/|w|$，$|w|$ 越大越窄（越陡）。ReLU 在 $z>0$ 一侧输出 $wx+b$，$x$ 每向这一侧走 1，输出大 $|w|$。阶跃的跳变本身没有宽度。

### 推导 M：回想题（第 27 条）

$(3,1)\cdot(-1,3)=-3+3=0$；$(3,1)\cdot(1,3)=3+3=6$；$(3,1)\cdot(-3,-1)=-9-1=-10$，且 $(-3,-1)=-1\times(3,1)$，方向正好相反。
