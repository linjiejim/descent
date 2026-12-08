# 事实底稿：导数（`math/derivatives`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **OS**：Strang, Herman 等, *Calculus Volume 1*（OpenStax, 2016，公开教材），网页版各节：
  - 1.1 Review of Functions，<https://openstax.org/books/calculus-volume-1/pages/1-1-review-of-functions>
  - 1.2 Basic Classes of Functions，<https://openstax.org/books/calculus-volume-1/pages/1-2-basic-classes-of-functions>
  - 3.1 Defining the Derivative，<https://openstax.org/books/calculus-volume-1/pages/3-1-defining-the-derivative>
  - 3.2 The Derivative as a Function，<https://openstax.org/books/calculus-volume-1/pages/3-2-the-derivative-as-a-function>
  - 3.3 Differentiation Rules，<https://openstax.org/books/calculus-volume-1/pages/3-3-differentiation-rules>
  - 4.2 Linear Approximations and Differentials，<https://openstax.org/books/calculus-volume-1/pages/4-2-linear-approximations-and-differentials>
  - 4.3 Maxima and Minima，<https://openstax.org/books/calculus-volume-1/pages/4-3-maxima-and-minima>
  - 4.5 Derivatives and the Shape of a Graph，<https://openstax.org/books/calculus-volume-1/pages/4-5-derivatives-and-the-shape-of-a-graph>
  网页上的公式是内联文本，引文里的公式按上下文还原成了通常的写法。
- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 2 章「Linear Algebra」网页版，<https://www.deeplearningbook.org/contents/linear_algebra.html>（`math/vectors` 底稿用的同一份）。网页是排版过的 PDF 文本，引文按抽出的文字核过。
- **Goh**：Gabriel Goh, "Why Momentum Really Works", *Distill*, 2017，<https://distill.pub/2017/momentum/>（`fit` 底稿第 1 条用的同一篇）。
- 课程自己的底稿：`docs/facts/fit/loss.md`（`fit/loss`）、`docs/facts/fit.md`（`fit/gradient-descent`），只用来对齐「后面的课」那几句。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 本课讨论输入、输出都是数的函数，每个输入按规则得到恰好一个输出。所有 (x, f(x)) 点组成函数图像；片头的例子画成一条曲线 | 定论 | OS 1.1：「A function f consists of a set of inputs, a set of outputs, and a rule for assigning each input to exactly one output.」「We can also visualize a function by plotting points (x,y) in the coordinate plane where y=f(x). The graph of a function is the set of all these points.」 | 开 | 旁白 `hook`，第 1 章画面 |
| 2 | 直线的斜率：横坐标每变化 1，纵坐标变化多少，$m = (y_2-y_1)/(x_2-x_1)$。为正往右上斜，为负往右下斜，为 0 是水平的 | 定论 | OS 1.2：「The slope is the change in y for each unit change in x.」公式 m = (y2 − y1)/(x2 − x1)；「If the slope is positive, the line points upward when moving from left to right.」「If the slope is negative, the line points downward …」「If the slope is zero, the line is horizontal.」 | 开 | 旁白 `slope`、`sign`、`neg`；术语「斜率」；正文 |
| 3 | 曲线上两点的连线叫割线；它的斜率是差商 $\frac{f(a+h)-f(a)}{h}$，也就是「函数值的变化 ÷ 横坐标的变化」。式中 $h$ 是带符号的横坐标变化（右正左负）。实验一用 $r>0$ 表示挪的距离：往右用 $(f(x+r)-f(x))/r$，左边按「左点到站点」取两项的差，用 $(f(x)-f(x-r))/r$ | 定论 | OS 3.1 定义（式 3.1、3.2）：差商 Q = (f(x) − f(a))/(x − a)，「is a difference quotient」；Q = (f(a+h) − f(a))/h，「is a difference quotient with increment h」；同节称其为 secant line 的斜率：「we used the slope of a secant line to a function at a point」 | 开 | 旁白 `slope`；正文；术语「割线」；实验一 |
| 4 | 导数的定义：$f'(a) = \lim_{h\to0}\frac{f(a+h)-f(a)}{h}$，**以这个极限存在（一个有限的数）为条件**；缩到某个很小的有限 h 得到的割线斜率不是导数本身（x = 1 取 h = 0.01 仍是 2.01 和 1.99，导数是 2） | 定论 | OS 3.1：「The derivative of the function f(x) at a, denoted by f′(a), is defined by」…「provided this limit exists.」（2026-12-08 修订再读）；式 3.6：「Alternatively, we may also define the derivative of f(x) at a as」f′(a) = lim(h→0) (f(a+h) − f(a))/h；式 3.5 是 x→a 的写法 | 开 | 旁白 `deriv`；`<Deeper>` 一；小结 |
| 5 | 导数就是函数在这一点的（瞬时）变化率 | 定论 | OS 3.1：「The instantaneous rate of change of a function f(x) at a value a is its derivative f′(a).」 | 开 | 旁白 `deriv`；术语「导数」；小结 |
| 6 | 切线是过 (a, f(a))、斜率为上面那个极限的直线；h 趋于 0 时割线趋于切线。所以导数就是切线的斜率 | 定论 | OS 3.1 式 3.4：m_tan = lim(h→0) (f(a+h) − f(a))/h，「we may define the tangent line to f(x) at a to be the line passing through the point (a,f(a)) having slope」；「as the values of h get closer to 0, the secant lines also approach the tangent line」；紧接着「This limit occurs so frequently that we give this value a special name: the derivative.」 | 开 | 旁白 `tangent`；术语「切线」；正文；小结 |
| 7 | 导数定义里的双侧极限要求 h 从正负两边趋于 0 时，差商都趋向同一个有限的数。折线 $y=\lvert x\rvert$ 在 0 处，从左边是 −1、从右边是 1，对不上，没有导数；图上是一个尖角 | 定论 | OS 3.2（图 3.14 那个例子）：「This limit does not exist because」从左的单侧极限是 −1、从右是 1；「Visually, this resulted in a sharp corner on the graph of the function at 0.」推导 A | 开、推导 | 旁白 `watch1`；正文；`<Deeper>` 一；「哪里会错」；实验一的折线 |
| 8 | 导数本身是一个函数：每一点一个导数。记作 $f'(x)$，也写 $\frac{dy}{dx}$ | 定论 | OS 3.2：「The derivative function gives the derivative of a function at each point in the domain of the original function for which the derivative is defined.」记号：「each of the following notations represents the derivative of f(x):」f′(x)、dy/dx、y′、d/dx(f(x)) | 开 | 旁白 `fn`；`<Deeper>` 一 |
| 9 | $y = x^2$ 的导数是 $2x$；n 是正整数时 $x^n$ 的导数是 $n x^{n-1}$ | 定论 | OS 3.3 定理 3.3（Power Rule）：「Let n be a positive integer. If f(x)=x^n, then f′(x)=nx^(n−1).」例 3.20：「Since f(x)=x² has derivative f′(x)=2x」；OS 3.1 例 3.1 算出 x² 在 3 处切线斜率 6。推导 A | 开、推导 | 旁白 `fn`；`<Deeper>` 一；小测 1 |
| 10 | 平方曲线上，往右挪 h 的割线斜率是 $2x+h$，从左边来的是 $2x-h$；在 1 处挪 1、0.1、0.01：往右 3、2.1、2.01，从左边 1、1.9、1.99，都挤向 2 | 定论 | 推导 A；数 N1 | 推导 | 旁白 `step1`、`slope`、`closer`、`left`；正文；`<Deeper>` 一；实验一 |
| 11 | 挪得足够近，那一小段曲线和切线几乎分不开：放大到看那一小段时，曲线离切线的偏差比窗口的大小小得多 | 定论 | 推导 C（由第 4 条）；OS 4.2：「the equation of the tangent line to f at x = a can be used to approximate f(x) for x near a」 | 开、推导 | 旁白 `tangent`；第 2 章放大的画面；正文；实验一的放大图 |
| 12 | 导数不是 0 时：为正，往右挪一点点函数值变大，往左挪一点点变小；为负，往右挪一点点变小。（一个区间里导数处处为正，函数在这个区间上递增；处处为负则递减） | 定论 | 推导 B（由第 4 条）；OS 3.2 图 3.13 说明（图 3.13 画的是一条抛物线的例子，只当示例，不当一般依据）：「The derivative f′(x)<0 where the function f(x) is decreasing and f′(x)>0 where f(x) is increasing.」OS 4.5 推论 3：「if the derivative of a function is positive over an interval I then the function is increasing over I.」「if the derivative of the function is negative over an interval I, then the function is decreasing over I.」 | 开、推导 | 旁白 `sign`、`neg`、`rule`；正文；小结；实验二；小测 2、3 |
| 13 | 导数离 0 越远，坡越陡（带符号的导数「越大」不等于越陡：x 从 −2 到 −1，导数从 −4 变成 −2，变缓了）；陡不陡和函数值高不高无关：平方曲线上 1 和 −1 一样高（都是 1），导数是 2 和 −2；2 处的函数值是 1 处的 4 倍，导数只是 2 倍 | 定论 | 第 2、6、9 条；数 N2 | 推导 | 旁白 `size`；「哪里会错」；小测 1 |
| 14 | 挪一小段 s，函数值的变化约等于 导数 × s，也就是用切线来估：$f(a+s)\approx f(a)+f'(a)\,s$；挪得足够近时，估算误差相对步长很小，远了可能不准（一次函数处处准）。变化量里的 s 是带符号的横坐标变化 | 定论 | OS 4.2 式 4.1：「We call the linear function L(x) = f(a) + f′(a)(x − a) the linear approximation, or tangent line approximation」；「for values of x far from 2, the equation of the tangent line does not give us a good approximation.」 | 开 | 旁白 `size`、`far`；正文；`<Deeper>` 二；小结；实验二 |
| 15 | 平方曲线上，用切线估挪 s 后的值，漏掉的正好是 $s^2$：在 1 处往左挪 0.1，估算 −0.2、实际 −0.19，差 0.01；往左挪 0.5，估算 −1（降到 0）、实际 −0.75，差 0.25 | 定论 | 推导 C；数 N3 | 推导 | 旁白 `example`、`far`、`actual`；`<Deeper>` 二 |
| 16 | 导数里没有谷底在哪的信息：两条曲线可以在同一点函数值和导数都相同，谷底却不在一处（$x^2$ 和 $\tfrac12(x+1)^2-1$ 在 1 处都是 1、导数都是 2，谷底在 0 和 −1） | 定论 | 推导 D；数 N4 | 推导 | 旁白 `local`、`twin`；Predict 的解释 |
| 17 | 导数不是 0 时，反着它挪足够小的一步，函数值一定变小；多小才够，单看这一点的导数算不出来（同一点同一个导数，上面两条曲线能挪的距离不同）；步子大了不保证变小 | 定论 | 推导 B、D；Goh：「For a step-size small enough, gradient descent makes a monotonic improvement at every iteration.」 | 开、推导 | 旁白 `small`；`<Deeper>` 二；「哪里会错」 |
| 18 | 梯度下降每一步按 $w^{k+1}=w^k-\alpha\nabla f(w^k)$ 走：反着梯度挪一步；只有一个旋钮时梯度就是导数。课里只说「训练模型要靠导数回答每个旋钮往哪边拧损失变小」；每一步是不是真的变低取决于步长（Goh 的保证是「足够小的步长」；`fit/gradient-descent` 演示损失会升高） | 定论 | Goh：「w^{k+1} = w^k − α∇f(w^k)」；「when optimizing a smooth function f, we make a small step in the gradient」（这一句说的是沿梯度的反方向走）；`docs/facts/fit.md` 第 1、2 条 | 开 | 旁白 `later`、`small`；第 1、4 章画面 |
| 19 | 在区间内部，可导的曲线在谷底或山顶（局部极值）处导数为 0（费马定理）。端点不算：直线 y = x 限在 [0, 1] 上，最低和最高点各在一个端点，斜率都是 1 | 定论 | OS 4.3 定理 4.2：「If f has a local extremum at c and f is differentiable at c, then f′(c) = 0.」 | 开 | 旁白 `stop`、`top`；`<Deeper>` 三；小结 |
| 20 | 反过来不成立：$y=x^3$ 在 0 处导数为 0，可它处处递增，0 不是谷底也不是山顶 | 定论 | OS 4.3：「However, f(x) = x³ is increasing over (−∞,∞), and thus f does not have a local extremum at x = 0.」 | 开 | `<Deeper>` 三；小测 2 的提示；「哪里会错」 |
| 21 | 导数在一点两边的正负（指足够靠近这一点时，每一侧都始终为正或始终为负）：从负变正，这里是局部最低；从正变负，是局部最高；两侧同号，都不是。如果任意近处导数都反复变号，这条检验不适用 | 定论 | OS 4.5 定理 4.9（First Derivative Test）：「If f′ changes sign from negative when x<c to positive when x>c, then f(c) is a local minimum of f.」「If f′ changes sign from positive when x<c to negative when x>c, then f(c) is a local maximum of f.」「If f′ has the same sign for x<c and x>c, then f(c) is neither a local maximum nor a local minimum of f.」 | 开 | `<Deeper>` 三的表；小测 2；实验二的提示 |
| 22 | 局部最低点只要求不比附近（某个开区间里）的点高（$f(c)\le f(x)$，等高也算）；整条曲线最低（absolute minimum）要不比所有地方高；所以整条最低的点，只要在区间内部，同时也是局部最低点（端点上的最低点另算：y = x 限在 [0, 1] 上，0 是最低点，但按 OS 定义它是端点极值，不是内部的局部最低点）。英文教材分别叫 local minimum 和 absolute minimum | 定论 | OS 4.3：「We say f has an absolute minimum on I at c if f(c) ≤ f(x) for all x ∈ I.」「A function f has a local minimum at c if there exists an open interval I containing c such that …」 | 开 | 旁白 `localMin`；术语「局部最低点」；正文；`<Deeper>` 三；小结 |
| 23 | 导数的导数叫二阶导数，说的是斜率变得多快；一段上二阶导数始终为正时，斜率随横坐标增大，曲线往上弯；始终为负时反过来。若这一段上二阶导数存在、绝对值不超过 M，估算偏差的绝对值不超过 $Ms^2/2$（上限，不是实际偏差；$-x^2$ 从 0 挪 1，实际偏差 1，M = 2，上限 1，吻合；二阶导数整段同号时，实际值减去估算值的符号与它相同） | 定论 | OS 4.5：「By definition, a function f is concave up if f′ is increasing.」「a function f that is twice differentiable is concave up when f″(x)>0.」推导 E（偏差的绝对值不超过 M × s² ÷ 2，M 是这一段上二阶导数绝对值的上界） | 开、推导 | `<Deeper>` 二 |
| 24 | `fit/gradient-descent` 说的「弯曲程度」λ 是二阶导数矩阵的特征值；旋钮只有一个时，这个矩阵只有一个数，就是二阶导数 | 定论 | `docs/facts/fit.md` 推导 B：「二阶导数矩阵是常数」「第 4–7 条里的 λi 就是 H 的两个特征值」；1×1 矩阵的特征值就是它自己。对照：[Deep Learning 4.3](https://www.deeplearningbook.org/contents/numerical.html) 式 4.6；一维的 Hessian 只有 f″ 这一个条目 | 开、推导 | `<Deeper>` 二 |
| 25 | 像碗一样只往上弯的曲线（导数一路变大），导数为 0 的那一点就是最低点 | 定论 | 推导 F（由第 12 条） | 推导 | 旁白 `bowl`；`<Deeper>` 三 |
| 26 | 用一个数 c 代表一组数，均方误差 $L(c)=\frac1n\sum(c-y_i)^2$ 的导数是 $2(c-\bar y)$，为 0 时 c 就是平均数，这也是最低点；2、3、7 三个数时 $L'(c)=2(c-4)$，c = 4，$L(4)=14/3$ | 定论 | 推导 G；数 N8 | 推导 | `<Deeper>` 三 |
| 27 | `fit/loss` 一节，均方误差的谷底由对 w、对 b 的变化率都等于 0 直接解出（最小二乘法）：同样的做法用在两个旋钮上 | 定论 | `docs/facts/fit/loss.md` 第 12 条（推导 D）、第 13 条（NIST 原句）；直接对照 [NIST/SEMATECH e-Handbook 4.4.3.1](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd431.htm)（残差平方和与均方误差只差固定样本数这个因子） | 开、推导 | 旁白 `bowl`；`<Deeper>` 三 |
| 28 | 平均绝对误差每一项是误差的绝对值，形状就是折线 $\lvert x\rvert$，在误差为 0 处是尖角 | 定论 | `docs/facts/fit/loss.md` 第 4 条；对照 [PyTorch 2.15 `torch.nn.L1Loss` 文档](https://docs.pytorch.org/docs/2.15/generated/torch.nn.L1Loss.html) 的逐项绝对值公式和平均规约；第 7 条 | 开、推导 | 「哪里会错」 |
| 29 | 矩阵乘向量：矩阵的每一行和这个向量做一次点积，得到新向量的一个数；m 行的矩阵乘 n 个数的向量，得到 m 个数的向量 | 定论 | DLB 2.2：「We can think of the matrix product C = AB as computing C_{i,j} as the dot product between row i of A and column j of B.」「Vectors can be thought of as matrices that contain only one column.」「If A is of shape m × n and B is of shape n × p, then C is of shape m × p.」方程组一段把 Ax = b 逐行写成 A_{1,:}x = b_1、A_{2,:}x = b_2 … | 开 | `<Recall>`（`math/matrices` 合并后对一遍叫法） |

写法提醒：

- 第 7 条：课文说「从两边挤向同一个数」，是导数定义里 h 可正可负的通俗说法；不要说成「左右导数」这些课外的名词。
- 第 11 条：「放大看几乎是直的」只对有导数的点成立；折线在 0 处放大多少倍都是尖的，实验一可以亲手看。
- 第 12 条：单点的导数只保证「挪一点点」；旁白和正文凡是说到方向，都带着「一点点」或「一小步」。
- 第 13 条：「陡不陡，不是高不高」，小测 1 押的就是这个误解。
- 第 16、17 条：不写「导数不知道谷底在哪」（拟人），写「导数里没有谷底在哪的信息」。
- 第 17 条是 Predict 要读者用一次的规律：片子只演示估算偏多（平方曲线往左挪 0.5，没有越过谷底以后反而升高），不演示「越过谷底反而升高」，也不出现 Predict 的数（0.703、0.527、0.554），`film.test.ts` 断言。
- 第 19 条：要求光滑（有导数）。谷底是尖角时（平均绝对误差、折线）没有导数，找不到「导数为 0」的点。
- 第 22 条：中文的「极小值」「最小值」这些叫法没有找到一手来源，不写进课文，只写英文教材的叫法。
- 第 29 条：回想题按 OUTLINE 出（`matrices`「怎么一次变换一整批向量」），考的是矩阵乘向量得到一个新向量；`math/matrices` 合并后，题干「每一行和这个向量做一次点积」的说法要和那一课对一遍。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/derivatives.ts` 当场算（2026-12-08 修订：旁白和实验的措辞按核查改过，数没有变）；测试在 `src/widgets/math/derivatives.test.tsx`（实验和课文）和 `src/films/math/derivatives/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 平方曲线在 1：往右挪 1、0.1、0.01 的割线斜率 3、2.1、2.01；从左边 1、1.9、1.99；导数 2 | `rightSlope`、`leftSlope`（只用曲线本身）、`SQUARE.d` | 两个测试文件都断言；整个滑条网格上断言 `rightSlope = 2x + h`、`leftSlope = 2x − h` |
| N2 | 平方曲线：1 和 −1 一样高（1），导数 2 和 −2；2 处函数值 4、导数 4 | `SQUARE` | 断言 |
| N3 | 在 1 往左挪 0.1：估算 −0.2、实际 −0.19；往左挪 0.5：估算 −1、降到 0，实际 −0.75；差 0.01 和 0.25（= 挪的距离的平方） | `moveBy(SQUARE, 1, s)` | 断言，并对几个 s 断言差 = s² |
| N4 | 第二条曲线 $\tfrac12(x+1)^2-1$：在 1 处值 1、导数 2；谷底在 −1（值 −1） | `OTHER` | 断言 |
| N5 | 起伏的曲线：$f(x)=x^4/4-x^3/12-25x^2/32+25x/64+1.5$，导数 $(x+1.25)(x-0.25)(x-1.25)$；导数为 0 的三处 −1.25（谷底，值 0.564，显示范围里最低）、0.25（山顶，值 1.549）、1.25（谷底，值 1.215，局部最低点）；在 −2 … 2、步长 0.05 的网格上只有这三处导数正好为 0 | `HILLS`、`FLATS`、`hillsBend` | 断言导数公式和曲线的数值导数一致；三处为 0、分类、最低；超过 2 以后导数不再变号（再往外只会更高） |
| N6 | Predict 和实验二打开时：站在 −1，导数 0.703（正，下坡在左），往左挪 0.75 到 −1.75；估算降 0.527（落在 0.134，在图里），实际升高 0.554；中间越过了 −1.25 的谷底 | `downhillMove(HILLS, −1, 0.75)` | 断言；并断言整个网格、任何距离，**实际落点**都在图里（切线**估算**的高度可以在图框下面：81 个站点 × 16 个距离里有 87 组，实验用底边的小三角标出） |
| N7 | 片子第 5 章：从 2 出发，每步挪「0.1 × 导数」，12 步到 1.258（导数约 0.021，每一步都在下降）；片子先停在这个实算点，旁白说到「切线放平」时再把点放到谷底 1.25，屏幕写明「点放到谷底 1.25：导数正好是 0」。小测 3：从 0.2 出发（导数 0.076，为正）到 −1.25；从 0.3 出发到 1.25 | `walkDownhill` | 断言 |
| N8 | 细究三：2、3、7 用一个数 c 代表，c = 4 时均方误差最低（14/3），导数为 0 | `meanSquared`、`meanSquaredSlope` | 断言，并和数值导数对照 |
| N9 | 折线在 0 处：往右的割线斜率一直是 1，从左边一直是 −1，挪多近都一样 | `CORNER` | 断言 |

## 推导

### 推导 A：平方曲线的割线和导数（第 7、9、10 条）

往右挪 h：$\frac{(x+h)^2-x^2}{h}=\frac{x^2+2xh+h^2-x^2}{h}=2x+h$。从左边来：$\frac{x^2-(x-h)^2}{h}=\frac{2xh-h^2}{h}=2x-h$。h 趋于 0 时两者都趋于 $2x$，所以导数是 $2x$。在 1 处：h = 1、0.1、0.01 时往右 3、2.1、2.01，从左边 1、1.9、1.99。

折线 $\lvert x\rvert$ 在 0 处：往右 $\frac{\lvert h\rvert-0}{h}=1$（h > 0），从左边 $\frac{0-\lvert -h\rvert}{h}=-1$；对任何 h > 0 都如此，两边的极限是 1 和 −1，不相等，极限不存在。

### 推导 B：导数的正负和挪一点点的方向（第 12、17 条）

设 $f'(a)=L\ne0$。由定义，h 趋于 0 时 $\frac{f(a+h)-f(a)}{h}\to L$，所以存在 δ > 0，使得 $0<\lvert h\rvert<\delta$ 时这个比值和 L 同号（取误差小于 $\lvert L\rvert$ 即可）。于是 $f(a+h)-f(a)$ 和 $L\cdot h$ 同号：L > 0 时，往右挪（h > 0）变大、往左挪（h < 0）变小；L < 0 时反过来。反着导数的正负挪一步 h（$\lvert h\rvert<\delta$），$L\cdot h<0$，函数值一定变小。δ 的大小定义里没有给出，取决于曲线在 a 附近的样子，见推导 D 的例子。

### 推导 C：切线估算的误差（第 11、14、15 条）

平方曲线：$(x+s)^2=x^2+2xs+s^2$，切线估的是 $x^2+2xs$，漏掉的正好是 $s^2$。在 1 处：s = −0.1 时估算变化 $2\times(-0.1)=-0.2$，实际 $0.81-1=-0.19$；s = −0.5 时估算 −1（1 − 1 = 0），实际 $0.25-1=-0.75$。

一般情形：由导数的定义，$\frac{f(a+s)-f(a)-f'(a)s}{s}=\frac{f(a+s)-f(a)}{s}-f'(a)\to0$，即偏差比 s 本身小得多。把画面放大成以 a 为中心、宽 2w 的窗口（横竖同一比例），窗口里曲线离切线的最大偏差除以 w 趋于 0：放大倍数越高，那一小段越像切线。

### 推导 D：同一点、同一个导数，谷底不同（第 16、17 条）

$g(x)=\tfrac12(x+1)^2-1$：$g(1)=\tfrac12\cdot4-1=1$，$g'(x)=x+1$，$g'(1)=2$；和 $x^2$ 在 1 处的值、导数都一样。$g'(x)=0$ 在 $x=-1$，$g(-1)=-1$；$x^2$ 的谷底在 0。所以只凭一点的值和导数，定不出谷底在哪。

从 1 往左挪 s：$x^2$ 变成 $(1-s)^2=1-2s+s^2$，s < 2 时比 1 小；g 变成 $\tfrac12(2-s)^2-1=1-2s+\tfrac{s^2}2$，s < 4 时比 1 小。同一点、同一个导数，能挪多远而不变高，两条曲线不一样。

### 推导 E：二阶导数和估算的偏差（第 23 条）

$f(a+s)-f(a)-f'(a)s=\int_0^s\big(f'(a+u)-f'(a)\big)\,du$。若在 a 和 a + s 之间 $\lvert f''\rvert\le M$，则 $\lvert f'(a+u)-f'(a)\rvert\le M\lvert u\rvert$，积分的绝对值不超过 $M s^2/2$。斜率变得越快（M 越大）、挪得越远，偏差的上限越大。平方曲线上 $f''=2$，上限 $s^2$，和推导 C 的实际偏差一样。

### 推导 F：只往上弯的曲线，导数为 0 处是最低点（第 25 条）

导数一路变大，$f'(c)=0$，则 x < c 时 $f'(x)<0$，x > c 时 $f'(x)>0$。由第 12 条（区间版），f 在 c 左边递减、右边递增，所以 c 处最低。

### 推导 G：一组数的均方误差，最好的一个数是平均数（第 26 条）

$L(c)=\frac1n\sum_i(c-y_i)^2=\frac1n\sum_i(c^2-2y_ic+y_i^2)$。按第 9 条和求和、常数倍的规则（OS 3.3 定理 3.4），$L'(c)=\frac1n\sum_i(2c-2y_i)=2(c-\bar y)$。$L'(c)=0$ 时 $c=\bar y$；$L'$ 一路变大（斜率为 2），由推导 F，这里最低。2、3、7：$\bar y=4$，$L'(c)=\frac23[(c-2)+(c-3)+(c-7)]=2(c-4)$；$L(4)=\frac{4+1+9}{3}=\frac{14}{3}$。OS 3.3 定理 3.4 原句：「The derivative of the sum of a function f and a function g is the same as the sum of the derivative of f and the derivative of g.」「The derivative of a constant k multiplied by a function f is the same as the constant multiplied by the derivative」。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 函数：每个输入按规则得到一个结果；本例的图像是一条曲线，竖着是函数值 | 1 |
| 梯度下降沿梯度的反方向更新，单个旋钮时梯度是该点的导数 | 18 |
| 挪 1 涨 3，3 ÷ 1 = 3：两点连线的斜率，这条连线叫割线 | 2、3、10、N1 |
| 挪 0.1、0.01：2.1、2.01；从左边 1.9、1.99；挤向 2 | 4、7、10、N1 |
| 导数，也叫变化率 | 4、5 |
| 放大后曲线看起来几乎是直的。过站点、斜率等于导数的直线是切线 | 6、11 |
| 平方曲线每一点都有导数，导数是 2x | 8、9 |
| 导数为正往右挪一点点变大、往左变小；为负往右挪才变小；反着导数的正负走 | 12 |
| 导数离 0 越远，切线越陡 | 13、N2 |
| 变化 ≈ 导数 × 带符号的横坐标变化；往左挪 0.1：−0.2 对 −0.19；挪 0.5：−1 对 −0.75 | 14、15、N3 |
| 只说明脚下；另一条曲线同一点同一个导数，谷底在 −1 | 16、N4 |
| 导数非零时，反着它挪足够小的一步一定变低 | 17 |
| 从右侧做 12 步靠近谷底，谷底处切线是水平的 | 18、19、N7 |
| 导数为零不一定是谷底：山顶也是平的；立方曲线只是平一下 | 19、20、21 |
| 两个谷底都是局部最低点，左边那个最低 | 22、N5 |
| 碗形曲线上的零导数点是最低点；用均方误差拟合直线时让两个参数的偏导数为 0 | 25、26、27 |
| 尖角处没有导数；平均绝对误差的每一项是这样的折线 | 7、28、N9 |
| 实验二的 Predict：站在 −1、导数 0.703、往下坡挪 0.75，估算降 0.527，实际升高 0.554 | 12、14、16、N6 |
| 小测 3：从 0.2 出发靠近 −1.25，从 0.3 出发靠近 1.25 | 12、22、N7 |
| 二阶导数、梯度下降一节的弯曲程度 | 23、24 |
| 回想题：矩阵乘向量，每一行做一次点积，得到新向量 | 29 |
