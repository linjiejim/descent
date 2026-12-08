# 事实底稿：优化器（`training/optimizers`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。来源在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读页面；Adam 论文和 AdamW 论文下载 PDF 后用 pdftotext 读，引号里是原文）。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/training/optimizers.test.tsx`、`src/films/training/optimizers/film.test.ts`）。

实验一的数据、山谷、起点 A、均方误差和梯度下降一节是同一份（`src/widgets/fit/descent.ts`），所以梯度下降的式子、界线 $2/\lambda_{\max}$、最快 42 步等引用 [fit.md](../fit.md) 已经核过的条目，不重抄。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 优化器是把梯度变成「这一步怎么走」的规则；梯度下降 θ ← θ − η g 是最简单的一种 | 定论（术语用法） | PyTorch `torch.optim` 文档把 SGD、Adam、AdamW 并列为优化器，SGD 的更新是 `θt ← θt−1 − γ gt`（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.SGD.html>，「θt←θt−1−γgt」） | 开 | 片子 `name`；正文；术语 |
| 2 | 动量（PyTorch 写法，无阻尼）：第一步 $v=g$，之后 $v \leftarrow \beta v + g$，参数 $\theta \leftarrow \theta - \eta v$ | 定论 | 同上 SGD 页：「if t>1 bt←μbt−1+(1−τ)gt」「else bt←gt」「else gt←bt」「θt←θt−1−γgt」，阻尼 τ 默认 0 时即本式；Goh, *Why Momentum Really Works*, Distill 2017（<https://distill.pub/2017/momentum/>）：「z^{k+1}=βz^{k}+∇f(w^{k})」「w^{k+1}=w^{k}-αz^{k+1}」 | 开 | 片子 `mom2`；细究；引擎 `SGD` |
| 3 | 动量的第一步和梯度下降一样 | 定论 | 推导 A（第一步 $v=g$）；`optimizers.test.tsx` 逐位比对 | 推导 | 正文；细究 |
| 4 | 梯度一直不变时，$v \to g/(1-\beta)$；$\beta=0.9$ 是 10 倍。这个倍数来自恒定梯度的极限。梯度会变时，$\lVert v_t\rVert$ 可用截至当前各步的最大梯度大小乘 $1/(1-\beta)$ 来界：预测设置第 4 步横向当前梯度约 +0.247，累加量约 −9.88，绝对值约 40 倍，方向也相反（核查 #2 重算） | 定论 | 推导 A；代码 | 推导 | 预测题（写成「假如梯度始终不变」）；细究 |
| 5 | 梯度一正一负交替、大小同为 $g$、$0<\beta<1$ 时，$|v|$ 趋向 $g/(1+\beta)$（带符号的 $v_k$ 正负两列各趋向 $\pm g/(1+\beta)$），比 $g$ 小；第一步 $v=g$，不是「不超过」；$\beta=0$ 时每一步 $v=g$ | 定论 | 推导 A | 推导 | 细究（2026-12-08 自查时把「不超过」改成「趋向」，瞬态里第一步就等于 $g$） |
| 6 | 0.1 / 0.6 这一次，开头十步里横着的梯度两种符号都有，顺着的梯度一直同号，第四步顺着的速度超过梯度的 1.8 倍：同号的贡献叠加，变号的会抵消一部分。不写成全程规律：顺谷累加量的绝对值第 4 步 2.7293 之后会降（第 10 步 1.8514），也不写成提速的唯一原因（同学习率的朴素下降横向乘数约 0.240，不会每步跨谷，动量会） | 定论（本课的数据上） | 代码：`film.test.ts`「横着时正时负，顺着方向不变，越攒越大」在 0.1 / 0.6 的那一次上断言：前十步横着两种符号都有，顺着全是同一符号，第四步的速度顺着分量超过梯度的 1.8 倍 | 代码 | 片子 `mom3`；小测一 |
| 7 | 起点 A、学习率 0.1：梯度下降 104 步稳定在目标线 0.0604 以下，加 0.6 的动量 35 步；梯度下降最快的固定学习率是 42 步 | 定论（本课的数据上） | 代码：`optimize`、`gdFastest`；测试逐个断言，42 步另外对整条滑条和 0.2–0.27 的细扫描都断言不更少 | 代码 | 片子 `best`、`mom4`；小测一的解释 |
| 8 | 预测题：学习率 0.03、动量系数 0.9，恒定梯度才可按第 4 条推出 10 倍的极限，照乘得到 0.3，超过梯度下降的界线约 0.263。实际加动量的这组第 54 步首次过线，第 78 步起稳定，不加动量要 351 步 | 定论（本课的数据上） | 代码：`optimizers.test.tsx`「the prediction」；界线见下一条 | 代码 | 预测题 |
| 9 | 动量的发散界线：在二次碗形的损失上，每个方向要 $0<\eta\lambda_i<2+2\beta$（$0\le\beta<1$），所以学习率界线从 $2/\lambda_{\max}$ 放宽到 $2(1+\beta)/\lambda_{\max}$ | 定论 | Goh 2017：「0<αλ_i<2+2β for 0≤β<1」；推导 B（Jury 判据）；代码：`momentumLimit`，测试在 β = 0、0.6、0.9 下，界线的 0.97 倍收敛、1.03 倍发散 | 开、推导 | 细究；「代价和失效方式」；`ValleyLab` 的发散说明 |
| 10 | 理论上最好的一组：$\eta=(2/(\sqrt{\lambda_{\min}}+\sqrt{\lambda_{\max}}))^2$，$\beta=((\sqrt\kappa-1)/(\sqrt\kappa+1))^2$；在正定二次损失上、超参数固定，最慢方向上参数偏差的渐近速率是 $(\sqrt\kappa-1)/(\sqrt\kappa+1)$ 倍（有重根时分量可含 $k(\pm r)^k$，相邻两步的比值不恒定，也不是损失的比值：这一组第一步损失从 5.0230 升到 8.5925，第 17 步起稳定；滑条上 0.311 / 0.42 是 15 步）；梯度下降最好是 $(\kappa-1)/(\kappa+1)$ 倍 | 定论 | Goh 2017：「α = (2/(√λ_1 + √λ_n))^2」「β = ((√λ_n − √λ_1)/(√λ_n + √λ_1))^2」「\frac{\sqrt{\kappa}-1}{\sqrt{\kappa}+1}」对比「\frac{\kappa-1}{\kappa+1}」；代码：`MOMENTUM_THEORY`，测试检查损失差距每步约缩到速率的平方（第 15 到 25 步） | 开 | 细究 |
| 11 | Adam 对每个参数分别记 $m \leftarrow \beta_1 m+(1-\beta_1)g$、$u \leftarrow \beta_2 u+(1-\beta_2)g^2$，用 $\hat m=m/(1-\beta_1^t)$、$\hat u=u/(1-\beta_2^t)$，更新 $\theta \leftarrow \theta-\eta\,\hat m/(\sqrt{\hat u}+\epsilon)$ | 定论 | PyTorch AdamW 页（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.AdamW.html>）：「mt←β1mt−1+(1−β1)gt」「vt←β2vt−1+(1−β2)gt2」「mt^←mt/(1−β1t)」「θt←θt−1−γmt^/(vt^+ϵ)」；Adam 论文 Algorithm 1（<https://arxiv.org/abs/1412.6980>，PDF 读到）；引擎 `AdamW` 的 `adamw-step` 是同一个式子，测试逐步手算比对（`optimizers.test.tsx`） | 开 | 片子 `adam2`、`adam3`；细究 |
| 12 | Adam 的作者是 Kingma 和 Ba；arXiv 2014-12-22 提交（v1），ICLR 2015 会议论文（「Published as a conference paper at ICLR 2015」） | 定论 | <https://arxiv.org/abs/1412.6980>：「Submitted: 22 December 2014」；PDF 页眉 | 开 | 细究；术语 |
| 13 | Adam 论文推荐的默认值：$\alpha=0.001$、$\beta_1=0.9$、$\beta_2=0.999$、$\epsilon=10^{-8}$；PyTorch 默认值相同 | 定论 | Adam 论文 Algorithm 1：「Good default settings for the tested machine learning problems are α = 0.001, β1 = 0.9, β2 = 0.999 and ε = 10−8」；PyTorch Adam 页：「lr=0.001, betas=(0.9, 0.999), eps=1e-08」 | 开 | 片子 `adam7`；细究 |
| 14 | 第一步 $\hat m=g$、$\hat u=g^2$，步子的长度是 $\eta\lvert g\rvert/(\lvert g\rvert+\epsilon)$：$g=0$ 时不动，$g=\epsilon=10^{-8}$、$\eta=0.1$ 时约 0.05，$\lvert g\rvert\gg\epsilon$ 时约一个 $\eta$；本课 A 点两个都约 0.100（四舍五入） | 定论 | 推导 C；代码：第一步 w 和 b 都是 0.100（学习率 0.1，两个梯度差 3.7 倍），测试里还检查了梯度大小从 0.001 到 800（只是举例范围：Adam 0.1 的轨迹第 100 步已有分量小于 0.001） | 推导、代码 | 片子 `adam4`、`adam5`；正文；小测二 |
| 15 | 把一个参数的梯度整体乘上正数 $c$，$m$ 和 $\sqrt u$ 都乘 $c$，这个参数的步子不变（$\epsilon$ 可忽略时） | 定论 | 推导 C；Adam 论文摘要概述按参数缩放的不变性，引言和 §2.1 分别描述更新幅度及其推导；测试：同一串梯度，一份乘 1000，两份的参数一致 | 开、推导 | 细究；小测二 |
| 16 | **不再用作事实**：Adam 论文 §2.1 的步长上界（默认值下 3.16 倍）是错的。用课程引擎、默认 $\beta_1,\beta_2$，前 1998 步梯度为零、最后两步为 1，第 2000 步位移约 0.3952，已是学习率 0.1 的 3.95 倍；Ma 和 Yarats 附录 F 指出该上界不对（§2.1 的原话「The effective stepsize has two upper bounds: …」已打开读到，附录 F 声明「the step size upper bound claimed in Section 2.1 of Kingma & Ba (2015) is incorrect」）。课文、旁白不写这个上界。本课只写观察：这次从 A 出发的前 30 步，每个参数每一步都没超过学习率（测试对 400 步断言） | 定论（观察） | Adam 论文 §2.1；Ma & Yarats, arXiv 1810.06801 附录 F；代码 | 开、代码 | 片子 `adam6`（仅这次的观察） |
| 17 | 论文作者称 Adam 适合数据量大或参数多的问题，也适合梯度噪声大或稀疏的问题 | 定论（论文的说法） | 摘要：「well suited for problems that are large in terms of data and/or parameters」「appropriate for non-stationary objectives and problems with very noisy and/or sparse gradients」 | 开 | 细究 |
| 18 | 在本课山谷上，固定论文推荐的 $\beta_1=0.9$、$\beta_2=0.999$，扫实验滑条，Adam 最少要 67 步稳定，比梯度下降最快的 42 步还多。学习率 0.212 是能达到 67 步的取值之一；把 $\beta_1$ 也放开，$\beta_1=0.70$、学习率 0.421 只要 20 步。论文推荐的学习率是 0.001（不是 0.212） | 定论（本课的数据上） | 代码：`adamDefaultFastest`，测试对整条滑条断言没有学习率少于 67 步 | 代码 | 片子 `adam7`；小测二；「代价」 |
| 19 | 权重衰减：每一步把参数往零拉一点；AdamW 的做法是先 $\theta \leftarrow \theta-\eta\lambda\theta$，再做 Adam 的更新 | 定论 | PyTorch AdamW 页：「θt←θt−1−γλθt−1」；Loshchilov & Hutter（<https://arxiv.org/abs/1711.05101>）§2 方程 (1)：「θt+1 = (1 − λ)θt − α∇ft(θt)」；引擎 `adamw-step` 第一行 `w[i] *= 1 - lr * weightDecay` | 开 | 片子 `wd1`、`adamw`；细究 |
| 20 | 加 L2 项 $\tfrac\lambda2\lVert\theta\rVert^2$ 的梯度是 $\lambda\theta$，就是把衰减加进梯度；不带动量的梯度下降里，这等价于每步乘 $1-\eta\lambda$ | 定论 | 推导 D；Loshchilov & Hutter Proposition 1：「Weight decay = L2 reg for standard SGD」，摘要：「equivalent for standard SGD」；测试：两种写法 20 步后一致 | 开、推导 | 片子 `wd2`；细究；术语 |
| 21 | 用 Adam 时，加进梯度的衰减会跟着梯度一起进两个平均、一起被除；论文说历史上梯度大的权重被衰减得比单独做时少。论文 §2 的相对比较用固定预条件器，并指出实际自适应算法不直接满足；本课只在构造的实验里（相同起点、同样的交替模式、只改幅度）报结果，分母写成「合并后的梯度的历史尺度」 | 定论（论文的说法）；本课实验里的量由代码算出 | AdamW 论文引言 §1 给出对历史参数或梯度幅度较大的权重的观察，§2 命题 3 及其后一段给出固定预条件器的推导及适用范围 | 开 | 片子 `wd3`；细究；小测三 |
| 22 | 论文提出把权重衰减从优化步骤里解耦；作者在所测的图像分类数据上观察到泛化改进（泛化结论的实验对象是图像分类，课文不写） | 定论（论文的说法） | 摘要：「decoupling the weight decay from the optimization steps」；本课课文只写它「提出把衰减拿出来单独做」，不写「改进泛化」 | 开 | 细究 |
| 23 | Loshchilov 和 Hutter，arXiv 2017-11-14 提交，ICLR 2019 | 定论 | <https://arxiv.org/abs/1711.05101>：「Submitted: 14 November 2017」，页眉「Published as a conference paper at ICLR 2019」 | 开 | 细究 |
| 24 | PyTorch 的 `Adam` 有 `weight_decay` 参数，文档写为「weight decay (L2 penalty) (default: 0)」，默认做的是 $g_t\leftarrow g_t+\lambda\theta_{t-1}$（加进梯度）；`decoupled_weight_decay` 默认 False，设成 True 才等价于 AdamW（「if True, this optimizer is equivalent to AdamW」，2.15 文档已打开读到）；`AdamW` 的 `weight_decay` 默认 0.01，做的是单独的衰减 | 定论 | PyTorch Adam 页（<https://docs.pytorch.org/docs/2.15/generated/torch.optim.Adam.html>）；AdamW 页：「weight_decay=0.01」 | 开 | 细究 |
| 25 | 课程引擎的 `AdamW` 和 `torch.optim.AdamW` 同一个式子；引擎 `AdamW` 类的 $\beta_2$ 默认 0.999（实验二用它），`GPTTrainer` 默认 $\beta_2=0.99$；训练器对二维以上的参数（权重矩阵、向量表）衰减 0.1，一维的（偏置、LayerNorm）不衰减，$\beta_1=0.9$ | 定论 | `src/engine/optim.ts`（`AdamW` 注释和 `adamw-step`）、`src/engine/gpt.ts` 的 `paramGroups`（`shape.length >= 2` 才衰减）、`src/engine/train.ts` 的默认 `weightDecay: 0.1, beta1: 0.9, beta2: 0.99`；AUTHORING「引擎」一节；引擎对照测试 `src/engine/__tests__` | 代码 | 片子 `gpt`；细究 |
| 26 | 实验二：一个权重，梯度一正一负、大小 σ，AdamW 学习率 0.01、衰减 0.1，2000 步，从 1 出发。σ = 10：加进梯度的一条 0.804（片子「0.80」），单独做的 0.133（「0.13」）；单独做的一条在滑条范围内显示的终点都是 0.133，每步的衰减因子是 $1-0.01\times0.1=0.999$；σ = 0.1 时加进梯度的一条第 2000 步到 0.000262（课文写「小于 0.001」），比单独做的更接近 0；梯度是构造的零均值序列，Adam 的更新仍会移动权重：同一串梯度、关掉衰减也会走到 0.9824；只乘 $0.999^{2000}=0.1352$，实际 AdamW 终点 0.1330，差的是 Adam 自己的步子；σ = 0.1 时第 1 步约动 0.0100，第 1999→2000 步约动 0.000524，靠近 0 时仍小幅波动 | 定论（构造的实验） | 代码：`decayRun`、`DecayLab`；测试逐个断言（σ = 0.01、0.1、1、10、100）。梯度是构造的，不是真实训练里的梯度，课文已写明 | 代码 | 片子 `wdnum`；预测之外的实验二；小测三 |
| 27 | 实验一的数据、起点和最低损失与梯度下降一节相同（12 个点，A = (−1, 3.5)，最低损失 0.05942；目标线 0.0604，比最低值高约 0.00098）。实验二的数据另见第 26 条：单个权重从 1 出发，梯度直接构造 | 定论 | 代码：`@/widgets/fit/descent`；见 fit.md | 代码 | 实验一 |

## 推导

**A. 动量的速度。** $v_1=g_1$，$v_k=\beta v_{k-1}+g_k$，所以 $v_k=\sum_{j=0}^{k-1}\beta^j g_{k-j}$。$g$ 不变时 $v_k=g(1-\beta^k)/(1-\beta)\to g/(1-\beta)$；$g_k=(-1)^k g$（$g>0$）时 $v_k=(-1)^k g\,(1-(-\beta)^k)/(1+\beta)$：偶数项趋向 $+g/(1+\beta)$，奇数项趋向 $-g/(1+\beta)$，所以大小趋向 $g/(1+\beta)$（第一项的大小是 $g$，比极限大，所以只能说「趋向」；$\beta=0$ 时每项都是 $g_k$）。第一步参数的位移是 $-\eta v_1=-\eta g$，和梯度下降相同。

**B. 动量的稳定界线。** 二次碗形里每个特征方向独立：$z' = \beta z+\lambda w$，$w' = w-\eta z'$，即 $(z,w)\mapsto$ 矩阵 $\begin{pmatrix}\beta&\lambda\\-\eta\beta&1-\eta\lambda\end{pmatrix}$，迹 $\beta+1-\eta\lambda$，行列式 $\beta$。特征方程 $x^2-(1+\beta-\eta\lambda)x+\beta=0$。两个根都在单位圆内当且仅当（Jury 判据）$1-\mathrm{tr}+\det>0$、$1+\mathrm{tr}+\det>0$、$\lvert\det\rvert<1$，即 $\eta\lambda>0$、$\eta\lambda<2+2\beta$、$\beta<1$。最陡的方向 $\lambda_{\max}$ 先越界，所以界线是 $\eta<2(1+\beta)/\lambda_{\max}$。$\beta=0$ 时是 $2/\lambda_{\max}$。

**C. Adam 的第一步和缩放。** 第一步 $m=(1-\beta_1)g$、$u=(1-\beta_2)g^2$，$t=1$ 时 $\hat m=m/(1-\beta_1)=g$、$\hat u=g^2$，单个参数的位移是 $-\eta g/(\lvert g\rvert+\epsilon)$。梯度乘 $c>0$：每一步 $m$ 乘 $c$、$u$ 乘 $c^2$，$\hat m/\sqrt{\hat u}$ 不变；$\epsilon$ 项让它偏离，$\epsilon=10^{-8}$ 对本课山谷里 A 点的梯度可以忽略；一般只在 $\lvert g\rvert\gg\epsilon$ 时成立。

**D. L2 与衰减。** 损失 $f+\tfrac\lambda2\lVert\theta\rVert^2$ 的梯度是 $g+\lambda\theta$。梯度下降：$\theta-\eta(g+\lambda\theta)=(1-\eta\lambda)\theta-\eta g$，等于先乘 $1-\eta\lambda$ 再走 $-\eta g$。Adam 里 $g+\lambda\theta$ 进了 $m$ 和 $u$，分子用合并后梯度的加权平均，分母是合并后梯度的平方加权平均开根号，再加 $\epsilon$。

## 补登的条目（核查 #33）

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 28 | 反向传播算出每个参数的梯度，更新由优化器做：`loss.backward()` 填梯度，`optimizer.step()` 用它更新参数 | 定论 | PyTorch 自动求导教程（<https://docs.pytorch.org/tutorials/beginner/introyt/autogradyt_tutorial.html>）里训练循环：backward 算梯度、optimizer.step 更新 | 开 | 回想题 |
| 29 | 动量系数 0.95、学习率 0.012：第 127 步第一次降到目标线以下，第 165 步起稳定；同学习率的梯度下降 400 步内没稳定 | 定论（本课的数据上） | 代码：`FILM_SETTINGS.wobble`、`optimize` | 代码 | 片子 `mom5` 画面 |
| 30 | 30 步柱图用学习率 0.1、$\beta_1=0.9$、$\beta_2=0.999$（`FILM_SETTINGS.adam01`）；实验一三个闯关目标：①动量 21 步内；②动量比同学习率梯度下降慢（两个都稳定，如 0.201 / 0.95：170 步对 51 步）；③梯度下降 400 步内发散的学习率（如 0.266，损失冲过 10000）Adam 仍稳定（0.266 / 0.9 在第 80 步起稳定）。0.264 虽越过理论界线 0.2631，第 400 步损失只有 519，没冲过停止线 | 定论（本课的数据上） | 代码：`ValleyLab.judge`、`momentumGoal` | 代码 | 闯关；收尾卡 |
