# 事实底稿：全课地图（`start/map`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（PDF 用 `pdftotext` 转成文字后核对）。

这节课大半是**课程自己的安排**：有几个阶段、几章几节、每一章讲什么、「我的模型」存在哪几节、数学补给能不能跳过。AUTHORING 说课程自己的安排不算事实性断言，以 OUTLINE 为准；这里仍逐条列出出处（OUTLINE 的哪一行、`curriculum.ts`、`MyModel.tsx`），核查时对得上即可。真正的技术断言（训练怎么做、Transformer 由什么组成、预训练的目标、后训练做什么……）在 B 节，一条一条有来源。

来源简称：

- **OUTLINE**：`docs/OUTLINE.md` v1.2（2026-12-05）。**目录**：`src/curriculum/curriculum.ts`。**MyModel**：`src/lab/MyModel.tsx` 的 `MY_MODEL_STAGES`。**AUTHORING**：`docs/AUTHORING.md`。
- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）网页版：第 2 章 <https://www.deeplearningbook.org/contents/linear_algebra.html>、第 3 章 <https://www.deeplearningbook.org/contents/prob.html>、第 4 章 <https://www.deeplearningbook.org/contents/numerical.html>、第 5 章 <https://www.deeplearningbook.org/contents/ml.html>、第 6 章 <https://www.deeplearningbook.org/contents/mlp.html>。
- **Vaswani**：Vaswani 等, "Attention Is All You Need", arXiv 1706.03762，v7 的 HTML 全文 <https://arxiv.org/html/1706.03762v7>。
- **GPT-1**：Radford, Narasimhan, Salimans, Sutskever, "Improving Language Understanding by Generative Pre-Training"（OpenAI, 2018），<https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf>。
- **GPT-2**：Radford 等, "Language Models are Unsupervised Multitask Learners"（OpenAI, 2019），<https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf>。
- **InstructGPT**：Ouyang 等, "Training language models to follow instructions with human feedback", arXiv 2203.02155（2022-03-04），<https://arxiv.org/abs/2203.02155>。
- **ChatGPT**：OpenAI, "Introducing ChatGPT"（2022-11-30），<https://openai.com/index/chatgpt/>。一家公司的发布文章，只用来支撑「指令微调的数据可以是对话」这一点。
- **ViT**：Dosovitskiy 等, "An Image is Worth 16x16 Words", arXiv 2010.11929（v1：2020-10-22），<https://arxiv.org/abs/2010.11929>。
- **DDPM**：Ho, Jain, Abbeel, "Denoising Diffusion Probabilistic Models", arXiv 2006.11239（v1：2020-06-19），PDF 全文 <https://arxiv.org/pdf/2006.11239>。
- **LDM**：Rombach 等, "High-Resolution Image Synthesis with Latent Diffusion Models", arXiv 2112.10752，HTML 全文 <https://arxiv.org/html/2112.10752>。
- **DPR**：Karpukhin 等, "Dense Passage Retrieval for Open-Domain Question Answering", arXiv 2004.04906（v1：2020-04-10），PDF 全文 <https://arxiv.org/pdf/2004.04906>。
- **RAG**：Lewis 等, "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", arXiv 2005.11401（v1：2020-05-22），<https://arxiv.org/abs/2005.11401>。
- **CS231n**：Stanford CS231n 课程笔记「Neural Networks Part 1」，<https://cs231n.github.io/neural-networks-1/>。
- **Anthropic 文章**：Anthropic, "Building effective agents"（2024-12-19），<https://www.anthropic.com/engineering/building-effective-agents>。**Anthropic 文档**："How tool use works"，<https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works>（2026-12-08 读取）。
- **引擎**：本仓库 `src/engine/`（课程自己的模型和训练代码）。

## A. 课程自己的安排（以 OUTLINE 和目录为准）

| # | 断言 | 出处 | 核实 | 用在 |
| --- | --- | --- | --- | --- |
| A1 | 全课 120 节、25 章；开头是序章和数学补给（可跳过），后面是八个阶段 | OUTLINE「规模」表（合计 25 章、120 节；预备 1 章 8 节、序章 1 章 2 节、八个阶段）；目录 `STAGES` 由 `map.ts` 数出来（`SHAPE`，测试断言 120、25、8） | 开 | 旁白 `shape`，正文、小结 |
| A2 | 大多数节十分钟左右 | 目录里 120 节中 110 节写 10 分钟（序章两节 5 分钟、数学补给八节 8 分钟）；`SHAPE.tenMinutes`，测试断言过半 | 开 | 旁白 `each` |
| A3 | 一节课：先看一段片子，再动手做实验，有小测 | AUTHORING「一节课的合同」：片子讲一遍 → 正文动手 → 细究；至少 2 道 `<Quiz>`。`start/play` 不放片子（AUTHORING「开篇讲解片」），所以旁白说「大多数节」 | 开 | 旁白 `each` |
| A4 | 主线自下而上：数学预备（可跳过）→ 机器怎么学 → 神经网络 → Transformer → 炼成大模型 → 语言之外 → 看懂与衡量 → 把模型用起来 → 前沿 | OUTLINE「这门课站在哪」的「主线」一条 | 开 | 片子全片、实验的地图 |
| A5 | 第一阶段讲：模型（带旋钮的函数）、损失、梯度下降；分类、过拟合；不用神经网络的方法 | OUTLINE 1.1、1.2、1.3 三章的课表 | 开 | 旁白 `one`、`loss`、`gdl`、`more` |
| A6 | 第二阶段讲神经网络：神经元、训练（反向传播、优化器）、学到的表示 | OUTLINE 2.1–2.3 | 开 | 旁白 `nn`、`bp` |
| A7 | 第三阶段讲 Transformer：分词、向量表、位置；注意力；拼成 Transformer | OUTLINE 3.1–3.3 | 开 | 旁白 `three`、`attnLine`、`stack` |
| A8 | 第四阶段：预训练、生成与推理、强化学习、后训练（续写机怎么变成助手） | OUTLINE 4.1–4.4（`sft`「续写机怎么变成助手」） | 开 | 旁白 `four`–`post` |
| A9 | 第五阶段「语言之外」：怎么生成图像，怎么让模型同时看懂图和字 | 目录第五阶段的摘要「怎么生成图，怎么让模型同时看懂图和字」；OUTLINE 5.1、5.2 | 开 | 旁白 `five` |
| A10 | 第六阶段「看懂与衡量」：打开模型看它怎么算，再衡量它好不好 | 目录第六阶段的摘要「打开模型内部看它怎么算，再用靠得住的方法衡量它好不好」 | 开 | 旁白 `six` |
| A11 | 第七阶段「把模型用起来」：上下文、检索、Agent（还有 Agent 系统、上线） | OUTLINE 7.1–7.5；目录第七阶段的摘要「怎么给模型搭上下文、接工具、做评测」 | 开 | 旁白 `seven` |
| A12 | 第八阶段「前沿」：还在变的方向，每节带截至日期，定期增删 | OUTLINE 八：「每节带「截至日期」，定期增删」 | 开 | 旁白 `eight` |
| A13 | 「我的模型」计划分六站（**规划，不是已验**）：一条线（`fit/sgd`）→ 分类器（`generalize/train-val-test`）→ 小网络（`training/debugging`）→ Transformer（`transformer/efficient-attention`）→ 小 GPT（`pretraining/train-gpt`）→ 微调一次（`post-training/sft`）；都排在前四个阶段。这六节课文现在都还没写，片子、正文、实验里都说「计划中的保存点」 | MyModel 的 `MY_MODEL_STAGES`；OUTLINE「「我的模型」的成长」一行；所在阶段由 `map.ts` 从目录查出（测试断言 learn、learn、nn、transformer-stage、llm、llm） | 开（目录和 OUTLINE） | 旁白 `mine`–`where`，实验，正文 |
| A14 | 「我的模型」存在这个浏览器里（`localStorage` 的 `descent:my-model`）；一站存下以后，卡片和地图上都显示已存 | MyModel 文件头注释：「it stays in this browser (localStorage "descent:my-model")」 | 开 | 旁白 `mine`、`where`，实验图例 |
| A15 | 每一站要存的是读者那一次训练的记录；能不能把上一站的参数接着用，由各站的实验决定，这一课不承诺（**规划**：六节课文还没写，AUTHORING 的这句话是对作者的要求，不证明已经做到） | AUTHORING「一节课的合同」：「存的数要是读者这次训练出来的，`ready` 由实验的真实数值判定」；`MyModelSave.state` 是可选字段 | 规划，课文未写 | 旁白 `mine`（只说「每站存一份记录」） |
| A16 | 数学补给可以跳过：入口 8 道自测题，一题对应一节，哪题不会就学哪一节；正文用到这些概念的地方都链回来 | OUTLINE「预备」：「入口是 8 道自测题，一题对应一节。正文里用到这些概念的地方都链回来」；「不设选修……只有数学预备可以跳过」；AUTHORING：「用到数学预备的概念，第一次出现处链到 `/learn/math/<slug>`」 | 开 | 旁白 `math`，正文、自测、小测 3 |
| A17 | 「不设选修」：除数学补给外每一章都是核心章 | OUTLINE「这门课站在哪」 | 开 | 正文（「其余的先跳过」只说数学补给） |
| A18 | 课文未上线的课，标题和「回答的问题」可以随写随调；slug 上线后不改 | OUTLINE 开头：「slug 一旦有课文上线就不再改；标题和「回答的问题」可以随写随调」 | 开 | 「哪里会错」 |
| A19 | 没写的课在目录里显示「编写中」 | OUTLINE「分批」：「没写的课在目录里显示「编写中」」；kit 的 `Course.written`：「A lesson without it is listed as「编写中」」 | 开 | 实验（小圆点、课表） |
| A20 | 难度标签沿着课程顺序上下起伏，比如第一阶段最后一节《什么时候不需要深度学习》标「基础」，第二阶段第一节《一个神经元在算什么》标「入门」 | 目录的 `level`；`LEVEL_DROPS` 数出 21 处「后一节比前一节标得低」，测试断言这一处在里面 | 开 | 「哪里会错」、小测 2 的提示 |

## B. 技术断言

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 一条直线 $\hat y = wx + b$ 是一个有两个参数（课程叫「旋钮」）的函数；训练改的就是这两个数 | 定论 | 推导（定义）；叫法照 `fit/gradient-descent`（「你拧着两个旋钮」）和 `docs/facts/fit.md` | 推导 | 旁白 `one`，画面 |
| 2 | 损失：把「错了多少」量成一个数，训练要把它降下来 | 定论 | DLB 4.3：「The function we want to minimize or maximize is called the objective function, or criterion. When we are minimizing it, we may also call it the cost function, loss function, or error function.」 | 开 | 旁白 `loss` |
| 3 | 梯度下降：看当前位置的梯度（旋钮往哪边拧，函数会变大），反着走一小步，函数值一般会变小；所以梯度下降要用到导数。条件：当前斜率不为零、步子足够小；步子太大会越过去，例如 f(x) = x² 从 3 往同一侧挪到 −4，值从 9 变成 16 | 定论（带条件） | DLB 4.3：「We can thus reduce f(x) by moving x in small steps with the opposite sign of the derivative. This technique is called gradient descent」 | 开 | 旁白 `gdl`，自测 3，实验「模型、损失与梯度下降」的理由 |
| 4 | 反向传播只是算梯度的方法，用梯度去学的是另一个算法（如随机梯度下降）；反向传播按特定顺序算链式法则 | 定论 | DLB 6.5：「back-propagation refers only to the method for computing the gradient, while another algorithm, such as stochastic gradient descent, is used to perform learning using this gradient」；6.5.2：「Back-propagation is an algorithm that computes the chain rule, with a specific order of operations that is highly efficient」 | 开 | 旁白 `bp`，实验「把网络训练起来」的理由 |
| 5 | 训练神经网络的循环：算损失 → 求梯度（反向传播）→ 按梯度改参数 → 再算 | 定论 | 第 3、4 条；DDPM 的 Algorithm 1（训练）第 5 步「Take gradient descent step on …」；引擎 `src/engine/train.ts` 的 `train-step`（前向算 loss、`loss.backward()`、优化器 `step()`）；引擎的优化器只有 `SGD` 和 `AdamW`（`src/engine/optim.ts`），都按梯度更新；GPT-1 §4.1 实际用 Adam | 开 | 旁白 `cycle`、`bp`、`sameLoop`、`grow`，小测 1 |
| 6 | 课程引擎里 2 个输入、两层各 8 个神经元、1 个输出的小网络（`ScalarMLP([2, 8, 8, 1])`）有 105 个参数 | 定论 | 推导 A；`film.test.ts` 用引擎数出 105 | 推导 | 旁白 `nn`，画面 |
| 7 | 一个神经元先把输入和自己的权重做点积，加上偏置，再过非线性函数 | 定论 | CS231n：「each neuron performs a dot product with the input and its weights, adds the bias and applies the non-linearity」 | 开 | 实验「从神经元到网络」的理由 |
| 8 | 有的数据一条直线（线性模型）分不开，加一层隐藏层的网络就能表示，例子是 XOR | 定论 | DLB 6.1「Example: Learning XOR」：「a linear model is not able to represent the XOR function」，随后用一个隐藏层两个单元的前馈网络解决 | 开 | 实验「从神经元到网络」的理由 |
| 9 | Transformer 把输入的 token 用学出来的向量表换成向量 | 定论 | Vaswani 3.4：「we use learned embeddings to convert the input tokens and output tokens to vectors of dimension $d_{\text{model}}$」 | 开（只支持「用学出来的向量表把 token 换成向量」；切分用字、词还是字节片段，各系统不同，GPT-2 §2.2 用字节级 BPE，所以片子里「一个字一片」标示意） | 旁白 `three`，实验「把文字变成数字」的理由 |
| 10 | 注意力：每个位置的输出是各个位置的值的加权和，权重由这个位置的查询和各个位置的键算出（按内容）；打分先做点积，再经 softmax 变成权重 | 定论 | Vaswani 3.2：「The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function of the query with the corresponding key」；3.2.1：「We compute the dot products of the query with all keys, divide each by $\sqrt{d_k}$, and apply a softmax function to obtain the weights on the values」。叫法照 `attention/qkv`（「打分」「权重」） | 开 | 旁白 `attnLine`，实验「注意力」的理由 |
| 11 | **原论文**：编码器每层两个子层（多头自注意力、逐位置前馈网络），每个子层外有残差连接，后接层归一化（后置）；**解码器**每层多一个子层，对编码器输出做多头注意力（交叉注意力）。**这门课的小 GPT**（引擎 `GPT.block`）：只有解码器一路，没有交叉注意力，先归一化再做注意力或小网络，最后加残差：`x = x + attn(ln_1(x))`、`x = x + mlp(ln_2(x))`。旁白只说「这门课的 Transformer，是注意力和小网络交替叠起来」，画面标「示意」 | 定论 | Vaswani 3.1：「Each layer has two sub-layers. The first is a multi-head self-attention mechanism, and the second is a simple, position-wise fully connected feed-forward network. We employ a residual connection around each of the two sub-layers, followed by layer normalization.」；「the decoder inserts a third sub-layer, which performs multi-head attention over the output of the encoder stack」（2026-12-08 重开）；引擎 `src/engine/gpt.ts` 的 `block` | 开 | 旁白 `stack`，实验「拼成 Transformer」的理由 |
| 12 | 预训练：先用大量数据训练模型，这一步叫预训练；预训练的目标不止一种（BERT §3.1 是遮住 token 再预测）。**这门课的小 GPT 和 GPT-1** 的预训练目标是：在大量没有标注的文本上，由前面的 token 预测下一个 token（语言模型目标），模型是 Transformer 解码器 | 定论 | BERT §3.1：「we pre-train BERT using two unsupervised tasks」（含遮住 token 的 Masked LM）；GPT-1 3.1：「we use a standard language modeling objective to maximize the following likelihood: $L_1(\mathcal U) = \sum_i \log P(u_i \mid u_{i-k}, \dots, u_{i-1}; \Theta)$」；「we use a multi-layer Transformer decoder for the language model」 | 开 | 旁白 `four`，实验「预训练」的理由 |
| 13 | GPT-1 的参数照样是按梯度更新的：§3.1 概述说「trained using stochastic gradient descent」，§4.1 报告实际用 Adam（现代说的 SGD 是另一个优化器，所以课文写 Adam，不写 SGD） | 定论 | GPT-1 §4.1：「We used the Adam optimization scheme [27] with a max learning rate of 2.5e-4.」（2026-12-08 pdftotext 核对）；§3.1：「These parameters are trained using stochastic gradient descent」 | 开 | 旁白 `sameLoop`，小测 3 的提示 |
| 14 | 这门课的预训练（接下一个 token）的损失就是交叉熵：最大化 $\sum \log P$ 等于最小化每个位置的 $-\log P(\text{正确的下一个 token})$ 的平均 | 定论 | 推导 B；交叉熵的定义 DLB 3.13：「$H(P, Q) = -\mathbb E_{x\sim P} \log Q(x)$」 | 推导、开 | 实验「预训练」的理由 |
| 15 | 这门课的小 GPT 按「每个 token 在前文条件下的概率」连乘来建模，生成时每步出一个 token，接到前文后面，再算下一个。这是语言模型常用的一种方案，不是输出必须逐个的原因：同章的 4.2 还会讲一次多猜再核对，8.1 也有非自回归的扩散语言模型 | 定论（限定到这个模型和这种生成方式） | GPT-2 第 2 节：「it is common to factorize the joint probabilities over symbols as the product of conditional probabilities」，式 (1)，「This approach allows for tractable sampling」，并引 Jelinek & Mercer (1980)、Bengio 等 (2003)；引擎 `GPT.generate`：`nextTokenProbs` → `categorical` → `tokens.push(next)`；非自回归：LLaDA（arXiv 2502.09992）§2 | 开 | 旁白 `gen`，实验「生成与推理」的理由 |
| 16 | 后训练的**一种做法**（InstructGPT）：先用人写的示范做有监督的微调（指令微调），再收集人对模型几个输出的排序，用基于人类反馈的强化学习接着训练；得到的模型更会按指令回答 | 定论 | InstructGPT 摘要：「we collect a dataset of labeler demonstrations of the desired model behavior, which we use to fine-tune GPT-3 using supervised learning. We then collect a dataset of rankings of model outputs, which we use to further fine-tune this supervised model using reinforcement learning from human feedback. We call the resulting models InstructGPT.」 | 开（只支持这一种做法；DPO 可直接用偏好数据优化，GPT-2 §3.7 里基础模型本来就能以任务格式续写答案，所以不写「必走的流水线」「只会续写」） | 旁白 `post`，实验「后训练」「强化学习」的理由 |
| 17 | 指令微调的示范可以是对话：人同时扮演用户和助手两方；同样用 RLHF 接着训练（这一家的做法） | 定论（一家的发布文章） | ChatGPT「Methods」：「We trained an initial model using supervised fine-tuning: human AI trainers provided conversations in which they played both sides—the user and an AI assistant」；「We trained this model using Reinforcement Learning from Human Feedback (RLHF), using the same methods as InstructGPT」 | 开 | 旁白 `post`（「能对话的助手」） |
| 18 | 扩散模型生成时从一团高斯噪声开始，一步步用训练好的网络去掉噪声；网络训练时学的是预测加进去的噪声，每步按梯度更新（DDPM 附录 B 的实验用 Adam）；网络用的是 U-Net（卷积网络） | 定论 | DDPM Algorithm 2（Sampling）：「1: $x_T \sim \mathcal N(0, I)$ 2: for $t = T, \dots, 1$ do …」；3.2 节「$\epsilon_\theta$ is a function approximator intended to predict $\epsilon$ from $x_t$」；Algorithm 1 第 5 步「Take gradient descent step on …」；第 4 节「we use a U-Net backbone」 | 开 | 实验「扩散与生成模型」的理由 |
| 19 | 文生图的做法不止一种；例如 Latent Diffusion 这个系统：Latent Diffusion 用一个编码器把条件（如文字）投成中间表示，文本那一路用的是 Transformer | 定论（这篇论文的做法） | LDM 3.3：「we introduce a domain specific encoder $\tau_\theta$ that projects y to an intermediate representation」；4.3.1：「implement $\tau_\theta$ as a transformer」；摘要：「generators for general conditioning inputs such as text or bounding boxes」 | 开 | 实验「扩散与生成模型」的理由（课文只说「先把提示词变成向量」，不说所有文生图都用 Transformer） |
| 20 | 把图像切成小块（patch），排成序列直接交给 Transformer，也能做图像分类（只支持图像分类；语音接入不由 ViT 支撑，OUTLINE 5.2 `vlm` 的安排按课程规划写） | 定论 | ViT 摘要：「a pure transformer applied directly to sequences of image patches can perform very well on image classification tasks」 | 开 | 实验「多模态」的理由 |
| 21 | **标准全量自注意力**每层的两两比较项随序列长度 n 按 $n^2$ 增长（$O(n^2 \cdot d)$）；受限自注意力是 $O(r \cdot n \cdot d)$，3.3 会讲滑动窗口等做法。所以只说「输入变长通常更费算力，视注意力实现而定」 | 定论（限定到全量注意力） | Vaswani 表 1：「Self-Attention $O(n^2 \cdot d)$」「Self-Attention (restricted) $O(r \cdot n \cdot d)$」，表注「n is the sequence length, d is the representation dimension」 | 开 | 实验「提示与上下文」的理由 |
| 22 | 历史消息要放进这一次的输入（上下文），模型这一次才直接看得到；有的接口替应用保管会话，但模型这次能直接看到的仍是这一次的输入。（不是说模型用不到参数里学到的知识） | 定论 | `docs/facts/agent.md` 第 6 条（Anthropic 文档的客户端工具循环：每次请求要带上原来的消息、模型的回复和工具结果）；OpenAI 文档也有服务端会话状态的做法 | 开 | 实验「提示与上下文」的理由 |
| 23 | 检索：问题和文档各自变成向量，按向量的相近程度（如点积）找出最相近的几段；RAG 把检索到的内容交给生成模型 | 定论 | DPR 3.1：「We define the similarity between the question and the passage using the dot product of their vectors」；摘要：「retrieval can be practically implemented using dense representations alone」；RAG 摘要：「the non-parametric memory is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever」 | 开 | 实验「检索」的理由 |
| 24 | Agent 的白描：通常就是 LLM 在一个循环里，根据环境的反馈使用工具（一个常用的说法） | 主流看法 | Anthropic 文章：「They are typically just LLMs using tools based on environmental feedback in a loop.」 | 开 | 旁白 `seven`（「放进循环、接上工具」），小测、Predict 的解释 |
| 25 | 模型自己不执行工具：它输出一段结构化的请求，由程序执行，结果放回对话，再调用模型，只要模型还要工具就重复 | 定论 | Anthropic 文档：「The model never runs anything on its own. It emits a structured request, your code (or Anthropic's servers) runs the operation, and the result flows back into the conversation.」以及「The agentic loop」五步 | 开 | 实验「Agent 的解剖」的理由、Predict 的解释 |
| 26 | 模型的权重通过训练调整；注意力里查询、键、值三套矩阵是学出来的（可学习的投影）。引擎的初值因参数而异：权重和向量表取标准差 0.02 的正态，偏置 0，归一化的缩放 1，两处残差投影标准差 0.02/√(2×层数)（注：N(0, 0.02) 里的 0.02 在引擎注释中是标准差） | 定论 | 引擎 `src/engine/gpt.ts` 构造器（`normal(…, 0.02)`、`filled(C, 0)`、`filled(C, 1)`、`projStd = 0.02 / Math.sqrt(2 * nLayer)`，2026-12-08 重读）；Vaswani 3.2.2：「learned linear projections」 | 开 | 小测 3 的提示（只说「权重靠训练调出来」） |
| 27 | 机器学习实验里常用测试集上误差的平均值估计泛化误差，这个估计有误差，标准误（重复抽样得到的平均值的标准差，SE = σ/√m）可以量它；某一次抽样的平均值离总体均值多远，可能比标准误大或小 | 定论 | DLB 5.4.2：「The standard error of the mean is very useful in machine learning experiments. We often estimate the generalization error by computing the sample mean of the error on the test set.」 | 开 | 实验「评测」的理由 |
| 28 | 注意力的由来：把整句话压进一个定长向量是瓶颈（论文的说法是「猜测」），于是让模型在生成每个词时自己去源句里找相关的部分 | 论文的猜测（原文 conjecture），只说一个早期动机，不说公认的唯一来历 | Bahdanau, Cho, Bengio, "Neural Machine Translation by Jointly Learning to Align and Translate", arXiv 1409.0473（2014-09-01）摘要：「we conjecture that the use of a fixed-length vector is a bottleneck … and propose to extend this by allowing a model to automatically (soft-)search for parts of a source sentence that are relevant to predicting a target word」；也是 `docs/facts/attention.md` 第 7 条 | 开 | `<Deeper>`「它要解决的那个瓶颈在第二阶段」（详讲在 `representations/seq2seq`） |
| 29 | 《静夜思》的作者是李白；课程语料（《全唐诗》版）里这首的第一联是「床前看月光，疑是地上霜」 | 定论 | `public/data/corpus/tang-wujue.json`：`["李白", "静夜思", "床前看月光，疑是地上霜。举头望山月，低头思故乡。"]`（PIPELINE 说明这份语料是《全唐诗》的版本，引用按它）；`film.test.ts` 读文件断言 | 开（诗句只说「课内语料采用的版本」；《全唐诗》卷 165 另有「明／看」「明／山」异文） | 片子第三章（分词、续写、助手两栏，后两处标「示意」） |

## C. 依赖表：每一章用到前面哪几章（`map.ts` 的 `USES`）

这是这节课按 OUTLINE 整理的，不是算出来的，实验因此标「示意」。一条边的意思是「这一章的课要用到那一章讲的东西」，只连最直接的。每条边的依据（OUTLINE 里那一章的课表，或者 B 节的技术事实）：

| 这一章 | 直接用到 | 依据 |
| --- | --- | --- |
| 序章 `start`、数学补给 `math` | 无 | 入口；数学补给是给后面用的（A16） |
| 1.1 `fit` | `math` | 梯度下降要用到导数（B3）；`fit/gradient-descent` 的细究链到 `/learn/math/derivatives`、`chain-rule` |
| 1.2 `generalize` | `fit`、`math` | 分类用 softmax 和交叉熵（OUTLINE `classification`「概率、softmax 与交叉熵」，交叉熵要用对数，B14）；训练照用 1.1；`train-val-test` 要用抽样与估计 |
| 1.3 `classic` | `generalize` | `trees`「表格数据上为什么常常是树赢」、`which-model` 都要用 1.2 的泛化、验证和指标来比 |
| 2.1 `neurons` | `fit`、`generalize`、`math` | 神经元做点积（B7，数学补给 `vectors`）；网络是更大的带旋钮的函数（1.1）；`depth`「网络怎么把空间折起来」接 1.2 的 `decision-boundary`「一条直线分不开怎么办」（B8） |
| 2.2 `training` | `neurons`、`fit`、`math` | 训练 2.1 的网络；照样梯度下降（1.1）；反向传播用链式法则（B4，数学补给 `chain-rule`） |
| 2.3 `representations` | `training`、`neurons` | 讲训练好的网络学到的表示（OUTLINE 2.3） |
| 3.1 `tokens` | `representations` | `embedding-table` 的向量表接 2.3 的 `embeddings`（B9） |
| 3.2 `attention` | `tokens`、`representations`、`generalize`、`math` | 在 token 的向量上做（3.1）；打分用点积（数学补给 `vectors`），变权重用 softmax（1.2）（B10）；动机在 2.3 的 `seq2seq`「瓶颈与注意力的由来」 |
| 3.3 `transformer` | `attention`、`training`、`neurons` | 注意力 + 前馈小网络（2.1）+ 残差和归一化（2.2 的 `deep-nets`「初始化、归一化和残差各解决什么」）（B11） |
| 4.1 `pretraining` | `transformer`、`generalize`、`training` | 训练 3.3 的 Transformer 猜下一个 token（B12）；损失是交叉熵（1.2，B14）；梯度下降和反向传播（2.2，B13） |
| 4.2 `inference` | `pretraining`、`math` | 用 4.1 训练出的模型生成（B15）；按概率挑下一个（数学补给 `probability`） |
| 4.3 `rl` | `fit`、`math` | `policy-gradient`「不记表，直接调策略」要用梯度（1.1）；策略、奖励和价值用概率和期望表述（数学补给 `probability`）；排在 4.4 前面，因为 4.4 的 `preference`「RLHF 与 DPO」、`rlvr` 要用它（B16） |
| 4.4 `post-training` | `pretraining`、`rl`、`inference` | 接着 4.1 的模型训练（B16）；RLHF 用强化学习（4.3）；`reasoning`「多想为什么更准」要用 4.2 的生成 |
| 5.1 `diffusion` | `training`、`representations`、`transformer` | 训练一个去噪网络（2.2，B18）；网络是卷积的 U-Net（2.3 的 `cnn`，B18）；`latent-diffusion`「文本编码器」用 Transformer（B19） |
| 5.2 `multimodal` | `transformer`、`pretraining`、`representations` | `vit` 把图像块交给 Transformer（B20）；`vlm`「图像和语音怎么接进语言模型」接 4.1 的语言模型；`clip`「把图和文字放进同一个空间」接 2.3 的 `embeddings` |
| 6.1 `interpretability` | `transformer`、`pretraining` | `probing`「logit lens」、`circuits` 都在训练好的 Transformer 语言模型里看 |
| 6.2 `evals` | `inference`、`math` | `judging`「评生成质量」评的是 4.2 生成的输出；`noise`「分数的误差有多大」要用数学补给 `statistics`（B27） |
| 7.1 `context` | `inference`、`post-training`、`attention` | 上下文是 4.2 生成时的输入（B22）；`prompting` 的角色和结构化输出接 4.4 的聊天模板；`window`、`context-rot` 和越长越贵接 3.2（`attention-cost`，B21） |
| 7.2 `retrieval` | `context`、`representations`、`math` | 找到的内容放进上下文（7.1，B23）；按意思找要用 2.3 的向量表示；相近程度用点积或余弦（数学补给 `vectors`，B23） |
| 7.3 `agent` | `context`、`inference`、`post-training` | Agent 是循环里的模型（B24、B25）：每次调用的输入（7.1）、模型的输出（4.2）、聊天模型（4.4 的助手，`agent/loop` 片子从「问一个聊天模型」开始） |
| 7.4 `agent-systems` | `agent`、`evals` | 多 Agent、会用电脑、长时间自主都建在 7.3 上；`agent-evals` 接 6.2 |
| 7.5 `ship` | `agent`、`evals`、`post-training` | `prompt-injection`、`injection-defense` 针对 Agent 和工具（7.3）；`review-ai`、`alignment` 的评估接 6.2；`alignment` 接 4.4 的偏好对齐 |
| 8.1 `frontier` | `transformer`、`post-training`、`multimodal`、`agent-systems`、`evals` | 五节各接一章：`beyond-attention` ← 3.3，`continual-learning`「遗忘、合并与编辑」← 4.4，`embodied`「视觉-语言-动作模型」← 5.2，`ai-for-research` ← 7.4，`agi-asi`「怎么衡量」← 6.2 |

测试（`src/widgets/start/map.test.tsx`）守着：每一章都有一行，用到的章都存在，**每条边都指向排在前面的章**（这节课讲的规矩），只有序章和数学补给什么都不用。

写法提醒：

- 「用到」只说「这一章要用到那一章讲的东西」，不说「不学那一章就完全看不懂」，也不说这是唯一的读法。实验标「示意」，`Source` 的 `detail` 和「哪里会错」都说清楚。
- 「1.3 不一定要神经网络」后面没有哪一章直接用到它：这是表里的事实，实验如实显示「后面没有哪一章直接用到它」。不因此说它是选修（A17）。
- 「Agent 的解剖」直接用到 3 章，顺着往回找一共 14 章、最远到数学补给（`upstream`，测试断言）。这是 `<Predict>` 押的东西：片子只讲「每一章用到的都在它前面」和「第七阶段把模型放进循环、接上工具做成 Agent」，不讲 Agent 往回连到哪里（`film.test.ts` 断言旁白没有提到）。

## D. 数学自测题（`math-check.ts`）

每题考数学补给一节的核心问题（OUTLINE「预备」表的「回答的问题」）。数都由代码算，测试断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| M1 | 点积是同一个位置上的数相乘再相加：(3, 1)·(1, 2) = 3×1 + 1×2 = 5；只相乘不相加得 (3, 2)；四个数全加是 7 | 定论 | `docs/facts/math/vectors.md` 第 4 条（Strang 11.1 Definition 2）；甲乙就是 `math/vectors` 的 `JIA`、`YI_START`；引擎 `dot` | 开 | 自测 1 |
| M2 | 矩阵乘向量：每一行和向量做点积，得到一个新向量；第一行 (1, 2)、第二行 (0, 1) 乘 (1, 1) 得 (3, 1)；把列当行算得 (1, 3)；结果是向量不是一个数 | 定论 | DLB 2.2：「We can think of the matrix product C = AB as computing $C_{i,j}$ as the dot product between row i of A and column j of B」；引擎 `matVec`「W·x: one dot product per row of W」 | 开 | 自测 2 |
| M3 | f(x) = x² 的导数是 2x，在 x = 3 是 6；导数为正时，往小的方向挪一小步 f 变小：f(2.9) = 8.41 小于 f(3) = 9，f(3.1) = 9.61 更大 | 定论 | 推导 C；B3（沿导数的反方向挪） | 推导、开 | 自测 3 |
| M4 | 链式法则：y = (2x + 1)²，dy/dx = 2(2x + 1) × 2，在 x = 1 是 6 × 2 = 12；只算外层得 6，只算里层得 2 | 定论 | 推导 D | 推导 | 自测 4 |
| M5 | 一个分布里所有可能的概率加起来等于 1：0.5 + 0.3 + p = 1，p = 0.2 | 定论 | DLB 3.3.1：「$\sum_{x} P(x) = 1$. We refer to this property as being normalized.」 | 开 | 自测 5 |
| M6 | 信息量 $I = -\log P$；以 2 为底时单位是比特：概率 1/2 是 1 比特，1/8 是 3 比特（1/8 = (1/2)³）；不和概率成反比（成反比会是 4） | 定论 | DLB 3.13：「we define the self-information of an event x = x to be $I(x) = -\log P(x)$」；同节：「Other texts use base-2 logarithms and units called bits or shannons」。推导 E | 开、推导 | 自测 6 |
| M7 | 平均值的标准误 = σ/√m（独立同分布的样本）：样本数从 100 变成 400，标准误变成 √(100/400) = 一半 | 定论 | DLB 5.4.2：「The standard error of the mean is given by $\mathrm{SE}(\hat\mu_m) = \sqrt{\mathrm{Var}[\frac1m\sum x^{(i)}]} = \frac{\sigma}{\sqrt m}$」。推导 F（从一大批数据里随机抽、远小于总量时按独立同分布算） | 开、推导 | 自测 7 |
| M8 | 每个数随机取 ±1 的两个 d 维向量，夹角的余弦是 $\frac1d\sum_i a_i b_i$，均值 0、标准差 $1/\sqrt d$；d = 300 时标准差约 0.058，夹角集中在 90° 附近。用种子 20261208 抽 1000 对，夹角在 80°–100° 之间的比例、最小和最大夹角由 `H_ANGLES` 算出，测试断言比例大于 90% | 定论 | 推导 G；`math-check.ts` 的 `H_ANGLES` | 推导 | 自测 8 |
| M9 | 在平面上随机取两个方向（各自均匀分布），夹角在 0° 到 180° 之间均匀分布：什么角度都可能 | 定论 | 推导 H | 推导 | 自测 8 的提示 |

## E. 实验、正文和片子里的数（代码算，测试守着）

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 120 节、25 章、8 个阶段、数学补给 8 节 | `SHAPE`（数目录） | `map.test.tsx`、`film.test.ts` |
| N2 | 110 节写 10 分钟 | `SHAPE.tenMinutes` | `map.test.tsx`（过半），`film.test.ts` |
| N3 | 「注意力」直接用到 4 章：数学补给、1.2、2.3、3.1，各在一个阶段 | `upstream("attention", false)` | 两个测试文件 |
| N4 | 「Agent 的解剖」直接用到 3 章（生成与推理、后训练、提示与上下文），顺着往回找 14 章，最远到数学补给 | `upstream("agent", …)`、`farthest` | `map.test.tsx` |
| N5 | 第二阶段起的每一章，顺着往回找都连到 1.1 | `REACH_FIRST` = 第二阶段起的章数 | `map.test.tsx` |
| N6 | 小网络 105 个参数 | 引擎 `new ScalarMLP([2, 8, 8, 1], rng).parameters().length` | `film.test.ts` |
| N7 | 片子第二章那条直线和它的损失：`fit/loss` 的 12 个点、起点 A、学习率 0.1 的梯度下降路径和损失 | `@/widgets/fit/descent` 的 `STARTS.A`、`advance`、`lossAt`（`fit/gradient-descent` 实验的同一份） | `film.test.ts` |
| N8 | 「我的模型」六站所在的节和阶段 | `MY_MODEL_ON_MAP` | 两个测试文件 |
| N9 | 自测题的数：5、(3, 1)、6、12、0.2、3 比特、一半、夹角比例 | `CHECK_NUMBERS` | `map.test.tsx` |
| N10 | 片子里「床前看月光」五个字：《全唐诗》版《静夜思》第一句，取自 `public/data/corpus/tang-wujue.json` | 测试读这个文件找到这首 | `film.test.ts` |

## 推导

### 推导 A：`ScalarMLP([2, 8, 8, 1])` 有 105 个参数（B6）

全连接层从 $n_{\text{in}}$ 到 $n_{\text{out}}$：每个输出神经元 $n_{\text{in}}$ 个权重加 1 个偏置，共 $(n_{\text{in}}+1)\,n_{\text{out}}$。三层：$(2+1)\times8 + (8+1)\times8 + (8+1)\times1 = 24 + 72 + 9 = 105$。引擎 `Neuron` 每个有 `w`（$n_{\text{in}}$ 个）和 `b`（1 个），`parameters()` 把它们排在一起，测试直接数。

### 推导 B：语言模型的目标就是交叉熵（B14）

GPT-1 最大化 $\sum_i \log P(u_i \mid \text{前文})$。除以位置数再取负号，等价于最小化 $\frac1N\sum_i -\log P(u_i \mid \text{前文})$。每个位置的「真实分布」把概率 1 放在真实的下一个 token 上，交叉熵 $H(P,Q) = -\mathbb E_{x\sim P}\log Q(x)$ 就只剩 $-\log Q(\text{真实 token})$。所以「最大化对数似然」和「最小化平均交叉熵」是同一个目标。

### 推导 C：f(x) = x² 在 3 处（M3）

$f'(x) = 2x$，$f'(3) = 6 > 0$。$f(2.9) = 8.41 < 9 = f(3) < 9.61 = f(3.1)$。

### 推导 D：链式法则（M4）

令 $u = 2x+1$，$y = u^2$。$dy/du = 2u$，$du/dx = 2$，$dy/dx = 2u \cdot 2 = 4(2x+1)$。$x = 1$ 时 $u = 3$，$dy/du = 6$，$dy/dx = 12$。

### 推导 E：信息量（M6）

$-\log_2(1/2) = 1$，$-\log_2(1/8) = -\log_2(2^{-3}) = 3$。$\log$ 把连乘变成相加：$1/8 = (1/2)^3$，所以信息量是 3 个 1 比特。若误以为和概率成反比：$1 \times \frac{1/2}{1/8} = 4$。

### 推导 F：标准误随 √n 变小（M7）

$x_1, \dots, x_n$ 独立同分布、方差 $\sigma^2$：$\mathrm{Var}(\bar x) = \frac{1}{n^2}\sum \mathrm{Var}(x_i) = \sigma^2/n$，标准误 $\sigma/\sqrt n$。$n$ 从 100 到 400，比值 $\sqrt{100/400} = 1/2$。从有限的一大批数据里不放回地抽，方差还要乘 $(N-n)/(N-1)$，$N$ 远大于 $n$ 时接近 1，题目说「一大批」就是这个条件。

### 推导 G：高维的随机 ±1 向量几乎垂直（M8）

$a_i, b_i$ 独立、各以 1/2 概率取 ±1。乘积 $s_i = a_i b_i$ 也以 1/2 概率取 ±1，均值 0、方差 1，各 $i$ 独立。两个向量长度都是 $\sqrt d$，$\cos\theta = \frac{a\cdot b}{d} = \frac1d\sum s_i$：均值 0，方差 $1/d$，标准差 $1/\sqrt d$。$d = 300$ 时 $1/\sqrt{300} \approx 0.0577$；$\cos 80° \approx 0.174$，约 3 个标准差，所以绝大多数夹角在 80°–100° 之间（具体比例由代码数）。

### 推导 H：平面上两个随机方向的夹角（M9）

两个方向角 $\alpha, \beta$ 独立、在 $[0, 2\pi)$ 上均匀，差 $\alpha - \beta$（模 $2\pi$）也在 $[0, 2\pi)$ 上均匀；夹角是它折到 $[0, \pi]$ 上，所以在 0° 到 180° 之间均匀。题目里「纸上画两个随机的箭头」指的就是这种取法。

## 写法提醒

- 这节课的「阶段、章、节」只指课程的结构；「站」只用在「我的模型」的六站上（`MyModelCard` 写的是「第 n 站，共 6 站」）。地图上的单位一律说「章」「节」，不说「站」，免得一个词两个意思。
- 「训练神经网络用的都是这个循环」只说神经网络（第 5 条）。决策树（1.3）、Q 学习的查表更新（4.3 `q-learning`）不是梯度下降，不说「后面所有的训练都是梯度下降」。
- 「我的模型」六站：不说「一站比一站大」（第六站是同一个小 GPT 接着训练，不换模型），只说「换的是带旋钮的函数，训练的循环不换」。
- 「后训练把续写机变成助手」按 InstructGPT 的说法：指令微调加 RLHF。ChatGPT 那条是一家公司的做法，只用来支撑「对话的示范」；不写「所有助手都这样训练」。
- 「文生图要先把提示词变成向量」：LDM 用 Transformer 做文本编码器，但不写「所有文生图都用 Transformer」。
- `Agent` 一条用「一个常用的说法」的语气（第 24 条是一家公司的工程文章）。画面上「Agent：循环里的模型」是 `agent/loop` 那一课的标题说法，旁白只说「放进循环、接上工具，做成 Agent」。
- 片子第三章「续写」和「助手」两栏是示意：续写一栏接的是原诗，助手一栏的问答是写的，答案（李白的《静夜思》）按第 29 条；两处都在画面上标「示意」。「一串数字」的格子颜色是带种子的随机数，只表示「一串数」，标「示意」。
- 自测题的正确选项分散在不同位置（`ANSWER_AT`），不都放第一个。
