# 事实底稿：先玩五分钟（`start/play`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。这一课不放片子（`NO_FILM`），也没有回想题，所以断言只来自课文（含 `<Predict>`、`<Quiz>`、`<Deeper>`）、两个实验里给读者看的字和术语条目。

来源简称：

- **SLP3**：Jurafsky、Martin，*Speech and Language Processing*（第 3 版草稿，2026-08-19 版）第 3 章「N-gram Language Models」，<https://web.stanford.edu/~jurafsky/slp3/3.pdf>（PDF，用 pdftotext 取的文字）。
- **HF 生成**：Hugging Face Transformers 文档「Text generation」，<https://huggingface.co/docs/transformers/llm_tutorial>（读的是 v5.25.0 的页面）。
- **HF 分词**：Hugging Face Transformers 文档「Tokenization algorithms」，<https://huggingface.co/docs/transformers/tokenizer_summary>。
- **GPT-2**：Radford 等，"Language Models are Unsupervised Multitask Learners"（OpenAI，2019），<https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf>（PDF，用 pdftotext 取的文字）。
- **国语辞典**：中华民国教育部《重編國語辭典修訂本》「絕句」条，<https://dict.revised.moe.edu.tw/dictView.jsp?ID=97388&la=0&powerMode=0>。
- **语料**：`public/data/corpus/tang-wujue.json` 和生成它的 `scripts/data/corpus/tang_wuyan.py`、`scripts/data/corpus/fetch.sh`（仓库里的文件，2026-12-07 Jim 批准下载）。
- **引擎**：本课程的 `src/engine/`（`gpt.ts`、`train.ts`、`tokenizer.ts`、`data.ts`、`serialize.ts`）。
- **本课代码**：`scripts/data/start/train-play.ts`（训练）、`src/widgets/start/play-model.ts`（页面上的接字和查诗集）、`src/widgets/start/play-stats.ts`（课文引用的数）。

## 断言

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 语言模型用概率描述文本。逐步续写的模型给下一个单位分配概率，也可以给整段文本算概率。另有结合左右文预测被遮住位置的模型 | 定论 | SLP3 第 3 章开头同时说明下一个词和整句的概率。BERT 原论文 §3.1 说明预测被遮住的 token，输出位置经 softmax 在词表上分配概率。[BERT 原论文](https://aclanthology.org/N19-1423.pdf#page=4) | 开 | 课文「给它开个头」、术语「语言模型」、小结 |
| 2 | 大语言模型生成文字：给一段开头，每一步生成下一个 token，连同自己已经生成的部分接着生成，直到规定的长度或生成出表示结束的 token | 定论 | HF 生成第一段：「A LLM is trained to generate the next word (token) given some initial text (prompt) along with its own generated outputs up to a predefined length or when it reaches an end-of-sequence (EOS) token.」 | 开 | 「往后学什么」、术语「语言模型」 |
| 3 | token 不一定是一个字：常见的分词把文字切成介于词和字符之间的单位；GPT-2 用的是以字节为基础的 BPE，词表 50,257 个 | 定论 | HF 分词开头：「They split text into units between words and characters」；「Byte-level BPE」一节：「GPT-2 uses byte-level BPE with a vocabulary size of 50,257 (256 byte tokens + 50,000 merges + special end-of-text token).」 | 开 | 「往后学什么」（只点名，详讲在 `tokens/tokenization`） |
| 4 | 「挑最高的」每一步选概率最高的那个（贪心）；「按概率抽」每一步按概率抽一个（多项式采样），输出更多样 | 定论 | HF 生成「Decoding strategy」：「greedy search, which selects the next most likely token」；「enable a multinomial sampling strategy to generate more diverse outputs」。本课代码 `play-model.ts` 的 `pick`：`greedy` 取最大的下标，`sample` 用引擎的 `categorical` 按概率抽 | 开 | 两个实验的「挑字的办法」、课文、小测 1、3 |
| 5 | GPT-2 最小的一版：12 层，宽（d_model）768 | 定论 | GPT-2 表 2「Architecture hyperparameters for the 4 model sizes」：第一行 117M、Layers 12、d_model 768 | 开 | `<Deeper>`「结构」 |
| 6 | 本课的模型是只有解码器的 Transformer，搭法同 GPT-2（层归一化放在每一块的入口，最后再加一个层归一化） | 定论 | 引擎 `gpt.ts` 文件头：「A small GPT: decoder-only, pre-norm Transformer (the GPT-2 / nanoGPT layout)」；GPT-2 2.3 节：「Layer normalization … was moved to the input of each sub-block … and an additional layer normalization was added after the final self-attention block.」 | 开 | `<Deeper>`「结构」（课文只说「Transformer」，不展开） |
| 7 | 绝句：每首四句；每句五个字的叫五言绝句（辞典的定义还要求合平仄格律） | 定论 | 国语辞典「絕句」：「一種近體詩。每首四句而合平仄格律的詩。分每句五個字的五言絕句，及每句七個字的七言絕句兩種。」 | 开 | `<Deeper>`「数据」：所以课文只说「每首四句、每句五个字」，并说明数据文件叫五言绝句但没查平仄 |
| 8 | 语料：chinese-poetry 仓库的《全唐诗》（`poet.tang.*.json`，固定在一个 commit），繁体用 OpenCC 转简体；只按文字挑，筛选顺序照 `tang_wuyan.py`：先把 `paragraphs` 每条去掉首尾空白、丢掉空条；剩下正好两条才继续；两条拼起来转简体；再按句末符号（。？！）重新切成两联，切出的联数要等于条数；每联都得是「五个汉字，五个汉字＋句末符号」（全是汉字，句末符号允许「。？！」，入库的 3656 首恰好都用句号），才算五言绝句，不查格律。所以原来的两条不一定各是一联（例：「春风吹白鹭，月月月中花。不知」加「春风夜，不见春风雨。」拼接后能切成合格的两联），筛的是拼接后的正文；正文重复的只留第一次出现的；共 3656 首 | 定论 | `tang_wuyan.py` 文件头：「What counts as a poem of the form, decided by its text alone (no metre check) … exactly 2 (绝句) … A poem whose text appears twice (the collection has duplicates) is kept once, the first time. Traditional → simplified by OpenCC's t2s」；`tang-wujue.json` 的 `count` 是 3656、`commit` 是 b8594f81… | 开 | 开头、`<Predict>`、`<Deeper>`「数据」、实验的数值来源 |
| 9 | 同一首诗在语料里只留第一次出现的那条，所以页面显示的出处（作者、题目）是先出现的那条的，可能和课本不一样 | 定论 | 第 8 条的去重规则；例：语料里「白日依山尽，黄河入海流。……」记在「朱斌《登楼》」下（`tang-wujue.json` 里搜得到） | 开 | `<Deeper>`「数据」、实验的数值来源说明 |
| 10 | 这个模型的字表：语料里出现过的每个字符（汉字和「，」「。」）加上换行，一个字符一个 token | 定论 | 引擎 `tokenizer.ts`：「Character-level tokenizer: every distinct character in the training text is one token」；训练文本是每首诗加一个换行（`train-play.ts` 的 `trainingText`）。测试 `play.test.tsx`「its vocabulary is every character of the corpus and the newline」 | 开 | 课文「给它开个头」、`<Deeper>`「字表」 |
| 11 | 页面上的接字：每一步用模型算出下一个字的概率，挑一个接上，把它加进前文，再算下一个；没有一步去读诗集 | 定论 | 本课代码 `play-model.ts`：`nextProbs` 只调用 `model.nextTokenProbs(context)`，`finishPoem` 是「`pick(nextProbs(play, out), mode, r)` → `out.push`」的循环；引擎 `gpt.ts` 的 `generate-step` 一段同样是「run the model on the context so far → draw one token → and feed it back in」。测试「does not look anything up」：把诗集换成空的，概率和接出来的字逐位相同 | 开 | `<Predict>` 解释、课文、小测 1、2、3、小结 |
| 12 | 页面上的参数是训练好的，接字时不改动：页面只做前向计算，没有任何训练或更新参数的调用 | 定论 | 本课代码 `play-model.ts`、`NextCharLab.tsx`、`TenTimesLab.tsx`：只调用 `loadWeights` 和 `nextTokenProbs`，没有 `backward`、优化器或 `GPTTrainer`；`nextTokenLogits` 包在 `noGrad` 里（`gpt.ts`） | 开 | 小测 3、小结 |
| 13 | 字表里没有的字，模型没有它的那一份概率，也没法读进去；页面把它们从开头里去掉，并说出是哪几个字 | 定论 | 引擎 `tokenizer.ts`：`encode` 遇到字表外的字「throw, unless `skipUnknown` drops them」；本课代码 `readOpening` 把它们放进 `dropped`，`nextNote` 说「不在它能接的字里，跳过了」 | 开 | 「哪里会错」、实验一的提示 |
| 14 | 模型最多往前看 32 个字（blockSize）；一首 24 个字加开头前的换行在这个范围内 | 定论 | 引擎 `gpt.ts` 的 `nextTokenLogits`：`context.slice(-this.config.blockSize)`；`train-play.ts` 的 `MODEL.blockSize` 是 32；页面最长 `MAX_POEM` 30 个字，加换行 31 个 | 开 | `<Deeper>`「字表」 |
| 15 | 训练：每一步随机取一批文本片段，让模型在每个位置猜下一个字，损失是全部位置的平均交叉熵；按损失的梯度用 AdamW 更新参数 | 定论 | 引擎 `data.ts` 的 `get-batch`：「the target is simply the next token」；`train.ts` 的 `train-step` 一段：「how wrong is the next-token guess」「gradient of the loss for every parameter」「nudge every parameter downhill」；AUTHORING「引擎」：「loss 是全部位置的平均交叉熵」 | 开 | `<Deeper>`「训练」 |
| 16 | 训练的安排：诗按种子 1 打乱；后 366 首不参与更新；每 50 步用固定的 16 批（512 段，目标位置覆盖 353/366 首）估一次留出损失，留下估计最低的那一步（第 750 步）的参数，此后各次估计都没再低过它（中间有下降）；400 步没有再降就停 | 定论 | `train-play.ts` 的 `trainingText`、`VAL_POEMS`、`EVAL_EVERY`、`EVAL_BATCHES`、`PATIENCE` 和主循环；测试「is what train-play.ts writes」核对权重文件里的 `meta` 和日志里损失最低的一步一致 | 开 | `<Deeper>`「训练」 |
| 17 | 生成文字的代码里没有「五个字一句」「第五个字后面放逗号」这样的规则：自动接的时候，标点和别的字一样，由模型给的概率加所选的挑法（按概率抽 / 挑最高的）决定，没有固定位置强制加标点（读者在实验一里手填或手点的标点不在此列） | 定论 | 本课代码 `play-model.ts` 的 `finishPoem`、`pick` 和引擎的 `nextTokenProbs`：只按概率挑字，停的条件只有「接出换行」或「到 30 个字」。`QUATRAIN` 这个式子只在 `play-stats.ts` 里拿来数格式对的诗有几首，不参与生成 | 开 | 课文「标点」一条 |
| 18 | 模型的参数只在训练里改变：3290 首诗用来算梯度、更新参数，366 首留出诗只用来评估和选保留哪一步的参数（字表来自全部 3656 首）；页面接字只用参数，诗集事后用来核对句子。所以它在标点上的习惯是训练时从诗里学到的 | 定论 | 推导 A | 推导 | 课文「标点」一条 |
| 19 | 页面上的每一步，字表里每个字都分到一个大于 0 的概率，全部加起来是 1 | 定论 | 引擎 `gpt.ts` 的 `nextTokenProbs` → `sampling.ts` 的 `nextTokenDistribution`，温度 1、不开 top-k/top-p 时就是 softmax（`softmaxRow`），softmax 的每一项是 $e^{z_i}/\sum_j e^{z_j} > 0$，和为 1（推导：分子都为正，分母是分子之和）。测试「gives every character a probability, together 1」在五个开头上逐项检查 | 开、推导 | 课文「给它开个头」、实验一的「其余」那一条 |
| 20 | 「挑最高的」容易打转：从实验提供的五个开头各接一首，每首里都有字出现三次以上；从「春风」接出的是「春风吹白鹭，月月月中花。不知春风夜，不见春风雨。」 | 定论（这个模型上的观察） | 本课代码 `finishPoem(…, "greedy")`；测试「the sentences written by hand around them still hold」和「greedy poems from every opening on offer go round in circles」 | 开 | 「哪里会错」 |
| 21 | 逐步生成也可能输出和训练文本完全相同的一段 | 定论（可能性） | Carlini 等在 GPT-2 的输出里核实了逐字相同的训练文本片段。实验二的默认批次见 N9。[Carlini 等原论文](https://www.usenix.org/system/files/sec21-carlini-extracting.pdf#page=3) | 开 | 小测 2 的解释 |
| 22 | 本课模型的每层注意力有 4 个头，各算一套位置之间的权重 | 定论 | `gpt.ts` 的 `blockForward` 把 `nHead` 传给 `causalSelfAttention`，后者为每个头分别计算一组权重。Vaswani 等的原论文 §3.2.2 说明各头独立做注意力计算。[Transformer 原论文](https://arxiv.org/pdf/1706.03762#page=4) | 开 | `<Deeper>`「结构」 |

写法提醒：

- 不拟人：课文不说模型「读过」「认得」「知道」，说「训练用过」「能接的字」「给出概率」。`<Predict>` 和小测的错项是误解者的原话，可以用「读过的诗」。
- 「五言绝句」：辞典的定义要求合平仄（第 7 条），语料只按字数挑（第 8 条）。课文说「每首四句、每句五个字」，「五言绝句」只在 `<Deeper>` 里当数据文件的名字出现。
- 「诗集里原样有」只指和语料里某首诗的某一句一字不差（逗号或句号之间的五个字），不是「意思相近」。实验和课文都这么用（`play-model.ts` 的 `lines`、`indexCorpus`）。
- 第 2 条是 Hugging Face 文档对大语言模型生成的描述。课文写「后面要讲的大语言模型，生成文字也是这样一步接一个」，限定在课程后面讲的那一类，不写成「所有语言模型」。
- 第 11、12 条是这节课要讲清的两点（`math/vectors` 的回想题依赖它们）：模型每一步只接一个字；它不是在查存好的句子。
- 第 18 条只说标点习惯来自训练数据，不说模型「懂得格律」。

## 推导

**A（第 18 条）。** 参数从随机数开始（引擎 `gpt.ts`：权重 N(0, 0.02)，残差投影另用 N(0, 0.02/√(2·nLayer))，偏置 0，归一化 1 和 0；种子 1），之后只在 `train-play.ts` 的训练循环里改变；每一步的输入和目标都取自训练部分（`getBatch(this.trainData, …)`），训练部分是 3290 首诗加换行。留出的 366 首不进梯度；它们的损失只用来决定保留哪一步（第 750 步）。字表由 `GPTTrainer` 用全部文本建，所以有 99 个汉字只在留出诗里出现（核查复算），它们有字表位置，但训练时从没作为目标出现。页面不改参数（第 12 条）。所以模型给出的概率上的偏好，除了随机初始值和「选哪一步」这一项，都只能来自训练部分的 3290 首诗。随机初始值本身不是均匀的：初始损失 8.21 只说明正确字的平均对数概率接近 −ln 3590，不能推出每个字的概率都是 1/3590，所以本课不写逗号的初始概率；课文只报训练后的数，并限定在「前几个字都是汉字」的那些诗上（第 17 条的统计口径：`hanPrefixed`）。

## 实验和课文里的数（代码算，测试守着）

全部由 `src/widgets/start/play-stats.ts` 的 `computeStats` 从入库的权重（`public/data/start/tang-wujue-gpt.bin`）和语料算出，`scripts/data/start/numbers-play.ts` 写进 `src/widgets/start/play-numbers.ts`，课文用 `<PlayNum>` 渲染。测试 `src/widgets/start/play.test.tsx`「play-numbers.ts is current」重算一遍逐项比对；页面上两个实验打开时显示的数，测试另外渲染实验核对。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 诗集 3656 首；训练用 3290 首，366 首不参加训练 | 语料的 `count`；`train-play.ts` 的 `VAL_POEMS`；权重文件 `meta` | 「is what train-play.ts writes」 |
| N2 | 字表 3590 个：3587 个汉字，加上换行、「。」、「，」 | `play.tok.vocabSize`，按 `\p{Script=Han}` 数汉字 | 「its vocabulary is every character of the corpus and the newline」 |
| N3 | 参数 331,904 个（33.2 万） | 权重文件里全部张量的元素数之和 | `computeStats`；训练日志打印同一个数 |
| N4 | 2 层，宽 64，4 个头，最多看 32 个字；每步 32 段 | `play.model.config`、`meta.train.batchSize` | 「is what train-play.ts writes」 |
| N5 | 留下的是第 750 步；那时留出诗上的估计损失 5.27（开始 8.21）；之后到第 1150 步，训练端（前 50 个训练批的平均）从 4.64 降到 4.18，留出诗上的估计从 5.27 到 5.35，期间有升有降，但每一次都高于第 750 步的 5.266（第 800–950 步依次 5.2994、5.2902、5.2734、5.2723） | `public/data/start/tang-wujue-gpt.json` 的 `curve` | 「the sentences written by hand around them still hold」 |
| N6 | 「春风」后面排第一的「吹」，6.2% | `topCandidates(nextProbs(春风))` | 实验一的柱子和 `computeStats` |
| N7 | 「挑最高的」从「春风」接出「春风吹白鹭，月月月中花。不知春风夜，不见春风雨。」；第一句「春风吹白鹭」诗集里没有；有字出现三次以上 | `finishPoem(…, "greedy")`、`lines` | 实验一按「挑最高的」「接完这首」后的画面；「the sentences written by hand…」 |
| N8 | 「手机」不在诗集任何一首里；它后面排第一的「生」，2.1% | `inCorpus`；`topCandidates` | 「the prediction's opening is in no poem…」、实验一点「手机」后的柱子 |
| N9 | 实验二接完默认批次（「春风」，第 1 批，按概率抽）：10 首各不相同，写完 40 句，诗集里原样有 0 句；「挑最高的」10 首相同 | `manyPoems(…, 10, 1, …)`、`tenSummary` | 渲染实验二核对读数和每一行 |
| N10 | 不给开头写 100 首（种子 20261208）：81 首是完整的四句五言；写完 398 句，诗集里一句也没有 | `manyPoems(play, [], 100, 20261208, "sample")`、`QUATRAIN`、`modelLines` | `computeStats` |
| N11 | 那 100 首里，前五个字都是汉字的 97 首，第五个字后面「，」的概率平均 96.2%；前三个字都是汉字的 99 首，第三个字后面平均 0.2%（筛选：`hanPrefixed`，一首只在它走到该位置、且前缀全是汉字时才算） | `commaAfter(hanPrefixed(…, k), k)` | `computeStats`；测试另断言前者大于后者的 50 倍 |
| N12 | 那 100 首的每一步里，排第一的字的概率，中位数 5.8%（课文「排第一的字常常也只有百分之几」） | `medianTop` | 断言小于 10% |
| N13 | 「春风」挑最高的接出的第二句是「月月月中花」（课文「有时读起来不顺」的例子，读者自己能复现） | `lines(…)[1]` | `computeStats` 的 `startGreedyLine2` |

## 页面上的上限和体积（核查 #26 补）

| # | 数 | 出处 |
| --- | --- | --- |
| P1 | 输入框最多收 10 个字符，空白和字表外的字也占输入框名额，但会从生效的开头里跳过。方格显示实际开头，字表外的字另有提示 | `MAX_OPENING`、`readOpening`、`NextCharLab.tsx` 的输入框 |
| P2 | 柱子只画前 8 个字，其余合成一条（不能点） | `TOP_K`（`NextCharLab.tsx`） |
| P3 | 一首最多 30 个字（含开头），到了就停；实验二在那一行旁标「到 30 个字，停下了」 | `MAX_POEM` |
| P4 | 两个下载文件共 1,751,273 字节，页面写「约 1.8 MB」 | 权重 1.35 MB + 诗集，`public/data/` 下实测 |
| P5 | 「写完的句子」以逗号或句号收尾，正文里至少有一个接上去的字，手点的也算。连续标点之间的空段、只补句末标点的句子都不计数。两个实验只在计入读数的句子里画线 | `lines`、`modelLines`、两个实验的图和读数 |
