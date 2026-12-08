# 事实底稿：偏导、梯度与链式法则（`math/chain-rule`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（网页用 curl 取下全文再按关键词找，引文照原文抄）。

来源简称：

- **OS1-3.1**：OpenStax《Calculus Volume 1》3.1 节「Defining the Derivative」，<https://openstax.org/books/calculus-volume-1/pages/3-1-defining-the-derivative>。
- **OS1-3.6**：OpenStax《Calculus Volume 1》3.6 节「The Chain Rule」，<https://openstax.org/books/calculus-volume-1/pages/3-6-the-chain-rule>。
- **OS1-4.2**：OpenStax《Calculus Volume 1》4.2 节「Linear Approximations and Differentials」，<https://openstax.org/books/calculus-volume-1/pages/4-2-linear-approximations-and-differentials>。
- **OS3-4.3**：OpenStax《Calculus Volume 3》4.3 节「Partial Derivatives」，<https://openstax.org/books/calculus-volume-3/pages/4-3-partial-derivatives>。
- **OS3-4.5**：OpenStax《Calculus Volume 3》4.5 节「The Chain Rule」，<https://openstax.org/books/calculus-volume-3/pages/4-5-the-chain-rule>。
- **OS3-4.6**：OpenStax《Calculus Volume 3》4.6 节「Directional Derivatives and the Gradient」，<https://openstax.org/books/calculus-volume-3/pages/4-6-directional-derivatives-and-the-gradient>。
- **DLB4**：Goodfellow, Bengio, Courville,《Deep Learning》（MIT Press, 2016）第 4 章「Numerical Computation」4.3 节，网页版 <https://www.deeplearningbook.org/contents/numerical.html>。
- **DLB6**：同书第 6 章「Deep Feedforward Networks」（开头一节和 6.5.2「Chain Rule of Calculus」），<https://www.deeplearningbook.org/contents/mlp.html>。
- **DLB11**：同书第 11 章「Practical Methodology」11.5 节「Debugging Strategies」，<https://www.deeplearningbook.org/contents/guidelines.html>。
- **引擎**：本课程的 `src/engine/` 和 AUTHORING「引擎 → 能训多大」那张实测表。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 一个输入的函数在一点的导数，就是函数图像在这一点的切线的斜率，也就是这一点的瞬时变化率 | 定论 | OS1-3.1：「The slope of the tangent line at a is the rate of change of the function at a」；同节 Definition：「The instantaneous rate of change of a function f(x) at a value a is its derivative f′(a).」 | 开 | 旁白 `hook`、画面「导数：这一点的斜率」、`<Recall>` |
| 2 | 导数说明输入的一点点变化在输出里被放大或缩小成几倍：$f(x+\varepsilon)\approx f(x)+\varepsilon f'(x)$。所以导数不为 0 时，导数为负，输入往大的一边挪一点点，函数值变小；挪得足够小，往导数符号的反方向挪，函数值一定变小。导数为 0 时不能这样说（$x^2$ 在 0 处导数为 0，往两边挪都变大；$x^3$ 在 0 处导数为 0，却可以往左挪变小） | 定论 | DLB4 4.3 节：「The derivative f′(x) gives the slope of f(x) at the point x. In other words, it specifies how to scale a small change in the input to obtain the corresponding change in the output: f(x + ε) ≈ f(x) + εf′(x).」「we know that f(x − ε sign(f′(x))) is less than f(x) for small enough ε」 | 开 | 旁白 `hook`、`nudge`、`pass`（「放大到约两倍」「缩小到约四分之一」）、`<Recall>` 的解释、小测 3 的提示 |
| 3 | 偏导：别的自变量都当常数，只让一个变，对它求导；定义 $\partial f/\partial x=\lim_{h\to0}\big(f(x+h,y)-f(x,y)\big)/h$。几何上是沿这个变量的方向切开曲面，切出来的曲线在这一点的切线斜率 | 定论 | OS3-4.3 式 (4.12)：「∂f/∂x = lim h→0 (f(x+h,y) − f(x,y))/h」；同节：「treat all independent variables, other than the variable with respect to which we are differentiating, as constants」；同节的切片说明：固定 y，函数 $z=f(x,y_0)$ 是曲面被平面 $y=y_0$ 截出的曲线，$\partial f/\partial x$ 是这条曲线在该点的切线斜率（课文只用这层意思；该节另有一句说切线「平行于 x 轴」，三维里有坡的切线不会与水平的 x 轴平行，那句不引）。DLB4：「The partial derivative ∂/∂xi f(x) measures how f changes as only the variable xi increases at point x.」 | 开 | 课文、旁白 `slice`、`other`、`ask`、术语「偏导」、`<Deeper>`「为什么梯度 · 方向…」 |
| 4 | 梯度：各个偏导排成的向量 $\nabla f=(\partial f/\partial x,\ \partial f/\partial y)$ | 定论 | OS3-4.6 Definition（式 4.39）：「The vector ∇f(x, y) is called the gradient of f and is defined as ∇f(x, y) = fx(x, y) i + fy(x, y) j」；DLB4：「the gradient of f is the vector containing all the partial derivatives」 | 开 | 课文、旁白 `grad`、画面 Term「梯度」 |
| 5 | 函数可微时，沿长度为 1 的方向（单位方向；方向的长度加倍，点积也加倍）$u=(\cos\theta,\sin\theta)$ 的斜率（方向导数）等于各偏导乘方向的分量再相加，也就是梯度和 $u$ 的点积：$D_uf=f_x\cos\theta+f_y\sin\theta=\nabla f\cdot u$ | 定论 | OS3-4.6 Theorem 4.12（式 4.37）：「assume that fx and fy exist and f(x, y) is differentiable everywhere. Then the directional derivative of f in the direction of u = cos θ i + sin θ j is given by Du f(x, y) = fx(x, y) cos θ + fy(x, y) sin θ.」式 (4.38)：「Du f(x, y) = ∇f(x, y) · u」。DLB4：「Using the chain rule, we can see that ∂/∂α f(x + αu) evaluates to uᵀ∇x f(x) when α = 0.」推导 C | 开、推导 | 课文、旁白 `why`、实验一的两个读数、`<Deeper>` |
| 6 | 梯度不为零时，方向和梯度同向，起点处的方向导数（斜率）最大，不是走完一段后函数值变得最多，最大值是梯度的长度；方向和梯度相反，方向导数最小，是梯度长度的相反数；梯度为零时，各个方向的方向导数都是 0 | 定论 | OS3-4.6 Theorem 4.13：「If ∇f(x0, y0) = 0, then Du f(x0, y0) = 0 for any unit vector u. If ∇f(x0, y0) ≠ 0, then Du f(x0, y0) is maximized when u points in the same direction as ∇f(x0, y0). The maximum value of Du f(x0, y0) is ‖∇f(x0, y0)‖. … minimized when u points in the opposite direction from ∇f(x0, y0). The minimum value … is −‖∇f(x0, y0)‖.」DLB4：「the gradient points directly uphill, and the negative gradient points directly downhill」 | 开 | 课文、旁白 `arrow`、`max`、`perp`、实验一的提示、小测 1 |
| 7 | 梯度不为零时（偏导连续），梯度和这一点所在的等高线垂直；沿等高线的切线方向，方向导数是 0 | 定论 | OS3-4.6 Theorem 4.14：「If ∇f(x0, y0) ≠ 0, then ∇f(x0, y0) is normal to the level curve of f at (x0, y0).」本课函数的验证见推导 C | 开、推导 | 课文、旁白 `perp`、第 5 步「排成梯度」的说明、实验一的提示 |
| 8 | 一层的输出是下一层的输入，这样的函数叫复合函数，$h(x)=f(g(x))$ | 定论 | OS1-3.6：「the derivative of the composite function h(x) = (f ∘ g)(x) = f(g(x))」；DLB6 开头：「we might have three functions f(1), f(2), and f(3) connected in a chain, to form f(x) = f(3)(f(2)(f(1)(x)))」，并把 f(1) 叫第一层 | 开 | 课文、旁白 `nested`、术语「复合函数」 |
| 9 | 链式法则（每一层在它收到的点上都可导时）：复合函数的导数等于外层的导数（取在里层的值上）乘以里层的导数，$h'(x)=f'(g(x))\,g'(x)$；三层就是三个因子 $k'(x)=h'(f(g(x)))\,f'(g(x))\,g'(x)$，层数再多照样乘下去 | 定论 | OS1-3.6 Rule（式 3.17）：「the derivative of the composite function h(x) = f(g(x)) is given by h′(x) = f′(g(x))g′(x)」；同节：「the derivative of a composite function is the derivative of the outer function evaluated at the inner function times the derivative of the inner function」；「Chain Rule for a Composition of Three Functions … k′(x) = h′(f(g(x)))f′(g(x))g′(x)」「(Similarly, the derivative of the composition of four functions has four parts, and so on.)」DLB6 6.5.2：「dz/dx = dz/dy · dy/dx」 | 开 | 课文、旁白 `rule`、`where`、术语「链式法则」、`<Deeper>` 第二段 |
| 10 | 外层的导数要取在里层的值上，不是取在原来的输入上（「取在这一层收到的那个数上」）。OpenStax 也专门提醒：不要在导数上再求导数的值 | 定论 | OS1-3.6：「the derivative of the outer function evaluated at the inner function」；Note：「remember that we never evaluate a derivative at a derivative」。本课的例子见推导 B、G | 开、推导 | 旁白 `where`、画面第 3 章末、课文「哪里会错」第 1 条、`<Predict>` |
| 11 | 一个自变量通过几条路影响输出时（$z=f(x(t),y(t))$），每条路各乘一遍，再把几条路加起来：$dz/dt=\partial z/\partial x\cdot dx/dt+\partial z/\partial y\cdot dy/dt$ | 定论 | OS3-4.5 Theorem 4.8（式 4.29）：「z = f(x(t), y(t)) is a differentiable function of t and dz/dt = ∂z/∂x · dx/dt + ∂z/∂y · dy/dt」；DLB6 式 (6.45)：「∂z/∂xi = Σj ∂z/∂yj ∂yj/∂xi」 | 开 | 旁白 `general`、画面「两条路：各乘各的，再加起来」、`<Deeper>` 第二段 |
| 12 | 用「拧一点点」近似导数（有限差分）：$f'(x)\approx\big(f(x+\varepsilon)-f(x)\big)/\varepsilon$；它常被用来核对算出来的导数对不对；它一次只能得到一个导数 | 定论 | DLB11 11.5 节：「One way to verify that these derivatives are correct is to compare the derivatives computed by your implementation of automatic differentiation to the derivatives computed by finite differences.」式 (11.6)「f′(x) ≈ (f(x + ε) − f(x))/ε」；「Unfortunately, finite differencing only allows us to take a single derivative at a time.」 | 开 | 旁白 `check`、`checked`、实验二第 6 步、`<Deeper>` 第二段 |
| 13 | 用有限差分求 $n$ 个旋钮的全部偏导，至少要在原来那一点之外再把函数算 $n$ 遍（每个旋钮拧一次） | 定论 | 推导 I（由第 12 条：一次一个） | 推导 | `<Deeper>` 第二段（「旋钮有成千上万个，就要把函数重算成千上万遍」） |
| 14 | 切线（线性近似）只在离这一点很近时准：$f(a+dx)\approx f(a)+f'(a)\,dx$，$dx$ 小才成立；线性函数例外（切线处处精确）。本课的切片 $\sqrt{3+x^2}$ 是弯的，所以课文只说「本例」从 1 拧到 2 已有可见误差，不说成一般规律 | 定论 | OS1-4.2：「if dx is small, f(a + dx) ≈ L(a + dx) = f(a) + f′(a)(a + dx − a)」；本课的例子见推导 H | 开、推导 | 课文「哪里会错」第 2 条、小测 3 |
| 15 | （只对固定斜率的算例）$n$ 个都等于 $k$ 的斜率乘起来是 $k^n$；一般地，沿单一路径连乘，缩小还是放大要看层数和每个因子的大小，不能只看因子是否大于 1（$0.9999^{20}\approx0.998$；$0.1\times2^{20}\approx10.5$ 万，仍然很大；$(-2)^{20}=1048576$ 是负斜率的例子）。本课的算例：$0.5^{10}=1/1024\approx0.000977$，$0.5^{20}\approx9.5\times10^{-7}$（不到百万分之一），$2^{20}=1048576$（超过一百万） | 定论 | 推导 E | 推导 | 旁白 `long`、小测 2、「哪里会错」第 3 条 |
| 16 | 神经网络最常见的结构就是把函数一层套一层连起来；本课程后面的亲手训练默认用 S 一档或更小（S 一档在基准配置：词表 25，实有 50,204 个参数）；这只是基准配置，不是每个后续实验的实测规格，旁白只说「成千上万个数」 | 定论 | DLB6 开头：「These chain structures are the most commonly used structures of neural networks.」；AUTHORING「能训多大」表与 [S 档基准实测](../../../scripts/bench/results/node.json)；训练时对参数求损失的导数见 [PyTorch 优化模型参数](https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html) | 开 | 旁白 `many`（「要调成千上万个数」）与 `loss`（「损失是这些旋钮的函数，还一层套一层」） |
| 17 | 本课的函数 $f(\text{甲},\text{乙})=\sqrt{1+\text{甲}^2+2\,\text{乙}^2}$ 是个碗：处处 $\ge 1$，只在 (0, 0) 等于 1；处处可微；等高线（$f=c$，$c>1$ 时）是椭圆 $\text{甲}^2+2\,\text{乙}^2=c^2-1$；$c=1$ 时只是谷底一个点，$c<1$ 没有点 | 定论 | 推导 A | 推导 | 课文、旁白 `bowl`、实验一、两个实验的 `Source` |
| 18 | 本课的函数一层层算：平方；$q=1+s+2t$；开根号。每层在 (1, 1) 收到的数和斜率：平方收到 1，斜率 2；加起来对 $s$ 的斜率 1、对 $t$ 的斜率 2；开根号收到 4，斜率 $1/(2\sqrt4)=0.25$。甲的偏导 $2\times1\times0.25=0.5$，乙的偏导 $2\times2\times0.25=1$；和直接对式子求导的 $\text{甲}/\sqrt{q}$、$2\,\text{乙}/\sqrt{q}$ 相同 | 定论 | 推导 B | 推导 | 课文、旁白 `other`、`nudge`、`pass`、`product`、`yi`、实验二 |
| 19 | 反向传播是按链式法则计算导数的一种算法（按一种高效的顺序组织计算）；本课只在 `<Deeper>` 里点名，指向后面的课 | 定论 | DLB6 6.5.2：「Back-propagation is an algorithm that computes the chain rule, with a specific order of operations that is highly efficient.」 | 开 | `<Deeper>` 第二段末句（「机器怎么用链式法则把所有旋钮的偏导都求出来，是计算图和反向传播两节的事」） |

写法提醒：

- 第 3 条：课文和旁白说偏导是「只拧一个旋钮时，函数值变得多快」「切出来的曲线在这一点的斜率」，和 `fit/gradient-descent` 的叫法一样（那一课：「别的不动，只把它拧大一点点，损失变大还是变小，变得多快。这个变化率叫偏导」）。
- 第 5、6 条：「方向」都指长度为 1 的方向（单位向量）。课文、`<Deeper>` 写明了，旁白 `why`、画面上方向箭头一直标「长 1」。「最陡」说的是脚下这一点的斜率（起点斜率），不是走一段之后的函数值；梯度为零（谷底）时没有哪个方向最陡，夹角推导只用于梯度不为零。不要写「梯度指向最低点 / 最高点」：它只说明这一点附近哪边最陡；小测 1 的错项就是这个误解（朝谷底走的斜率 −1.061，不如反着梯度的 −1.118）。
- 第 9、10 条是这节课押注题押的地方：`<Predict>` 把乙从 1 拧到 2，问甲的偏导怎样。片子讲了「斜率取在收到的数上」（在 (1, 1)，收到 4），没有讲乙 = 2 的情形；`film.test.ts` 断言旁白和字幕里没有 0.316、0.158、10 这些数。
- 第 11 条：只有同一个旋钮经几条路到同一个输出时才把各条路加起来；甲、乙是两个不同的偏导，各算各的，不相加。只在旁白 `general` 和 `<Deeper>` 里点一句：本课的函数里每个旋钮只有一条路，所以实验里不出现「加起来」。
- 第 12、13 条：「机器怎么一次求出全部偏导」是 `training/autograd`、`training/backprop` 两节的事（课程安排，不是事实断言），本课不讲反向传播的算法和代价，只说「拧一点点」一次只得到一个。
- 第 15 条只讲乘法本身。很多层连乘在训练深网络时会带来什么（梯度消失、爆炸），这一课不讲，留给后面的课。
- 第 16 条：「上一节的函数只有一个输入」是课程安排（`math/derivatives` 讲一个输入的函数，OUTLINE「站在这一点，往哪边走会变小」），不是事实断言。

## 实验和片子里的数（代码算，测试守着）

函数值、斜率和乘积由 `src/widgets/math/chain.ts` 计算。正文的读数由 `ChainNumbers.tsx` 格式化，实验二在 `ChainStepThrough.tsx` 格式化。影片的显示精度和数字出现的时间由 `Film.tsx` 与 `timing.json` 决定。测试在 `src/widgets/math/chain-rule.test.tsx`（实验和课文）和 `src/films/math/chain-rule/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 在 (1, 1)：$s=t=1$，$q=4$，$f=2$ | `layers(1, 1)` | 两个测试文件都断言 |
| N2 | 在 (1, 1)：各层斜率 2、2、1、2、0.25；甲的偏导 0.5，乙的偏导 1；梯度 (0.5, 1) | `partials(1, 1)` | 断言；并在整个 −2…2、步长 0.5 的网格上和「只动一个旋钮」的中心差分对照（误差小于 1e−7） |
| N3 | 梯度的长度 $\sqrt{0.5^2+1^2}=\sqrt{1.25}\approx1.118$（片子念「约一点一二」、显示 1.12），方向约 63° | `gradient(1, 1)` | 断言 1.118、63°；在 0.25° 的网格上找最大的方向导数，等于梯度的长度 |
| N4 | 实验一：沿任何方向「测出来的斜率」（往前往后各走 $10^{-5}$ 的中心差分，除以前后两点相距 $2\times10^{-5}$）和「梯度 · 方向」在显示的三位小数上一致（81 个站位 × 整圈每度 29,160 组，底层最大差约 $4.5\times10^{-11}$，例如 (1, 1)、35° 为 0.983152458489 与 0.983152458496）；这是近似测得，不是同一个数 | `measuredSlope`、`directional` | 网格上每 5° 断言，误差小于 1e−6 |
| N5 | 反着梯度走的斜率 −1.118；正对谷底 (0, 0) 走（225°）的斜率 $-1.5/\sqrt2\approx-1.061$ | `directional(1, 1, …)` | 断言（小测 1 的提示） |
| N6 | `<Predict>`：甲还是 1，乙从 1 拧到 2：甲路径的前两个斜率因子不变（2、1），开根号收到 $q=10$，斜率 $1/(2\sqrt{10})\approx0.158$，甲的偏导 $1/\sqrt{10}\approx0.316$，变小 | `layers(1, 2)`、`partials(1, 2)` | 断言 10、0.158、0.316；断言乙 = 2 在实验二的滑条网格上 |
| N7 | 取错地方：开根号的斜率取在甲的值 1 上是 $1/(2\sqrt1)=0.5$，乘出来甲的偏导成了 1，大了一倍 | `ChainNumbers` 的 `wrongRoot`、`wrongD甲` | 断言 0.5、1、两倍 |
| N8 | 拧一点点（$h=0.001$）：$f(1.001,1)\approx2.0005002$，变了约 0.0005002（取 7 位），÷ 0.001 ≈ 0.5002；$(f(1,1.001)-f(1,1))/0.001\approx 1.0002$（$f(1,1.001)\approx2.0010002$，变了约 0.0010002）。注意 $f(1,1.001)$ 本身直接除以 0.001 约是 2001，要先减去 $f(1,1)=2$。屏幕上取 6 位再除会得 0.5000，所以影片显示 7 位，实验二显示 10 位并写「≈」；实验二「变了 ÷ 0.001」那一栏就按屏幕上这两个十位数相减再除，照屏幕复算得到同一个数（如 2.0010002499 − 2.0000000000 = 0.0010002499，÷ 0.001 = 1.0002499 → 1.0002） | `nudge(1, 1, 0.001)` | 断言；网格上每一点都和链式法则差不到 0.003，$h$ 取 $10^{-5}$ 时更近 |
| N9 | 甲从 1 一下拧到 2（乙不动）：$f$ 从 2 变成 $\sqrt7\approx2.646$，增加 0.646，切线算的是 0.5 | `valueAt(2, 1) − 2` | 断言 √7、0.646、0.5（小测 3） |
| N10 | 小测 2：十层、每层 0.5，乘出来 $1/1024\approx0.000977$；片子：二十层、每层 0.5 乘出来小于 $10^{-6}$，每层 2 乘出来大于 $10^{6}$ | `chainSlope` | 断言 |
| N11 | 谷底 (0, 0)：梯度是零向量，各方向斜率 0 | `gradient(0, 0)`、`directional(0, 0, …)` | 断言 |

## 推导

### 推导 A：这个函数是个碗（第 17 条）

$q=1+\text{甲}^2+2\,\text{乙}^2\ge1$，只在 $\text{甲}=\text{乙}=0$ 时等于 1；开根号单调递增，所以 $f=\sqrt q\ge1$，最低点唯一，在 (0, 0)，$f=1$。$q\ge1>0$，$\sqrt{\cdot}$ 在正数上可导，平方和加法处处可导，所以 $f$ 处处可微、偏导连续（第 5、7 条的条件满足）。$f=c$（$c>1$）等价于 $\text{甲}^2+2\,\text{乙}^2=c^2-1$，是半轴为 $\sqrt{c^2-1}$ 和 $\sqrt{(c^2-1)/2}$ 的椭圆。$c=2$ 时是 $\text{甲}^2+2\,\text{乙}^2=3$，过 (1, 1)。

### 推导 B：一层层求出的偏导（第 18 条）

$s=\text{甲}^2$，$ds/d\text{甲}=2\,\text{甲}$；$t=\text{乙}^2$，$dt/d\text{乙}=2\,\text{乙}$；$q=1+s+2t$，$\partial q/\partial s=1$，$\partial q/\partial t=2$；$f=\sqrt q$，$df/dq=1/(2\sqrt q)$。甲只经过 $s$ 一条路（乙同理只经过 $t$），所以由第 9 条

$\partial f/\partial\text{甲}=2\,\text{甲}\cdot1\cdot\dfrac{1}{2\sqrt q}=\dfrac{\text{甲}}{\sqrt q}$，$\partial f/\partial\text{乙}=2\,\text{乙}\cdot2\cdot\dfrac{1}{2\sqrt q}=\dfrac{2\,\text{乙}}{\sqrt q}$。

直接对 $f=(1+\text{甲}^2+2\,\text{乙}^2)^{1/2}$ 求偏导：$\tfrac12 q^{-1/2}\cdot2\,\text{甲}$、$\tfrac12 q^{-1/2}\cdot4\,\text{乙}$，相同。在 (1, 1)：$q=4$，$\sqrt q=2$，偏导 $1/2=0.5$ 和 $2/2=1$。在 (1, 2)：$q=1+1+8=10$，甲的偏导 $1/\sqrt{10}\approx0.3162$，开根号这一层的斜率 $1/(2\sqrt{10})\approx0.1581$。

### 推导 C：方向的斜率是点积；梯度和等高线垂直（第 5、6、7 条）

可微时 $f(\text{甲}+h\cos\theta,\ \text{乙}+h\sin\theta)\approx f+h\,(f_\text{甲}\cos\theta+f_\text{乙}\sin\theta)$，除以 $h$ 取极限得 $D_uf=\nabla f\cdot u$。由点积的几何算法（`math/vectors`），$\nabla f\cdot u=\lVert\nabla f\rVert\,\lVert u\rVert\cos\varphi=\lVert\nabla f\rVert\cos\varphi$，$\varphi$ 是 $u$ 和梯度的夹角：$\varphi=0$ 最大，$\varphi=180^\circ$ 最小，$\varphi=90^\circ$ 为 0。本课的函数：等高线 $\text{甲}^2+2\,\text{乙}^2=c$ 在一点的切线方向是 $(-2\,\text{乙},\ \text{甲})$（对 $\text{甲}^2+2\,\text{乙}^2$ 沿它求方向导数：$2\,\text{甲}(-2\,\text{乙})+4\,\text{乙}\,\text{甲}=0$），梯度 $\propto(\text{甲},\ 2\,\text{乙})$，两者点积 $-2\,\text{甲}\,\text{乙}+2\,\text{乙}\,\text{甲}=0$，垂直。

### 推导 D：从 (1, 1) 朝谷底走（小测 1）

朝 (0, 0) 的单位方向是 $(-1,-1)/\sqrt2$，斜率 $=(0.5\cdot(-1)+1\cdot(-1))/\sqrt2=-1.5/\sqrt2\approx-1.0607$；反着梯度走是 $-\sqrt{1.25}\approx-1.1180$，更陡。梯度方向和 (1, 1)→(0, 0) 的方向夹角 $\arctan2(-1,-0.5)$ 和 $\arctan2(-1,-1)$ 差约 18.4°。

### 推导 E：长链的乘积（第 15 条）

$0.5^{10}=1/2^{10}=1/1024\approx0.00097656$。$0.5^{20}=1/1048576\approx9.54\times10^{-7}<10^{-6}$。$2^{20}=1048576>10^6$。

### 推导 F：拧一点点（N8）

$f(1.001,1)=\sqrt{1+1.002001+2}=\sqrt{4.002001}\approx2.00050019$，差约 $0.00050019$，除以 0.001 约得 0.50019。$f(1,1.001)=\sqrt{1+1+2\times1.002001}=\sqrt{4.004002}\approx2.00100025$，先减去 $f(1,1)=2$，再除以 0.001，得约 1.000249875（实验二读数取 4 位小数为 1.0002）。两个都比链式法则的 0.5、1 略大：曲线在这里往上弯（二阶导为正），向前差分偏大。

### 推导 G：取错地方（第 10 条，N7）

开根号这一层收到的是 $q=4$，斜率 $1/(2\sqrt4)=0.25$。拿甲自己的值 1 去代，得 $1/(2\sqrt1)=0.5$，乘出来 $2\times1\times0.5=1$，是正确值 0.5 的两倍。

### 推导 H：拧多了切线就不准（第 14 条，N9）

乙 = 1 时切出来的曲线是 $\sqrt{3+\text{甲}^2}$。甲从 1 到 2：真实增加 $\sqrt7-2\approx0.6458$；切线（斜率 0.5）算的是 $0.5\times1=0.5$。差 0.146，来自曲线的弯：$\sqrt{3+x^2}$ 的二阶导 $3/(3+x^2)^{3/2}>0$，曲线在切线上方。

### 推导 I：有限差分要算多少遍（第 13 条）

每次「拧一点点」只改一个旋钮、只得到一个偏导（第 12 条）。$n$ 个旋钮，每个都要在 $f(x)$ 之外再算一次 $f(x+\varepsilon e_i)$，一共 $n+1$ 次（中心差分是 $2n$ 次）。

### 推导 J：回想题（第 2 条）

导数 $-2$：$f(x+\varepsilon)\approx f(x)-2\varepsilon$。$\varepsilon>0$（往大的一边挪一点点）时函数值减小，减小的量约是 $2\varepsilon$。
