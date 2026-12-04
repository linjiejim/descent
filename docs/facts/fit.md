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
| 7 | 固定学习率的最优值是 $2/(\lambda_{\min}+\lambda_{\max})$，此时每步误差缩小到 $(\kappa-1)/(\kappa+1)$，其中条件数 $\kappa = \lambda_{\max}/\lambda_{\min}$。山谷越狭长（$\kappa$ 越大）越慢 | 定论 | Goh 2017（同上） | 开 | `gradient-descent` |
| 8 | 神经网络的损失函数高度非凸，训练靠的是找到「好的」极小点 | 定论 | Li 等, "Visualizing the Loss Landscape of Neural Nets", arXiv 1712.09913（2017-12-28，NeurIPS 2018 论文的扩展版）, <https://arxiv.org/abs/1712.09913> | 开 | `gradient-descent`（只在「哪里会错」里点到，详讲在 `training`） |
| 9 | 梯度法由 Cauchy 在 1847 年的一篇短文中提出（*Comptes Rendus* 第 25 卷 536–538 页） | 定论 | Lemaréchal, "Cauchy and the gradient method", *Documenta Mathematica* 专辑, 2012, 251–254 页, doi:10.4171/DMS/6/27 | 摘 | 暂不可用：只打开了条目页，没读到正文。要用先读到正文 |

### 推导 A：为什么沿负梯度走会下降

一阶近似：$L(w + \Delta) \approx L(w) + \nabla L(w)\cdot\Delta$。取 $\Delta = -\eta\nabla L(w)$，得 $L(w+\Delta) \approx L(w) - \eta\,\lVert\nabla L(w)\rVert^2$，梯度不为零且 $\eta$ 足够小时小于 $L(w)$。在长度固定的所有 $\Delta$ 里，点积 $\nabla L\cdot\Delta$ 在 $\Delta$ 与 $\nabla L$ 同向时最大、反向时最小（柯西-施瓦茨不等式），所以梯度是上升最快的方向。「足够小」不能省：这只是近似，步子大了近似失效，见第 5、6 条。

### 推导 B：直线加均方误差是一个碗

$L(w,b) = \frac{1}{n}\sum_i (w x_i + b - y_i)^2$。

- 梯度：$\partial L/\partial w = \frac{2}{n}\sum_i (w x_i + b - y_i)\,x_i$，$\partial L/\partial b = \frac{2}{n}\sum_i (w x_i + b - y_i)$。
- 二阶导数矩阵是常数：$H = \frac{2}{n}\begin{pmatrix}\sum x_i^2 & \sum x_i\\ \sum x_i & n\end{pmatrix}$。
- 行列式 $\det H = \frac{4}{n^2}\big(n\sum x_i^2 - (\sum x_i)^2\big) = 4\,\mathrm{Var}(x) \ge 0$，对角元为正，所以 $H$ 半正定，$L$ 是凸的；$x$ 不全相同时 $\mathrm{Var}(x) \gt 0$，$H$ 正定，最低点唯一。
- 第 4–7 条里的 $\lambda_i$ 就是 $H$ 的两个特征值。实验里的阈值 $2/\lambda_{\max}$ 由数据当场算出，课文里出现的具体数字要和实验显示的一致。

注意：把损失写成 $\frac{1}{2n}\sum$ 的教材，梯度和 $H$ 都少一个因子 2，学习率阈值相应是两倍。课文和引擎用同一种写法（不带 $\frac12$），正文里只出现一种。
