# 事实底稿：training/deep-nets 深了为什么难训

来源都在 2026-12-08 实际打开读过（arXiv PDF 转文本，或 arXiv 摘要页）；修订（同日）又重新打开了 [HE15b]、[ST18] 和 [PA13]。「开」后面附读到的依据。数学事实写「推导」，推导在下面。实验数字写「算」，写明哪个函数、哪组设置、哪个种子，测试里断言同一个数。

## 来源

- [HE15a] He, Zhang, Ren, Sun. Delving Deep into Rectifiers: Surpassing Human-Level Performance on ImageNet Classification. arXiv:1502.01852v1，2015-02-06。
- [HE15b] He, Zhang, Ren, Sun. Deep Residual Learning for Image Recognition. arXiv:1512.03385v1，2015-12-10。
- [BA16] Ba, Kiros, Hinton. Layer Normalization. arXiv:1607.06450v1，2016-07-21。
- [PA13] Pascanu, Mikolov, Bengio. On the difficulty of training recurrent neural networks. ICML 2013（PMLR 28）。
- [IS15] Ioffe, Szegedy. Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift. arXiv:1502.03167，2015-02-11（读的是摘要页）。
- [ST18] Santurkar, Tsipras, Ilyas, Madry. How Does Batch Normalization Help Optimization? arXiv:1805.11604v5（NeurIPS 2018）。

## 断言

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 对用 ReLU 的层，权重以 0 为中心对称随机取、偏置 0，标准差取 √(2 ÷ 这层的输入个数)，可使每层方差的连乘因子为 1 | 定论（带假设） | [HE15a] 第 2.2 节式 (10) | 开：「A sufficient condition is: ½ n_l Var[w_l] = 1 … a zero-mean Gaussian distribution whose standard deviation (std) is √(2/n_l)」 | 旁白 `he`、正文 Deeper、术语表 |
| 2 | 这个推导假设：权重各元素互相独立同分布、均值 0；输入各元素互相独立；权重与输入独立；ReLU 之前的量关于 0 对称 | 定论 | [HE15a] 第 2.2 节 | 开：「We let the initialized elements in W_l be mutually independent and share the same distribution… x_l and W_l are independent… If we let w_{l−1} have a symmetric distribution around zero and b_{l−1} = 0, then y_{l−1} has zero mean … E[x_l²] = ½ Var[y_{l−1}]」 | 旁白 `he`（「以零为中心」「ReLU」）、Deeper |
| 3 | 初始化的目标是避免输入信号的大小被指数级地缩小或放大 | 定论 | [HE15a] 第 2.2 节式 (9) 之后 | 开：「A proper initialization method should avoid reducing or magnifying the magnitudes of input signals exponentially」 | 旁白 `mult`、`compound` |
| 4 | 反向传播的梯度有对应的式子（式 14 用这层的输出个数，前向式 10 用输入个数）；论文说单用其中一个就够。本课隐藏层等宽，两个个数相等，给出同一个标准差 | 定论 | [HE15a] 第 2.2 节式 (13)(14) 及其后 | 开：「it is sufficient to use either Eq.(14) or Eq.(10) alone」 | Deeper |
| 5 | 论文 2015 年 2 月挂出预印本，同年发表在 ICCV 2015 | 定论 | [HE15a] 页眉；ICCV 2015 论文集 | 开：「arXiv:1502.01852v1 [cs.CV] 6 Feb 2015」；该论文的全文 PDF 在 CVF 开放获取站 openaccess.thecvf.com/content_iccv_2015/papers/ 下取到（论文集页面本身 403，页面文本未读） | 旁白 `he`、术语表 |
| 6 | 梯度消失和爆炸是一个早就知道的、从训练一开始就妨碍收敛的问题 | 定论 | [HE15b] 第 1 节 | 开：「the notorious problem of vanishing/exploding gradients [1, 9], which hamper convergence from the beginning」 | 旁白 `vanish`、`explode`（概念） |
| 7 | 这个问题在很大程度上已被「归一化的初始化」和「中间的归一化层」解决，让几十层的网络能开始收敛 | 定论 | [HE15b] 第 1 节 | 开：「has been largely addressed by normalized initialization [23, 9, 37, 13] and intermediate normalization layers [16], which enable networks with tens of layers to start converging for SGD」 | 旁白（初始化、归一化两章的安排）、正文 |
| 8 | 层归一化：对一个训练样本，用这一层所有单元的和来算平均和方差；训练和测试时算法完全相同 | 定论 | [BA16] 摘要 | 开：「computing the mean and variance used for normalization from all of the summed inputs to the neurons in a layer on a single training case … layer normalization performs exactly the same computation at training and test times」 | 旁白 `layer`、术语表 |
| 9 | 层归一化的增益和偏置在归一化之后、非线性之前 | 定论 | [BA16] 摘要 | 开：「we also give each neuron its own adaptive bias and gain which are applied after the normalization but before the non-linearity」 | 引擎的 layerNorm 就是这样；旁白 `norm` 的顺序（加权求和、归一化、ReLU） |
| 10 | 批归一化的原论文提出的解释是减小「内部协变量偏移」：训练中每层输入的分布随前面层的参数变化而变化 | 原论文提出的解释（不写成现在的主流解释） | [IS15] 摘要及 §2–3；[ST18] 第 1 节 | 开：「the distribution of each layer's inputs changes during training, as the parameters of the previous layers change … We address the problem by normalizing layer inputs」；[ST18]：「The goal of BatchNorm was to reduce ICS」 | 旁白 `why`、Deeper |
| 11 | 2018 年的研究发现，对批归一化来说，输入分布的稳定和它的成功关系不大；他们提出的是它让优化的地形明显更平滑 | 有争议 | [ST18] 摘要 | 开：「such distributional stability of layer inputs has little to do with the success of BatchNorm. Instead, … it makes the optimization landscape significantly smoother」 | 旁白 `why`、Deeper、小测 |
| 12 | [ST18] 研究的是批归一化，并在 §3.3 和附录 B 用 ℓ1、ℓ2、ℓ∞ 三种归一化作对照；没有研究层归一化，所以「哪一种适用于层归一化」没有验证 | 说明 | [ST18] §3.3、附录 B（读 PDF 文本，附录 B 的表头列出 Standard、+BatchNorm、+L1、+L2、+L∞ Norm） | 开：全文没有层归一化的实验，参考文献里只引了 Ba 等人 | 旁白 `why`（「没有把握说」）、Deeper |
| 13 | 残差：让堆叠的层去学 F(x) := H(x) − x，原映射改写成 F(x) + x；用带「shortcut connections」的前馈网络实现 | 定论 | [HE15b] 第 1 节 | 开：「we let the stacked nonlinear layers fit another mapping of F(x) := H(x) − x. The original mapping is recast into F(x)+x」 | 旁白 `res` |
| 14 | 为什么残差好训，论文的说法是一个假设：优化残差映射比优化原映射容易；极端情形下，如果恒等映射最合适，把残差推到零比用一堆非线性层去拟合恒等映射容易（§1，读 PDF：「To the extreme, if an identity mapping were optimal, it would be easier to push the residual to zero…」）。旁白写成「论文猜测，当最合适的输出接近输入时，学改动更容易」 | 假设 | [HE15b] 第 1 节 | 开：「We hypothesize that it is easier to optimize the residual mapping than to optimize the original, unreferenced mapping」 | 旁白 `paper`、Deeper |
| 15 | 论文用残差网络训出了最深 152 层的图像网络 | 定论 | [HE15b] 摘要 | 开：「residual nets with a depth of up to 152 layers」 | 旁白 `paper`、画面 |
| 16 | 论文 2015 年 12 月公开预印本，CVPR 2016 发表 | 定论 | [HE15b] 页眉；CVF 开放获取站 content_cvpr_2016/papers/ 下的全文 PDF（页面 403，页面文本未读） | 开：「arXiv:1512.03385v1 [cs.CV] 10 Dec 2015」 | 旁白 `paper` |
| 17 | 退化问题：网络加深后，准确率先饱和再迅速下降；这不是过拟合造成的，给一个合适深度的模型再加层会得到更高的训练误差 | 定论（论文的观察，图像网络） | [HE15b] 第 1 节 | 开：「with the network depth increasing, accuracy gets saturated … and then degrades rapidly. Unexpectedly, such degradation is not caused by overfitting, and adding more layers to a suitably deep model leads to higher training error」 | 旁白 `degrade` |
| 18 | 论文在 ImageNet 上比较 18 层和 34 层不带残差的网络（都用批归一化）：34 层的训练误差（图 4 纵轴是分错的百分比）全程更高；他们认为这不太像是梯度消失造成的：前向信号方差非零，反向梯度的大小正常。这是图像网络的观察，不是本课小网络的 | 论文的论断 | [HE15b] 第 4.1 节（ImageNet 分类，Plain Networks 的分析） | 开：「We argue that this optimization difficulty is unlikely to be caused by vanishing gradients. These plain networks are trained with BN, which ensures forward propagated signals to have non-zero variances. We also verify that the backward propagated gradients exhibit healthy norms with BN. So neither forward nor backward signals vanish.」 | 旁白 `degrade`、`notOnly`、Deeper |
| 19 | 一个对输入 h 做 h' = h + f(h) 的层，h' 对 h 的雅可比是 I + ∂f/∂h，所以梯度有一条不经过 f 的项 | 定论 | 推导 D3 | 推导 | 旁白 `road`、画面、Deeper |
| 20 | 这节课的网络里，每层的 f 是 ReLU 的输出（不为负），h 也不为负，所以加残差后 h' ≥ h 逐元素成立，输出的大小不会逐层变小 | 本网络的事实 | 推导 D4；测试断言 | 推导 + 测试 | 第二个押注题的解释 |
| 21 | 每层方差的理论乘数的平方根 = 标准差 ÷ √(2/n)（这是理论系数，实测每层的乘数会浮动，平均也不一定等于它）；n = 32 时 √(2/32) = 0.25 | 定论（带 1 的假设） | 推导 D1、D2 | 推导 | 正文、旁白 `ours`、读数「每层平均乘」 |
| 22 | 0.9^20 = 0.1216（一成多），1.1^20 = 6.727（接近 7 倍） | 算术 | — | 推导（算术） | 旁白 `compound`、画面第一章 |
| 23 | 二分类里，对每个点都说 50% 的模型，交叉熵损失是 ln 2 = 0.6931 | 定论 | 推导 D5 | 推导 | 实验图上的 0.693 线、记录一、三的曲线 |

## 推导

**D1：每层输出大小的乘数。** 一层 ReLU 网络，输入 n 个，权重互相独立、均值 0、方差 σ²，偏置 0。加权求和 y = Σ wᵢxᵢ，Var[y] = n σ² E[x²]（权重均值 0、与输入独立）。上一层的加权求和 y_prev 关于 0 对称，x = max(0, y_prev)，所以 E[x²] = ½ Var[y_prev]。于是 Var[y] = ½ n σ² Var[y_prev]，标准差乘 √(½ n σ²) = σ / √(2/n)。σ = √(2/n) 时是 1。（[HE15a] 式 (8)(10)。）

**D2：n = 32。** √(2/32) = √(1/16) = 0.25。网络里 `HE_STD = Math.sqrt(2 / WIDTH)`，WIDTH = 32；测试断言等于 0.25。

**D3：残差的雅可比。** h' = h + f(h)。J = ∂f/∂h，∂h'/∂h = I + J。取列梯度 g = ∇ₕ'L，链式法则给 ∇ₕL = (I + J)ᵀ g = g + Jᵀ g：第一项 g 原样传回，不经过 f；两项相加，也可能互相抵消。（用行梯度写则是 g(I + J)。）只针对本课这种等宽、直接相加的块；原版 ResNet 的块跨几层，维度变时有两种办法：补零（多出的维度填 0，不加参数）或投影（线性变换对齐，§3.2、§4.1 两种都比过），相加后还有 ReLU（[HE15b] §3.2）。

**D4：本网络里残差让输出不变小。** 第一层输出 h₁ = ReLU(…) ≥ 0。设 hₖ ≥ 0 逐元素成立，f = ReLU(…) ≥ 0，则 hₖ₊₁ = hₖ + f ≥ hₖ。所以每个单元的值逐层不减，整体的均方根也不减。测试 `in this network a residual branch is never negative` 断言每层均方根不小于上一层（容差 0.1%）。

**D5：ln 2。** 对每个点预测概率 p = 0.5，二元交叉熵 −[y ln p + (1−y) ln(1−p)] = −ln 0.5 = ln 2 = 0.6931，与标签无关。

## 实验设置和数字（都由代码算出）

- 数据：`circles(128, 0.05, rng(7))`，带噪声的内盘（标签 1，半径约 0.03–0.57）和外环（标签 0，半径约 0.75–1.12），各 64 个点；标签是下标 i mod 2。模型根据坐标区分内外。
- 网络：`src/widgets/training/deep-nets.ts`。输入层 Linear 2→32（权重标准差 1）→ ReLU → depth 个隐藏层（Linear 32→32，权重 = std × 标准正态；可选 LayerNorm（增益 1、偏移 0、eps 1e-5）在 ReLU 之前；可选残差 h' = h + f）→ Linear 32→1（权重标准差 √(1/32)）→ `bceWithLogits`。偏置 0。所有随机数按固定顺序取自 `rng(4)`（输入层、每个隐藏层、输出层）；改 std 只是把同一组随机数缩放。
- 训练：普通梯度下降（`SGD`，无动量），学习率 0.05，每步用全部 128 个点，400 步。第 i 步记录的损失是这一步更新之前的。
- 体检：`checkup`，对下标 i mod 8 ∈ {0, 1} 的 32 个点（内盘、外环各 16 个；修订前是 i mod 4 = 0，32 个点全在外环）做一次前向和反向，取各隐藏层输出的均方根（第 1 层 = 1）和损失对各隐藏层输出的梯度的均方根（最后一层 = 1）。
- 结果表在 `src/widgets/training/deep-nets-runs.ts`（`scripts/data/training/deep-nets.ts` 生成，测试里重训核对）。三份记录：记录一（20 层、std 0.15、无归一化无残差）400 步损失 0.6931 → 0.6924；记录二（20 层、std 0.4）第 3 步损失不是数（第 2 步 2.0e35）；记录三（50 层、std 0.25、有归一化）：有下降和波动，400 个读数里最低约 0.56，最后约 0.692，没有低于 0.1。「损失读数」是更新之前记的：第 400 个读数在第 400 次更新之前。
- 其他设置：记录一改 std 为 0.25 → 损失 1.7e-4；加归一化 → 6.1e-3；只加残差 → 第 5 步发散。记录二加归一化 → 3.7e-3；只加残差 → 第 2 步发散。记录三加残差 → 1.0e-4；std 改 0.1 → 0.6932，改 0.5 → 0.690。20 层普通网络：std 0.18 → 3.5e-3，0.30 → 8.4e-5，0.33 → 第 4 步发散，0.36 → 起始损失 410.9，第 2 个读数 3.2e17，末值 0.693（始终是有限的数，按本实验判据没有发散）。
- 体检结果见 `deep-nets-runs.ts` 的 `CHECKUP_ENDS`（修订把体检点改成两类各 16 个后重新生成；修订后：记录一 2.7e-5 / 5.2e-5，记录二 3.3e3 / 7.0e3，记录三 1.04 / 0.128，记录一加残差 306 / 136，20 层普通 std 0.2：0.0063 / 0.012；修订前（全在外环）记录三是 1.04 / 0.183）。分档：首尾比值落在 0.01–100 之外才提示消失或爆炸，这是本实验自定的提示，不是通则。
- 窗口：20 层普通网络、每 0.01 一档的扫描见 `deep-nets.test.tsx`；本次实验里第 400 个读数低于 0.1 的是 0.18–0.30。
- 只训了一次、一个种子（SEED = 4）。种子之间的差别没有测。

## 修订补充的条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 24 | 梯度爆炸：训练中梯度的范数大幅增加；消失是相反的情形（原文在 RNN 语境，把乘积的雅可比范数持续大于 1 或小于 1 归为原因） | 定论（概念） | [PA13] §2 | 开：「the exploding gradients problem refers to the large increase in the norm of the gradient during training」 | 旁白 `vanish`、`explode`、术语 |
| 25 | 梯度很大时损失不一定变成不是数，更新幅度还取决于学习率；本课 20 层、std 0.5 的体检首层梯度约为末层 49 万倍（485137，修订后的取样），第一次损失约 29.3 万（有限） | 算 | 核查重算 | 算 | 术语「梯度爆炸」 |
| 26 | 层归一化的公式：先减均值、除以标准差（加 ε），再乘增益、加偏移；增益 1、偏移 0 时标准化后的方差是 v/(v+ε)，引擎 ε=1e-5 | 定论 | [BA16] §3；PyTorch LayerNorm 文档 | 开 | 细究 |
| 27 | 动量让更新带上前几步的方向：来回振荡的分量相互抵消，沿谷方向累积（开头回想题） | 定论 | 《动手学深度学习》§9.4 Momentum（d2l.ai/chapter_optimization/momentum.html） | 开：「persistent components along flat directions accumulate while oscillating components across steep directions cancel」 | 回想题 |
| 28 | 体检分档（首尾比值 0.01–100）是本实验自定的提示；体检只量开训前一次；梯度是损失对各隐藏层输出的梯度的均方根 | 本实验的约定 | `deep-view.ts` 的 `verdict` | 代码 | 正文、小测 |
