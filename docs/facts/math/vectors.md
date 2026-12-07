# 事实底稿：向量与点积（`math/vectors`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-07 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **Strang**：Gilbert Strang, *Calculus*, 第 11 章（MIT OpenCourseWare 的公开全文 PDF，<https://ocw.mit.edu/ans7870/textbooks/Strang/Edited/Calculus/11.1-11.3.pdf>）。11.1 节「Vectors and Dot Products」，11.2 节「Planes and Projections」。PDF 是扫描件，引文按 OCR 文字核过。
- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 2 章「Linear Algebra」的网页版，<https://www.deeplearningbook.org/contents/linear_algebra.html>。
- **CS276**：Stanford CS276「Information Retrieval and Web Search」第 6 讲讲义（Pandu Nayak、Prabhakar Raghavan），对应 Manning、Raghavan、Schütze《Introduction to Information Retrieval》6.3 节，<https://web.stanford.edu/class/cs276/19handouts/lecture6-tfidf-6per.pdf>。教材本身（nlp.stanford.edu）这次连不上，用的是作者之一的讲义，属二手，只用来支撑「余弦相似度」这个名字和「长度归一化」的说法，两者也都有推导兜底。
- **CS231n**：Stanford CS231n 课程笔记「Neural Networks Part 1: Setting up the Architecture」，<https://cs231n.github.io/neural-networks-1/>。
- **Vaswani**：Vaswani 等, "Attention Is All You Need", arXiv 1706.03762，读的是 v7 的 HTML 全文 <https://arxiv.org/html/1706.03762v7>。
- **Mikolov**：Mikolov, Chen, Corrado, Dean, "Efficient Estimation of Word Representations in Vector Space", arXiv 1301.3781（v1：2013-01-16），读的是 PDF 全文 <https://arxiv.org/pdf/1301.3781>。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 向量是一串有顺序的数；数的个数叫维度，n 个数的向量记作 $\mathbb{R}^n$ 里的一个元素 | 定论 | DLB 2.1 节：「A vector is an array of numbers. The numbers are arranged in order.」「If each element is in R, and the vector has n elements, then the vector lies in the set … denoted as R^n.」 | 开 | 课文、旁白 `term`、`dim` |
| 2 | 两个数（三个数）的向量可以画成平面（空间）里从原点出发的箭头，各个数就是箭头尖的坐标 | 定论 | Strang 11.1：「The components of the vector are also the coordinates of a point. (The vector goes from the origin to the point.)」；DLB 2.1：「each element giving the coordinate along a different axis」 | 开 | 课文、旁白 `arrow`、`dim` |
| 3 | 向量的长度是各个数平方、相加、再开根号；两个数时就是直角三角形的斜边（勾股定理）。$(3, 1)$ 的长度是 $\sqrt{10}$ | 定论 | Strang 11.1：「The length of (3,1) is √10 … This comes directly from a right triangle.」三个数时「V has a third component to be squared and added」 | 开 | 课文、旁白 `len` |
| 4 | 点积的算法：两个向量同一个位置上的数相乘，再把乘积全部加起来，$a\cdot b = \sum_i a_i b_i$；结果是一个数 | 定论 | Strang 11.1 Definition 2：「The dot product v·w multiplies component by component and adds」；同节：「an extremely important operation that begins with two vectors and produces a number」 | 开 | 课文、旁白 `how`、`five`、`many` |
| 5 | 向量和自己的点积是长度的平方，所以长度 $=\sqrt{a\cdot a}$ | 定论 | Strang 11.1 Remark 1：「The dot product of V with itself is the length squared」 | 开 | 课文、旁白 `self` |
| 6 | 点积也等于两个长度相乘再乘夹角的余弦：$a\cdot b = \lVert a\rVert\,\lVert b\rVert\cos\theta$；和第 4 条的算法相等，理由是余弦定理 | 定论 | Strang 11.1 Definition 1：「The dot product multiplies the lengths |v| times |w| times a cosine」；Remark 4：「The two forms of the dot product are equal. This comes from computing |V − W|² by coordinates and also by the "law of cosines"」。推导 A | 开、推导 | `<Deeper>`「两种算法为什么相等」 |
| 7 | 两个向量垂直时点积是 0；夹角小于 90° 时为正，大于 90° 时为负 | 定论 | Strang 11.1：「If the vectors are perpendicular then θ = 90° and cos θ = 0 and V·W = 0」；Remark 5 的例子表（「i·(i+j) = 1 is positive」「i·(−i+j) = −1 is negative」）。由第 6 条和余弦的正负得 | 开、推导 | 课文、旁白 `rotate`、`zero`、`neg`、小测 1 |
| 8 | 乙在甲方向上的投影：课文里「投影」指带正负号的那个数 $\lVert b\rVert\cos\theta = a\cdot b/\lVert a\rVert$（Strang 叫它 length of P along A），夹角大于 90° 时为负，表示落在甲的反方向；所以点积 = 甲的长度 × 投影。不要把它叫「长度」：向量的长度不为负 | 定论 | Strang 11.2「Projection of a vector」：「The length is |P| = |B| cos θ」「|B| cos θ is negative for angles greater than 90°, and the projection points along −A」，式 (4)：「the length of P along A is |B| cos θ = A·B/|A|」（带符号的是 length of P along A；|P| 本身取绝对值） | 开 | 课文、旁白 `shadow`、`equals`、实验一 |
| 9 | 一个向量乘以一个数 c，点积也乘以 c：拉长到两倍，点积翻倍；投影也翻倍 | 定论 | Strang 11.1 Remark 3：「When V is doubled (c = 2) the dot product is doubled.」11.2：「if B is doubled, the projection is doubled」 | 开 | 旁白 `stretch`、小测 3 |
| 10 | 点积除以两个长度，得数是夹角的余弦：$\cos\theta = a\cdot b/(\lVert a\rVert\,\lVert b\rVert)$；这个数叫余弦相似度 | 定论 | Strang 11.1 Remark 5：「The dot product is the best way to compute the cosine of θ: cos θ = V·W/(|V||W|)」；名字：CS276：「cos(q,d) is the cosine similarity of q and d … or, equivalently, the cosine of the angle between q and d.」 | 开 | 课文、旁白 `cos`、`name` |
| 11 | 余弦相似度总在 −1 到 1 之间：方向相同是 1，垂直是 0，正好相反是 −1。等价于柯西–施瓦茨不等式 $\lvert a\cdot b\rvert \le \lVert a\rVert\,\lVert b\rVert$ | 定论 | Strang 11.1 Remark 5 的表：「i and 3i have the same direction cos θ = 1」「i and −3i have opposite directions cos θ = −1」；Remark 6：「The Cauchy-Schwarz inequality |V·W| ≤ |V||W| comes from |cos θ| ≤ 1」。推导 B | 开、推导 | 课文、旁白 `range` |
| 12 | 把一个向量乘以任何正数，它和别的向量的余弦相似度不变；乘负数，余弦相似度变号 | 定论 | 推导 C。CS276 讲义的同一个意思：一篇文档和「把它自己接在后面」的文档，长度归一化后向量相同（「they have identical vectors after length-normalization」） | 推导 | 旁白 `keep`、小测 3、实验二 |
| 13 | 有一个向量长度是 0 时（零向量：每个数都是 0），没有方向，夹角和余弦相似度都没有定义（分母是 0）；点积是 0 | 定论 | 推导：长度 $\sqrt{\sum a_i^2}=0$ 当且仅当每个数都是 0；第 10 条的分母为 0；第 4 条每个乘积为 0 | 推导 | 实验一的提示、小测 1 |
| 14 | 点积的两种算法和余弦相似度的式子对任何维数都一样用；几百维时画不出箭头，夹角就由第 10 条的式子来定 | 定论 | Strang 11.1 Remark 4：「The cosine law is coordinate-free. It applies to all triangles (even in n dimensions).」第 4 条的算法逐个位置做，不依赖维数。推导 B（柯西–施瓦茨在 n 维成立，所以这个「余弦」总在 −1 到 1 之间，夹角有定义） | 开、推导 | 旁白 `same`、`many`，`<Deeper>` |
| 15 | 点积大，可能是方向近，也可能只是向量长；按点积排名，更长的候选会被排到前面，即使它的方向差得更多 | 定论 | 推导 D（由第 6、9 条） | 推导 | 旁白 `so`、`<Guess>`、实验二、小测 2、「哪里会错」 |
| 16 | 某一个位置上的数普遍比别的位置大得多（量的单位不一样）时：点积主要由这一位决定；各个向量几乎都贴着这一位的坐标轴，余弦相似度只剩下这一位正负号的信息，这一位都为正时（如价格），任意两个向量的余弦相似度都接近 1，别的位差多少几乎看不出来 | 定论 | 推导 E | 推导 | 「哪里会错」 |
| 17 | 一个神经元先把输入和自己的权重做点积，再加上一个数（偏置），再过一个非线性函数 | 定论 | CS231n「Modeling one neuron」一节：「each neuron performs a dot product with the input and its weights, adds the bias and applies the non-linearity」 | 开 | 旁白 `uses`、`<Deeper>`（只点名，详讲在 `neurons/neuron`） |
| 18 | 缩放点积注意力里，查询和每个键先做点积；这些得数再除以 √dk、过 softmax，才得到权重。课程把点积的得数叫「打分」（`attention/qkv` 的叫法），所以说「注意力给每个位置打分，用的是点积」 | 定论 | Vaswani 3.2.1 节：「We compute the dot products of the query with all keys, divide each by √dk, and apply a softmax function to obtain the weights on the values.」叫法：`src/films/attention/qkv/film.json`「比法是点积……得数就是这个位置的打分」「打分先除以一个固定的数，再经过 softmax，变成一组权重」 | 开 | 旁白 `uses`、第 5 章卡片、`<Deeper>`（只点名，详讲在 `attention/qkv`） |
| 19 | Mikolov 等 2013 年的词向量论文回答类比题时，用几个词的向量算出一个 X，再在向量空间里找按余弦距离离 X 最近的词，当作答案 | 定论 | Mikolov 第 4 节开头：「we can simply compute vector X = vector(”biggest”) − vector(”big”) + vector(”small”). Then, we search in the vector space for the word closest to X measured by cosine distance, and use it as the answer to the question」（修订时 2026-12-08 重开 PDF 核对） | 开 | 旁白 `paper`、第 5 章卡片、`<Deeper>` |
| 20 | 两个向量都先缩成长度 1（各自除以自己的长度），它们的点积就等于余弦相似度 | 定论 | 推导 C 的特例：$\cos(a,b) = (a/\lVert a\rVert)\cdot(b/\lVert b\rVert)$。CS276 讲义：「For length-normalized vectors, cosine similarity is simply the dot product」 | 推导 | `<Deeper>`「后面在哪里用到」、实验二余弦模式的图 |
| 21 | 本课程的小模型生成文字时，每一步算出下一个字的概率、抽一个接上，再把连同新字在内的前文送回去接下一个；它不从存好的句子里查。（回想题的依据：`start/play` 用的是课程引擎，OUTLINE 给它的问题是「一个只会接下一个字的模型是什么样」，数值「现算」） | 定论 | 课程引擎 `src/engine/gpt.ts` 的 `generate-step` 一段：`nextTokenProbs(tokens, opts)`「run the model on the context so far」→ `random.categorical(probs)`「draw one token」→ `tokens.push(next)`「and feed it back in」；分词是 `CharTokenizer`，一个汉字一个 token（AUTHORING「引擎」一节） | 开 | `<Recall>` 的选项和解释（`start/play` 合并后对一遍叫法） |
| 22 | 偏 60° 的向量，在另一个方向上的投影正好是自己长度的一半（cos 60° = 1/2） | 定论 | 推导 F | 推导 | `<Guess>` 的题干和解释 |

写法提醒：

- 课程自己的安排不算事实性断言，以 OUTLINE 为准：开头回想题考的「先玩五分钟」里模型只接下一个字（OUTLINE 序章 `play`「一个只会接下一个字的模型是什么样」）；「后面的课会反复用到」「怎么写成数字后面再讲」指 `neurons/neuron`、`representations/embeddings`、`tokens/embedding-table`、`attention/qkv`、`retrieval/vector-search` 这几节。

- 第 17、18 条只当「后面在哪里用到」点名，不讲神经元和注意力怎么算。`attention/qkv` 的片子把「点积的得数」叫「打分」，除以 $\sqrt{d_k}$、过 softmax 以后叫「权重」，这里沿用：说「注意力给每个位置打分，用的是点积」，不说「打分的第一步是点积」（那样就把除法和 softmax 也算进了打分），也不说「注意力就是点积」。
- 第 19 条：论文原话是 cosine distance（余弦距离），是用余弦来量远近。课文说「按余弦来找最近的词」，不要说成「论文发明了余弦相似度」，也不要写成「所有词向量都用余弦比」。
- 第 15 条是这节课要读者亲手撞见的误解，`<Guess>` 押的就是它：2 号偏 60°，要拉到多长点积才追上方向一致、长 1 的 1 号（答案 2，推导 D、F）。抱着「方向一样的点积最大」的人会猜「多长都追不上」。片子只讲规律（拉长两倍点积翻倍），不讲偏 60°、投影一半、长 2 这些数；第 6 章画出四个候选，但不显示任何数。
- 第 12 条：「长度被除掉了」只对正数倍成立；课文和片子里的拉长都是正数倍。
- 「投影」和「影子」：课文和片子只用「投影」一个词，「影子」只在第一次出现时作比喻，不当术语。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/vectors.ts` 当场算；测试在 `src/widgets/math/vectors.test.tsx`（实验和课文）和 `src/films/math/vectors/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 甲 = (3, 1)，乙 = (1, 2)：$3\times1+1\times2 = 5$ | `dot(JIA, YI_START)` | 两个测试文件都断言 5 |
| N2 | 甲的长度 $\sqrt{10}\approx 3.16$，乙的长度 $\sqrt5\approx 2.24$ | `length` | 断言 `f2` 后是 3.16、2.24 |
| N3 | 甲和乙的夹角 45°，余弦相似度 $5/\sqrt{50}\approx 0.71$ | `angleBetween`、`cosine` | 断言 45°、0.71 |
| N4 | 乙在甲方向上的投影 $5/\sqrt{10}\approx 1.58$；甲的长度 × 投影 = 5（几何算法和逐位相乘的算法在整个 −4…4、步长 0.5 的网格上都相等，误差小于 1e−9） | `projection`、`geometricDot` | 网格上逐点断言 |
| N5 | 甲和自己的点积 $3\times3+1\times1=10$，开根号就是甲的长度 | `dot(JIA, JIA)` | 断言 10 |
| N6 | 乙转到和甲垂直（长度不变）点积是 0；再转 45°，到 $(-2, 1)$，点积是 $-5$ | `YI_SQUARE`、`YI_PAST` | 断言 |
| N7 | 乙拉长到两倍 $(2, 4)$，点积 10，余弦相似度仍约 0.71 | `YI_DOUBLE` | 断言 |
| N8 | 实验二：目标长 2；1 号方向和目标相同、长 1，点积 2、余弦 1；2 号偏 60°、长 3，投影 1.5，点积 3、余弦 0.5；3 号偏 −40°、长 1.6，点积约 2.45、余弦约 0.77；4 号偏 120°、长 2，点积 −2、余弦 −0.5 | `ranking(CANDIDATES, …)` | 断言两种排名：点积 2、3、1、4 号；余弦 1、3、2、4 号 |
| N9 | 2 号偏 60° 时，长度 2 和 1 号的点积相等（并列），超过 2 就赢过 1 号，超过约 2.45 就排第一 | `ranking(withTwo(…))` | 断言 |
| N10 | 片子里「几百维」那一排：300 维的两个向量，每个数是种子 20261207 的 `rng` 抽的 −3 到 3 的整数，点积是它们逐位相乘的和 | `film.test.ts` 用同一个函数重算 | 断言 |
| N11 | 小测 1 的提示：乙拖到 $(-3, -1)$，和甲正好相反（180°），点积 $-10$ | `YI_OPPOSITE` | 断言在实验网格上、180°、−10 |
| N12 | `<Guess>`：2 号偏 60° 时投影是长度的 0.5 倍，长 2 时和 1 号的点积相等（都是 2） | `TWO_PROJ_SHARE`、`TWO_TIE_LEN` | 断言 0.5、2，长 2 时两个点积相等 |

## 推导

### 推导 A：两种算法相等（第 6 条）

把 $a$、$b$、$a-b$ 看成一个三角形的三条边。按坐标：
$\lVert a-b\rVert^2 = \sum_i (a_i-b_i)^2 = \sum_i a_i^2 + \sum_i b_i^2 - 2\sum_i a_i b_i = \lVert a\rVert^2 + \lVert b\rVert^2 - 2\,(a\cdot b)$。
按余弦定理：$\lVert a-b\rVert^2 = \lVert a\rVert^2 + \lVert b\rVert^2 - 2\lVert a\rVert\lVert b\rVert\cos\theta$。
两式相减得 $a\cdot b = \lVert a\rVert\lVert b\rVert\cos\theta$。再由第 8 条，$\lVert b\rVert\cos\theta$ 是乙在甲方向上的投影（带正负号的那个数），所以 $a\cdot b = \lVert a\rVert\times$投影。

### 推导 B：余弦相似度在 −1 和 1 之间（第 11、14 条）

柯西–施瓦茨：对任意实数 $t$，$0 \le \lVert a + t b\rVert^2 = \lVert a\rVert^2 + 2t\,(a\cdot b) + t^2\lVert b\rVert^2$。$b\ne 0$ 时这是 $t$ 的二次式，恒不小于 0，所以判别式 $4(a\cdot b)^2 - 4\lVert a\rVert^2\lVert b\rVert^2 \le 0$，即 $\lvert a\cdot b\rvert \le \lVert a\rVert\lVert b\rVert$。两边除以 $\lVert a\rVert\lVert b\rVert$（都不为 0）得 $-1\le\cos\le1$。只用到点积的逐位定义，对任何维数成立。等号成立当且仅当 $a + tb = 0$ 对某个 $t$ 成立，即两个向量在同一条直线上：同向时是 1，反向时是 −1。垂直（点积为 0）时是 0。

### 推导 C：拉长不改变余弦（第 9、12 条）

$(ca)\cdot b = \sum_i c\,a_i b_i = c\,(a\cdot b)$，$\lVert ca\rVert = \sqrt{c^2\,a\cdot a} = \lvert c\rvert\,\lVert a\rVert$。所以 $\cos(ca, b) = c\,(a\cdot b)/(\lvert c\rvert\lVert a\rVert\lVert b\rVert)$：$c \gt 0$ 时等于 $\cos(a,b)$，$c \lt 0$ 时变号。

### 推导 D：长的候选在点积上占便宜（第 15 条）

目标 $q$ 固定。候选 $x$ 和 $q$ 的点积是 $\lVert q\rVert\,\lVert x\rVert\cos\theta_x$，同一个 $q$ 下排名只看 $\lVert x\rVert\cos\theta_x$（$x$ 在 $q$ 方向上的投影）。方向一致、长 1 的候选是 $1\times1 = 1$；偏 60°、长 3 的候选是 $3\times\tfrac12 = 1.5$，点积更大。只要 $\cos\theta_x \gt 0$，把 $x$ 拉得足够长，它的点积就能超过任何别的候选；余弦相似度只看 $\cos\theta_x$，拉长不改变排名（推导 C）。实验二的 2 号偏 60° 时，长度超过 2 点积就超过 1 号（$\lVert x\rVert\cdot\tfrac12 \gt 1$），长度 2 时正好相等。

### 推导 E：大的那一位说了算（第 16 条）

$a\cdot b = \sum_i a_i b_i$。如果第 1 位的数的大小是其余各位的 $k$ 倍，这一项的大小大约是其余每一项的 $k^2$ 倍，点积主要由它决定。

余弦要分开说。设每个向量的第 1 位是 $p$，其余各位合起来的长度是 $r$，$r/\lvert p\rvert = \varepsilon$ 很小。这个向量和第 1 位坐标轴的夹角是 $\arctan\varepsilon\approx\varepsilon$（弧度）：所有向量都贴着这条轴，或者贴着它的反方向。两个都贴着正方向的向量，夹角不超过两者各自偏角之和，余弦 $\ge\cos(\varepsilon_1+\varepsilon_2)\approx 1-(\varepsilon_1+\varepsilon_2)^2/2$，接近 1；一正一负时接近 −1。所以余弦只剩下第 1 位正负号的信息，别的位差多少几乎看不出来。

价格（几百到几千，都为正）和 1 到 5 的评分：$\varepsilon \le 5/100 = 0.05$，任意两件商品的余弦相似度都 $\ge\cos 0.1\approx 0.995$。实例（修订时用 Python 算）：$(1000, 5)$ 和 $(3000, 1)$ 是 0.99999，价格差三倍；$(3000, 5)$ 和 $(3000, 1)$ 是 0.999999，评分差五倍。两组都接近 1，余弦既分不出价格差，也分不出评分差。这是算式本身的性质，不依赖具体数据。

### 推导 F：偏 60° 时投影是长度的一半（第 22 条）

投影 $=\lVert x\rVert\cos\theta$（第 8 条）。$\cos 60^\circ = 1/2$：等边三角形三个角都是 60°，从一个顶点向对边作垂线，垂足平分对边，于是在这个直角三角形里，60° 角的邻边是斜边的一半。所以偏 60° 的 2 号投影是自己长度的一半。目标相同，比点积就是比投影（推导 D）：1 号同向，投影是自己的长度 1；2 号要追上，投影要到 1，长度要到 $1\div\tfrac12 = 2$。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 向量是一串有顺序的数；数的个数叫维度 | 1 |
| 两个数的向量画成从原点出发的箭头：往右 3 格、往上 1 格 | 2 |
| 长度：平方、相加、开根号；$(3,1)$ 是 $\sqrt{10}\approx3.16$ | 3、N2 |
| 点积：同一个位置相乘、全部加起来；$3\times1+1\times2=5$ | 4、N1 |
| 和自己的点积开根号就是长度 | 5、N5 |
| 几维都一样算 | 4、14 |
| 点积 = 甲的长度 × 乙在甲方向上的投影；小于 90° 为正，垂直为 0，大于 90° 为负 | 6、7、8、N4、N6 |
| 拉长到两倍，投影和点积都翻倍；点积大可能只是更长 | 9、15、N7 |
| 余弦相似度 = 点积 ÷ 两个长度 = 夹角的余弦，在 −1 到 1 之间 | 10、11、N3 |
| 拉长不改变余弦相似度 | 12、N7 |
| 神经元先做点积；注意力的打分用的是点积 | 17、18 |
| 一篇词向量论文回答类比题时，按余弦找离算出的向量最近的词 | 19 |
| 回想题：那个模型每一步看着前文接下一个字，不是查存好的句子 | 21 |
| 偏 60° 投影是长度的一半；2 号长 2 时追上 1 号 | 22、15、N12 |
| 某一位的数大得多，它说了算 | 16 |
| 都缩成长度 1 再做点积，就是余弦相似度 | 20 |
