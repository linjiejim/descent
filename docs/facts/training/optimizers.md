# 事实底稿：优化器（`training/optimizers`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。来源在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读页面；Adam 论文和 AdamW 论文下载 PDF 后用 pdftotext 读，引号里是原文）。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/training/optimizers.test.tsx`、`src/films/training/optimizers/film.test.ts`）。

本课的数据、山谷、起点 A、均方误差和梯度下降一节是同一份（`src/widgets/fit/descent.ts`），所以梯度下降的式子、界线 $2/\lambda_{\max}$、最快 42 步等引用 [fit.md](../fit.md) 已经核过的条目，不重抄。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 优化器是把梯度变成「这一步怎么走」的规则；梯度下降 θ ← θ − η g 是最简单的一种 | 定论（术语用法） | PyTorch `torch.optim` 文档把 SGD、Adam、AdamW 并列为优化器，SGD 的更新是 `θt ← θt−1 − γ gt`（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.SGD.html>，「θt←θt−1−γgt」） | 开 | 片子 `name`；正文；术语 |
| 2 | 动量（PyTorch 写法，无阻尼）：第一步 $v=g$，之后 $v \leftarrow \beta v + g$，参数 $\theta \leftarrow \theta - \eta v$ | 定论 | 同上 SGD 页：「if t>1 bt←μbt−1+(1−τ)gt」「else bt←gt」「else gt←bt」「θt←θt−1−γgt」，阻尼 τ 默认 0 时即本式；Goh, *Why Momentum Really Works*, Distill 2017（<https://distill.pub/2017/momentum/>）：「z^{k+1}=βz^{k}+∇f(w^{k})」「w^{k+1}=w^{k}-αz^{k+1}」 | 开 | 片子 `mom2`；细究；引擎 `SGD` |
| 3 | 动量的第一步和梯度下降一样 | 定论 | 推导 A（第一步 $v=g$）；`optimizers.test.tsx` 逐位比对 | 推导 | 正文；细究 |
| 4 | 梯度一直不变时，$v \to g/(1-\beta)$；$\beta=0.9$ 是 10 倍 | 定论 | 推导 A | 推导 | 预测题；细究 |
| 5 | 梯度一正一负交替（大小 $g$）时，$v$ 的大小趋向 $g/(1+\beta)$，比 $g$ 小；第一步 $v=g$，不是「不超过」 | 定论 | 推导 A | 推导 | 细究（2026-12-08 自查时把「不超过」改成「趋向」，瞬态里第一步就等于 $g$） |
| 6 | 山谷里横着的梯度时正时负、顺着的方向不变：加起来横着大半抵消，顺着越攒越大 | 定论（本课的数据上） | 代码：`film.test.ts`「横着时正时负，顺着方向不变，越攒越大」在 0.1 / 0.6 的那一次上断言：前十步横着两种符号都有，顺着全是同一符号，第四步的速度顺着分量超过梯度的 1.8 倍 | 代码 | 片子 `mom3`；小测一 |
| 7 | 起点 A、学习率 0.1：梯度下降 104 步稳定在目标线 0.0604 以下，加 0.6 的动量 35 步；梯度下降最快的固定学习率是 42 步 | 定论（本课的数据上） | 代码：`optimize`、`gdFastest`；测试逐个断言，42 步另外对整条滑条和 0.2–0.27 的细扫描都断言不更少 | 代码 | 片子 `best`、`mom4`；小测一的解释 |
| 8 | 预测题：学习率 0.03、动量系数 0.9，速度最多攒到梯度的 10 倍，等效学习率 0.3 超过梯度下降的界线 0.2…（`LANDSCAPE.threshold`），但不发散，并且比不加动量稳定得快；它第一次降到线下后又弹回去才稳定 | 定论（本课的数据上） | 代码：`optimizers.test.tsx`「the prediction」；界线见下一条 | 代码 | 预测题 |
| 9 | 动量的发散界线：在二次碗形的损失上，每个方向要 $0<\eta\lambda_i<2+2\beta$（$0\le\beta<1$），所以学习率界线从 $2/\lambda_{\max}$ 放宽到 $2(1+\beta)/\lambda_{\max}$ | 定论 | Goh 2017：「0<αλ_i<2+2β for 0≤β<1」；推导 B（Jury 判据）；代码：`momentumLimit`，测试在 β = 0、0.6、0.9 下，界线的 0.97 倍收敛、1.03 倍发散 | 开、推导 | 细究；「代价和失效方式」；`ValleyLab` 的发散说明 |
| 10 | 理论上最好的一组：$\eta=(2/(\sqrt{\lambda_{\min}}+\sqrt{\lambda_{\max}}))^2$，$\beta=((\sqrt\kappa-1)/(\sqrt\kappa+1))^2$，每步误差缩到 $(\sqrt\kappa-1)/(\sqrt\kappa+1)$ 倍；梯度下降最好是 $(\kappa-1)/(\kappa+1)$ 倍 | 定论 | Goh 2017：「α = (2/(√λ_1 + √λ_n))^2」「β = ((√λ_n − √λ_1)/(√λ_n + √λ_1))^2」「\frac{\sqrt{\kappa}-1}{\sqrt{\kappa}+1}」对比「\frac{\kappa-1}{\kappa+1}」；代码：`MOMENTUM_THEORY`，测试检查损失差距每步约缩到速率的平方（第 15 到 25 步） | 开 | 细究 |
| 11 | Adam 对每个参数分别记 $m \leftarrow \beta_1 m+(1-\beta_1)g$、$u \leftarrow \beta_2 u+(1-\beta_2)g^2$，用 $\hat m=m/(1-\beta_1^t)$、$\hat u=u/(1-\beta_2^t)$，更新 $\theta \leftarrow \theta-\eta\,\hat m/(\sqrt{\hat u}+\epsilon)$ | 定论 | PyTorch AdamW 页（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.AdamW.html>）：「mt←β1mt−1+(1−β1)gt」「vt←β2vt−1+(1−β2)gt2」「mt^←mt/(1−β1t)」「θt←θt−1−γmt^/(vt^+ϵ)」；Adam 论文 Algorithm 1（<https://arxiv.org/abs/1412.6980>，PDF 读到）；引擎 `AdamW` 的 `adamw-step` 是同一个式子，测试逐步手算比对（`optimizers.test.tsx`） | 开 | 片子 `adam2`、`adam3`；细究 |
| 12 | Adam 的作者是 Kingma 和 Ba；arXiv 2014-12-22 提交（v1），ICLR 2015 会议论文（「Published as a conference paper at ICLR 2015」） | 定论 | <https://arxiv.org/abs/1412.6980>：「Submitted: 22 December 2014」；PDF 页眉 | 开 | 细究；术语 |
| 13 | Adam 论文推荐的默认值：$\alpha=0.001$、$\beta_1=0.9$、$\beta_2=0.999$、$\epsilon=10^{-8}$；PyTorch 默认值相同 | 定论 | Adam 论文 Algorithm 1：「Good default settings for the tested machine learning problems are α = 0.001, β1 = 0.9, β2 = 0.999 and ε = 10−8」；PyTorch Adam 页：「lr=0.001, betas=(0.9, 0.999), eps=1e-08」 | 开 | 片子 `adam7`；细究 |
| 14 | 第一步 $\hat m=g$、$\hat u=g^2$，步子是 $\eta g/(\lvert g\rvert+\epsilon)$，$\epsilon$ 小到可以忽略时每个参数正好挪 $\eta$ | 定论 | 推导 C；代码：第一步 w 和 b 都是 0.100（学习率 0.1，两个梯度差 3.7 倍），测试里还检查了梯度大小从 0.001 到 800 | 推导、代码 | 片子 `adam4`、`adam5`；正文；小测二 |
| 15 | 把一个参数的梯度整体乘上正数 $c$，$m$ 和 $\sqrt u$ 都乘 $c$，这个参数的步子不变（$\epsilon$ 可忽略时） | 定论 | 推导 C；论文摘要：「the magnitudes of parameter updates are invariant to rescaling of the gradient」；测试：同一串梯度，一份乘 1000，两份的参数一致 | 开、推导 | 细究；小测二 |
| 16 | 论文说 Adam 的步长大致以 $\alpha$ 为上限（「approximately bounded by the stepsize hyperparameter」），在常见情形 $\lvert\Delta_t\rvert\lesssim\alpha$；最极端的稀疏情形（梯度只在当前一步非零，$(1-\beta_1)>\sqrt{1-\beta_2}$）上限是 $\alpha(1-\beta_1)/\sqrt{1-\beta_2}$，默认值下 $0.1/\sqrt{0.001}\approx3.16$ 倍 | 定论 | Adam 论文 §2.1：「The effective stepsize has two upper bounds: |Δt| ≤ α · (1 − β1)/√(1 − β2) in the case (1 − β1) > √(1 − β2), and |Δt| ≤ α otherwise.」「The first case only happens in the most severe case of sparsity」「The effective magnitude of the steps taken in parameter space at each timestep are approximately bounded by the stepsize setting α」；代码：本课山谷上学习率 0.01、0.1、0.3 的整条路径，每一步的 w、b 位移都不超过学习率 | 开、代码 | 片子 `adam6`（「论文说」）；细究 |
| 17 | 论文称 Adam 适合数据量大或参数多的问题，也适合梯度噪声大或稀疏的问题 | 定论（论文的说法） | 摘要：「well suited for problems that are large in terms of data and/or parameters」「appropriate for non-stationary objectives and problems with very noisy and/or sparse gradients」 | 开 | 细究 |
| 18 | 在本课山谷上，论文推荐的 $\beta_1$、$\beta_2$ 配最快的学习率，Adam 要 67 步稳定，比梯度下降最快的 42 步还多 | 定论（本课的数据上） | 代码：`adamDefaultFastest`，测试对整条滑条断言没有学习率少于 67 步 | 代码 | 片子 `adam7`；小测二；「代价」 |
| 19 | 权重衰减：每一步把参数往零拉一点；AdamW 的做法是先 $\theta \leftarrow \theta-\eta\lambda\theta$，再做 Adam 的更新 | 定论 | PyTorch AdamW 页：「θt←θt−1−γλθt−1」；Loshchilov & Hutter（<https://arxiv.org/abs/1711.05101>）§2 方程 (1)：「θt+1 = (1 − λ)θt − α∇ft(θt)」；引擎 `adamw-step` 第一行 `w[i] *= 1 - lr * weightDecay` | 开 | 片子 `wd1`、`adamw`；细究 |
| 20 | 加 L2 项 $\tfrac\lambda2\lVert\theta\rVert^2$ 的梯度是 $\lambda\theta$，就是把衰减加进梯度；不带动量的梯度下降里，这等价于每步乘 $1-\eta\lambda$ | 定论 | 推导 D；Loshchilov & Hutter Proposition 1：「Weight decay = L2 reg for standard SGD」，摘要：「equivalent for standard SGD」；测试：两种写法 20 步后一致 | 开、推导 | 片子 `wd2`；细究；术语 |
| 21 | 用 Adam 时，加进梯度的衰减会跟着梯度一起被除：梯度大的权重被衰减得比单独做时少 | 定论（论文的说法）；本课实验里的量由代码算出 | 论文摘要：「when combined with adaptive gradients, L2 regularization leads to weights with large historic parameter and/or gradient amplitudes being regularized less than they would be when using weight decay.」；§2：「weights that tend to have large gradients in f do not get regularized as much as they would with decoupled weight decay」 | 开 | 片子 `wd3`；细究；小测三 |
| 22 | 论文提出把权重衰减从优化步骤里解耦，称这样大幅改进 Adam 的泛化 | 定论（论文的说法） | 摘要：「decoupling the weight decay from the optimization steps」；本课课文只写它「提出把衰减拿出来单独做」，不写「改进泛化」 | 开 | 细究 |
| 23 | Loshchilov 和 Hutter，arXiv 2017-11-14 提交，ICLR 2019 | 定论 | <https://arxiv.org/abs/1711.05101>：「Submitted: 14 November 2017」，页眉「Published as a conference paper at ICLR 2019」 | 开 | 细究 |
| 24 | PyTorch 的 `Adam` 有 `weight_decay` 参数，文档写为「weight decay (L2 penalty) (default: 0)」，做的是 $g_t\leftarrow g_t+\lambda\theta_{t-1}$（加进梯度）；`AdamW` 的 `weight_decay` 默认 0.01，做的是单独的衰减 | 定论 | PyTorch Adam 页（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.Adam.html>）；AdamW 页：「weight_decay=0.01」 | 开 | 细究 |
| 25 | 课程引擎的 `AdamW` 和 `torch.optim.AdamW` 同一个式子；训练器对二维以上的参数（权重矩阵、向量表）衰减 0.1，一维的（偏置、LayerNorm）不衰减，$\beta_1=0.9$、$\beta_2=0.99$ | 定论 | `src/engine/optim.ts`（`AdamW` 注释和 `adamw-step`）、`src/engine/gpt.ts` 的 `paramGroups`（`shape.length >= 2` 才衰减）、`src/engine/train.ts` 的默认 `weightDecay: 0.1, beta1: 0.9, beta2: 0.99`；AUTHORING「引擎」一节；引擎对照测试 `src/engine/__tests__` | 代码 | 片子 `gpt`；细究 |
| 26 | 实验二：一个权重，梯度一正一负、大小 σ，AdamW 学习率 0.01、衰减 0.1，2000 步，从 1 出发。σ = 10：加进梯度的一条 0.804（片子「0.80」），单独做的 0.133（「0.13」）；单独做的一条对每个 σ 终点完全相同（0.1330），每步的衰减因子是 $1-0.01\times0.1=0.999$；σ = 0.1 时加进梯度的一条缩到 0.0003，比单独做的快 | 定论（构造的实验） | 代码：`decayRun`、`DecayLab`；测试逐个断言（σ = 0.01、0.1、1、10、100）。梯度是构造的，不是真实训练里的梯度，课文已写明 | 代码 | 片子 `wdnum`；预测之外的实验二；小测三 |
| 27 | 本课两个实验的数据、起点和最低损失与梯度下降一节相同（12 个点，A = (−1, 3.5)，最低损失 0.0594） | 定论 | 代码：`@/widgets/fit/descent`；见 fit.md | 代码 | 实验一 |

## 推导

**A. 动量的速度。** $v_1=g_1$，$v_k=\beta v_{k-1}+g_k$，所以 $v_k=\sum_{j=0}^{k-1}\beta^j g_{k-j}$。$g$ 不变时 $v_k=g(1-\beta^k)/(1-\beta)\to g/(1-\beta)$；$g_k=(-1)^k g$ 时 $v_k=\pm g\sum_{j<k}(-\beta)^j=\pm g\,(1-(-\beta)^k)/(1+\beta)\to g/(1+\beta)$（$k=1$ 时是 $g$，比极限大，所以只能说「趋向」）。第一步参数的更新是 $\eta v_1=\eta g$，和梯度下降相同。

**B. 动量的稳定界线。** 二次碗形里每个特征方向独立：$z' = \beta z+\lambda w$，$w' = w-\eta z'$，即 $(z,w)\mapsto$ 矩阵 $\begin{pmatrix}\beta&\lambda\\-\eta\beta&1-\eta\lambda\end{pmatrix}$，迹 $\beta+1-\eta\lambda$，行列式 $\beta$。特征方程 $x^2-(1+\beta-\eta\lambda)x+\beta=0$。两个根都在单位圆内当且仅当（Jury 判据）$1-\mathrm{tr}+\det>0$、$1+\mathrm{tr}+\det>0$、$\lvert\det\rvert<1$，即 $\eta\lambda>0$、$\eta\lambda<2+2\beta$、$\beta<1$。最陡的方向 $\lambda_{\max}$ 先越界，所以界线是 $\eta<2(1+\beta)/\lambda_{\max}$。$\beta=0$ 时是 $2/\lambda_{\max}$。

**C. Adam 的第一步和缩放。** 第一步 $m=(1-\beta_1)g$、$u=(1-\beta_2)g^2$，$t=1$ 时 $\hat m=m/(1-\beta_1)=g$、$\hat u=g^2$，步子 $\eta g/(\lvert g\rvert+\epsilon)$。梯度乘 $c>0$：每一步 $m$ 乘 $c$、$u$ 乘 $c^2$，$\hat m/\sqrt{\hat u}$ 不变；$\epsilon$ 项让它偏离，$\epsilon=10^{-8}$ 对本课的梯度（0.001 以上）可以忽略。

**D. L2 与衰减。** 损失 $f+\tfrac\lambda2\lVert\theta\rVert^2$ 的梯度是 $g+\lambda\theta$。梯度下降：$\theta-\eta(g+\lambda\theta)=(1-\eta\lambda)\theta-\eta g$，等于先乘 $1-\eta\lambda$ 再走 $-\eta g$。Adam 里 $g+\lambda\theta$ 进了 $m$ 和 $u$，更新除以 $\sqrt{\hat u}$，衰减那一项 $\lambda\theta$ 也被除以这个参数的梯度尺度。
