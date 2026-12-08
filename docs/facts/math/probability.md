# 事实底稿：概率与分布（`math/probability`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（网页版 PDF 转成文字后核对，符号按上下文还原）。

来源简称：

- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）的网页版。第 3 章「Probability and Information Theory」<https://www.deeplearningbook.org/contents/prob.html>；第 5 章「Machine Learning Basics」<https://www.deeplearningbook.org/contents/ml.html>；第 6 章「Deep Feedforward Networks」<https://www.deeplearningbook.org/contents/mlp.html>。
- **SLP3**：Jurafsky, Martin, *Speech and Language Processing*（第 3 版草稿，PDF 标「Draft of August 19, 2026」）第 3 章「N-gram Language Models」，<https://web.stanford.edu/~jurafsky/slp3/3.pdf>。
- **GPT-1**：Radford, Narasimhan, Salimans, Sutskever, "Improving Language Understanding by Generative Pre-Training"，PDF <https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf>；发布页 <https://openai.com/index/language-unsupervised/>（日期 June 11, 2018，「Read paper」链到这份 PDF）。
- **d2l**：*Dive into Deep Learning* 网页版 1.6 节「Probability and Statistics」，<https://d2l.ai/chapter_preliminaries/probability.html>。
- **MDN**：MDN Web Docs 的 `Number`（<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number>）和 `Number.MIN_VALUE`（<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MIN_VALUE>）。
- **引擎**：本课程的 `src/engine/`（`gpt.ts` 的 `generate-step`、`rng.ts` 的 `categorical`）。
- **语料**：`public/data/corpus/tang-wujue.json`（《全唐诗》五言绝句 3656 首，chinese-poetry 仓库 @ b8594f8，繁转简，说明见 `scripts/data/corpus/tang_wuyan.py`）。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 概率是 0 到 1 之间的一个数。在像抽字这样一个个数得出来的结果里，0 是抽不到，1 是每次都抽到；连续变量里概率 0 的结果仍可能出现（第 28 条），所以课文不把 0 一般地说成「不可能」 | 定论 | DLB 3.3.1：「∀x ∈ x, 0 ≤ P(x) ≤ 1. An impossible event has probability 0, and no state can be less probable than that. Likewise, an event that is guaranteed to happen has probability 1」 | 开 | 旁白 `prob`，术语「概率」，细究「几条规矩」，小结 |
| 2 | 概率的一种读法（频率的读法）：每次都按同一个分布独立地抽，抽很多次，这件事发生的次数占的比例。对没法重复的事，概率也可以读成相信的程度；两种读法用同一套规则 | 定论 | DLB 3.1：「When we say that an outcome has a probability p of occurring, it means that if we repeated the experiment … infinitely many times, then a proportion p of the repetitions would result in that outcome.」（原句在离散的概率质量函数一节；连续情形见 3.3.2 和第 28 条。）同节：医生说病人「40 percent chance of having the flu」时「we use probability to represent a degree of belief」，「known as frequentist probability … Bayesian probability」，「the only way to satisfy those properties is to treat Bayesian probabilities as behaving exactly the same as frequentist probabilities」 | 开 | 旁白 `freq`，细究「几条规矩」末段，术语「概率」 |
| 3 | 分布：说明每一种可能的结果有多可能；像字这样一个个数得出来的（离散）结果，所有可能的概率加起来是 1；连续的数靠密度积分为 1（第 28 条） | 定论 | DLB 3.3：「A probability distribution is a description of how likely a random variable or set of random variables is to take on each of its possible states.」3.3.1：「∑x∈x P(x) = 1. We refer to this property as being normalized.」 | 开 | 旁白 `dist`、`sum`，术语「分布」，细究，小结 |
| 4 | 把统计出来的次数除以总数，各个比例加起来正好是 1：每一处恰好接一个字（结果互斥、穷尽） | 定论 | 推导 B | 推导 | 旁白 `sum`，实验一读数「所有概率加起来」 |
| 5 | 用统计出来的比例（相对频率）来估概率：n 元语言模型的参数就是统计次数、再除以前缀的次数；这种估法叫最大似然估计，得到的参数让训练语料的似然最大 | 定论 | SLP3 3.1.2：「We get the MLE estimate for the parameters of an n-gram model by getting counts from a corpus, and normalizing the counts so that they lie between 0 and 1」；式 (3.11) P(wn∣wn−1) = C(wn−1 wn)/C(wn−1)；「this use of relative frequencies as a way to estimate probabilities is an example of maximum likelihood estimation or MLE. In MLE, the resulting parameter set maximizes the likelihood of the training set T given the model M」。推导 C | 开、推导 | 旁白 `ratio`、`back`，细究「为什么最高点……」第 2 段，小结 |
| 6 | 采样：按分布随机抽出一个结果，每个结果被抽到的机会和它的概率成正比 | 定论 | 引擎 `rng.ts`：`categorical(weights)`「An index drawn with probability proportional to weights[i]」，实现是取一个 [0,1) 的均匀随机数，看它落在按权重首尾相接的哪一段。推导 D | 开、推导 | 旁白 `sample`，术语「采样」，实验一，片子第 2 章的指针 |
| 7 | 抽得越多，各个结果抽到的比例一般越接近概率（大数定律）；抽得少时比例会忽高忽低 | 定论 | d2l 1.6.1.2：「illustrates the law of large numbers (Section 24.5), which guarantees that p̂ → p as n → ∞」；同节「Increasing the sample size a hundredfold … shrinks the typical sampling error by √100 = 10」。旁白和课文都带「一般」和「每次按同一个分布、互不影响地抽」，不说每多抽一次都更近（N3：同一串里抽 7 次「月」占 2/7≈0.2857，抽 8 次占 2/8=0.25，离 56/195≈0.2872 更远） | 开 | 旁白 `draws`，实验一，小结，术语「采样」 |
| 8 | 本课程的小模型接下一个字时，对字表里每个字算出一个概率（一个分布），再按这个分布抽一个字接上 | 定论 | 引擎 `gpt.ts` 的 `generate-step`：`const probs = this.nextTokenProbs(tokens, opts) // run the model on the context so far`、`const next = random.categorical(probs) // draw one token`；`nextTokenProbs` 返回 `nextTokenDistribution(this.nextTokenLogits(context), opts)`，长度是词表大小 | 开 | 旁白 `model`、`sample`，片子第 2 章，实验一 `<Source>` |
| 9 | 条件概率：已知 A 发生了，B 的概率，$P(B\mid A) = P(A,B)/P(A)$，要求 $P(A) > 0$ | 定论 | DLB 3.5：「In many cases, we are interested in the probability of some event, given that some other event has happened. This is called a conditional probability.」式 (3.5) P(y = y ∣ x = x) = P(y = y, x = x)/P(x = x)；「The conditional probability is only defined when P(x = x) > 0.」 | 开 | 旁白 `cond`，术语「条件概率」，细究「几条规矩」 |
| 10 | 语言模型给出的下一个字（token）的分布，是看了前文以后的条件概率 | 定论 | GPT-1 3.1 节式 (1) 写的是 $\log P(u_i\mid u_{i-k},\dots,u_{i-1};\Theta)$，「the conditional probability P is modeled using a neural network with parameters Θ」；引擎 `nextTokenProbs(context)` 以前文为输入 | 开 | 旁白 `cond`，片子第 3 章，术语「条件概率」 |
| 11 | 条件反过来，概率一般不一样：$P(B\mid A)$ 和 $P(A\mid B)$ 分子都是 $P(A,B)$，分母一个是 $P(A)$、一个是 $P(B)$ | 定论 | 推导 E；这批诗里 56/195 ≈ 0.29 对 56/373 ≈ 0.15（N1、N6） | 推导 | 预测一，细究「几条规矩」，小结 |
| 12 | 独立：两件事一起发生的概率等于各自概率相乘；等价地（$P(A)>0$ 时），知道 A 不改变 B 的概率。几件事要全乘，须每件都独立于前面所有的件，两两独立不够（推导 L） | 定论 | DLB 3.7：「Two random variables x and y are independent if their probability distribution can be expressed as a product of two factors … p(x = x, y = y) = p(x = x)p(y = y).」等价说法见推导 F | 开、推导 | 旁白 `indep`、`product`，术语「独立」，细究，小结，小测三 |
| 13 | 乘法规则 $P(A,B) = P(A)\,P(B\mid A)$ | 定论 | DLB 3.6：「This observation is known as the chain rule, or product rule, of probability. It follows immediately from the definition of conditional probability in equation 3.5.」例子 P(a, b, c) = P(a∣b, c)P(b∣c)P(c) | 开 | 细究「几条规矩」 |
| 14 | 在这批诗里，随机抽一对相邻字，前后字不独立（这份经验分布的比例足以反驳独立）：不看前一个字，后一个字是「月」的概率约 0.006；前一个字是「明」时约 0.29。不独立却当成独立相乘，结果不对 | 定论 | N1、N4；推导 F（$P(B\mid A) \ne P(B)$ 即不独立）。这批诗里「明月」作为前后两字占 56/58496 ≈ 0.00096，按独立相乘是 (195/58496)(373/58496) ≈ 0.000021，差四十多倍（推导 F 末尾） | 推导 | 旁白 `any`、`given`，「哪里会错」第 5 条 |
| 15 | 从同一个分布里抽两次，每次用新的随机数（数学上从「每次取一个独立的均匀随机数」出发；实验用固定种子的伪随机数模拟，固定种子本身不能证明独立），两次互相独立：第一次抽到什么，第二次的分布都一样 | 定论 | 引擎 `rng.ts`：`categorical` 每抽一次取一个新的 `next()`，分布本身不变；推导 D | 开、推导 | 片子第 3 章「第一次抽 / 第二次抽」，小测三 |
| 16 | 似然：这串数据在模型下的概率（连续的数用联合密度），看成参数的函数；数据相互独立时，是每个数据点的概率相乘。最大似然：选让似然最大的参数 | 定论 | DLB 5.5：「Consider a set of m examples X = {x(1), …, x(m)} drawn independently from the true but unknown data-generating distribution」，「The maximum likelihood estimator for θ is then defined as θML = arg maxθ pmodel(X; θ) = arg maxθ ∏ pmodel(x(i); θ)」（式 5.56、5.57） | 开 | 旁白 `mult`、`lik`、`mle`，术语「似然」「最大似然」，实验二，小结 |
| 17 | 只分两种结果的模型只有一个参数：一种的概率是它，另一种是 1 减去它 | 定论 | DLB 3.9.1 Bernoulli：「It is controlled by a single parameter φ ∈ [0, 1], which gives the probability of the random variable being equal to 1」，P(x = 0) = 1 − φ | 开 | 旁白 `knob`，实验二 |
| 18 | 两种结果、n 个独立观察里 k 个是其中一种时，似然 $q^k(1-q)^{n-k}$ 的最高点在 $q = k/n$ | 定论 | 推导 A | 推导 | 旁白 `mle`，细究「为什么最高点……」，实验二 |
| 19 | 多种结果、每个结果的概率可自由取（非负、和为 1）时，让似然最大的分布是各自统计出来的比例 | 定论 | 推导 C；SLP3 3.1.2（第 5 条原句） | 推导、开 | 细究「为什么最高点……」，旁白 `back` |
| 20 | 数据越多（同一批数据再往后加），似然的最高点只会更低或不变：每多一个观察，就多乘一个不大于 1 的数 | 定论 | 推导 G | 推导 | 预测二，实验二 |
| 21 | 似然不是参数的概率：把各个参数值的似然加起来（积分），一般不等于 1 | 定论 | 推导 H（前 20 处时积分约 1.2 × 10⁻⁶） | 推导 | 「哪里会错」第 4 条，术语「似然」 |
| 22 | DLB（2016）写到当时大多数神经网络用最大似然训练，损失是负的对数似然，也就是训练数据和模型分布之间的交叉熵；课文只用它说明本课后面的训练目标：取实际下一个字的概率的负对数，对所有位置求平均 | 定论（DLB 2016 年的说法） | DLB 6.2.1.1：「Most modern neural networks are trained using maximum likelihood. This means that the cost function is simply the negative log-likelihood, equivalently described as the cross-entropy between the training data and the model distribution.」 | 开 | 细究「为什么最高点……」第 3 段 |
| 23 | Radford 等（OpenAI，2018 年 6 月发布）的 GPT 论文，预训练用标准的语言模型目标：每个位置上看着窗口内前面的 token，让实际后一个 token 的对数概率之和 $\sum_i \log P(u_i\mid u_{i-k},\dots,u_{i-1};\Theta)$ 最大 | 定论 | GPT-1 3.1 节：「Given an unsupervised corpus of tokens U = {u1, …, un}, we use a standard language modeling objective to maximize the following likelihood」，式 (1)；发布页日期「June 11, 2018」 | 开 | 细究「为什么最高点……」第 3 段 |
| 24 | 取对数不改变最大值的位置，所以让对数似然最大就是让似然最大；「训练模型猜下一个字，是让训练文字出现的概率尽量大」 | 定论 | DLB 5.5：「taking the logarithm of the likelihood does not change its arg max but does conveniently transform a product into a sum」；第 22、23 条 | 开 | 旁白 `train` |
| 25 | 只靠计数表（没有平滑）的模型里，语料里没出现过的搭配概率是 0；测试文字里只要有一处这样的搭配，整段的概率就是 0。常见的补救是从常见的搭配里匀一点概率给没见过的（平滑） | 定论 | SLP3 3.6：「There is a problem with using maximum likelihood estimates for probabilities: any finite training corpus will be missing some perfectly acceptable English word sequences」，「if the probability of any word in the test set is 0, the probability of the whole test set is 0」，「Smoothing algorithms shave off a bit of probability mass from some more frequent events and give it to unseen events」 | 开 | 「哪里会错」第 2 条 |
| 26 | 很多个概率连乘，会小到电脑存不下（下溢），所以语言模型的概率通常取对数存、取对数加 | 定论 | SLP3 3.1.3：「the more probabilities we multiply together, the smaller the product becomes. Multiplying enough n-grams together would result in numerical underflow. Adding in log space is equivalent to multiplying in linear space」；DLB 5.5：「This product over many probabilities … is prone to numerical underflow」 | 开 | 「哪里会错」第 3 条 |
| 27 | JavaScript（浏览器里）的数是 IEEE 754 双精度；能表示的最小正数约是 5 × 10⁻³²⁴，小到不足最小正数一半的乘积舍入为 0，恰一半也舍到 0（向最近值舍入、中点取偶）；Node 实测 `Number.MIN_VALUE * 0.75` 仍是 5e-324，乘 0.5 才是 0 | 定论 | MDN `Number`：「The JavaScript Number type is a double-precision 64-bit binary format IEEE 754 value」；MDN `Number.MIN_VALUE`：「2-1074, or 5E-324」，「the smallest positive number … that can be represented within float precision」。N12：实际乘出来是 0（测试断言） | 开 | 「哪里会错」第 3 条 |
| 28 | 连续的数用概率密度描述：密度本身不是某一个值的概率；密度在很短一段里近似不变时，落在这一段的概率约是密度 × 长度（精确值是密度的积分），整条数轴上积分为 1。恰好等于某一个值的概率是 0 | 定论 | DLB 3.3.2：「A probability density function p(x) does not give the probability of a specific state directly; instead the probability of landing inside an infinitesimal region with volume δx is given by p(x)δx」，「∫p(x)dx = 1」，「the probability that x lies in the interval [a, b] is given by ∫[a,b] p(x)dx」。最后一句见推导 I | 开、推导 | 细究「连续的数……」，术语「概率密度」 |
| 29 | 正态分布的密度 $\frac{1}{\sqrt{2\pi}\sigma}\exp\big(-\frac{(x-\mu)^2}{2\sigma^2}\big)$，μ 是中心（均值），σ 是标准差 | 定论 | DLB 3.9.3：「The most commonly used distribution over real numbers is the normal distribution, also known as the Gaussian distribution」，式 (3.21)，「The parameter µ gives the coordinate of the central peak. This is also the mean of the distribution … The standard deviation of the distribution is given by σ」 | 开 | 细究「连续的数……」，术语「正态分布」 |
| 30 | 给定输入，直线加上相互独立、均值 0、同一个 σ（σ>0 固定）的正态噪声时，让似然最大的 (w, b) 就是让均方误差最小的 (w, b)，与 σ 无关 | 定论 | DLB 5.5.1「Example: Linear Regression as Maximum Likelihood」：式 (5.65) 对数似然 = −m log σ − (m/2) log(2π) − ∑‖ŷ(i) − y(i)‖²/(2σ²)，「maximizing the log-likelihood with respect to w yields the same estimate of the parameters w as does minimizing the mean squared error」；推导 J。和 `docs/facts/fit/loss.md` 第 15 条一致 | 开、推导 | 细究「连续的数……」，术语「最大似然」 |
| 31 | 噪声不独立、或者各点的噪声大小不一时，似然最大和均方误差最小一般就不是同一回事 | 定论 | 推导 J 末段；`docs/facts/fit/loss.md` 第 15 条（d2l：限定语「independent homoscedastic」） | 推导 | 细究「连续的数……」末句 |
| 32 | 链式法则：$z = f(g(x))$，$y = g(x)$ 时 $\frac{dz}{dx} = \frac{dz}{dy}\frac{dy}{dx}$；所以两层的变化率是 3 和 2 时，合起来是 6 | 定论 | DLB 6.5.2「Chain Rule of Calculus」：「Suppose that y = g(x) and z = f(g(x)) = f(y). Then the chain rule states that dz/dx = dz/dy · dy/dx.」（式 6.44） | 开 | `<Recall>` |
| 33 | 每次 0.5、独立抽 10 次，正好 5 次是「月」的概率是 252/1024 ≈ 0.25 | 定论 | 推导 K | 推导 | 小测一的解释 |
| 34 | 两次独立、各 0.3：两次都发生 0.3 × 0.3 = 0.09；把两个 0.3 相加是在算「至少一次」并把两次都发生的情况数了两遍：至少一次 0.3 + 0.3 − 0.09 = 0.51 | 定论 | 第 12 条；算术 | 推导 | 小测三 |
| 35 | 课程的诗歌语料：从《全唐诗》电子语料（chinese-poetry 仓库，繁转简）里按句式选出的 3656 首「五言绝句」：每首由两个「五字，五字。」对句组成（4 句、每句 5 字），按文字去重，没有核对格律（`tang_wuyan.py` 头注） | 定论 | 语料文件头：「"form":"五言绝句","count":3656」；`tang_wuyan.py`：「every line of `paragraphs` is a couplet of two five-character halves … exactly 2 (绝句)」；测试重数一遍断言 3656 首、14624 句 | 开 | 旁白 `count`，实验一、二的 `<Source>`，课文 |

写法提醒：

- 第 2 条：片子只讲频率的读法（「可以这样理解：重复很多次……」），不说「概率就是频率」；相信程度的读法只在细究里提，并注明是《Deep Learning》3.1 节的说法。
- 第 5、19 条：「开头用统计出来的比例当概率，正是最大似然给出的答案」只对「把统计比例当作模型参数」这种模型成立（实验里的「明 → 月」两类模型、整张「明」后面的分布）。不说「统计比例就是真正的概率」：第 7 条和「哪里会错」第 1 条正好讲它会偏。
- 第 7 条：一律带「一般」。实验和片子用的是同一串带种子的随机数，片子说「这一次」。
- 第 8、10 条：说的是本课程引擎里的小模型，片子说「这门课的小模型」；画面上的分布是语料统计出来的，片子在屏幕上注明「上面画的还是统计出来的「明」后面的字，不是小模型给的」。
- 第 15 条：片子第 3 章的「第一次抽 / 第二次抽」是从同一个固定分布里抽两次（实验一做的事），不是「接着写下一个字」（那时分布随前文变，见第 14 条）。小测三的题干同样写明「从同一个分布里互相独立地抽两次」。
- 第 20 条是预测二押的误解（数据多了，似然更高）。片子只给前 20 处的最高点（4.9 × 10⁻⁶），不出现前 100 处或全部 195 处的最高点（`film.test.ts` 逐帧断言）。
- 第 11 条是预测一押的误解（条件反过来概率一样）。片子只讲「已知前一个字是「明」」这一个方向，不出现 0.15、373（`film.test.ts` 断言旁白、字幕和画面）。
- 第 22 条是 DLB 2016 年的概括，课文写「《Deep Learning》6.2.1.1 节说」，不写成「所有模型都如此」。
- 第 23 条只用来说预训练目标，不涉及别的阶段（后训练）怎么训练。
- 多音字：片子里不念「朝」字（屏幕上会出现，旁白点名的是「年」「镜」「日」）；动词「数」（shǔ）一律说「统计」。「处」作量词念 chù，配音后要听一下。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/probability.ts` 从 `probability-corpus.ts`（`scripts/data/math/probability-corpus.ts` 由语料生成，`probability.test.tsx` 重数语料、逐项断言）当场算；测试在 `src/widgets/math/probability.test.tsx`（实验和课文）和 `src/films/math/probability/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 同一句里「明」后面有字的地方 195 处，其中「月」56 处：56 ÷ 195 ≈ 0.29（0.287）。片子说「大约百分之二十九」 | `distribution("明", "next")` | 两个测试文件都断言 195、56、0.29、29% |
| N2 | 画面上的行：月 56、朝 10、年 8、镜 8、日 7、时 6、明 4、君 3、其他 93（78 种），逐行显示两位小数 0.29、0.05、0.04、0.04、0.04、0.03、0.02、0.02、0.48，加起来 1.01：显示是四舍五入，总和按未舍入次数 195 ÷ 195，实验和片子都注明；这些行和动态抽样数都由 `shown(distribution)`、`drawnShares` 当场算。「明」后面一共 86 种字；除「月」外最常见的是「朝」10、「年」8、「镜」8、「日」7；前 8 种以外还有 78 种，合占 0.48。语料一共 3587 种不同的字，3501 种从没跟在「明」后面 | `distribution`、`shown`、`CORPUS.distinctChars` | 断言 86、3501，旁白点名的「年」「镜」「日」在第 2–5 名里 |
| N3 | 抽字（种子 20261208，引擎 `rng().categorical`）：「明」后面抽 10 次，「月」2 次（第一下是「从」，在合并的「其他」里，只占 1/195）；抽 6、7、8 次时「月」都是 2 次（0.33、0.29、0.25）；抽 20 次 7 次（0.35）；抽 2000 次 556 次（0.278，显示 0.28） | `drawStream`、`drawCounts`、`drawnShares` | 断言 2、0.28、第一下不是「月」；片子的指针落点和引擎抽到的字逐个对上 |
| N4 | 不看前一个字：全部 58496 处前后两字里，后一个字是「月」的有 373 处，373 ÷ 58496 ≈ 0.006 | `YUE_ANY` | 断言 373、58496、0.006 |
| N5 | 「春」后面最常见的是「风」，71 ÷ 336 ≈ 0.21 | `distribution("春", "next")` | 断言 |
| N6 | 预测一：「月」前面有字的地方 373 处，其中「明」56 处，56 ÷ 373 ≈ 0.15；「明」也是「月」前面最常见的字 | `distribution("月", "prev")` | 断言 0.15，且分子 56 两边相同 |
| N7 | 两次独立都是「月」：0.287² ≈ 0.08 | 算术 | 断言 |
| N8 | 似然：按诗集顺序前 20 处「明」，6 处「月」。旋钮 0.5 时 0.5²⁰ ≈ 9.5 × 10⁻⁷（片子说「约百万分之一」）；0.3 时 0.3⁶ × 0.7¹⁴ ≈ 4.9 × 10⁻⁶（「约百万分之五」），是最高点 | `best(20)`、`log10Likelihood` | 断言两个数、落在 0.9–1.1 × 10⁻⁶ 和 4.5–5.5 × 10⁻⁶，网格上最大处在 0.3；片子念到「旋钮在零点五」「这是最高点」时旋钮确实在 0.5 和 0.3 |
| N9 | 预测二：前 100 处 30 处「月」，最高点也在 0.3，似然约 3.0 × 10⁻²⁷；和 20 处的 4.9 × 10⁻⁶ 比，小数点后多 21 个零 | `best(100)` | 断言；并断言 n 从 1 到 195 最高点只降不升 |
| N10 | 「哪里会错」：前 10 处只有 1 处「月」，最高点 0.10；全部 195 处最高点 56/195 ≈ 0.29，似然约 1.7 × 10⁻⁵¹ | `best(10)`、`best(195)` | 断言 |
| N11 | 每个 n（1–195）的解析最高点在 k/n；步长 0.0005 的网格只是近似，195 个 n 里与解析值的最大差约 0.000248（n=195 时 k/n=0.287179…，网格点 0.2870）。实验滑条步长 0.01，最近一档的似然略低于最高点，实验里写「最近一档」和真正的位置 0.2872；195 个 n 里最近一档的邻档都不更高（一次性检查） | `best`、`gridArgmax` | 逐个 n 断言，网格差 ≤ 0.0005 |
| N12 | 用统计出来的 P(后一个字 ∣ 前一个字) 给全部 58496 处前后两字打分：以 10 为底的对数和约 −88125.18，即约 6.7 × 10⁻⁸⁸¹²⁶；按顺序直接相乘（双精度），结果是 0 | `countCorpus` 的 `allPairsProduct`、`allPairsLog10` | 断言乘积为 0、对数和小于 −324，并重数语料对上 |
| N13 | 小测一：每次 0.5、10 次里正好 5 次的概率 252/1024 ≈ 0.25 | `multinomial([5, 5], [0.5, 0.5])` | 断言 |

## 推导

### 推导 A：两种结果时，最高点在 k/n（第 18 条）

$L(q) = q^k(1-q)^{n-k}$，$0 \le q \le 1$。求导：
$L'(q) = kq^{k-1}(1-q)^{n-k} - (n-k)q^k(1-q)^{n-k-1} = q^{k-1}(1-q)^{n-k-1}\,[k(1-q) - (n-k)q] = q^{k-1}(1-q)^{n-k-1}\,(k - nq)$。
$0 < q < 1$ 时前两个因子为正，符号由 $k - nq$ 定：$q < k/n$ 时 $L' > 0$，$q > k/n$ 时 $L' < 0$，所以 $L$ 在 $q = k/n$ 取最大。$k = 0$ 时 $L = (1-q)^n$ 单调减，最大在 $q = 0 = k/n$；$k = n$ 时 $L = q^n$ 单调增，最大在 $q = 1 = k/n$。只用到导数，不用对数。

### 推导 B：统计比例加起来是 1（第 4 条）

「明」后面有字的每一处，恰好接一个字（互斥），而且一定接了某个字（穷尽），所以各个字的次数 $c_j$ 加起来等于总处数 $N$，$\sum_j c_j/N = 1$。

### 推导 C：多种结果时，最大似然是统计比例（第 5、19 条）

结果有 $m$ 种，第 $j$ 种出现了 $c_j$ 次，$N = \sum_j c_j$。模型给第 $j$ 种概率 $p_j$（$p_j \ge 0$，$\sum p_j = 1$），独立观察的似然 $L = \prod_j p_j^{c_j}$。对任一满足约束的 $p$，比较 $\log L(p) - \log L(\hat p)$，$\hat p_j = c_j/N$：
$\log L(p) - \log L(\hat p) = \sum_j c_j \log(p_j/\hat p_j) = N\sum_j \hat p_j \log(p_j/\hat p_j) \le N \log \sum_j \hat p_j\,(p_j/\hat p_j) = N\log\sum_{j:\hat p_j>0} p_j \le N \log 1 = 0$（第一个不等号是对数的凹性，Jensen 不等式；求和只在 $\hat p_j > 0$ 的项上）。所以 $L(p) \le L(\hat p)$，统计比例让似然最大。两种结果时就是推导 A。课文只说结论，不讲这个证明。

### 推导 D：采样就是「落在哪一段」（第 6、15 条）

把各个结果的概率首尾相接排在 0 到 1 上，第 $j$ 段长 $p_j$。取一个 [0, 1) 上的均匀随机数 $u$，落在第 $j$ 段的概率等于这一段的长度 $p_j$。引擎的 `categorical` 正是这么做：`r = next() * total`，逐段减去权重，第一次减到负数的那一段就是抽中的（权重除以总和就是概率）。数学上从「每次取一个独立的均匀随机数 $u_1, u_2, \dots$」出发，抽字是 $u_i$ 的函数，所以各次抽取互相独立、分布相同。实验里的 `rng` 是固定种子的伪随机数，下一状态由当前状态确定，只是用来模拟这个假设，它本身并不证明独立（只要分布相同不能推出独立：$U$ 与 $1-U$ 都均匀却互相决定）。片子第 2 章的指针落点就是这些 $u$（`drawPositions`），测试断言每个落点所在的段和 `drawStream` 抽到的字相同。

### 推导 E：条件反过来（第 11 条）

由第 9 条，$P(B\mid A) = P(A,B)/P(A)$，$P(A\mid B) = P(A,B)/P(B)$。两者相等当且仅当 $P(A) = P(B)$（$P(A,B) > 0$ 时）。这批诗：A =「前一个字是明」，B =「后一个字是月」。在 58496 处前后两字里，$P(A) = 195/58496$，$P(B) = 373/58496$，$P(A,B) = 56/58496$。$P(B\mid A) = 56/195 \approx 0.29$，$P(A\mid B) = 56/373 \approx 0.15$。

### 推导 F：两种独立的说法等价；这批诗里前后两字不独立（第 12、14 条）

$P(A) > 0$ 时，$P(A,B) = P(A)P(B) \iff P(A,B)/P(A) = P(B) \iff P(B\mid A) = P(B)$。
不独立的例子：$P(B) = 373/58496 \approx 0.0064$，$P(B\mid A) = 56/195 \approx 0.287$，不相等。若硬按独立相乘，$P(A)P(B) = (195/58496)(373/58496) \approx 2.13 \times 10^{-5}$，而实际 $P(A,B) = 56/58496 \approx 9.57 \times 10^{-4}$，约是它的 45 倍。

### 推导 G：数据越多，最高点只降不升（第 20 条）

设前 $n$ 处的似然是 $L_n(q) = \prod_{i\le n} f_i(q)$，每个因子 $f_i(q) \in [0, 1]$（是一个概率）。$L_{n+1}(q) = L_n(q) f_{n+1}(q) \le L_n(q)$ 对每个 $q$ 成立，所以 $\max_q L_{n+1} \le \max_q L_n$。实验数据：前 20 处最高 $0.3^6 0.7^{14} \approx 4.94 \times 10^{-6}$，前 100 处最高 $0.3^{30}0.7^{70} \approx 2.95 \times 10^{-27}$。

### 推导 H：似然不是参数的概率（第 21 条）

把 $q$ 当成「参数的值」，若似然是 $q$ 的概率密度，对 $q$ 积分应为 1。实际 $\int_0^1 q^k(1-q)^{n-k}\,dq = \frac{k!\,(n-k)!}{(n+1)!}$（Beta 积分）。前 20 处：$k = 6$，$\frac{6!\,14!}{21!} = \frac{720 \times 87178291200}{51090942171709440000} \approx 1.23 \times 10^{-6}$。这个值远不是 1；只有 $n = 0$ 时才等于 1。课文只说「一般不等于 1」，不引用这个数。

### 推导 I：连续的数恰好等于某个值的概率是 0（第 28 条）

由第 28 条，落在 $[a, b]$ 的概率是 $\int_a^b p(x)\,dx$。取 $a = b = x_0$，区间长度为 0，积分为 0。

### 推导 J：正态噪声和均方误差（第 30、31 条）

$y_i = wx_i + b + \varepsilon_i$，$\varepsilon_i$ 独立、都服从 $N(0, \sigma^2)$。似然 $L(w,b) = \prod_i \frac{1}{\sqrt{2\pi}\sigma}\exp\!\big(-\frac{(y_i - wx_i - b)^2}{2\sigma^2}\big) = (2\pi\sigma^2)^{-n/2}\exp\!\big(-\frac{1}{2\sigma^2}\sum_i (y_i - wx_i - b)^2\big)$。前面的因子与 (w, b) 无关，指数函数单调增，所以 $L$ 最大 ⇔ $\sum_i (y_i - wx_i - b)^2$ 最小 ⇔ 均方误差最小；$\sigma$ 只改变倍数，不改变位置。
若各点噪声的标准差不同（$\sigma_i$），指数变成 $-\sum_i (y_i - wx_i - b)^2/(2\sigma_i^2)$，是加权的平方和，最优的 (w, b) 一般和不加权的不同；若噪声相关，似然不能拆成各点相乘。所以这两种情况下，「似然最大」一般不等于「均方误差最小」。

### 推导 K：10 次里正好 5 次（第 33 条）

每次独立、是「月」的概率 0.5。指定哪 5 次是「月」的一种排法，概率 $0.5^5 \times 0.5^5 = 0.5^{10} = 1/1024$。从 10 次里选 5 次有 $\binom{10}{5} = 252$ 种，互斥，相加得 $252/1024 \approx 0.246$。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 回想题：两层的变化率相乘，3 × 2 = 6 | 32 |
| 3600 多首五言绝句、同一句里、195 处、56 处、56 ÷ 195 ≈ 0.29 | 35、N1 |
| 按这批诗来估，这就是「明」后面接「月」的概率 | 5 |
| 概率：0 到 1 之间的一个数；0 不可能，1 一定会发生 | 1 |
| 重复很多次，大约 29% 的次数是「月」 | 2、N1 |
| 也接过「年」「镜」「日」，一共 86 种字；其他 78 种 | N2 |
| 分布：每一种可能和它的概率；加起来正好是 1；每一处总要接一个字、只接一个 | 3、4 |
| 这门课的小模型接下一个字时也给一个分布，再按它抽一个 | 8 |
| 采样：按分布随机抽；越大越容易抽到，但不会每次都是它；第一下抽到「从」 | 6、N3 |
| 这一次抽 10 个「月」2 个；抽 2000 个占 0.28；一般来说抽得越多越接近 | 7、N3 |
| 不看前一个字 0.006；前一个字是「明」0.29；「春」→「风」0.21 | 14、N4、N1、N5 |
| 条件概率：已知一件事再看另一件；小模型给的分布是看了前文的条件概率 | 9、10 |
| 预测一：反过来是 0.15 | 11、N6 |
| 独立：知道一件事，另一件的概率不变；一起发生时相乘；方块 0.29 × 0.29 ≈ 0.08；第一次抽 / 第二次抽 | 12、13、15、N7 |
| 最简单的模型只有一个旋钮，不是「月」就是 1 减去它 | 17 |
| 前 20 处 6 处「月」；假定独立，二十个数相乘；这个乘积叫似然 | 16、N8 |
| 0.5 时约百万分之一（9.5 × 10⁻⁷），0.3 时约百万分之五（4.9 × 10⁻⁶），最高点 | N8 |
| 最大似然：选让似然最大的旋钮；最高点正好是统计比例 6 ÷ 20 | 16、18、N8 |
| 开头用统计比例当概率，正是最大似然的答案；用全部 195 处最高点就在 0.29 | 5、19、N10 |
| 训练模型猜下一个字，让训练文字出现的概率尽量大；细究里的 DLB 6.2.1.1、GPT 论文 | 22、23、24 |
| 预测二：100 处时最高点小得多（3.0 × 10⁻²⁷，多 21 个零）；似然只比同一批数据上的旋钮 | 20、N9 |
| 小测二：旋钮 1 时似然 0 | 16、N8 |
| 细究「几条规矩」：式子、乘法规则、独立、两种读法 | 1、2、3、9、12、13 |
| 细究「为什么最高点……」：求导、多种结果、SLP3、DLB、GPT | 18、19、5、22、23 |
| 细究「连续的数……」：概率密度、正态分布、均方误差的来历、限定条件 | 28、29、30、31 |
| 哪里会错：前 10 处只有 1 处、0.10 对 0.29 | 7、N10 |
| 哪里会错：没见过的就成了 0；86 种对 3501 种；平滑 | 25、N2 |
| 哪里会错：连乘存不下，6.7 × 10⁻⁸⁸¹²⁶ 算成 0；双精度 | 26、27、N12 |
| 哪里会错：似然不是旋钮的概率 | 21 |
| 哪里会错：独立是假设，同一句里前后两字不独立 | 14 |
| 小测一：平均 5 次，正好 5 次约 0.25；实验里抽 10 次只有 2 次 | 6、7、33、N3、N13 |
| 小测三：0.3 × 0.3 = 0.09；相加会超过 1 | 12、34 |

### 推导 L：两两独立不等于几件事可以全乘（第 12 条）

两次公平掷币，A = 第一次正面，B = 第二次正面，C = 两次相同。P(A) = P(B) = P(C) = 1/2；P(A,B) = P(A,C) = P(B,C) = 1/4，各自相乘也是 1/4，所以两两独立。三件同时发生只有两次都正面：P(A,B,C) = 1/4，而 P(A)P(B)P(C) = 1/8。
