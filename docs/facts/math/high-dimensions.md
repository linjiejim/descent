# 事实底稿：高维空间的直觉（`math/high-dimensions`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（PDF 用 `pdftotext` 转成文字后核对）。

来源简称：

- **Ball**：Keith Ball, "An Elementary Introduction to Modern Convex Geometry", *Flavors of Geometry*, MSRI Publications Vol. 31, 1997，<https://library.slmath.org/books/Book31/files/ball.pdf>。Lecture 1 的式 (1.1)、Lecture 2 的 Lemma 2.2、p. 47（Lecture 8 末尾）。
- **Elhage**：Nelson Elhage 等, "Toy Models of Superposition", Transformer Circuits Thread, 2022-09-14（arXiv 2209.10652，读的是 arXiv 的 PDF 全文），「Background & Motivation」下的「The Superposition Hypothesis」一段。
- **Beyer**：Kevin Beyer, Jonathan Goldstein, Raghu Ramakrishnan, Uri Shaft, "When Is 'Nearest Neighbor' Meaningful?", ICDT'99, LNCS 1540, pp. 217–235，[会议论文全文](https://faculty.ist.psu.edu/vhonavar/Courses/ai100/WhenIsNearestNeighborMeaningful.pdf)。
- **Ethayarajh**：Kawin Ethayarajh, "How Contextual are Contextualized Word Representations? Comparing the Geometry of BERT, ELMo, and GPT-2 Embeddings", EMNLP 2019，[论文全文](https://aclanthology.org/D19-1006.pdf)，3.1–3.4、4.1 节。
- **Vaswani**：Vaswani 等, "Attention Is All You Need", arXiv 1706.03762，读的是 v7 的 HTML 全文 <https://arxiv.org/html/1706.03762v7>。
- **Strang**：Gilbert Strang, *Calculus*, 11.1 节（MIT OCW 公开 PDF，<https://ocw.mit.edu/ans7870/textbooks/Strang/Edited/Calculus/11.1-11.3.pdf>，扫描件，引文按 OCR 文字还原了符号）。
- **Ximera**：Ohio State 的开放教材 *Linear Algebra*（Ximera），「Orthogonality and Projections」一页，<https://ximera.osu.edu/oerlinalg/LinearAlgebra/RTH-0010/main>（页面注明部分改编自 Kuttler, *A First Course in Linear Algebra*, Lyryx 2017 开放版 4.11.1 节）。
- `math/vectors` 的底稿 `docs/facts/math/vectors.md`：余弦相似度的定义和范围，这里只引用编号，不重复核实。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 余弦相似度 = 点积 ÷ 两个长度，等于夹角的余弦：方向相同是 1，互相垂直是 0 | 定论 | `math/vectors` 底稿第 10、11 条；Strang 11.1：「If the vectors are perpendicular then θ = 90° and cos θ = 0 and V·W = 0」，Remark 5 的表「i and 3i have the same direction cos θ = 1」 | 开 | 旁白 `hook`、`cos` |
| 2 | 每个数各自从标准正态分布（平均 0、方差 1）抽出来的向量，方向在所有方向里均匀分布（「随机方向」）。课里「随机向量」「随机方向」一律指这样抽出来的 | 定论 | Ball Lecture 1 式 (1.1) 前后：球面上的面积测度「The most important feature of this measure is its rotational invariance」；标准正态的密度 $\exp(-\tfrac12\sum x_i^2)$「is at once invariant under rotations and a product of functions depending upon separate coordinates」。推导 B | 开、推导 | 实验一、实验二、旁白 `one`、`<Source>` |
| 3 | 二维里两个随机方向的夹角在 0° 到 180° 上均匀分布：每个角度的机会一样 | 定论 | 推导 A；也是推导 F 在 $d=2$ 时的特例（$\sin^0\theta = 1$） | 推导 | 旁白 `paper`，第 1 章的直方图 |
| 4 | 维度 = 向量里数的个数；高维指数很多（几十、几百、几千个） | 定论 | `math/vectors` 底稿第 1 条（定义）；「高维」是本课程的叫法 | 开 | 旁白 `high`、术语「高维」 |
| 5 | 有些模型的向量有几百个数。2017 年 Transformer 论文的基础模型中，各子层和嵌入层的输出是 512 维。GPT-2 小版和 BERT Base 是 768 维，GPT-2 另有 1024、1280、1600 维的版本，BERT Large 是 1024 维 | 定论 | Vaswani §3.1 的模型宽度为 512。[Radford 等 2019 表 2](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf#page=4)和 [Devlin 等 2019 §3](https://aclanthology.org/N19-1423.pdf#page=3)分别列出各版本的宽度 | 开 | 旁白 `high`（只说「几百个数」） |
| 6 | 高维里，低维的直觉会出错：测度常常集中在低维直觉认为很小的地方 | 定论 | Ball Lecture 1 末：「In objects of high dimension, measure tends to concentrate in places that our low-dimensional intuition considers small.」 | 开 | 旁白 `swap`（「有好几条要换掉」） |
| 7 | 随机向量的长度：每个数平方再相加，和的平均是 $d$；$d$ 大时长度大多在 $\sqrt d$ 附近，上下差不到几（$d$ 维标准正态向量集中在半径约 $\sqrt d$、厚度约 1 的薄壳里） | 定论 | Ball p. 47：「the Gaussian measure in Rⁿ is concentrated in a spherical shell of thickness approximately 1, and radius approximately √n」。推导 C | 开、推导 | 旁白 `len`，第 2 章的图 |
| 8 | 两个独立的随机向量的点积：平均 0，方差 $d$，典型大小（标准差）$\sqrt d$ | 定论 | Vaswani 3.2.1 的脚注：假设「the components of q and k are independent random variables with mean 0 and variance 1」，「Then their dot product … has mean 0 and variance d_k」。推导 C | 开、推导 | 旁白 `dot`、`dotSize`，小测 3 |
| 9 | 余弦 ≈ 点积 ÷ $d$（两个长度都约 $\sqrt d$），所以随机两个方向的余弦，典型大小约 $1/\sqrt d$；严格地说，均方根正好是 $1/\sqrt d$ | 定论 | 推导 D | 推导 | 旁白 `cos`、`rule`、`todo2`，实验一的读数，`<Deeper>` |
| 10 | 平均 $n$ 个独立、方差都是 $\sigma^2$ 的数，平均值的方差是 $\sigma^2/n$，波动（标准差）按 $\sqrt n$ 缩小。余弦差不多是 $d$ 个乘积的平均（每个乘积平均 0、方差 1），所以典型大小约 $1/\sqrt d$ | 定论 | 推导 E | 推导 | 旁白 `stats`，`<Recall>`，`<Deeper>` |
| 11 | $d$ 维里两个随机方向的夹角 θ，概率密度和 $\sin^{d-2}\theta$ 成正比（$0\le\theta\le\pi$）；$d$ 越大，越挤向 90° | 定论 | 推导 F | 推导 | 实验一「按公式」的读数，旁白 `bars`、`thousand` |
| 12 | 两个向量点积为 0，叫正交；在平面和空间里就是互相垂直 | 定论 | Ximera：「Recall that two non-zero vectors are orthogonal if their dot product is zero.」；Strang 11.1（垂直 ⇒ 点积 0，见第 1 条） | 开 | 旁白 `ortho`、术语「正交」 |
| 13 | 本课用双侧阈值衡量「几乎正交」。两个非零向量的余弦绝对值小于预先选定的小正数 ε 时，夹角接近 90° | 定论 | 推导 H 将 Ball 引理 2.2 用到两侧球帽 | 推导 | 旁白 `ortho`、术语「几乎正交」 |
| 14 | $d$ 维里，两两正交的非零向量最多 $d$ 个 | 定论 | Elhage：「Although it's only possible to have n orthogonal vectors in an n-dimensional space」。推导 G | 开、推导 | 旁白 `room`，第 3 章画面，`<Deeper>` |
| 15 | 允许一点偏差（两两的余弦绝对值都小于 ε），能放下的方向个数可以随维度指数增长，远多于维度。可以算出的一个保证：两两的余弦绝对值都小于 ε 的方向，至少能找到 $\lfloor e^{d\varepsilon^2/4}\rfloor$ 个；$d = 1000$、ε = 0.2 时是 22026 个 | 定论 | Elhage：「it's possible to have exp(n) many "almost orthogonal" (< ϵ cosine similarity) vectors in high-dimensional spaces. See the Johnson–Lindenstrauss lemma.」Ball Lemma 2.2：「For 0 ≤ ε < 1, the cap C(ε, u) on Sⁿ⁻¹ has measure at most e^(−nε²/2).」推导 H | 开、推导 | 旁白 `room`，第 3 章画面，`<Deeper>` |
| 16 | 叠加假说把特征表示成神经元输出空间里几乎正交的方向，特征数可以超过表示维度。Olah 等 2020 年已用叠加描述把一个特征分散到多个神经元的回路，并把这种现象与表示容量联系起来。Elhage 等 2022 年用玩具模型研究了这一假说 | 假说，特定玩具模型有证据 | [Olah 等 2020，“Cars in Superposition”](https://distill.pub/2020/circuits/zoom-in/)及 [Elhage 等 2022，“The Superposition Hypothesis”及“Open Questions”](https://transformer-circuits.pub/2022/toy_model/index.html) | 开 | 旁白 `sup`（「有一种假说认为」），`<Deeper>` |
| 17 | 方向只是几乎正交时，彼此有一点重叠：一个特征被激活，看起来像别的特征也被激活了一点；论文把这叫干扰（interference），容忍它是有代价的 | 定论（对论文模型的描述） | Elhage 同段：「Since the features are only almost-orthogonal, one feature activating looks like other features slightly activating. Tolerating this "noise" or "interference" comes at a cost.」 | 开 | 「哪里会错」第 3 条 |
| 18 | Beyer 定义 3 的抽样条件成立、点数固定且距离的幂经均值归一化后的方差趋零时，最远距离除以最近距离依概率趋向 1。实验二独立抽标准正态的情形满足这些条件 | 定论 | Beyer §3.3–3.5、推导 I | 开、推导 | 旁白 `dist`、`far2`、`far1000`、`why`、`curse`，实验二，小测 2 |
| 19 | 查询点与数据点的每个坐标都独立抽标准正态时，平方距离的均值为 $2d$、标准差为 $\sqrt{8d}$，相对波动为 $\sqrt{2/d}$。距离本身的相对波动约 $1/\sqrt{2d}$，标准差趋近 1。固定点数时，最远除以最近依概率趋向 1。绝对差仍可能变大，例如默认种子下的最远减最近从二维的 3.84 变为 1000 维的 4.99 | 定论 | 推导 I，Beyer 定义 3、定理 1 | 开、推导 | 旁白 `why`、距离细究 |
| 20 | 「维度灾难」是个笼统的说法，泛指维度高了在某些情况下带来的麻烦 | 定论 | Beyer 7.1「The Curse of Dimensionality」：「The term dimensionality curse is often used as a vague indication that high dimensionality causes problems in some situations.」（同段说这个词最早由 Bellman 1961 年使用；别的文献有说 1957 年的，课文不写出处和年份） | 开 | 旁白 `curse`、术语「维度灾难」，`<Deeper>` |
| 21 | 团之间分得够开、查询点落在其中一团时，同团点明显更近。本实验默认种子在 1000 维时，同团点的距离也集中。二维时，同团最远和别的团最近分别约占全场最远距离的 30.9% 和 4.5%，两组距离区间重叠 | 定论 | Beyer §4.1 的分簇场景、推导 I 和 N8 | 开、推导 | 旁白 `clumps`、`todo3`，实验二「成团」，「哪里会错」 |
| 22 | Beyer 的结论不等于高维最近邻没用：论文自己说不该这样理解，并举了效果不会消失的情形 | 定论 | Beyer 摘要：「These results should not be interpreted to mean that high-dimensional indexing is never meaningful; we illustrate this point by identifying some high-dimensional workloads for which this effect does not occur.」 | 开 | 「哪里会错」第 2 条的口气 |
| 23 | 训练得到的表示可以有不同的余弦基线。Ethayarajh 用 SemEval 的句子，随机抽词出现的位置，按模型和层分别计算基线。这次测量中，12 层 GPT-2 的第 2 到第 8 层平均余弦约 0.6，最后一层接近 1。论文把这一现象解释为方向集中在窄锥里 | 定论（对论文测量及作者解释的转述） | Ethayarajh §3.1–3.4、§4.1 图 1 | 开 | 「哪里会错」第 1 条、GPT-2 细究 |
| 24 | Transformer 论文解释为什么把打分除以 $\sqrt{d_k}$ 时，用的就是第 8 条：各分量独立、平均 0、方差 1 时，点积的方差是 $d_k$。论文自己说这是猜测（「We suspect」）：$d_k$ 大时点积变大，把 softmax 推到梯度极小的区域 | 定论（对论文的转述） | Vaswani 3.2.1：「We suspect that for large values of d_k, the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients」，脚注见第 8 条 | 开 | 小测 3 的 explain（只点名，详讲在 `attention/qkv`） |
| 25 | 抽样：样本量变成 4 倍，样本平均数的波动（标准差）变成一半 | 定论 | 推导 E | 推导 | `<Recall>`（`math/statistics` 合并后对一遍叫法） |
| 26 | Ethayarajh 用同一模型、同一层在同一语料中的实测基线校正。论文的示意例子里，同一个词跨不同语境的平均自相似度若是 0.95，而随机词出现位置的余弦基线是 0.99，则这个词的跨语境平均相似度低于基线 | 定论（对论文方法的转述） | Ethayarajh §3.3 自相似度定义、§3.4 式 (4) | 开 | 「哪里会错」第 1 条，小结第 5 条 |

写法提醒：

- 「随机方向」在课文、旁白、实验里只指第 2 条的抽法。旁白第一次说「每个数随机抽，有正有负，平均是零」；实验的 `<Source>` 写明标准正态分布和种子。课文不说「任意两个向量几乎正交」：只说随机的。
- 「典型大小」是均方根，图注和细究给算法。总体均值为 0 时，均方根等于标准差。样本均方根估计总体均方根。
- 第 9 条的「约 $1/\sqrt d$」是均方根；单个一对可以比它大好几倍（实验一 1000 维时最大的一对约 0.13，是 1/√1000 的 4 倍）。课文说「典型大小」，不说「余弦就是 $1/\sqrt d$」。
- 第 15 条只说「可以」放下、「至少」多少个（存在性的保证）。不说「随机抽 22026 个就都几乎正交」：随机抽只是证明里的手段，「有一对超标」的概率小于 1，不是等于 0。片子里写「例：1000 维」「至少」。
- 第 16 条在旁白里说「有一种假说认为」。课文交代 Elhage 等用玩具模型研究这项假说。
- 第 18–21 条只说「随机撒的点」「没有结构的点」，不说「高维里最近邻没有意义」。实验二的「成团」是人造的 8 团点，不代表任何真实数据；课文不说「真实数据都成团」。
- 第 23 条只转述 GPT-2 的数，不推广成「所有嵌入都这样」；课文说「不一定」「一篇 2019 年的论文量了」。
- 「维度灾难」不写「Bellman 提出」：Beyer 说 1961 年，别的书写 1957 年，课文不需要它。
- 小测 1 的 768 维只是一个维度的数字，不说是哪个模型。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/highdim.ts` 当场算；测试在 `src/widgets/math/high-dimensions.test.tsx`（实验和课文）和 `src/films/math/high-dimensions/film.test.ts`（片子）。随机数一律用引擎的 `rng(seed)`；Box–Muller 出标准正态。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 二维：两个随机方向的余弦超过 0.2 的比例，按公式 43.6%（= arccos 0.2 ÷ 180°）；实验一 80 个方向、3160 对里有 1378 对，43.6% | `cosAbove(2, 0.2)`；`angleSample(2).above` | 断言公式值 = arccos(0.2)/π，样本 1378 |
| N2 | 300 维：余弦超过 0.2 的比例约 0.024%，每批 3160 对的期望约 0.8 对，默认样本 0 对。样本和理论的典型大小都约为 0.058 | `cosAbove(300, 0.2)`、`angleSample(300)` | 断言 < 0.001、期望显示 0.8、默认样本 0 对、两个典型大小都显示 0.058 |
| N3 | 100 维：夹角在 80°–100° 之间的，按公式 91.8%，样本 92.4%（「九成以上」） | `angleShare(100, 80, 100)`、`angleSample(100).inBand` | 断言都 > 0.9 |
| N4 | 1000 维：夹角在 80°–100° 之间的，样本 3160 对全在（片子「这一批的每一对」），公式 >99.9%；85°–95° 的样本 99.2%、公式 99.4%（片子已不用） | `angleShare(1000, 80, 100)`、`angleSample(1000)` 的 cos | 断言样本 3160、公式 > 0.999 |
| N5 | 二维：夹角在 80°–100° 之间的按公式 11.1%（20/180） | `angleShare(2, 80, 100)` | 断言 = 1/9 |
| N6 | 768 维：随机两个方向余弦的典型大小 1/√768 ≈ 0.036；0.15 是它的 4.2 倍；按公式余弦超过 0.15 的比例约 0.0015%（不到万分之一） | `typicalCos(768)`、`cosAbove(768, 0.15)` | 断言 |
| N7 | 片子第 2 章：种子 20261210 的 61 对 300 维随机向量。第一对的第一个向量平方和 313.3、长度 17.7；122 个向量里 118 个的平方和在 300 ± 50 之内、113 个的长度在 15.5 到 18.5 之间（「大多在三百上下」「大多在十七上下」；最远的一个平方和 394.5）；61 对的点积均方根 17.1（「十七左右」，√300 ≈ 17.3），第一对的点积是 −9.4 | `walks()`、`walkTypical` | 断言 |
| N8 | 实验二和片子第 4 章，种子 20261209，400 个点：随机撒，二维时最远是最近的 26.2 倍（「二十多倍」），1000 维时 1.12 倍（「一点一倍」）；成团（8 团，团内每个数的波动 0.3），1000 维时同团的点都在最远距离的 29% 以内，别的团都在 90% 以外，最远是最近的 3.7 倍 | `distanceSample(d, layout)` | 断言 |
| N9 | 1000 维、ε = 0.2：保证能找到的几乎正交的方向 ⌊e¹⁰⌋ = 22026 个 | `almostSquareCount(1000, 0.2)` | 断言 22026 |
| N10 | 小测 3：两个向量的所有坐标各自独立抽取，均值为 0、方差为 1 时，64 维点积的标准差是 √64 = 8，256 维时是 √256 = 16。这里用独立性推出各乘积的方差及乘积之间的协方差 | 第 8 条的式子 | 断言 |
| N11 | 片子第 3 章用实验一的种子画出 2、10、100、1000 维的直方图。每张 36 个 5° 区间，四张共 144 个区间，零计数的柱子看不见 | `angleSample(d).bins` | 断言片子用的就是这几组 |

## 推导

### 推导 A：二维里随机方向的夹角均匀（第 3 条）

二维的随机方向，角度 $\alpha$ 在 $[0, 2\pi)$ 上均匀（推导 B 在 $d=2$ 时：密度只依赖长度，所以绕原点转多少度都一样）。两个独立方向的角度差 $\alpha_1-\alpha_2$ 取模 $2\pi$ 后仍在 $[0,2\pi)$ 上均匀（给定 $\alpha_2$，$\alpha_1-\alpha_2$ 就是把均匀分布平移，仍然均匀）。夹角 $\theta = \min(\delta, 2\pi-\delta)$ 把 $[0,2\pi)$ 对折到 $[0,\pi]$，两半各贡献一份均匀密度，所以 θ 在 $[0, \pi]$ 上均匀：0° 到 180°，每个角度的机会一样。

### 推导 B：每个数抽标准正态，方向就是均匀的（第 2 条）

$d$ 个独立标准正态数的联合密度是 $(2\pi)^{-d/2}\exp(-\tfrac12\sum_i x_i^2) = (2\pi)^{-d/2}\exp(-\tfrac12\lVert x\rVert^2)$：只依赖长度。用 Ball 的式 (1.1) 写成极坐标 $x = r\theta$（$r\ge0$，θ 在单位球面上），密度分成 $r$ 的部分 $e^{-r^2/2}r^{d-1}$ 和球面上的面积测度 $d\sigma(\theta)$ 相乘，θ 那一部分就是旋转不变的均匀测度。所以方向 $x/\lVert x\rVert$ 在球面上均匀，且和长度独立。

### 推导 C：长度约 $\sqrt d$，点积约 $\pm\sqrt d$（第 7、8 条）

每个数 $x_i$ 平均 0、方差 1。$\lVert x\rVert^2=\sum_i x_i^2$：每一项平均 1，所以和的平均是 $d$；标准正态时 $\mathrm{Var}(x_i^2) = E[x_i^4]-1 = 3-1 = 2$，独立相加，方差 $2d$，标准差 $\sqrt{2d}$。$d=300$ 时平方和大多在 $300\pm 2\sqrt{600}\approx 300\pm49$ 之内（两个标准差），长度在 $\sqrt{251}\approx15.8$ 到 $\sqrt{349}\approx18.7$ 之间，「大多在十七上下」。

点积 $x\cdot y=\sum_i x_iy_i$：$x_i$、$y_i$ 独立，每一项平均 $E[x_i]E[y_i]=0$，方差 $E[x_i^2]E[y_i^2]=1$；各项独立，和的平均 0、方差 $d$，典型大小（标准差）$\sqrt d$。正负项的个数大致各半，互相抵消，剩下的只有 $\sqrt d$ 量级，比平方和（没有抵消）的 $d$ 小得多：$d = 300$ 时 $\sqrt{300}\approx17.3$，对 300。

### 推导 D：余弦的典型大小是 $1/\sqrt d$（第 9 条）

粗算：$\cos = x\cdot y/(\lVert x\rVert\lVert y\rVert)\approx (\pm\sqrt d)/(\sqrt d\cdot\sqrt d) = \pm1/\sqrt d$。

严格：由推导 B，两个随机方向 $u$、$v$ 都在单位球面上均匀。固定 $v$，$\cos = u\cdot v$；把坐标转一下让 $v$ 成为第一根坐标轴（均匀分布转了还是均匀），$\cos$ 就和 $u_1$ 同分布。对称性：$u_1,\dots,u_d$ 同分布，$\sum_i u_i^2 = 1$，所以 $E[u_1^2] = 1/d$；$u\to-u$ 不改变分布，所以 $E[u_1]=0$。于是余弦的均方根正好是 $1/\sqrt d$，也就是它的标准差。

### 推导 E：平均的波动按平方根缩小（第 10、25 条）

$n$ 个独立的数，方差都是 $\sigma^2$。和的方差是各自方差之和 $n\sigma^2$（独立时协方差为 0）；平均值 = 和 ÷ $n$，方差除以 $n^2$，得 $\sigma^2/n$，标准差 $\sigma/\sqrt n$。$n$ 变成 4 倍，标准差变成 $1/\sqrt4 = 1/2$。

余弦 ≈ $\frac1d\sum_i x_iy_i$（两个长度都约 $\sqrt d$，推导 C）：$d$ 个乘积的平均，每个乘积方差 1，所以典型大小 $1/\sqrt d$，和推导 D 一致。

### 推导 F：夹角的密度 ∝ $\sin^{d-2}\theta$（第 11 条）

由推导 D，余弦 $t$ 和单位球面上均匀点的第一个坐标 $u_1$ 同分布。球面上 $u_1 = t$ 的那一圈，是半径 $\sqrt{1-t^2}$ 的 $(d-2)$ 维球面，「面积」∝ $(1-t^2)^{(d-2)/2}$；从 $t$ 到 $t+dt$ 那一条带子沿球面的宽度是 $dt/\sqrt{1-t^2}$。所以 $t$ 的密度 ∝ $(1-t^2)^{(d-3)/2}$。换成夹角 $t=\cos\theta$，$|dt| = \sin\theta\,d\theta$，θ 的密度 ∝ $(\sin^2\theta)^{(d-3)/2}\sin\theta = \sin^{d-2}\theta$。

检查：$d=2$ 时是常数（推导 A）；$d=3$ 时是 $\sin\theta$（球面上纬度带的面积）。$d$ 大时 $\sin^{d-2}\theta$ 只在 90° 附近不小：$\theta = 90°+\delta$ 时 $\sin^{d-2}\theta = \cos^{d-2}\delta\approx e^{-(d-2)\delta^2/2}$，宽度约 $1/\sqrt d$ 弧度，和推导 D 一致。

实验一的「按公式」用梯形法在 $[0,\pi]$ 上把它积出来（12000 段，取对数算幂），`angleBelow(d, θ)` 是累积分布。测试拿 $d = 2$（= θ/180°）和 $d = 3$（$(1-\cos\theta)/2$）的闭式对照。

### 推导 G：两两正交的非零向量最多 $d$ 个（第 14 条）

设 $v_1,\dots,v_m$ 非零、两两点积为 0。若 $\sum_j c_jv_j = 0$，两边和 $v_k$ 做点积：$c_k\lVert v_k\rVert^2 = 0$，所以 $c_k = 0$。它们线性无关，而 $d$ 维空间里线性无关的向量最多 $d$ 个。

### 推导 H：几乎正交的方向可以远多于维度（第 15 条）

随机取 $N$ 个方向。固定一对，由推导 D 余弦和 $u_1$ 同分布；Ball Lemma 2.2：$u_1\ge\varepsilon$ 的概率（ε-帽的测度）最多 $e^{-d\varepsilon^2/2}$，对称地 $u_1\le-\varepsilon$ 也是，所以 $P(|\cos|\ge\varepsilon)\le 2e^{-d\varepsilon^2/2}$。一共 $N(N-1)/2$ 对，「至少有一对 $|\cos|\ge\varepsilon$」的概率不超过 $N(N-1)e^{-d\varepsilon^2/2} \lt N^2e^{-d\varepsilon^2/2}$。只要 $N\le e^{d\varepsilon^2/4}$，这个数小于 1，于是有一次抽法，$N$ 个方向两两都有 $|\cos|\lt\varepsilon$。所以至少能放下 $\lfloor e^{d\varepsilon^2/4}\rfloor$ 个。$d=1000$、ε = 0.2：$e^{10}\approx 22026.5$，22026 个，是维度的 22 倍；取整前的指数表达式 $e^{d\varepsilon^2/4}$，维度翻倍，它平方；取整后的下界只是大约平方（1000 维 22026，2000 维取整是 485165195，22026² = 485144676）。这只是一个保证（下界），实际能放的可能更多。

### 推导 I：距离挤到一起（第 18、19 条）

查询点 $q$ 和数据点 $x$ 的每个数都独立、标准正态。$x_i-q_i$ 平均 0、方差 2，$(x_i-q_i)^2$ 平均 2、方差 $2\cdot2^2 = 8$。距离的平方 $\sum_i (x_i-q_i)^2$ 平均 $2d$、标准差 $\sqrt{8d}$，相对波动 $\sqrt{8d}/(2d) = \sqrt{2/d}$，距离本身的相对波动约是它的一半 $1/\sqrt{2d}$。$d$ 增大，所有距离挤在 $\sqrt{2d}$ 附近：$d=1000$ 时相对波动约 2.2%，400 个点里最远的和最近的差几个波动，比值约 1.1。二维时距离从接近 0 到好几，比值可以很大。

成团：团中心每个数标准正态，团内每个点 = 中心 + 0.3 × 标准正态。同一团的两个点之差每个数方差 $2\times0.3^2 = 0.18$，距离约 $\sqrt{0.18d}\approx0.42\sqrt d$；不同团的两个点之差每个数方差 $2 + 0.18 = 2.18$，距离约 $1.48\sqrt d$。比值约 0.29，维度越高，两堆各自挤得越紧、分得越开（每堆的相对波动按 $1/\sqrt d$ 缩小）。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 余弦相似度：1 方向相同，0 互相垂直 | 1 |
| 纸上随机取很多对方向，0°–180° 每个角度机会一样 | 3、N5 |
| 后面课里的向量常有几百个数；这样的空间叫高维空间；纸上的直觉有好几条要换掉 | 4、5、6 |
| 每个数随机抽，有正有负，平均是 0 | 2 |
| 300 个平方加起来大多在 300 上下，长度大多在 17 上下 | 7、N7 |
| 点积的乘积有正有负，大多抵消；典型大小约 17，约 √300 | 8、N7 |
| 17 ÷ (17 × 17) ≈ 0.06；随机两个方向的余弦典型大小约 1/√维度 | 9 |
| 余弦差不多是 300 个乘积的平均，和抽样一个道理，按平方根缩小 | 10 |
| 二维平的，十维鼓起，一百维九成以上在 80°–100°，一千维这一批 3160 对全在 80°–100°（公式 >99.9%） | 11、N3、N4、N11 |
| 正交、几乎正交；高维里随机的两个方向绝大多数都几乎正交 | 12、13、11 |
| 读高维的余弦要拿随机方向当参照 | 9、23 |
| 完全正交几维最多放几个；几乎正交能远远多过维度 | 14、15、N9 |
| 有一种假说：神经网络靠这一点表示比维度更多的特征 | 16 |
| 随机撒 400 个点，二维最远是最近的 20 多倍，一千维 1.1 倍 | 18、N8 |
| 距离的平方也是 1000 个正数相加 | 19 |
| 维度灾难：这类麻烦的统称 | 20 |
| 成团、查询点落在其中一团时，这一团明显更近；团里谁最近照样分不太开 | 21、22、N8 |
| 训练出来的向量不一定是随机方向（GPT-2 第 2 到第 8 层平均余弦约 0.6）；读余弦要和同一个模型里的基线比 | 23、26 |
| 几乎正交不是正交：放多了会互相干扰 | 17 |
| 回想题：样本量 4 倍，平均数的波动变成一半 | 25 |
| 小测 3：64 维典型大小 8，256 维 16；论文用它解释除以 √dₖ | 8、24、N10 |
