# 事实底稿：抽样与估计（`math/statistics`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（WebFetch 的摘录限 125 字符以内，长句只摘关键的一段；DLB 两章是下载网页全文后在文字里检索的）。

来源简称：

- **OS**：OpenStax, *Introductory Statistics 2e*（Illowsky、Dean 等，2023），开放教材网页版。读的节：1.1 <https://openstax.org/books/introductory-statistics-2e/pages/1-1-definitions-of-statistics-probability-and-key-terms>、1.2 <https://openstax.org/books/introductory-statistics-2e/pages/1-2-data-sampling-and-variation-in-data-and-sampling>、4.3 <https://openstax.org/books/introductory-statistics-2e/pages/4-3-binomial-distribution>、6.1 <https://openstax.org/books/introductory-statistics-2e/pages/6-1-the-standard-normal-distribution>、7.1 <https://openstax.org/books/introductory-statistics-2e/pages/7-1-the-central-limit-theorem-for-sample-means-averages>、8.1 <https://openstax.org/books/introductory-statistics-2e/pages/8-1-a-single-population-mean-using-the-normal-distribution>、8.3 <https://openstax.org/books/introductory-statistics-2e/pages/8-3-a-population-proportion>。课文里「一本常用的统计教材」指它。
- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）网页版。第 3 章 <https://www.deeplearningbook.org/contents/prob.html>（3.13 信息论），第 5 章 <https://www.deeplearningbook.org/contents/ml.html>（5.4.2 偏差、5.4.3 方差与标准误、5.4.4、5.9 随机梯度下降）。
- **Miller**：Evan Miller, "Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations", arXiv 2411.00640，v1 提交于 2024-11-01（摘要页 <https://arxiv.org/abs/2411.00640>），正文读的是 HTML 版 <https://arxiv.org/html/2411.00640>。
- **引擎**：本课程引擎 `src/engine/ops.ts` 的 `cross-entropy` 一段。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 总体是要研究的那一整类对象；样本是从总体里取出来、真正拿来分析的一部分；在样本上算出的数（统计量）是对总体上那个数（参数）的估计 | 定论 | OS 1.1：「You can think of a population as a collection of persons, things, or objects under study.」样本：「select a portion (or subset) of the larger population」；「A parameter is a numerical characteristic of the whole population that can be estimated by a statistic.」「The statistic is an estimate of a population parameter.」 | 开 | 旁白 `pool`、`sample`、`estimate`；课文表格；术语「总体」「样本」「估计」 |
| 2 | 从同一个总体随机抽的两个样本，样本会变，算出来的数可能不一样（抽样波动）。是否「多半不一样」取决于例子：真实正确率 70%、每次 100 道时，两次分数不同的概率约 93.85%；真实正确率 99%、每次 10 道时，两次都满分的概率就有 0.99^20 ≈ 81.8% | 定论 | OS 1.2：两个随机样本「will likely be different from each other」；「This variability in samples cannot be stressed enough.」 | 开 | 旁白 `again`（「分数可能不一样」，绑定本课例子）；术语「估计」 |
| 3 | 标准误是估计量的方差开根号（估计量的标准差），量的是独立地重新抽样时估计会怎样变化 | 定论 | DLB 5.4.3：「the square root of the variance is called the standard error, denoted SE(θ̂)」「provides a measure of how we would expect the estimate we compute from data to vary as we independently resample the dataset」 | 开 | 旁白 `seTerm`（「估计一般散开多少」）；课文表格、`<Deeper>`；术语「标准误」 |
| 4 | 0/1 记分的样本（伯努利），样本平均的方差是 $\theta(1-\theta)/m$；比例的标准差是 $\sqrt{pq/n}$。所以 $n$ 道题上的正确率，标准误是 $\sqrt{p(1-p)/n}$ | 定论 | DLB 5.4.3「Example: Bernoulli Distribution」式 5.48–5.52：$\mathrm{Var}(\hat\theta_m)=\frac{1}{m}\theta(1-\theta)$；OS 8.3：「For a proportion, the appropriate standard deviation is」$\sqrt{pq/n}$。推导 A | 开、推导 | 旁白 `formula`；课文表格、`<Deeper>`；实验一读数；术语「标准误」 |
| 5 | 一般的平均值：从同一个分布独立抽出的 $n$ 个数（独立同分布，方差相同），平均值的标准误是单个数的标准差除以 $\sqrt n$，叫「平均值的标准误」。只说互不相关不够：两个独立数的标准差分别为 1 和 3 时，平均值的标准误是 $\sqrt{10}/2 \approx 1.58$，不是 $\sigma/\sqrt 2$ | 定论 | DLB 式 5.46：$\mathrm{SE}(\hat\mu_m)=\sigma/\sqrt m$；OS 7.1：$\sigma/\sqrt n$「is called the standard error of the mean」 | 开 | `<Deeper>`「标准误的算式从哪来」 |
| 6 | 现实里不知道真实比例，算标准误和区间时用样本的比例 $p'$ 代进 $\sqrt{p'q'/n}$ | 定论 | OS 8.3：「However, in the error bound formula, we use」$\sqrt{p'q'/n}$（$p$、$q$ 未知）；Miller 2.1 式 2：$\mathrm{SE}=\sqrt{\bar s(1-\bar s)/n}$ | 开 | 旁白 `once`；`<Deeper>`；实验一读数「只用这一次算」、实验二的区间 |
| 7 | 题数在根号底下：题数变成 4 倍，标准误减半；变成 16 倍，减到四分之一；变成 10 倍，减到 $1/\sqrt{10}\approx 1/3.16$ | 定论 | 推导 B（由第 4 条） | 推导 | 旁白 `four`；`<Predict>`；小结；实验一提示 |
| 8 | $p(1-p)$ 在 $p = 0.5$ 时最大，往 0 或 1 走越来越小：同样的题数，真实正确率越靠近 50%，标准误越大 | 定论 | 推导 C | 推导 | 实验一之后的正文 |
| 9 | 标准误的算式里没有总体大小（它把总体当成抽不完的，或者抽了放回）；总体有 $N$ 个、不放回地等概率简单随机抽 $n$ 个时，要多乘一个 $\sqrt{(N-n)/(N-1)}$。抽的个数固定、总体变大时它趋近 1；它主要由抽样比例 $n/N$ 决定，抽一半时就不能忽略 | 定论 | 推导 G | 推导 | 旁白 `pool2`；`<Deeper>`；小测 1 |
| 10 | 中心极限定理：每次从同一个总体独立抽 $n$ 个数（方差有限）求平均，$n$（单个样本的大小，这里是每场考的题数）越大，平均值的分布越接近正态分布；重复抽的场数多只是让柱图更清楚，不改变分布形状。本课每题只有 0、1，方差有限 | 定论 | OS 7.1：「As sample sizes increase, the distribution of means more closely follows the normal distribution.」「The central limit theorem for sample means says that if you repeatedly draw samples of a given size」…；DLB 5.4.3：「Taking advantage of the central limit theorem, which tells us that the mean will be approximately distributed with a normal distribution」 | 开 | `<Deeper>`；术语「中心极限定理」 |
| 11 | 正态分布约 95% 落在中心左右 2 个标准差以内；95% 对应的 z 值是 1.96 | 定论 | OS 6.1：「About 95% of the」values lie「within two standard deviations of the mean」；OS 8.3：95% 时 $z_{0.025} = 1.96$ | 开 | 旁白 `bell`、`ci`；`<Deeper>`；术语「中心极限定理」 |
| 12 | 正态近似下，比例的 95% 置信区间画法之一是 $p' \pm 1.96\sqrt{p'q'/n}$。平均值可用 $\hat\mu \pm 1.96\,\mathrm{SE}$，其中标准误可以由样本估算。评测论文里也用了这种近似 | 定论 | OS 8.3：「The error bound for a proportion is」$EBP = z_{\alpha/2}\sqrt{p'q'/n}$，「The confidence interval has the form」$(p' - EBP, p' + EBP)$；DLB 式 5.47；Miller 2.1 式 3：「A 95% confidence interval may be computed from such a table as」$\bar s \pm 1.96\times\mathrm{SE}$ | 开 | 旁白 `ci`、`ciTerm`；课文「置信区间」一节；实验二；术语「置信区间」 |
| 13 | 95% 说的是做法：反复抽样，这样构造的区间里约 95% 盖住真值。把置信水平说成「算出来的这一个区间盖住真值的概率」不够准确 | 定论 | OS 8.1：「Ninety-five percent of all confidence intervals constructed in this way contain the true value」；「The confidence level is often considered the probability that the calculated confidence interval estimate will contain the true population parameter.」「However, it is more accurate to state that the confidence level is the percent of confidence intervals that contain the true population parameter when repeated samples are taken.」 | 开 | 旁白 `meaning`、`unknown2`；`<Deeper>`「95% 指的是做法」；小测 2；术语「置信区间」 |
| 14 | 用本课的近似画法，答对比例固定时，样本越大，半宽越小。实际抽样时每场的比例会变，模拟中比较的是同一批区间的平均半宽 | 定论 | OS 8.1：「Increasing the sample size causes the error bound to decrease, making the confidence interval narrower.」 | 开 | 实验二之后的正文及实验二读数 |
| 15 | OpenStax 这本教材规定：比例的这种区间只在答对数 $np'$ 和答错数 $nq'$ 都大于 5 时才用。这是教材的经验门槛，不是过线就可靠：Brown、Cai、DasGupta（2001, *Statistical Science*）指出这种（Wald）区间的实际覆盖率会偏离名义的 95%，样本较大时也会。自己重算（`exactCoverageAt`）：真实正确率 4%、每次 200 道（答对数期望 8，答错数 192，过了门槛）时，覆盖率只有约 89.8%；1000 道、0.7% 时约 91.3% | 定论 | OS 8.3：「The confidence interval can be used only if the number of successes」$np'$ and the number of failures $nq'$ are both「greater than five.」；[Brown、Cai、DasGupta 原论文 §2](https://projecteuclid.org/journals/statistical-science/volume-16/issue-2/Interval-Estimation-for-a-Binomial-Proportion/10.1214/ss/1009213286.pdf#page=4) | 开 | `<Deeper>`「95% 指的是做法」；「标准误管不到的」第 3 条 |
| 16 | 样本不能代表总体就是有偏的（教材语境）。本课的偏抽是随机的，只是各类题被抽到的机会不同；它只有在被抽到的机会和答对的机会有关时才改变估计的平均（两类题答对率相同时，偏抽简单题也不改变期望）；本课里简单题答对 90%，难题 50%，所以偏抽简单题（65%）使估计平均为 76%；抽样方法有偏时，样本再大也可能不具代表性 | 定论 | OS 1.2：「A sample that is not representative of the population is biased.」「a sampling bias is created when a sample is collected from a population」「and some members of the population are not as likely to be chosen as others」；「there can be incorrect conclusions drawn about the population that is being studied」；「for a biased sampling technique, even a large sample runs the risk of not being representative of the population.」「Be aware that many large samples are biased.」 | 开 | 旁白 `bias`、`worse`；课文、「标准误管不到的」第 1 条；小测 3；术语「抽样偏差」 |
| 17 | 偏差和方差是估计的两种不同来源的误差：偏差是估计的期望和真值之差，方差或它的平方根（标准误）量的是不同样本之间估计的变化 | 定论 | DLB 5.4.2：$\mathrm{bias}(\hat\theta_m) = E(\hat\theta_m) - \theta$；DLB 5.4.4：「Bias and variance measure two different sources of error in an estimator.」 | 开 | 旁白 `luck`（「标准误只算了一种误差」）；`<Deeper>`（「没有抽样偏差时……」）；小结 |
| 18 | 题目之间不独立（比如同一篇材料出好几道题）时，按独立题目算的标准误可能不准。均值的方差还包含题目间的协方差，协方差加起来为正时，独立公式偏小，为负时偏大（例：两道题总是一对一错，正确率恒为 50%，标准误是 0，独立公式反而偏大）；这篇论文的真实例子里，算上这种关联的标准误可以是按题数算的 3 倍多 | 定论 | Miller 2.2：「Because the inclusion of questions is non-independent, a key assumption of the Central Limit Theorem」…；「a naive application of Equation 1 will yield inconsistent standard errors」；举的评测：DROP、QuAC、RACE、SQuAD「having multiple related questions about independently selected passages of text」；表 4 标题：「clustered standard errors can be over 3X larger than naive standard errors」；「Failure to adjust standard errors for clustered sampling may lead an unsuspecting analyst」以为测得更准 | 开 | 「标准误管不到的」第 2 条；小结 |
| 19 | Miller 2024（§2.1 式 1–3 明列 F1 这样的非 0/1 分数，所以只对「用答对比例计分的评测」说「榜单分数是一批题上算出来的正确率」）把评测题看成从一个假想的、无穷大的、看不见的题目总体里随机抽出来的，建议报评测分数时把标准误写在旁边 | 定论 | Miller 第 2 节：「drawn at random from a (hypothetical, infinite, unseen) super-population of questions」；2.1：「We suggest reporting the standard error of the mean alongside (beneath) the mean when reporting eval scores.」；摘要页：v1 2024-11-01，作者 Evan Miller | 开 | `<Deeper>`「后面在哪里用到」 |
| 20 | 用小批量（minibatch）随机梯度下降训练时，每一步只用一小批样本来估计梯度（不是所有训练方式都这样） | 定论 | DLB 5.9：「The insight of SGD is that the gradient is an expectation. The expectation may be approximately estimated using a small set of samples.」「we can sample a minibatch of examples」；式 5.98「The estimate of the gradient is formed as」 | 开 | `<Deeper>`「后面在哪里用到」（只点名，详讲在 `fit/sgd`） |
| 21 | 一个事件的信息量是 $-\log P$，越不可能的事件信息量越大；交叉熵 $H(P,Q) = -E_{x\sim P}\log Q(x)$，正确答案确定时，一个字上就是 $-\log$（模型给正确答案的概率），$p$ 越小越大。本课程引擎训练时报的交叉熵是一批里所有位置的平均 | 定论 | DLB 3.13：「Less likely events should have higher information content.」「we define the self-information of an event x = x to be I(x) = − log P(x)」；式 3.51：「H(P, Q) = − E x∼P log Q(x)」。引擎 `ops.ts` 的 `cross-entropy`：`const rowLoss = -Math.log(p) // this position's loss: −log p(correct token)`，之后 `total / N`。推导 J | 开、推导 | `<Recall>`（`math/logs-entropy` 合并后对一遍叫法） |
| 22 | 一个新样本的估计落进旧样本 95% 置信区间的机会：把每一对（两场独立、同样题数、每对都重新画旧区间）考试平均起来约 83%，不是 95%。已经画好的那一个固定区间，新分数落进去的机会还要看真实正确率：真实 70% 时（400 道，区间 67.6%–76.4%）约 84.8%，真实 72% 时约 94.9% | 定论 | 推导 H | 推导 | 小测 2 的提示 |
| 23 | 10 道全对时，用样本比例算出的标准误是 0，区间缩成一个点 | 定论 | 推导 I | 推导 | `<Deeper>`「95% 指的是做法」 |
| 24 | 答对的题数：$n$ 道题互相独立（不只是两两不相关）、每道答对的机会都是 $p$ 时服从二项分布，平均 $np$，方差 $npq$。反例：三道题的对错等概率取 000、011、101、110，每题答对概率 1/2、任两题独立，总数却只能是 0 或 2，不是二项 | 定论 | OS 4.3：「There are a fixed number of trials.」「There are only two possible outcomes」「The n trials are independent and are repeated using identical conditions.」均值和方差「are μ = np and σ2 = npq」 | 开 | `<Deeper>`；两个实验的 `<Source>` |
| 25 | 从一个题库里抽题：抽到简单题的机会是 $s$、简单题答对 0.9、难题答对 0.5 时，抽到的一道题答对的机会是 $0.9s + 0.5(1-s)$。$s = 0.5$ 时 0.70，$s = 0.65$ 时 0.76 | 定论 | 推导 D | 推导 | 旁白 `tilt`；实验二的 `<Source>`；画面第 5 章 |
| 26 | 用一个 0 到 1 的均匀随机数 $u$，取「累积概率第一次超过 $u$」的那个 $k$，得到的 $k$ 恰好服从这个分布（逆变换抽样）；所以「一次考试一个随机数，按二项分布抽答对几道」和逐题抽是同一个分布 | 定论 | 推导 F | 推导 | 两个实验的 `<Source>`；交付说明 |

写法提醒：

- 「估计」全课只当名词（在样本上算出来的那个数），不当「大概」用。「真值」指总体上的那个数，片子和实验里具体说「真实正确率」。
- 标准误的定义按第 3 条说「估计散开多少」（估计的标准差），不直接说成「估计偏离真值多少」：有抽样偏差时两者不一样（第 17 条）。没有偏差时才是一回事，课文这样说时带上条件。
- 「样本」不默认随机：第 1 条的定义里没有随机，第 16 条的有偏样本也是样本。课文写「这节课里都是随机抽的，除非说明」。
- 置信区间按第 13 条讲做法，不写「真值有 95% 的概率在这个区间里」，也不把它当错项考（那是教材说「不够准确」，不是错）。小测 2 的错项是「新考一次有 95% 落进来」（第 22 条，算出来是 83%）和「区间外不可能是真值」。
- 第 18 条的「3 倍多」是那篇论文一个真实例子里的数，课文写「这篇论文举的真实例子里」，不写成通则。
- 第 19 条只说论文的框架和建议，比较两个模型留给 `evals/noise`。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/statistics.ts` 当场算，种子 `SEED = 20292208`；课文里的数由 `src/widgets/math/StatNumbers.tsx` 从同一份函数渲染。测试在 `src/widgets/math/statistics.test.tsx`（实验和课文）和 `src/films/math/statistics/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 第 0 次考试：100 道答对 74 道，74%（片子开头、实验一打开时的「这一次」） | `examCount(0, 100, 0.7)` | 两边都断言 74 |
| N2 | 真实正确率 70%、100 道：标准误 $\sqrt{0.7\times0.3/100} = 0.0458$，4.58（4.6）个百分点；片子念「约 0.046」 | `standardError(0.7, 100)` | 断言 4.58、4.6、0.046 |
| N3 | 只用第 0 次算：$\sqrt{0.74\times0.26/100}$ = 4.39（4.4）个百分点 | `exam(0, 100).se` | 断言 4.39、4.4 |
| N4 | 标准误：25 道 9.17，400 道 2.29（2.3），1000 道 1.45（1.4），1600 道 1.15（1.1）；400 正好是 100 的一半，1600 正好是 400 的一半 | `standardError` | 断言 |
| N5 | 实验一：每个滑条档（10…1600 道），一千次考试的估计的标准差（实测）和公式的标准误相差不到 1%，平均离 70% 不到 1 个百分点 | `spread(n, 0.7)` | 断言每档 |
| N6 | 第 0 次的 95% 置信区间：74% ± 8.6，65.4% 到 82.6%，盖住 70% | `exam(0, 100)` | 断言 |
| N7 | 实验二第 1 批（第 0–99 次考试）、100 道、随机抽：95 个区间盖住 70%，5 个没盖住 | `coverage(batch(0, 100, "random"))` | 断言 95、5（片子念到的那一刻计数也是 95） |
| N8 | 随机抽时，10 批 × 7 个题数档，每批盖住的都在 90 到 98 之间（课文「一直是 90 多个」） | `coverage(batch(b, n, "random"))` | 断言 ≥ 90、< 100 |
| N9 | 偏向简单题，第 1 批：25 道 85 个、100 道 73 个、400 道 24 个、1600 道 0 个盖住 70%；题数越多越少；1600 道时一百个估计平均 76.0%；区间平均半宽 100 道 8.3、1600 道 2.1 个百分点（约四分之一） | `summary(0, n, "easy")` | 断言 |
| N10 | 按二项分布精确算，真实正确率 70% 时这种区间盖住真值的机会：100 道 95.0%，50 道 93.5%；偏向简单题、1600 道时不到 0.1% | `exactCoverage` | 断言 |
| N11 | 小测 2：第 0 次考试、400 道答对 288 道（72%），区间 67.6% 到 76.4% | `exam(0, 400)` | 断言 |
| N12 | 小测 1：一万道里抽 400 道，修正 $\sqrt{9600/9999}$ = 0.98，标准误 2.29 → 2.25；一百万道时修正大于 0.9997 | `fpc` | 断言 |
| N13 | 小测 2 的提示：$2\Phi(1.96/\sqrt2) - 1$ = 0.834，约 83% | `normalCdf`（Abramowitz–Stegun 7.1.26 近似，误差小于 1.5e−7） | 断言 83%、$\Phi(1.96) \approx 0.975$ |
| N14 | 片子第 2 章「换一批题」：第 1、2 次考试答对 68、73 道 | `examCount(1/2, 100, 0.7)` | 断言都不是 74 |
| N15 | 一千个估计里离 70% 不超过 1.96 个标准误的比例，按二项分布精确算在 92% 到 96% 之间（题数是整数，所以不正好是 95%） | `exactWithin` | 断言（这个数不进课文，只守着「山大约是钟形」） |
| N16 | 片子里画的题库：400 格，200 简单（180 对）、200 难（100 对），合计 70% | `CELLS`（Film.tsx） | 由构造保证，画面用 |
| N17 | 真实正确率 4%、每次 200 道、用 ±1.96 区间：精确覆盖率 89.8%（`<StatNum k="waldLow" />`，课文「95% 指的是做法」） | `exactCoverageAt(200, 0.04)` | 断言 89.8% |
| N18 | 实验二第 1 批里答对或答错不超过 5 道的考试数：25 道随机抽 21、偏简单题 42（某一批有未达门槛的考试时才提示） | `summary(0, 25, …).thin` | 断言 |
| N19 | 不放回抽 400 道：一万道的题库 2.25，一百万道的题库 2.29（2.2908），无修正 2.2913 个百分点；相差 0.046，不到 0.1 | `fpc`、`standardError` | 小测 1 |

种子的选法：试过的种子里挑了 20292208，让第 1 批（第 0–99 次考试）在 100 道时正好 95 个盖住、实测散开和公式差不到 1%，作为默认画面（片子也用它）。实验二的「再考一百次」能看到另外 9 批（100 道时 93–98 个）。交付说明里写明了。

## 推导

### 推导 A：正确率的标准误（第 4 条）

第 $i$ 道题答对记 $X_i = 1$，答错记 0，$P(X_i = 1) = p$。$E[X_i] = p$，$E[X_i^2] = p$，所以 $\mathrm{Var}(X_i) = p - p^2 = p(1-p)$。两两不相关时，和的方差等于方差的和（只算方差，这就够了；要用各题答对概率相同推出二项分布，还得假定各题相互独立）：$\mathrm{Var}(\sum X_i) = np(1-p)$。正确率 $\hat p = \frac1n\sum X_i$，$\mathrm{Var}(\hat p) = \frac{1}{n^2}\,np(1-p) = p(1-p)/n$，开根号得 $\mathrm{SE} = \sqrt{p(1-p)/n}$。$E[\hat p] = p$，所以这时（没有偏差）标准误也就是 $\hat p$ 离 $p$ 的均方根距离。

### 推导 B：平方根（第 7 条）

$\mathrm{SE}(cn) = \sqrt{p(1-p)/(cn)} = \mathrm{SE}(n)/\sqrt c$。$c = 4$：除以 2；$c = 16$：除以 4；$c = 10$：除以 $\sqrt{10} \approx 3.162$。数值：$4.583/3.162 = 1.449$。用同一个比例代入时，区间半宽也跟着同样缩。

### 推导 C：50% 时最大（第 8 条）

$f(p) = p(1-p) = p - p^2$，$f'(p) = 1 - 2p$，$p = 1/2$ 时为 0，$f'' = -2 \lt 0$，是最大值 $1/4$；关于 $1/2$ 对称，往两头单调变小，$p = 0$ 或 1 时是 0。100 道时：50% 是 5.0，70% 是 4.58，95% 是 2.18 个百分点。

### 推导 D：偏向简单题时一道题答对的机会（第 25 条）

全概率公式：$P(\text{对}) = P(\text{简单})P(\text{对}\mid\text{简单}) + P(\text{难})P(\text{对}\mid\text{难}) = 0.9s + 0.5(1-s)$。$s = 0.5$：$0.45 + 0.25 = 0.70$；$s = 0.65$：$0.585 + 0.175 = 0.76$。题库大到抽不完，每次抽题互不影响，所以各题答对与否独立，答对的总数是二项分布 $B(n, 0.76)$。估计的期望是 0.76，偏差 $0.76 - 0.70 = 0.06$ 不随 $n$ 变；标准误随 $1/\sqrt n$ 变小。区间盖住 0.70 要 $\hat p - 1.96\,\widehat{\mathrm{SE}} \le 0.70$，$\hat p$ 集中在 0.76 附近、$\widehat{\mathrm{SE}}\to 0$，所以题越多，盖住的机会越接近 0（N9、N10）。

### 推导 E：区间盖住真值 ⇔ 估计离真值不到 1.96 个标准误

$p \in [\hat p - z\,\widehat{\mathrm{SE}},\ \hat p + z\,\widehat{\mathrm{SE}}]$ 等价于 $\lvert\hat p - p\rvert \le z\,\widehat{\mathrm{SE}}$。$n$ 够大时 $\widehat{\mathrm{SE}} \approx \mathrm{SE}$，$\hat p$ 近似正态（第 10 条），$P(\lvert\hat p - p\rvert \le 1.96\,\mathrm{SE}) \approx 0.95$（第 11 条）。这是近似：题数是整数、$\widehat{\mathrm{SE}}$ 本身也在变，精确值见 N10。

### 推导 F：逆变换抽样（第 26 条）

$F(k) = P(K \le k)$ 单调不减，$F(n) = 1$。$U$ 在 $[0,1)$ 上均匀，令 $K' = \min\{k : F(k) \gt U\}$。$K' = k$ 当且仅当 $F(k-1) \le U \lt F(k)$（$F(-1) = 0$），概率是 $F(k) - F(k-1) = P(K = k)$。所以 $K'$ 和 $K$ 同分布。理论上各场考试的 $U$ 相互独立；代码里是每场用固定种子 `SEED + k` 取一个伪随机数，得到一套可复现的考试，「各场互相独立」是这个模拟的建模假设，不能由「种子不同」推出。代码在对数空间算二项分布的概率（$\log P(k+1) = \log P(k) + \log\frac{n-k}{k+1} + \log\frac{p}{1-p}$），1600 道、95% 时也不下溢；测试对小 $n$ 和组合数公式逐项比对。

### 推导 G：有限总体的修正（第 9 条）

总体 $N$ 个数 $y_1\dots y_N$，平均 $\mu$，方差 $\sigma^2 = \frac1N\sum(y_j-\mu)^2$。不放回地等可能抽 $n$ 个，第 $i$ 个抽到的记 $Y_i$。每个 $Y_i$ 的方差都是 $\sigma^2$。$i \ne j$ 时 $\mathrm{Cov}(Y_i, Y_j) = c$ 都一样；把 $N$ 个全抽完时和是常数，方差为 0：$N\sigma^2 + N(N-1)c = 0$，$c = -\sigma^2/(N-1)$。所以 $\mathrm{Var}(\sum_{i\le n} Y_i) = n\sigma^2 + n(n-1)c = n\sigma^2\big(1 - \frac{n-1}{N-1}\big) = n\sigma^2\frac{N-n}{N-1}$，平均值的方差是 $\frac{\sigma^2}{n}\cdot\frac{N-n}{N-1}$，标准误多乘 $\sqrt{(N-n)/(N-1)}$。$N = 10000$、$n = 400$：$\sqrt{9600/9999} = 0.9798$；$N = 10^6$：$\sqrt{999600/999999} = 0.99980$。修正平方是 $(1-n/N)/(1-1/N)$：同为抽一半，$N=10$ 时是 $5/9$，$N=100$ 时是 $50/99$，所以它不只由比例决定，主要由 $n/N$ 决定；抽的个数固定时，$N$ 越大越趋近 1，题库比样本大得多时「题库多大」几乎不起作用。协方差都相等这一步依赖「不放回地等概率简单随机抽」。放回地抽（或总体无穷大）时没有这个修正，就是第 4 条。

### 推导 H：新考一次落进旧区间（第 22 条）

两次考试独立，估计 $\hat p_1$、$\hat p_2$ 近似 $N(p, \mathrm{SE}^2)$（$n$ 够大，第 10 条）。旧区间 $\hat p_1 \pm 1.96\,\mathrm{SE}$（把 $\widehat{\mathrm{SE}}$ 近似成 $\mathrm{SE}$）。$\hat p_2$ 落进去 ⇔ $\lvert\hat p_2 - \hat p_1\rvert \le 1.96\,\mathrm{SE}$。差 $\hat p_2 - \hat p_1 \sim N(0, 2\,\mathrm{SE}^2)$，所以概率是 $P(\lvert Z\rvert \le 1.96/\sqrt2) = P(\lvert Z\rvert \le 1.386) = 2\Phi(1.386) - 1 \approx 0.834$。这是把每一对考试都平均起来的数（两场独立、同样题数，每对都重新画旧区间），某一个具体的区间可以高于或低于它：已经固定的区间 [67.6%, 76.4%]，真实正确率 70% 时新一次 400 道落进去约 84.8%，72% 时约 94.9%。

### 推导 I：全对时标准误为 0（第 23 条）

$\hat p = 10/10 = 1$，$\hat p(1-\hat p) = 0$，$\widehat{\mathrm{SE}} = 0$，区间 $[1, 1]$。真实正确率不是 100% 也可能全对（70% 时 10 道全对的机会是 $0.7^{10} \approx 2.8\%$），这时区间盖不住真值。第 15 条的条件（答错的题多于 5 道）排除了这种情况。

### 推导 J：$-\log p$ 随 $p$ 变小而变大（第 21 条）

$\log$ 在 $(0, 1]$ 上严格递增，所以 $-\log p$ 严格递减：$p$ 从 0.9 降到 0.1，$-\log p$ 变大；$p = 1$ 时 $-\log 1 = 0$；$p \to 0$ 时趋于无穷。和对数的底无关（换底只乘一个正的常数）。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 想知道的这一类题全部叫总体，真正考了的一部分叫样本，样本上算出的正确率是估计 | 1 |
| 换一批题再考，分数可能不一样 | 2、N14 |
| 标准误：估计一般散开多少（估计的标准差）；没有抽样偏差时也就是一般偏离真值多少 | 3、17、推导 A |
| √(正确率 × 错误率 ÷ 题数)；0.7 × 0.3 ÷ 100 开根号约 0.046，4.6 个百分点 | 4、N2 |
| 把这一次的 74% 代进去，算出约 4.4 | 6、N1、N3 |
| 真实正确率不变时，题数 4 倍，标准误减半：400 道 2.3，1600 道再减半 | 7、N4 |
| 10 倍的题，标准误约 1.4（`<Predict>`） | 7、N4 |
| 正确率越靠近 50% 山越宽 | 8 |
| 算式里没有题库大小；题库比样本大得多时几乎不起作用（小测 1：0.98，2.25 对 2.29） | 9、N12 |
| 一千个估计堆成钟形的山；1.96 从正态分布来 | 10、11 |
| 95% 置信区间的近似画法用估计 ± 1.96 个估算的标准误。74% ± 8.6 个百分点，65.4% 到 82.6% | 6、11、12、N6 |
| 95% 说的是做法：反复随机抽样，长远看约 95% 的区间盖住真值；手上这一个看不出来 | 13 |
| 这次模拟的 100 个区间，95 个盖住、5 个没盖住；随机抽时一直是 90 多个 | N7、N8 |
| 在模拟中，题数增多时区间平均变窄 | 14 |
| 精确算是 95.0%、93.5%；题少或几乎全对全错时不准；教材要求答对答错都多于 5 道 | 15、23、N10 |
| 偏向简单题的抽法使估计平均偏高。保持抽法，题数增加也消不掉偏差 | 16、17、25、推导 D、N9 |
| 简单题难题各占一半，抽到简单题占 65%，估计往 76% 偏；1600 道时一个都没盖住 | 25、N9 |
| 在这个模拟里，随机抽到哪些题使估计散开，标准误量的是这份波动 | 3、17 |
| 常一起对、一起错时，按独立抽题算会低估标准误，论文例子里差 3 倍多 | 18 |
| 新考一次落进旧区间平均约 83% | 22、N13 |
| 小批量的损失和梯度也是样本上的估计 | 20 |
| Miller 2024：题目看成从无穷大的总体里抽出来，报分数时写标准误 | 19 |
| 回想题：−log p，p 越小交叉熵越大；引擎报的是一批的平均 | 21 |
