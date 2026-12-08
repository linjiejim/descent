# 事实底稿：把意思变成坐标（`representations/embeddings`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文；`代码` 表示这个数由本课的代码当场算出或由训练脚本写出，测试断言同一个数（`src/widgets/representations/embeddings.test.tsx`、`src/films/representations/embeddings/film.test.ts`）。主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（WebFetch 只能拿到 PDF 的压缩流，所以把 PDF 下载到本机，用 `pdftotext` 转成文字后核对）。

来源简称：

- **M1**：Mikolov, Chen, Corrado, Dean, "Efficient Estimation of Word Representations in Vector Space", arXiv 1301.3781（v1：2013-01-16），<https://arxiv.org/pdf/1301.3781>。
- **M2**：Mikolov, Sutskever, Chen, Corrado, Dean, "Distributed Representations of Words and Phrases and their Compositionality", arXiv 1310.4546，<https://arxiv.org/pdf/1310.4546>。
- **数据**：`public/data/representations/char-vectors.json`（训练脚本 `scripts/data/representations/train_char_vectors.py` 写出）和 `src/widgets/representations/numbers.ts`（同一个脚本 `--derive` 从前者读回来写出）。种子 20261208，另外四个种子（1、2、3、4）的结果在 JSON 的 `otherSeeds` 里。重跑脚本得到逐字节相同的向量（2026-12-08 跑了两次，`q`、`scale` 字段相同）。
- **唐诗**：`public/data/corpus/tang-wujue.json`、`tang-wulv.json`（《全唐诗》五言绝句和五言律诗，见 `scripts/data/corpus/tang_wuyan.py`）。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 词向量（词的向量表示）：每个词对应一串数；可以用神经网络训练出来 | 定论 | M1 摘要：「We propose two novel model architectures for computing continuous vector representations of words from very large data sets.」 | 开 | 术语「字向量」；片子 `term`；课文 |
| 2 | skip-gram 的任务：给定当前这个词，预测它周围的词 | 定论 | M1 图 1 的说明：「the Skip-gram predicts surrounding words given the current word」；M2 §2：「The training objective of the Skip-gram model is to find word representations that are useful for predicting the surrounding words in a sentence or a document.」 | 开 | 片子 `task`；术语；课文 |
| 3 | skip-gram 的目标是让「平均对数概率」最大：对每个位置 t 和它前后各 c 个词里的每个 $w_{t+j}$，求和 $\log p(w_{t+j}\mid w_t)$ 再取平均；c 是训练上下文的大小，c 越大训练样本越多、准确率可以更高，代价是训练更久 | 定论 | M2 §2 式 (1) 和其后：「where c is the size of the training context … Larger c results in more training examples and thus can lead to a higher accuracy, at the expense of the training time.」 | 开 | 片子 `win`、`winTerm`；术语「上下文窗口」；细究 |
| 4 | 基本的 skip-gram 用 softmax 定义 $p(w_O\mid w_I)=\exp({v'_{w_O}}^\top v_{w_I})/\sum_{w=1}^{W}\exp({v'_w}^\top v_{w_I})$；每个词有两个向量：「输入」向量 $v_w$ 和「输出」向量 $v'_w$，W 是词表大小 | 定论 | M2 §2 式 (2)：「where $v_w$ and $v'_w$ are the "input" and "output" vector representations of w, and W is the number of words in the vocabulary」 | 开 | 片子 `score`；细究 |
| 5 | 完整 softmax 在词表很大时不实用（一步的计算量和 W 成正比，W 常有 $10^5$ 到 $10^7$），论文用分层 softmax 和负采样两种办法代替 | 定论 | M2 §2：「This formulation is impractical because the cost of computing ∇ log p(wO|wI) is proportional to W, which is often large (10^5–10^7 terms).」；摘要：「We also describe a simple alternative to the hierarchical softmax called negative sampling.」 | 开 | 细究 |
| 6 | 损失 = −ln（猜中的概率）；第 3 条的目标最大化对数概率，等价于最小化这个损失（交叉熵，引擎里 `crossEntropy` 的算法） | 定论 | 推导 A；引擎 `src/engine/ops.ts` 的 `cross-entropy` 区段 | 推导 | 片子 `loss`、`start`；细究 |
| 7 | 本课这一次训练开始时：输出向量全是 0、所以所有字的分数都是 0、概率都是 $1/V$，损失正好是 $\ln V$；V = 3048 时是 8.0222，页面显示 8.02 | 定论 | 推导 B；数据 `stats.firstLoss` = 8.0222（第一步的 batch 损失），测试断言 `Math.log(3048)` | 推导、代码 | 片子 `start`；细究 |
| 8 | 类比题：已知甲对乙像丙对丁，求丁。论文的做法：算向量 X = vector(乙) − vector(甲) + vector(丙)，在向量空间里找按余弦距离离 X 最近的词当答案，搜索时丢掉问题里的三个词 | 定论 | M1 §4.1：「we can simply compute vector X = vector("biggest") − vector("big") + vector("small"). Then, we search in the vector space for the word closest to X measured by cosine distance, and use it as the answer to the question (we discard the input question words during this search).」 | 开 | 片子 `paper`–`how2`；课文；术语「类比题」 |
| 9 | 论文里举的例子：vector("King") − vector("Man") + vector("Woman") 得到的向量，最近的是 Queen 的向量 | 定论（论文的报告，引用 [20]） | M1 §1.1：「vector("King") − vector("Man") + vector("Woman") results in a vector that is closest to the vector representation of the word Queen [20].」；M2 摘要后的引言里还有 vec("Madrid") − vec("Spain") + vec("France") 比任何别的词向量都更靠近 vec("Paris") | 开 | 片子 `example`（只说「论文里举的例子」，不说是哪一篇的实验） |
| 10 | 论文训练用的是 Google News 语料，约 60 亿个 token，测的是英文的语义–句法类比题集 | 定论 | M1 §4.2：「We have used a Google News corpus for training the word vectors. This corpus contains about 6B tokens.」 | 开 | 细究 |
| 11 | 论文表 2（CBOW 模型，词表限在最常见的 3 万词，只用词都在表里的题）：维度 50，训练词数 2400 万、4900 万、9800 万、1.96 亿、3.91 亿、7.83 亿时，准确率是 13.4、15.7、18.6、19.1、22.5、23.2（%）；论文说「再往后加维度或加数据，提升越来越小」，所以要同时加大维度和数据 | 定论 | M1 §4.2 表 2 和其后：「It can be seen that after some point, adding more dimensions or adding more training data provides diminishing improvements. So, we have to increase both vector dimensionality and the amount of the training data together.」 | 开 | 细究；小测二的提示 |
| 12 | 余弦相似度 = 点积除以两个长度；缩成长度 1 之后等于点积；把向量拉长不改变它 | 定论 | [math/vectors 底稿](../math/vectors.md) 的相关条目 | 推导 | 课文；片子 `cosUse`；回想题 |
| 13 | 《静夜思》在《全唐诗》里的第一句是「床前看月光」（不是课本的「明月光」） | 定论 | 数据文件 `tang-wujue.json`：`['李白', '静夜思', '床前看月光，疑是地上霜。举头望山月，低头思故乡。']` | 代码 | 片子 `line`、`win`、`pairs` |
| 14 | 窗口是 2 时，「床前看月光」里中间的字「看」配成四对：看和床、看和前、看和月、看和光（窗口不越过标点，所以一句诗五个字是一个句子） | 定论 | 脚本 `train()` 里的配对循环：窗口 `WINDOW = 2`，只在一句五个字之内 | 代码 | 片子 `win`、`pairs` |
| 15 | 语料的数：17590 首诗（五言绝句 3656 首、五言律诗 13934 首）、126096 句、630480 个字、5591 个不同的字；字表是出现至少 10 次的 3048 个字；172 万 3282 对；一轮 1683 步、十轮 16830 步（每步 1024 对） | 定论 | `numbers.ts` 的 `poems`、`lines`、`chars`、`distinct`、`vocab`、`pairs`、`steps`、`stepsPerEpoch`；测试断言 | 代码 | 课文；片子 `hand`、`all` |
| 16 | 训练设置：64 维；窗口 2；中心字向量初始化为 ±0.5/64 的均匀随机数（课程自己的 mulberry32，页面用同一个种子画出训练前的向量），输出向量初始为 0；Adam，学习率 0.003 线性降到 0；批大小 1024；十轮；两张表共 2 × 3048 × 64 = 390144 个数 | 定论 | 脚本顶部的常量和 `train()`；`numbers.ts` 的 `numbers` | 代码 | 细究；Source 说明 |
| 17 | 平均损失：第一步 8.0222；十轮每轮的平均是 6.8748、6.5734、6.4543、6.3997、6.3689、6.3483、6.3327、6.3202、6.3094、6.2999，逐轮下降；最后是 6.30，没有降到 0 | 定论 | `numbers.ts` 的 `epochLosses`；测试断言逐轮下降、最后一轮 > 0 | 代码 | 课文；片子 `end`、`notzero`、损失图 |
| 18 | 损失降不到 0 的原因：同一个中心字的身边会出现很多不同的字，一个概率分布不可能对每一次都把全部概率放在被抽到的那个字上；损失的下限是各中心字的身边字分布的熵（大于 0） | 定论 | 推导 C | 推导 | 片子 `notzero`（只说「猜不准是正常的」） |
| 19 | 两个字身边出现的字的分布一样、输出向量固定时，让损失最小的中心向量可以取成一样；真实的两个字只是身边的字相近，向量也相近。这是趋势的推导，不保证每一对成立 | 定论（推导）；「为什么向量加减有用」一类的更强说法不写 | 推导 D | 推导 | 片子 `why`；细究 |
| 20 | 训练后的近邻（余弦相似度，不含自己，前八个）：春 → 秋蓝梅萋莺薰东年（0.62、0.55、0.55、0.52、0.49、0.47、0.47、0.47）；山 → 岑峰岳林坡嶂冈原；酒 → 桮酝酿醉樽挈醪菊；东 → 西南北…（西 0.79）；三 → 六五二千…；训练前随机向量下，春最近的是 脂淮枪烬馥…（最高 0.44） | 定论 | `numbers.ts` 的 `neighbours`；测试用页面的同一套算法重算并断言（含训练前的随机数，页面用同一个种子重画） | 代码 | 课文；片子 `spring`、`lists`；实验一 |
| 21 | 春和秋的余弦相似度：训练前 −0.06，训练后 0.62；东和西 0.12 → 0.79 | 定论 | `numbers.ts` 的 `pairCos`；测试断言 | 代码 | 课文；片子 `spring` |
| 22 | 唐诗里「春」和「秋」身边（窗口 2、同一句、两个字都在字表里）最常出现的十个字里有六个相同：风、草、色、日、山、水；「风」都是第一名（281 次、293 次） | 定论 | `numbers.ts` 的 `contexts`；测试断言六个 | 代码 | 片子 `why` |
| 23 | 「西」是「东」身边最常出现的字，126 次；「东」也是「西」身边最常出现的字，126 次 | 定论 | `numbers.ts` 的 `contexts` | 代码 | 预测题 |
| 24 | 16 个字的相似度表：训练前所有格子的余弦相似度（不含对角线）绝对值小于 0.45，同组内的平均 0.002、不同组的平均 0.01；训练一轮后同组内平均 0.743、不同组 0.402；十轮后同组内 0.518、不同组 0.175。所以一轮就出现四个块，之后不同组之间的格子变暗（同组内的值也有所降低，但始终比不同组高 0.3 以上） | 定论 | `src/widgets/representations/filmdata.ts` 的 `blockMeans`；测试断言 | 代码 | 片子 `grid`、`grow` |
| 25 | 类比题共 304 道，分七组（数目、季节、方位、一天、反义的形容和动作、男女），每道由同一组里两对没有共用字的字对组成；这些题写在脚本的 `ANALOGIES` 里，**在第一次训练之前就写好了，没有按结果增删**（2026-12-08 交接时工作树里只有这个脚本，没有任何输出；之后没有改过 `ANALOGIES`） | 定论 | 脚本 `ANALOGIES`、`questions()`；`git diff` 里 `ANALOGIES` 无改动 | 代码 | 课文；片子 `ours` |
| 26 | 304 道题里，排除问题里的三个字，第一名正好是丁的有 20 道（7%）；五个种子是 17、20、19、22、20，范围 17 到 22 | 定论 | `numbers.ts` 的 `right`、`rightRange`；测试断言页面的算法重算出同样的 20 | 代码 | 课文；预测题；小测；小结 |
| 27 | 同样的题，只看离「丙」最近的字（不加不减，同样排除三个字），第一名正好是丁的有 27 道；五个种子是 27、18、40、42、30，范围 18 到 42；加减和「只看丙」都对的有 10 道 | 定论 | `numbers.ts` 的 `nearestOfThird`、`nearestRange`、`bothRight` | 代码 | 课文；细究；实验二 |
| 28 | 不排除问题里的三个字时，第一名是丁的有 0 道：是丙的 222 道、乙的 80 道、别的字 2 道 | 定论 | `numbers.ts` 的 `keepingInputs`、数据 `report.rightKeepingInputs` | 代码 | 课文 |
| 29 | 分组：方位 30 道对 8 道；数目 56 对 4；一天 20 对 2；反义动作 42 对 5；反义形容 132 对 1；季节 4 对 0；男女 20 对 0 | 定论 | 数据 `report.byGroup`；页面总表显示同一份 | 代码 | 课文；实验二的总表 |
| 30 | 乙 − 甲 和 丁 − 丙 两个差的余弦相似度，304 道题的平均是 0.0293；随机抽四个不同的字（4000 次）的平均是 0.0022、标准差 0.1395 | 定论 | 数据 `report.offsetCosMean`、`randomOffsets` | 代码 | 细究 |
| 31 | 「东西南北」这道题，排除三个字后，第一名是「乡」（0.54），「北」排第 31；「来去出入」第一名是「入」；「朝暮早晚」第一名是「晚」 | 定论 | `numbers.ts` 的 `questionAnswers`；测试断言排名 | 代码 | 课文；实验二 |
| 32 | 每个向量缩成长度 1、每个数存成 8 位整数（带每行一个比例），存下来的余弦相似度和没缩之前最多差 0.006 | 定论 | 数据 `quantisation.maxCosError` = 0.006 | 代码 | 细究 |
| 33 | 一个字只有一个向量，一字多义的各种用法共用这一串数 | 定论（模型的构造） | 脚本：每个字一行 | 推导 | 课文「哪里会错」 |

## 推导

**A（第 6 条）。** 给中心字 $c$，softmax 给身边字 $w$ 的概率是 $p(w\mid c)$。目标「平均对数概率」最大，也就是 $-\frac1P\sum\ln p$ 最小：这就是每一对的交叉熵损失 $-\ln p(w\mid c)$ 取平均。引擎的 `crossEntropy` 对 logits 做 softmax 取负对数，同一个式子。

**B（第 7 条）。** 输出向量 $v'$ 初始全 0，所以每个字的分数 $v'_u\cdot v_c=0$，softmax 给每个字 $e^0/(V\cdot e^0)=1/V$，损失 $-\ln(1/V)=\ln V$。$\ln 3048=8.0222$（计算器核：$\ln 3000=8.00637$，$\ln(3048/3000)=0.015873$，合 8.02224）。第一步的 batch 损失在数据里是 8.0222，对得上。

**C（第 18 条）。** 对固定的中心字 $c$，它的身边字有真实分布 $q(\cdot\mid c)$。平均损失 $=-\sum_w q(w\mid c)\ln p(w\mid c)=H(q)+\mathrm{KL}(q\|p)\ge H(q)$。只要 $q$ 不是只落在一个字上（唐诗里一个字身边有很多种字，见第 22、23 条），$H(q)>0$，平均损失就不可能是 0。

**D（第 19 条）。** $p(\cdot\mid c)=\mathrm{softmax}(V'v_c)$，$V'$ 是输出表。若字 $c_1$、$c_2$ 的真实身边字分布相同（$q_1=q_2$），最小化平均损失要求 $\mathrm{softmax}(V'v)$ 靠近同一个 $q$，所以 $v_{c_1}$ 和 $v_{c_2}$ 的最优解的集合相同，可以取成同一个向量。若 $q_1\ne q_2$ 但很接近，$\mathrm{softmax}(V'v)$ 对 $v$ 连续，最优解也就相近。这是趋势，不是定理：$V'$ 也在变，有限训练不到最优，$V'$ 的列线性相关时最优解不唯一。

## 说明：为什么这里不写「向量加减为什么有意义」

OUTLINE 里这一课的问题是「向量加减为什么有意义」。这份字向量上实测的结果是：304 道事先写好的题只对了 20 道，比「只看丙」还少。底稿没有任何一条来源能解释「为什么在这份数据上不成立」，也没有对更大语料的实测。所以课文的立场是：论文报告过它在大语料上成立（第 8–11 条），这份字向量上要靠测，我们测出来是这样；原因写成「还没有定论」，只列出已知的差别（第 10、11 条和第 15 条的规模），不下结论。
