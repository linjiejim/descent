# 事实底稿：模型、损失与梯度下降（`fit`）

格式和规则见 [AUTHORING.md](../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
`推导` 表示这是数学事实，主理人自己推过一遍，推导写在表后。

## `gradient-descent`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 梯度下降的一步：参数 ← 参数 − 学习率 × 梯度，即 $w \leftarrow w - \eta\,\nabla L(w)$ | 定论 | Goh, "Why Momentum Really Works", *Distill*, 2017-04-04, <https://distill.pub/2017/momentum/> | 开 | `gradient-descent` |
| 2 | 梯度指向函数值上升最快的方向；步子足够小时，沿负梯度走函数值下降 | 定论 | 一阶泰勒展开，见推导 A | 推导 | `gradient-descent` |
| 3 | 直线模型 $y = wx + b$ 配均方误差，损失是 $(w, b)$ 的凸二次函数（一个碗）；只要各个 $x$ 不全相同，就只有一个最低点 | 定论 | 见推导 B | 推导 | `loss`、`gradient-descent` |
| 4 | 在二次函数上，梯度下降把误差在每个特征方向上每步乘以 $(1 - \eta\lambda_i)$，各方向互不影响 | 定论 | Goh 2017（同上），「each … follows its own, solitary path to the minimum」 | 开 | `gradient-descent` |
| 5 | 收敛的条件是每个方向都满足 $0 \lt \eta\lambda_i \lt 2$，所以学习率要小于 $2/\lambda_{\max}$ | 定论 | Goh 2017（同上），「All workable step-sizes, therefore, fall in the interval」 | 开 | `gradient-descent` |
| 6 | $1/\lambda \lt \eta \lt 2/\lambda$ 时，这个方向上每步都越过最低点，来回跳但幅度在缩小；$\eta \gt 2/\lambda_{\max}$ 时越跳越远（发散） | 定论 | 由 4 推出：乘数 $1-\eta\lambda$ 落在 $(-1, 0)$ 时变号且收缩，小于 $-1$ 时变号且放大 | 推导 | `gradient-descent` |
| 7 | 固定学习率的最优值是 $2/(\lambda_{\min}+\lambda_{\max})$，此时每步误差缩小到 $(\kappa-1)/(\kappa+1)$，其中条件数 $\kappa = \lambda_{\max}/\lambda_{\min}$。山谷越狭长（$\kappa$ 越大）越慢。这里的「最优」指让最慢的那个方向缩得最快（Goh 的 rate(α) 是各方向乘数绝对值的最大值），对某个具体起点，略偏一点的学习率可能少走一两步，见推导 C(c) | 定论 | Goh 2017（同上），「This overall rate is minimized when the rates for λ1 and λn are the same」 | 开 | `gradient-descent` |
| 8 | 神经网络的损失函数高度非凸，训练靠的是找到「好的」极小点 | 定论 | Li 等, "Visualizing the Loss Landscape of Neural Nets", arXiv 1712.09913（2017-12-28，NeurIPS 2018 论文的扩展版）, <https://arxiv.org/abs/1712.09913> | 开 | `gradient-descent`（只在「哪里会错」里点到，详讲在 `training`） |
| 9 | 梯度法由 Cauchy 在 1847 年的一篇短文中提出（*Comptes Rendus* 第 25 卷 536–538 页） | 定论 | Lemaréchal, "Cauchy and the gradient method", *Documenta Mathematica* 专辑, 2012, 251–254 页, doi:10.4171/DMS/6/27 | 摘 | 暂不可用：只打开了条目页，没读到正文。要用先读到正文 |
| 10 | 狭长山谷（Goh 称「病态曲率」）里，梯度下降要么在谷壁之间来回跳、要么小步慢挪；动量是针对这种情况的改进，在很多函数上最多带来平方级的加速 | 定论 | Goh 2017（同上），「Pathological curvature is, simply put, regions of f which aren't scaled properly」「The iterates either jump between valleys, or approach the optimum in small, timid steps」「momentum gives up to a quadratic speedup on many functions」 | 开（主笔 2026-12-05 打开原文读到这三句） | `gradient-descent`（只说「动量是针对这种地形的改进」，不讲加速倍数） |
| 11 | 二次函数上：(a) $L - L_{\min} = \tfrac12\sum_i \lambda_i c_i^2$（$c_i$ 是离最低点的偏差沿第 i 个特征方向的分量），所以离谷底同样远，λ 越大损失涨得越多；(b) $0 \lt \eta \lt 1/\lambda$ 时乘数 $1-\eta\lambda$ 在 $(0,1)$，这个方向不越过最低点；(c) 学习率取最优值时两个方向的乘数绝对值都是 $(\kappa-1)/(\kappa+1)$，损失离最低点的差距每步乘以它的平方；(d) $\eta \lt 2/\lambda_{\max}$ 时每一步都让损失严格下降（梯度不为零时）；(e) 梯度和过当前点的等高线垂直；(f) 数据点不全在一条直线上时，最低的损失大于 0；(g) 一步实际走的距离是 $\eta\lVert\nabla L\rVert$，梯度在最低点为零，所以固定学习率越靠近谷底步子越小 | 定论 | 见推导 C | 推导（主理人 2026-12-05 复核 (a)–(g)；(g) 的措辞经主理人改过） | `gradient-descent` |
| 12 | 二次函数上梯度是 $\nabla L = H(\theta-\theta^*)$。负梯度正对最低点，当且仅当偏差 $\theta-\theta^*$ 是 $H$ 的特征向量：正圆的碗里处处如此，狭长的碗里只有在过最低点的最陡、最平两条轴线上才是；其余位置负梯度和指向最低点的方向有夹角。另：学习率略高于 $2/\lambda_{\max}$ 时，损失不一定从第一步就上升（最平方向的下降可以先盖过最陡方向的放大），但最陡方向的偏差每步放大（起点在这个方向上有偏差时），损失迟早上升并无限变大 | 定论 | 推导：对 $L = L_{\min} + \tfrac12(\theta-\theta^*)^\top H(\theta-\theta^*)$ 求梯度；$Hv=\lambda v$ 时 $-\nabla L=-\lambda v$ 与 $-v$ 同向，反之亦然。第二句由第 11 条 (a) 和各方向的乘数 $1-\eta\lambda_i$ 得 | 推导（主理人 2026-12-05；独立核查员数值复现：学习率 0.264 时前 13 步损失仍在下降，0.28 才从第一步起上升） | 片子的旁白（`local`、`diverge` 两句）；课文「梯度不包含谷底在哪的信息」 |

### 推导 A：为什么沿负梯度走会下降

一阶近似：$L(w + \Delta) \approx L(w) + \nabla L(w)\cdot\Delta$。取 $\Delta = -\eta\nabla L(w)$，得 $L(w+\Delta) \approx L(w) - \eta\,\lVert\nabla L(w)\rVert^2$，梯度不为零且 $\eta$ 足够小时小于 $L(w)$。在长度固定的所有 $\Delta$ 里，点积 $\nabla L\cdot\Delta$ 在 $\Delta$ 与 $\nabla L$ 同向时最大、反向时最小（柯西-施瓦茨不等式），所以梯度是上升最快的方向。「足够小」不能省：这只是近似，步子大了近似失效，见第 5、6 条。

### 推导 B：直线加均方误差是一个碗

$L(w,b) = \frac{1}{n}\sum_i (w x_i + b - y_i)^2$。

- 梯度：$\partial L/\partial w = \frac{2}{n}\sum_i (w x_i + b - y_i)\,x_i$，$\partial L/\partial b = \frac{2}{n}\sum_i (w x_i + b - y_i)$。
- 二阶导数矩阵是常数：$H = \frac{2}{n}\begin{pmatrix}\sum x_i^2 & \sum x_i\\ \sum x_i & n\end{pmatrix}$。
- 行列式 $\det H = \frac{4}{n^2}\big(n\sum x_i^2 - (\sum x_i)^2\big) = 4\,\mathrm{Var}(x) \ge 0$，对角元为正，所以 $H$ 半正定，$L$ 是凸的；$x$ 不全相同时 $\mathrm{Var}(x) \gt 0$，$H$ 正定，最低点唯一。
- 第 4–7 条里的 $\lambda_i$ 就是 $H$ 的两个特征值。实验里的阈值 $2/\lambda_{\max}$ 由数据当场算出，课文里出现的具体数字要和实验显示的一致。

注意：把损失写成 $\frac{1}{2n}\sum$ 的教材，梯度和 $H$ 都少一个因子 2，学习率阈值相应是两倍。课文和引擎用同一种写法（不带 $\frac12$），正文里只出现一种。

### 推导 C：课文用到的几个推论

记 $\theta = (w, b)$，$\theta^*$ 是最低点，$H$ 的特征值 $\lambda_i$、单位特征向量 $v_i$，$c_i = (\theta - \theta^*)\cdot v_i$。

- (a) $L$ 是二次函数且在 $\theta^*$ 处梯度为零，泰勒展开到二阶是精确的：$L(\theta) = L_{\min} + \tfrac12(\theta-\theta^*)^\top H(\theta-\theta^*) = L_{\min} + \tfrac12\sum_i\lambda_i c_i^2$。
- (b) 由第 4 条，$c_i$ 每步乘 $1-\eta\lambda_i$；$0 \lt \eta\lambda_i \lt 1$ 时乘数在 $(0,1)$，符号不变、绝对值变小，即不越过最低点、单调靠近。
- (c) $\eta^* = 2/(\lambda_{\min}+\lambda_{\max})$ 时 $1-\eta^*\lambda_{\min} = (\kappa-1)/(\kappa+1)$，$1-\eta^*\lambda_{\max} = -(\kappa-1)/(\kappa+1)$。两个分量的绝对值每步都乘 $r = (\kappa-1)/(\kappa+1)$，由 (a)，$L-L_{\min}$ 每步恰好乘 $r^2$。所以从 $L_0$ 降到 $L_{\min}+\varepsilon$ 要 $\lceil \ln\frac{L_0-L_{\min}}{\varepsilon} / (2\ln\frac1r) \rceil$ 步；实验目标三的步数就是这个式子从数据算出来的。别的固定学习率对特定起点可能少一两步（起点在两个方向上的分量不一样大）：实测从 A 出发，滑条上 0.241–0.249 只要 42 步，比 0.251 的 44 步少 2 步。原因是 $2/(\lambda_{\min}+\lambda_{\max})$ 最小化的是「最慢那个方向」的缩小倍数（Goh：「This overall rate is minimized when the rates for λ1 and λn are the same」），是长远、对所有起点都成立的最优；某个起点上最陡方向的分量本来就小时，学习率略小一点，最陡方向衰减得更快、最平方向只慢一点点，前几十步反而占优。课文写的是「理论上最优」，并用页面当场搜出的最快学习率举例。测试检查页面的搜索结果就是整条滑条上的最快值，且只比 44 步少 1–3 步。
- (d) 记 $g = \nabla L(\theta)$。二次函数上 $L(\theta-\eta g) - L(\theta) = -\eta\lVert g\rVert^2 + \tfrac12\eta^2 g^\top H g \le -\eta\lVert g\rVert^2(1 - \tfrac12\eta\lambda_{\max})$，$\eta \lt 2/\lambda_{\max}$ 且 $g \ne 0$ 时小于 0。反过来说，这个碗上损失某一步变大了，学习率一定超过了 $2/\lambda_{\max}$（逆否命题；超过阈值不一定每一步都变大）。
- (e) 沿等高线移动 $L$ 不变，所以等高线的切向 $t$ 满足 $\nabla L\cdot t = 0$。实验的等高线图横纵轴用同一比例，图上看到的垂直就是真的垂直。
- (f) $L_{\min} = 0$ 要求每个 $w x_i + b - y_i = 0$，即所有点在一条直线上。
- (g) 由第 1 条，$\Delta\theta = -\eta\nabla L$，长度 $\eta\lVert\nabla L\rVert$。二次函数上 $\nabla L = H(\theta-\theta^*)$，所以 $\lVert\nabla L\rVert \le \lambda_{\max}\lVert\theta-\theta^*\rVert$，趋近最低点时趋于零、在最低点为零。注意不是严格的「越近越小」：同样的距离，沿最陡方向的梯度比沿最平方向的大。课文只说「梯度越小的地方步子越小」。

## 课文对照（`gradient-descent`）

| 课文里的说法 | 底稿 |
| --- | --- |
| 偏导和梯度的式子（直线 + 均方误差） | 3、推导 B |
| 梯度指向上升最快的方向，步子足够小时反着走损失下降 | 2、推导 A |
| 一步：参数 ← 参数 − 学习率 × 梯度 | 1 |
| 箭头和等高线垂直 | 11(e) |
| 沿最陡、最平两个方向，偏差各自每步乘 $1-\eta\lambda$；λ 越大损失涨得越多 | 4、11(a) |
| 学习率是决定步子大小的系数：步长 = 学习率 × 梯度的大小；同一个学习率，梯度越小的地方步子越小 | 1、11(g) |
| 学习率不超过阈值时，最平方向每步乘上的数在 $1 - \eta_{阈}\lambda_{\min}$ 到 1 之间 | 4 |
| 学习率分三段的表（最陡方向：不越过 / 来回跳但收敛 / 发散） | 5、6、11(b) |
| 学习率低于阈值时每一步损失都降；损失变大说明学习率超过阈值 | 11(d) |
| 理论上最优的固定学习率、慢的方向每步最多缩到 $(\kappa-1)/(\kappa+1)$、目标三的步数；对 A 略小一点的学习率少走一两步 | 7、11(c) |
| 学习率再大，最陡方向的乘数更接近 −1，来回跳得更久；再小，最平方向的乘数更接近 1，长远看更慢；略低于阈值也会来回跳很久 | 4（乘数的绝对值越接近 1 越慢） |
| 固定学习率在狭长山谷里要么来回跳、要么小步慢挪 | 10、4 |
| 动量是针对狭长山谷的改进 | 10 |
| 直线配均方误差只有一个最低点，学习率不越界时一定走得到 | 3、5 |
| 神经网络的损失地形高度非凸，训练靠找到「好的」低处 | 8 |
| 回想题：最低的损失大于 0 | 11(f) |
| Hessian、特征值、条件数、$\frac{1}{2n}$ 写法的阈值差两倍（`Note` 里） | 推导 B、5、7 |

第 9 条（Cauchy 1847）没有用。

## 衔接提醒

- `gradient-descent` 的回想题和第一段写了「上一节把每一组 (w, b) 的损失画成了等高线地形」「你亲手拧过 w 和 b，看着损失地形找到了谷底」。`fit/loss` 还没写，写的时候要兑现这两点：画出 (w, b) 平面上的损失等高线，并让读者手动找最低点。否则改这两句。
