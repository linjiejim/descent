# pretraining/next-token 事实底稿

来源核实日期 2026-12-24。「开」附读到的原句；「代码」指数字由仓库里的脚本算出（`scripts/data/pretraining/next-token-numbers.ts` → `src/widgets/pretraining/next-token-numbers.ts`），`next-token.test.tsx` 重算并断言相等；「推导」见表下。

来源：[SLP3 第 7 章](https://web.stanford.edu/~jurafsky/slp3/7.pdf)（Jurafsky & Martin）；[GPT-2 论文](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf)；[Llama 3 论文](https://arxiv.org/abs/2407.21783)；[BERT 论文](https://arxiv.org/abs/1810.04805)；[Hu 等 2020](https://arxiv.org/abs/2005.03692)；[Wu 等 2023](https://arxiv.org/abs/2307.02477)；[Bender & Koller 2020](https://aclanthology.org/2020.acl-main.463/)；[Li 等 2022](https://arxiv.org/abs/2210.13382)；[五言绝句（维基百科）](https://zh.wikipedia.org/zh-hans/%E4%BA%94%E8%A8%80%E7%B5%95%E5%8F%A5)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 预训练：把语料切成 token，每个 token 处让模型预测下一个，用梯度下降训练参数 | 定论 | SLP3 §7.7：“at each token t we ask the model to predict the next token, and train the parameters” | 开 | 旁白 `hook` `one`，术语 |
| 2 | 这种做法叫自监督：不用给数据另加标注，文本本身的顺序就是监督 | 定论 | SLP3 §7.7：“We call such a model self-supervised because we don't have to add any special gold labels to the data” | 开 | 旁白 `shift` `self`，术语 |
| 3 | 每一步的正确答案是文本里紧接着的下一个 token | 定论 | SLP3 §7.7、图 7.22；式 7.54 −log ŷ[w_{t+1}] | 开 | 旁白 `shift`，小测，和下一课回想题同一叫法 |
| 4 | 模型给出的是词表上的分布，损失只看正确 token 分到的概率 | 定论 | SLP3 §7.7：“determined by the probability the model assigns to the correct next token” | 开 | 旁白 `dist` `bits` |
| 5 | 损失是序列各位置负对数概率的平均 | 定论 | SLP3 §7.7 式 7.55 | 开 | 旁白 `loss`，细究 |
| 6 | 因果掩码使每个位置看不到自己的答案，一遍前向可给一个窗口里所有位置打分，N 个位置得到 N 个训练样本 | 定论 | SLP3 §7.7：“all N positions in the context window can be scored at once … giving N training examples from one pass” | 开 | 旁白 `once` `self`，细究 |
| 7 | Llama 3 作者写道：预训练阶段模型学到语言的结构，并从读的文字里获得大量关于世界的知识 | 作者的陈述 | Llama 3 §2：“the model learns the structure of language and obtains large amounts of knowledge about the world from the text it is ‘reading’” | 开 | 旁白 `llama`，带「论文里写道」 |
| 8 | GPT-2 论文推测：容量足够的语言模型，为了更好地预测，会开始学着推断并执行语言序列里示范过的任务 | 论文的推测 | GPT-2 §2：“Our speculation is that a language model with sufficient capacity will begin to learn to infer and perform the tasks demonstrated in natural language sequences in order to better predict them” | 开 | 旁白 `gpt2`，细究 |
| 9 | GPT-2（15 亿参数）在 Natural Questions 事实问答上按精确匹配答对 4.1%，论文称模型容量是主要因素 | 实验结果 | GPT-2 §3.8：“GPT-2 answers 4.1% of questions correctly … model capacity has been a major factor”；“Our largest model, GPT-2, is a 1.5B parameter Transformer” | 开 | 细究（「越大答对得越多」） |
| 10 | 34 组英语句法测试：不同结构差异很大；困惑度和句法泛化可以分开 | 实验结果 | Hu 等摘要：“substantial differences in syntactic generalization performance by model architecture”“a dissociation between perplexity and syntactic generalization performance” | 开 | 细究 |
| 11 | 改掉任务默认设定（反事实任务）后，模型仍高于瞎猜，但明显下降 | 实验结果 | Wu 等摘要：nontrivial performance on the counterfactual variants，且相对默认条件一致下降 | 开（WebFetch 摘要页的引述与转述，用语限于此） | 细究 |
| 12 | Bender 与 Koller 主张只用形式训练的系统原则上没有办法学到意义 | 立场 | 摘要：“a system trained only on form has a priori no way to learn meaning” | 开 | 旁白 `debate`，细究 |
| 13 | 只学落子序列的 GPT 式模型内部出现棋盘状态的非线性表示，干预它会改变输出 | 实验结果（仅该任务） | Li 等摘要：“evidence of an emergent nonlinear internal representation of the board state”；干预实验说明该表示可用来控制输出 | 开 | 旁白 `othello`，细究 |
| 14 | BERT 预训练随机遮住 15% 的 token，用两侧上下文预测被遮的；不同于从左到右的语言模型预训练 | 定论 | BERT §3.1、引言：“The masked language model randomly masks some of the tokens … Unlike left-to-right language model pre-training” | 开 | 旁白 `bert`，正文，术语 |
| 15 | 五言绝句第二、四句要押韵 | 格律常识 | 维基百科：“第二、四句一定要押韵”。全唐诗里有古绝等，本课只说「常要」 | 开 | 旁白 `k2`，实验「第四句末字」的说明 |
| 16 | 小模型：2 层 4 头宽 64，只用《全唐诗》五言绝句的 3290 首训练，366 首留出；词表 3590；留出损失用来挑停在第几步 | 代码 | `train-play.ts`、`tang-wujue-gpt.json` | 代码 | 旁白 `read2` `heldavg`，两个实验 |
| 17 | 3590 个候选平分时每格 log2(3590) = 11.81 比特 | 推导 | 见下 | 推导 | 旁白 `flat` |
| 18 | 366 首留出诗 8784 个字和标点上平均 7.84 比特（按字频猜 9.29）；分类结果见实验 | 代码 | `next-token-numbers.ts` | 代码 | 旁白 `heldavg`，实验二 |
| 19 | 《静夜思》在训练集里；「床前看月」之后给「月」13%、给「光」0.20%（8.95 比特）；下一格逗号 99.1%（0.01 比特）；24 格平均 6.22 比特 | 代码 | 同上 `film` | 代码 | 旁白 `demo` `bits` `comma`，片子 |
| 20 | 「故乡」在训练诗里出现 18 次 | 代码 | `film.guxiang` | 代码 | 片子第四章「常连着」的例子 |
| 21 | 训练诗里 7 首以「今日」开头，第三个字各不相同；只看这两个字时，这 7 首第三字上的平均损失最低是 log2 7 = 2.81 比特 | 代码 + 推导 | `opening`；见下 | 推导 | 第一道押注题 |
| 22 | 实验一：6 个候选、打分前匀 1%、最大 log2 600 = 9.23 比特、均分 2.58；495 个可出的空上模型平均 1.58 比特，排第一即答案占 62% | 代码 | `game`、`guessBits` | 代码 | 实验一、细究 |
| 23 | token 是模型读写文字的单位；本课小模型一个汉字、一个标点、一个换行各算一个 | 定论 + 代码 | SLP3 §7.7：“we tokenize a large corpus of text as training material”；`CharTokenizer` | 开 | 旁白 `token` |
| 24 | 预训练是两个主要阶段里的第一个，之后是后训练 | 定论 | Llama 3 §2：“comprises two main stages: Language model pre-training …” | 开 | 片子上的术语「预训练」、术语表 |
| 25 | 猜不同的空要知道的东西不同（格式、搭配、押韵、内容）；文本多时语法、事实、推理步骤可能帮着猜得更准 | 解释，带「可能」 | 依据第 7、8、10 条；四类例子是对空的描述，不是对模型内部做了什么的断言 | 开 | 旁白 `k1` `k2` `big` |

## 推导

- **17**：每个候选概率 1/V，信息量 −log2(1/V) = log2 V；V = 3590 时是 11.81。
- **21**：前文相同，模型输出同一个分布 q。在这 n 首上的平均损失 = Σ_c (n_c/n)(−log2 q(c))，是经验分布 p 对 q 的交叉熵，不小于 p 的熵（见 math/logs-entropy），q = p 时取到。7 首各不相同，p 在 7 个字上各 1/7，熵 = log2 7。说的是「这几首上的平均」，不是新诗上的损失。
- **实验一的折算**：已知正确字在 6 个给定的字里，条件概率是 p(c)/Σp。干扰字按和正确字相近的出现排名均匀抽，严格的后验还要乘抽样概率，这里当它近似相同；细究里写明是近似。
