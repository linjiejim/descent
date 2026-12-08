# 事实底稿：对数、信息量与交叉熵（`math/logs-entropy`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **DLB3**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 3 章「Probability and Information Theory」网页版，<https://www.deeplearningbook.org/contents/prob.html>。网页是 PDF 转的 HTML，WebFetch 读不出正文，用 `curl` 取下 HTML、去掉标签后读的文字（字母间有转换带来的空格，引文里已还原）。读了 3.3.1、3.7、3.8、3.13 节。
- **DLB6**：同一本书第 6 章「Deep Feedforward Networks」网页版，<https://www.deeplearningbook.org/contents/mlp.html>，6.2.1.1 节，读法同上。
- **Shannon**：C. E. Shannon, "A Mathematical Theory of Communication", *Bell System Technical Journal* 27, pp. 379–423, 623–656, 1948。读的是哈佛数学系托管的重排 PDF（页眉「Reprinted with corrections from The Bell System Technical Journal, Vol. 27, pp. 379–423, 623–656, July, October, 1948.」），<https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf>，`pdftotext` 转成文字读的：引言（第 1 页）和第 6 节「Choice, Uncertainty and Entropy」。
- **OS-6.3 / OS-6.5**：OpenStax, *College Algebra 2e*，6.3「Logarithmic Functions」<https://openstax.org/books/college-algebra-2e/pages/6-3-logarithmic-functions>、6.5「Logarithmic Properties」<https://openstax.org/books/college-algebra-2e/pages/6-5-logarithmic-properties>（WebFetch 读的网页正文；公式在网页上是 MathML，引文里写成普通记号）。
- **引擎**：本仓库 `src/engine/ops.ts` 的 `crossEntropy`（`// #region cross-entropy` 一段）和 `src/engine/gpt.ts` 第 180 行。
- **OUTLINE**：本仓库 `docs/OUTLINE.md`（课程安排，不是事实性断言，只用来支撑「这门课后面……」）。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 对数的定义：$\log_b x = y$ 就是 $b^y = x$（$x \gt 0$，$b \gt 0$，$b \ne 1$）。$\log_2 8 = 3$，因为 $2^3 = 8$ | 定论 | OS-6.3：「y = log_b(x) is equivalent to b^y = x」，读作「the exponent to which b must be raised to get x」 | 开 | 旁白 `logword`，正文「概率越小，比特越多」，`<Deeper>`「对数、底数和单位」，第 2 章 Term「2 的几次方等于它」 |
| 2 | 对实数来说，0 和负数没有对数（定义域是 $(0,\infty)$）；课文说「没有实数对数」，不说通则 | 定论 | OS-6.3：「We can never take the logarithm of a negative number.」「Also, we cannot take the logarithm of zero.」「the domain of the logarithm function with base b is (0,∞)」 | 开 | `<Deeper>` |
| 3 | 乘积的对数等于对数之和：$\log_b(MN) = \log_b M + \log_b N$ | 定论 | OS-6.5 product rule：「the logarithm of a product is equal to a sum of logarithms」 | 开 | 正文、`<Deeper>`、小结「对数把乘法变成加法」 |
| 4 | 换底：$\log_b M = \ln M / \ln b$；以 $e$ 为底的对数叫自然对数，记作 $\ln$ | 定论 | OS-6.5：change-of-base formula「log_b M = ln M / ln b」；OS-6.3：「A natural logarithm is a logarithm with base e.」「We write log_e(x) simply as ln(x).」 | 开 | `<Deeper>`，第 24 条 |
| 5 | 两件互不相干（独立）的事都发生的概率，是两个概率相乘。独立的意思是谁发生都不改变另一件的概率；硬币例子说的是「每次正反各半，互不影响」，所以连抛的概率才能相乘（若几次沿用同一个随机结果，「都是正面」就是 1/2，不是 1/4）。实验一把甲、乙设成独立 | 定论 | DLB3 3.7：「Two random variables x and y are independent if their probability distribution can be expressed as a product of two factors」，式 (3.7) $p(x, y) = p(x)p(y)$ | 开 | 旁白 `mult`、`sum`，实验一，正文，小结 |
| 6 | 一个分布里所有可能结果的概率加起来等于 1（课文里的记录每天只记一类天气，类别互斥且穷尽）；$k$ 种结果一样可能时，每种是 $1/k$。实验里「概率 = 份数 ÷ 份数之和」要求份数之和为正：三个滑条不能全是 0，全是 0 时没有预报 | 定论 | DLB3 3.3.1：「∑ P(x) = 1. We refer to this property as being normalized.」「setting its PMF to P(x = xᵢ) = 1/k」 | 开 | `<Recall>`，实验二「概率 = 份数 ÷ 份数之和」 |
| 7 | 给「意外」定一个数时希望的三条：一定发生的事是 0；越不可能的事越大；两件独立的事都发生，两个数相加。$-\log p$ 同时满足这三条 | 定论 | DLB3 3.13：「Likely events should have low information content, and in the extreme case, events that are guaranteed to happen should have no information content whatsoever.」「Less likely events should have higher information content.」「Independent events should have additive information. For example, finding out that a tossed coin has come up as heads twice should convey twice as much information as finding out that a tossed coin has come up as heads once.」「To satisfy all three of these properties, we define the self-information of an event x = x to be I(x) = −log P(x).」 | 开 | 旁白 `want`、`rules`，第 1 章画面 |
| 8 | 信息量（自信息）$I = -\log p = \log(1/p)$；以 2 为底时单位是比特，以 $e$ 为底时是奈特；两种单位只差一个固定的倍数 | 定论 | DLB3 3.13：「Our definition of I(x) is therefore written in units of nats.」「Other texts use base-2 logarithms and units called bits or shannons; information measured in bits is just a rescaling of information measured in nats.」 | 开 | 旁白 `info`、`later`，正文，`<Deeper>`，术语 |
| 9 | 「比特」这个词：香农 1948 年的论文说，以 2 为底时单位可以叫 binary digits，简称 bits，这个词是 J. W. Tukey 提议的；对数的底决定信息的单位 | 定论 | Shannon 引言：「The choice of a logarithmic base corresponds to the choice of a unit for measuring information. If the base 2 is used the resulting units may be called binary digits, or more briefly bits, a word suggested by J. W. Tukey.」 | 开 | `<Deeper>`「对数、底数和单位」 |
| 10 | 熵是按分布本身的概率加权平均的信息量：$H(p) = \sum_i p_i \log(1/p_i)$；它量的是一个分布整体有多不确定 | 定论 | DLB3 3.13：「We can quantify the amount of uncertainty in an entire probability distribution using the Shannon entropy, H(x) = E_{x∼P}[I(x)] = −E_{x∼P}[log P(x)]」「the Shannon entropy of a distribution is the expected amount of information in an event drawn from that distribution」；加权平均：DLB3 3.8 式 (3.9) $E_{x\sim P}[f(x)] = \sum_x P(x) f(x)$；名字：Shannon 第 6 节「We shall call H = −∑ pᵢ log pᵢ the entropy of the set of probabilities p₁, …, pₙ」 | 开 | 旁白 `weigh`、`entropy`、`meaning`，第 4 章画面，小结 |
| 11 | 熵为 0 当且仅当某一种结果的概率是 1（结果一定）；$n$ 种结果一样可能时熵最大，等于 $\log n$ | 定论 | Shannon 第 6 节：「H = 0 if and only if all the pᵢ but one are zero, this one having the value unity. Thus only when we are certain of the outcome does H vanish. Otherwise H is positive.」「For a given n, H is a maximum and equal to log n when all the pᵢ are equal (i.e., 1/n). This is also intuitively the most uncertain situation.」；推导 B | 开、推导 | 旁白 `more`、`meaning`，`<Deeper>`「为什么低不过熵」，小结 |
| 12 | 交叉熵：用 $q$（猜测）算信息量，按 $p$（实际）加权平均，$H(p, q) = -\sum_i p_i \log q_i$；它等于熵加上 KL 散度，$H(p,q) = H(p) + D_{KL}(p\Vert q)$ | 定论 | DLB3 3.13：「the cross-entropy H(P, Q) = H(P) + D_KL(P‖Q) … H(P, Q) = −E_{x∼P} log Q(x).」 | 开 | 旁白 `avg14`，正文「给预报打分」，`<Deeper>`，小结，术语 |
| 13 | KL 散度 $D_{KL}(p\Vert q) = \sum_i p_i \log(p_i/q_i)$ 不小于 0，只有 $q = p$ 时等于 0（离散情形）。所以交叉熵不低于熵，猜测正好等于实际时取到 | 定论 | DLB3 3.13：「The KL divergence has many useful properties, most notably being non-negative. The KL divergence is 0 if and only if P and Q are the same distribution in the case of discrete variables」；「Minimizing the cross-entropy with respect to Q is equivalent to minimizing the KL divergence, because Q does not participate in the omitted term.」推导 A | 开、推导 | 旁白 `best`、`floor`，正文，`<Deeper>`，小测 3，「哪里会错」 |
| 14 | 约定 $0 \log 0 = 0$：实际不发生的结果（$p_i = 0$）不算进熵和交叉熵 | 定论 | DLB3 3.13：「By convention, in the context of information theory, we treat these expressions as lim_{x→0} x log x = 0.」 | 开 | `<Deeper>`，`entropy.ts` 的写法 |
| 15 | 概率趋向 0 时信息量没有上限；实际发生了的结果被猜成概率 0，那一项（和交叉熵）是无穷大 | 定论 | 推导 C（第 2 条：0 没有对数；$\log(1/q)$ 在 $q\to0^+$ 时趋向无穷） | 推导 | 旁白 `ends`、`zero`，实验二，正文「哪里会错」，小结 |
| 16 | 每种结果都猜 $1/n$ 时，交叉熵是 $\log n$，和实际情况无关 | 定论 | 推导 B | 推导 | 小测 2，`<Deeper>`，实验二的「各 1/3」 |
| 17 | 在一份记录上逐天算信息量再平均，和按记录里各种天气的比例加权，是同一个数（所以「记录上的平均意外」就是记录的比例对猜测的交叉熵） | 定论 | 推导 D；测试在所有能拖到的预报上逐一断言两种算法相等 | 推导 | 正文「给预报打分」，`<Deeper>`，实验二 |
| 18 | 1 奈特 $= 1/\ln 2 \approx 1.443$ 比特 | 定论 | 推导 E（由第 4、8 条） | 推导 | `<Deeper>`、「哪里会错」 |
| 19 | 机器学习里通常用自然对数（单位奈特） | 定论 | DLB3 3.13（KL 一段）：「measured in bits if we use the base-2 logarithm, but in machine learning we usually use nats and the natural logarithm」 | 开 | `<Deeper>`「对数、底数和单位」 |
| 20 | 本课程引擎里小 GPT（`gpt.ts`）的损失，是每个位置上 $-\ln$（模型给正确答案的概率）的平均，也就是以 $e$ 为底的交叉熵；单位是奈特。不同位置上模型给的概率分布可以不同（它随前文变）。分类那一课的损失按 OUTLINE 也是交叉熵（课程安排，不是本引擎已有的断言）；直线（`fit/loss`）用的是均方误差，不适用这一条 | 定论 | 引擎 `ops.ts` `crossEntropy`：「Mean cross-entropy of logits [N, V] against integer targets」，region 里 `const rowLoss = -Math.log(p) // this position's loss: −log p(correct token)`，`total / N`；`gpt.ts` 180 行 `const loss = opts.targets ? crossEntropy(logits, opts.targets) : null`。测试：把 20 天的记录送进引擎的 `crossEntropy`（logits 取 $\ln q$），得数 = 课里的交叉熵 × ln 2 | 开 | 旁白 `later`，`<Deeper>`「为什么低不过熵」最后一段 |
| 21 | 用最大似然训练时，代价函数就是负对数似然，也可以写成训练数据和模型分布之间的交叉熵（教材 2016 年的写法；本课不写「大多数」，也不统计现在有多少网络这样训练） | 定论 | DLB6 6.2.1.1：「Most modern neural networks are trained using maximum likelihood. This means that the cost function is simply the negative log-likelihood, equivalently described as the cross-entropy between the training data and the model distribution.」 | 开 | 只作背景：支撑第 20 条「后面……损失也是交叉熵」不是本课程的特例。课文没有写「大多数」 |
| 22 | $e \approx 2.718$（自然对数的底，无理数） | 定论 | OS-6.1「College Algebra 2e 6.1 Exponential Functions」<https://openstax.org/books/college-algebra-2e/pages/6-1-exponential-functions>：「we use the approximation, e ≈ 2.718282」「This value is an irrational number」 | 开 | `<Deeper>` |

写法提醒：

- 「这门课后面教模型分类、猜下一个字，损失也是交叉熵」是课程安排加第 20 条：分类那一课按 OUTLINE 讲「概率、softmax 与交叉熵」（`generalize/classification`），猜下一个字是引擎的 GPT。不写「训练模型都用交叉熵」：`fit/loss` 用的是均方误差。主理人要求本课不提前讲交叉熵作为分类损失、不提 softmax，所以只点名一句。
- 第 7 条是「我们希望」的三条，不是定理：旁白说「我们希望这个数满足三条」。DLB 也是用这三条来引出定义的，不说「只有对数满足」（那需要额外的条件，本课不讲）。
- 「折半几次」是 $\log_2(1/p)$ 的读法：$p$ 是 $1/2^k$ 时正好是 $k$ 次，别的 $p$ 次数不是整数（「零点一五次」）。片子和正文都说了「不一定是整数」或直接给出小数。
- 抛硬币的例子都指均匀的硬币（正反各 1/2），连抛的几次互不相干。旁白第一次出现时说「均匀的硬币」。
- 「下限」只对给定的记录（实际情况）成立：旁白说「在这份记录上」，正文说「换一份比例不同的记录，最好的预报和下限都跟着变」。不说「交叉熵降不到 0」：实际结果总是同一种时下限就是 0（第 11 条）。
- `<Predict>` 押的误解是「把最大的概率押在最常见的结果上，分数就好」。片子不出现这两份预报（晴 90%、多云 5%、雨 5%，和三种各 1/3）的分数，`film.test.ts` 断言旁白和字幕里没有 1.58、1.82、5%。
- 实验二的记录（12 天晴、5 天多云、3 天雨）是为实验编的，不是真实天气，`<Source detail>` 写明；数值来源标 `live`（照 `math/vectors` 实验二固定候选向量的先例），所有分数都是当场算的。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/entropy.ts` 算；测试在 `src/widgets/math/logs-entropy.test.tsx`（实验和课文）和 `src/films/math/logs-entropy/film.test.ts`（片子）。正文里的数用 `<EntNum>`（`EntropyNumbers.tsx`）从同一份函数渲染。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 1/2、1/4、1/8 是 1、2、3 比特；1/2 × 1/4 = 1/8，1 + 2 = 3 | `bits`、`COINS`、`both(0.5, 0.25)` | 断言 |
| N2 | 100 枚都正面：$(1/2)^{100} \approx 7.89\times10^{-31}$，小数点后 30 个零，100 比特 | `HUNDRED`、`zerosAfterPoint` | 断言 30、100，片子上的字串是「0.」加 30 个 0 加「789」 |
| N3 | 90% 晴：0.152 比特（片子两位：0.15）；10% 雨：3.322 比特（3.32） | `bits(0.9)`、`bits(0.1)` | 断言 |
| N4 | 九比一的熵 $0.9\times0.152 + 0.1\times3.322 = 0.469$，两位 0.47；用旁白的两位数 $0.9\times0.15+0.1\times3.32 = 0.467$，也是 0.47 | `entropy(SKY)` | 断言两种算法都是 0.47 |
| N5 | 各一半 1 比特，四种各 1/4 2 比特，一定 0 | `entropy` | 断言 |
| N6 | 千分之一：$\log_2 1000 = 9.966$，约 10 比特（$2^{10} = 1024$） | `bits(1/1000)` | 断言 9.966、10 |
| N7 | 1 奈特 = 1.443 比特 | `BITS_PER_NAT` | 断言 |
| N8 | 记录 20 天：晴 12、多云 5、雨 3，比例 60%、25%、15% | `RECORD`、`RECORD_SHARE` | 断言 |
| N9 | 片子的预报员（晴 1/4、多云 1/2、雨 1/4）：每天 2、1、2 比特，$(12\times2+5\times1+3\times2)/20 = 35/20 = 1.75$ | `FORECASTS.film`、`recordScore` | 两个测试文件都断言 |
| N10 | 下限（记录的熵）1.353 比特（两位 1.35），只在份数正好是 12 : 5 : 3 的倍数时碰到；滑条能拖到的 9260 组有效设置（三个份数 0–20，排除全 0），对应 7513 份不同的概率预报（按最大公约数约分，1 : 1 : 1 和 5 : 5 : 5 是同一份），没有一份更低 | `FLOOR`、`recordScore` | 在所有 0–20 份的组合上逐一断言 |
| N11 | 三种各 1/3：每天 $\log_2 3 = 1.585$ 比特 | `UNIFORM_SCORE` | 断言 |
| N12 | `<Predict>` 的乙（晴 90%、多云 5%、雨 5%，滑条上是 18 : 1 : 1）：晴天 0.152，另外 8 天每天 4.322，平均 1.820，比丙的 1.585 高 | `FORECASTS.sure` | 断言，且按页面上三位小数重算也是 1.820 |
| N13 | 雨给 0：雨天信息量无穷大，交叉熵无穷大。片子和测试用同一份 `FORECASTS.noRain`（晴 60%、多云 40%、雨 0；画面上的卡就是这三个数） | `FORECASTS.noRain`、片子的 `NO_RAIN`（取自它） | 断言 |
| N14 | 闯关：目标一低于 1.585；目标二低于 1.36（下限 1.353 之上不到 0.01）；目标三晴超过 60%、三种都大于 0、交叉熵高于 1.585（18 : 1 : 1 达成，14 : 4 : 2 不达成） | `judge`、`GOALS` | 断言；并断言目标三和目标一不会同时达成、目标二达成时目标一也达成 |
| N15 | 引擎的 `crossEntropy` 对同一份记录给出的损失 = 课里的交叉熵 × ln 2 | `ops.ts` `crossEntropy` | 断言（四种预报） |

## 推导

### 推导 A：交叉熵不低于熵（第 13 条）

$H(p,q) - H(p) = \sum_i p_i \log\frac{1}{q_i} - \sum_i p_i \log\frac{1}{p_i} = \sum_i p_i \log\frac{p_i}{q_i}$（只对 $p_i \gt 0$ 求和）。用自然对数（换底只差一个正的倍数，不改变正负）。对 $x \gt 0$ 有 $\ln x \le x - 1$，等号只在 $x = 1$：函数 $g(x) = x - 1 - \ln x$ 的导数 $1 - 1/x$ 在 $x=1$ 左负右正，$g(1) = 0$ 是最小值。取 $x = q_i/p_i$：

$-\sum_i p_i \ln\frac{p_i}{q_i} = \sum_i p_i \ln\frac{q_i}{p_i} \le \sum_i p_i\Big(\frac{q_i}{p_i} - 1\Big) = \sum_{p_i\gt0} q_i - \sum_{p_i \gt 0} p_i \le 1 - 1 = 0$。

所以 $\sum_i p_i \ln(p_i/q_i) \ge 0$。等号要求每个 $p_i \gt 0$ 的项都有 $q_i = p_i$，并且 $\sum_{p_i\gt0} q_i = 1$（$q$ 没有分给 $p_i = 0$ 的结果），合起来就是 $q = p$。某个 $p_i \gt 0$ 而 $q_i = 0$ 时左边是无穷大，不等式照样成立。

### 推导 B：各猜 $1/n$ 的交叉熵是 $\log n$；熵最多 $\log n$（第 11、16 条）

$q_i = 1/n$ 时 $H(p, q) = \sum_i p_i \log n = \log n \cdot \sum_i p_i = \log n$，和 $p$ 无关。由推导 A，$H(p) \le H(p, q) = \log n$，等号当且仅当 $p = q$，即各种一样可能。熵不小于 0（每项 $p_i\log(1/p_i) \ge 0$，因为 $0 \lt p_i \le 1$），等于 0 当且仅当每项为 0，即唯一的 $p_i \gt 0$ 等于 1。

### 推导 C：概率趋向 0，信息量没有上限（第 15 条）

$\log_2(1/q)$ 随 $q$ 减小而增大；对任意 $M$，取 $q \lt 2^{-M}$ 就有 $\log_2(1/q) \gt M$。$q = 0$ 没有对数（第 2 条），按极限记成无穷大；只要这一项的权重 $p_i \gt 0$，交叉熵就是无穷大。

### 推导 D：逐天平均 = 按比例加权（第 17 条）

记录有 $N$ 天，第 $i$ 种天气出现 $n_i$ 天，$p_i = n_i/N$。同一种天气的每一天，按同一份预报算出的信息量都是 $\log(1/q_i)$。所以 $\frac1N\sum_{\text{天}} \log\frac{1}{q_{\text{那天}}} = \frac1N\sum_i n_i \log\frac{1}{q_i} = \sum_i p_i \log\frac{1}{q_i} = H(p, q)$。

### 推导 E：奈特和比特（第 18 条）

$\log_2 x = \ln x / \ln 2$（第 4 条），所以以奈特计的信息量 $\ln(1/p)$ 乘以 $1/\ln 2$ 就是以比特计的。$\ln 2 = 0.693147\ldots$，$1/\ln 2 = 1.442695\ldots \approx 1.443$。

### 推导 F：$\log_2 1000 \approx 10$（`<Guess>`）

$2^{10} = 1024$，$\log_2 1000 = 10 - \log_2 1.024 = 10 - 0.0342 = 9.966$。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 「有多意外」希望满足三条：一定发生是 0、越不可能越大、独立的两件事相加 | 7 |
| 均匀硬币：1/2、1/4、1/8；互不相干的事一起发生，概率相乘 | 5、N1 |
| 折半几次就是对数：2 的 3 次方是 8，log₂ 8 = 3；1/8 倒过来是 8 | 1、N1 |
| 概率相乘，折半次数相加；对数把乘法变成加法 | 3、5 |
| 100 枚都正面：小数点后 30 个零，100 次 | N2 |
| 信息量 = 概率倒过来取对数，单位比特 | 8、9 |
| 90% 晴 0.15 比特，10% 雨 3.32 比特，一定发生 0，越接近 0 越多、没有上限 | 8、15、N3 |
| 熵 = 按概率加权平均的信息量，0.47；各一半 1；四种 2；一定 0；一样可能时最大 | 10、11、N4、N5 |
| 交叉熵 = 用猜测的概率算信息量、按实际（记录）平均；1.75 | 12、17、N9 |
| 照记录的比例报，交叉熵降到 1.35 左右（精确 1.3527），和这份记录的熵相等；每天都报同一组概率时，在这份记录上谁也低不过：下限 | 13、N10 |
| 雨给 0：无穷大 | 15、N13 |
| 这门课后面分类、猜下一个字的损失也是交叉熵，改用以 e 为底的自然对数，单位奈特；小 GPT 的每个位置取模型给真答案的概率再平均 | 20、8、19、22、OUTLINE |
| 千分之一约 10 比特 | N6、推导 F |
| bits 是 binary digits 的简称，Tukey 提议 | 9 |
| 1 奈特约 1.443 比特，机器学习通常用自然对数 | 18、19、N7 |
| 各给 1/n，交叉熵 log n，和实际无关；熵最多 log n | 16、11、N11 |
| 乙（90/5/5）1.820 比丙（各 1/3）1.585 差 | N12 |
| 回想题：分布里概率加起来等于 1 | 6 |
