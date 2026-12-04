# 模型层调研：从预训练到前沿（事实底稿种子）

> 调研日期：2026-12-05。范围：拼成 Transformer / 预训练 / 生成与推理 / 强化学习 / 后训练 / 扩散与生成模型 / 多模态 / 可解释性 / 评测 / 前沿。
>
> **核实标记**
> - **[开]**：本次实际打开了一手页面。对 arXiv 论文，默认指打开了摘要页（标题、作者、首次提交日期、摘要均已核对）；标 **[开·正文]** 的表示读到了正文（HTML 全文的相关段落）。
> - **[摘]**：只看到搜索摘要或二手转述，没打开一手来源。
> - **[未核实]**：这次没打开。条目里的 arXiv 号、年份是凭记忆写的，**写进课程前要逐条打开核对**。
>
> 规则：年份、数字、归属只有 [开] 才能当事实写。[开] 只保证摘要页上那几项；正文里的具体数字只有 [开·正文] 才算核过。

---

## A. 对照权威大纲

### A.1 各课现在讲什么（均为 [开]，课程主页）

| 课程 | 学期 | 与本范围相关的讲次和顺序 | 篇幅观察 |
|---|---|---|---|
| **Stanford CS336** 从零做语言模型 · https://cs336.stanford.edu/ | 2026 春 | 1 概览+分词 → 2 PyTorch 与资源核算 → 3 架构与超参 → 4 注意力替代方案 + MoE → 5–8 GPU / 内核 / 并行（4 讲）→ 9 scaling laws → 10 推理 → 11 scaling laws（续）→ 12 评测 → 13–14 数据（来源；过滤、去重、配比、合成数据）→ 15 中期/后训练：SFT/RLHF → 16 后训练：RLVR → 17 对齐：多模态 → 2 讲嘉宾 | 19 讲。系统 4 讲、数据 2 讲、scaling 2 讲、后训练 2 讲，评测和推理各 1 讲；作业 A5 做 SFT + 数学推理 RL（DPO 可选） |
| **Stanford CS224n** · https://web.stanford.edu/class/cs224n/ | 2026 冬 | 词向量 → 反向传播 → 语言模型与 RNN → Transformer → **预训练**（规模、系统、数据）→ **后训练**（RLHF、SFT、DPO）→ 高效适配（提示 + PEFT）→ Agent、工具、RAG → **基准与评测** → **推理 ×2** → 分词与多语言（嘉宾）→ **可解释性**（嘉宾）→ 风险 → 多模态（嘉宾）→ Tinker 与「LoRA Without Regret」（嘉宾 John Schulman）→ 2026 开放问题 | 19 讲。预训练、后训练各只 1 讲，推理（reasoning）给了 2 讲；评测单独 1 讲 |
| **Stanford CS231n** · https://cs231n.stanford.edu/schedule.html | 2026 春 | …注意力与 Transformer（第 8 讲）→ 检测分割 → 视频理解 → 大规模分布式训练 → **自监督**（对比学习）→ **生成模型 1**（VAE、GAN、自回归）→ **生成模型 2：扩散** → 3D 视觉 → **视觉与语言** → **世界模型**（嘉宾）→ 以人为本的 AI | 18 讲。扩散只有 1 讲，放在 VAE/GAN/自回归之后；没有机器人 / 具身专讲 |
| **D2L 英文版** · https://d2l.ai/ | 版本 2026.12.02（页面日期 2026-12-03） | 新第 11 章 Transformer：11.1 Transformer block、11.2 只解码语言模型（GPT）、11.3 KV 缓存与缓存压缩、11.4 编码器、解码器与交叉注意力、11.6 scaling laws、11.7 MoE；第 12 章状态空间模型；第 14–15 章强化学习（含 15.3 KL 正则策略优化、15.8 序列生成的 RL）；第 17 章扩散；第 26 章「动力学：微分方程与生成流」 | 「Language Models」部分（18–19 章）**仍是第一版 NLP 内容，页面写明新章还在写**。11.5 节标题这次没读到 |
| **李宏毅 ML 2026 春** · https://speech.ee.ntu.edu.tw/~hylee/ml/2026-spring.php | 2026 春 | AI Agent ×2（开场就讲）→ 模型架构深入：加速推理（Flash Attention、KV 缓存）→ 模型架构深入：超长输入（位置编码）→ 怎么教模型 ×2 → 模型自我成长 ×2 → 语音语言模型 | 作业：恶意指令防御、Agent 当 AI 工程师、**LLM 快速推理**、**训练 Transformer**、**不遗忘的微调**、**模型编辑**、**模型合并**、**测试时扩展**、**流匹配**、语音 LM。没有单独的 RL、可解释性、评测讲次（讲次和主题的对应部分是从标题推断的） |
| 李宏毅 生成式 AI 与机器学习导论 2025 秋 · https://speech.ee.ntu.edu.tw/~hylee/GenAI-ML/2025-fall.php | 2025 秋 | 作业含「分析内部运作机制」（可解释性）、RAG、提示攻击防御 | [摘]，没打开课表 |

没核实：其他同样权威的课（如 MIT 6.S184 流匹配与扩散、Berkeley CS285 深度强化学习），本次没打开，不列。

### A.2 你的划分：漏了什么、顺序、哪节不值得单独成节

**漏了（按优先级）**

1. **在线策略蒸馏（on-policy distillation）应当单列一节。** 2025–2026 年公开了方法的几个旗舰模型都用它把多个专家合成一个模型：Qwen3 的 strong-to-weak distillation [开·正文]，DeepSeek-V4 先训各领域专家（SFT + GRPO），再用反向 KL 在线蒸馏成一个统一模型 [开·正文]，Kimi K3 的多教师在线蒸馏 MOPD [开·正文]。现在「蒸馏与合成数据」那一节盖不住这个。
2. **RLVR（可验证奖励的强化学习）应当和 RLHF 分开讲。** CS336 把 RLHF 和 RLVR 分成两讲 [开]；DeepSeek-R1 的核心就是 RLVR [开]。
3. **混合注意力 / 线性注意力不能只放在「前沿」。** 2026 年的开源旗舰已经在用：Kimi K3 用 3 层 KDA 配 1 层 Gated MLA [开·正文]，DeepSeek-V4 用压缩稀疏注意力 CSA 加重压缩注意力 HCA [开·正文]，Gemma 4 交替用滑动窗口层和全局层 [摘]，gpt-oss 交替用带状窗口层和稠密层 [开·正文]。「现代大模型改了什么」一节要讲到这一层。
4. **多 token 预测（MTP）与投机解码。** DeepSeek-V4 [开·正文]、Kimi K3 [开·正文]、Gemma 4 [摘] 都把 MTP 头复用为投机解码的草稿模型。建议放进「生成与推理」。
5. **长上下文与位置编码外推**（YaRN、NoPE、部分 RoPE）。李宏毅专讲一次 [开]；gpt-oss 用 YaRN 把上下文扩到 131,072 [开·正文]；Kimi K3 的 MLA 层不加位置编码（NoPE）[开·正文]。
6. **灾难性遗忘、模型合并与编辑。** 李宏毅 2026 春有三份作业专门做这个 [开]，也和「持续学习」前沿题直接相连。
7. **分词。** CS336 第 1 讲、CS224n 嘉宾讲 [开]。如果分词不在你这一段（可能在前面的 NLP 章），请确认有人覆盖。
8. **奖励作弊与思维链可监控性。** 推理模型一节需要（Chen et al. 2025 [开]）。

**顺序**

- 「评测」放在最后偏晚。CS336 把评测放在 scaling 之后、数据之前 [开]；CS224n 放在后训练、Agent 之后，推理之前 [开]。建议把「分数的统计噪声」拆一小节前置到预训练章（讲 scaling 曲线和对比实验时就要用），其余留在评测章。
- 「强化学习」放在「后训练」之前是对的（D2L 也是先 RL、再讲序列生成的 RL [开]）。
- 「扩散」放在「多模态」之前是对的（CS231n：生成模型 → 视觉与语言 → 世界模型 [开]）。
- 「可解释性」放在评测之前可以；CS224n 放在推理之后 [开]。

**可以合并、不必单独成节**

- 「三种形态（只编码 / 只解码 / 编码加解码）」并进 block 一节或「参数都在哪」一节；D2L 用 11.2 和 11.4 两节讲完 [开]。
- 「聊天模板」并进指令微调。
- 「Q 学习」可以和「奖励 / 策略 / 价值」合成一节；大模型 RL 不走 Q 学习这条线。
- 「logit lens」并进「探针」一节。
- 「从 AlphaGo 到大模型里的 RL」更适合当作 RL 章的收尾故事，而不是独立的方法节。

---

## B. 每章一手来源清单

### B.0 历史归属：最容易写错的地方

| 主题 | 稳妥写法 | 来源与核实 |
|---|---|---|
| **反向传播** | 反向模式自动微分最早由 Linnainmaa 在 1970 年的硕士论文中发表；Werbos 1974 年的博士论文有初步讨论，1982 年首次把它用到神经网络；**Rumelhart、Hinton、Williams 1986 年在 Nature 上的论文让它在神经网络领域普及**，并展示了隐藏层能学到有用的表示。**不要写「1986 年发明了反向传播」。** | Schmidhuber《Who invented backpropagation?》https://people.idsia.ch/~juergen/who-invented-backpropagation.html [开，**有立场的二手来源**：作者长期主张被低估的优先权，课程宜写「通常认为…，Schmidhuber 等人指出…」]；Rumelhart, Hinton, Williams, "Learning representations by back-propagating errors", *Nature* 323:533–536, 1986 [摘，Nature 页需登录没打开] |
| **注意力机制** | 神经机器翻译中的（加性）注意力：**Bahdanau、Cho、Bengio，arXiv 2014-09-01**（ICLR 2015）。「Attention Is All You Need」（Vaswani 等，**2017-06-12**）的贡献是**完全去掉循环、只用（自）注意力**，不是发明注意力。争议：Schmidhuber 主张 1991 年的 fast weight programmers 等价于线性化的自注意力（见 Schlag et al. 2021，2102.11174 [未核实]）。 | 1409.0473 [开]；1706.03762 [开] |
| **扩散模型** | **Sohl-Dickstein 等 2015-03-12** 首次提出（借非平衡热力学，前向加噪、学反向过程）；**Song & Ermon 2019-07-12** 走得分匹配路线；**Ho、Jain、Abbeel 2020-06-19（DDPM）** 让它在图像质量上真正可用，并指出它与去噪得分匹配 + 朗之万动力学的联系；**Song 等 2020-11-26** 用 SDE 把两条线统一。**不要写「DDPM 发明了扩散模型」。** | 1503.03585 [开]；1907.05600 [开]；2006.11239 [开]；2011.13456 [开] |
| **word2vec** | Mikolov 等两篇：**2013-01-16**「Efficient Estimation…」（提出两种架构，即通常说的 CBOW 和 skip-gram，摘要页没写名字）和 **2013-10-16**「Distributed Representations…」（负采样、短语）。词向量 / 神经语言模型更早：Bengio 等 2003（JMLR）[未核实]，Collobert & Weston 2008 [未核实]。 | 1301.3781 [开]；1310.4546 [开] |
| **残差连接** | **Highway Networks（Srivastava、Greff、Schmidhuber，2015-05-03）早于 ResNet（He 等，2015-12-10）约 7 个月**，用的是带门控的跳连；ResNet 用的是无门控的恒等跳连，并赢得 ILSVRC 2015。争议：Schmidhuber 认为思想可追溯到 LSTM 的恒定误差流（Hochreiter 1991 / 1997）[未核实]。 | 1505.00387 [开]；1512.03385 [开] |
| **归一化** | BatchNorm：Ioffe & Szegedy，**2015-02-11**；LayerNorm：Ba、Kiros、Hinton，**2016-07-21**；RMSNorm：Zhang & Sennrich，**2019-10-16**。BatchNorm 原文的解释「减少内部协变量偏移」被 Santurkar 等 2018 质疑，见 D 节。 | 1502.03167 [开]；1607.06450 [开]；1910.07467 [开]；1805.11604 [开] |
| **scaling laws** | Kaplan 等 2020-01-23 与 Hoffmann 等（Chinchilla）2022-03-29 给出的「算力最优配比」不同；Porian 等 2024 把差异归因于三个实验设置因素。**不要把 Kaplan 的结论当成现行结论。** | 2001.08361 [开]；2203.15556 [开]；2406.19146 [开] |
| **RLHF** | 从人类成对偏好学奖励：**Christiano 等 2017-06-12**（Atari / MuJoCo，不是语言模型）；用于语言模型摘要：Stiennon 等 2020（2009.01325）[未核实]；指令跟随三步法：**InstructGPT，2022-03-04**。 | 1706.03741 [开]；2203.02155 [开] |
| **GRPO** | 首次出现在 **DeepSeekMath（2024-02-05）**，不是 DeepSeek-R1。 | 2402.03300 [开] |

### B.1 拼成 Transformer

| # | 标题 | 作者 · 年份 | 链接 | 核心论点（转述） | 核实 |
|---|---|---|---|---|---|
| 1 | Attention Is All You Need | Vaswani 等 · 2017 | https://arxiv.org/abs/1706.03762 | 去掉循环和卷积，只靠注意力 + 前馈层堆叠做序列转换 | [开] |
| 2 | Deep Residual Learning for Image Recognition | He 等 · 2015 | https://arxiv.org/abs/1512.03385 | 让层学「相对输入的残差」，使 152 层网络可训 | [开] |
| 3 | Layer Normalization | Ba, Kiros, Hinton · 2016 | https://arxiv.org/abs/1607.06450 | 在单个样本内部、跨神经元求统计量，训练和推理计算一致 | [开] |
| 4 | Root Mean Square Layer Normalization | Zhang, Sennrich · 2019 | https://arxiv.org/abs/1910.07467 | 去掉均值中心化只按均方根缩放，效果相当、更快 | [开] |
| 5 | On Layer Normalization in the Transformer Architecture（Pre-LN） | Xiong 等 · 2020 | https://arxiv.org/abs/2002.04745 | 把 LayerNorm 移到子层之前，梯度更稳，可去掉 warmup | [未核实] |
| 6 | GLU Variants Improve Transformer | Shazeer · 2020 | https://arxiv.org/abs/2002.05202 | 前馈层用门控线性单元（如 SwiGLU）效果更好；作者明说不给解释 | 标题 / 作者 / 年份 [摘]（PDF 没解析出来）；结尾那句「divine benevolence」没核实原文 |
| 7 | RoFormer: Rotary Position Embedding | Su 等 · 2021 | https://arxiv.org/abs/2104.09864 | 用旋转把相对位置编进 q·k 内积 | [未核实] |
| 8 | Fast Transformer Decoding（MQA）/ GQA | Shazeer 2019；Ainslie 等 2023 | https://arxiv.org/abs/1911.02150 ；https://arxiv.org/abs/2305.13245 | 多个查询头共享（或分组共享）K/V，缩小 KV 缓存 | [未核实] |
| 9 | Outrageously Large Neural Networks（稀疏门控 MoE） | Shazeer 等 · 2017 | https://arxiv.org/abs/1701.06538 | 门控网络为每个 token 选少数专家，参数量大而每 token 计算量小 | [未核实]；MoE 思想更早见 Jacobs 等 1991 [未核实] |
| 10 | A Mathematical Framework for Transformer Circuits（残差流视角） | Elhage 等 · 2021 | https://transformer-circuits.pub/2021/framework/index.html | 把残差流看成各层读写的共享通道 | [未核实] |
| 11 | Kimi Linear | Kimi Team · 2025-10-30 | https://arxiv.org/abs/2510.26692 | KDA（细粒度门控的 Gated DeltaNet）与 MLA 逐层混合；1M 上下文时 KV 缓存最多少 75% | [开] |

**现代开源模型实际用的组件**（出处为它们自己的报告 / 模型卡）

| 模型（发布） | 归一化 | 激活 | 位置编码 | 注意力 | MoE | 核实 |
|---|---|---|---|---|---|---|
| **Qwen3**（报告 2025-05-14，https://arxiv.org/abs/2505.09388） | RMSNorm 前置；新增 QK-Norm，去掉 QKV bias | SwiGLU | RoPE | GQA（235B：64 查询头 / 4 KV 头） | 128 个专家、每 token 激活 8 个、**无共享专家**；全局 batch 负载均衡损失 | [开·正文] |
| **gpt-oss-120b / 20b**（模型卡 2025-08-08，https://arxiv.org/abs/2508.10925） | RMSNorm，前置（pre-LN） | 门控 SwiGLU 变体（带截断和残差，作者称「不常规」） | RoPE；稠密层用 YaRN 扩到 131,072 | 带状窗口（128 token）与稠密层交替；GQA（64 查询头、8 KV 头）；每头一个可学习的「注意力 sink」 | 128 / 32 个专家，top-4；MoE 权重用 MXFP4 | [开·正文] |
| **DeepSeek-V4 Pro / Flash**（预览报告，页面印 2026-04-26，arXiv 2606.19348，https://arxiv.org/abs/2606.19348） | 查询头和压缩 KV 上加 RMSNorm；块级归一化位置没读到 | 专家内 SwiGLU；路由打分用 Sqrt(Softplus) | 部分 RoPE（最后 64 维） | CSA（压缩 + DeepSeek 稀疏注意力）与 HCA（重压缩、稠密）交替；共享 KV 的 MQA；滑动窗口分支；注意力 sink | DeepSeekMoE（细粒度路由专家 + 共享专家），无辅助损失的负载均衡；前几层用哈希路由；保留 MTP；残差流用 mHC（流形约束超连接）加宽 | [开·正文]（只读了前 40% 正文） |
| **Kimi K3**（报告 v2 2026-08-07，权重 2026-07-27 [摘]，https://arxiv.org/abs/2607.24653） | 专家聚合后、KDA 输出处用 RMSNorm | **SiTU-GLU**（对两路都软截断，取代 SwiGLU） | MLA 层 **NoPE**（不用位置编码），由 KDA 层负责位置敏感的混合 | 3 层 KDA : 1 层 Gated MLA（共 69 KDA + 24 MLA）；**Attention Residuals**（每层用可学习查询对之前各层输出做注意力） | 896 个路由专家、激活 16 个 + 2 个共享专家；分位数均衡 | [开·正文] |
| **Gemma 4**（2026-04 发布 [摘]；技术报告 2026-07-02，https://arxiv.org/abs/2607.02770） | 沿用 Gemma 3 的前后双 RMSNorm、QK-Norm [摘] | — | — | 滑动窗口（512 / 1024）与全局层交替，最后一层总是全局 [摘] | 有稠密款和 MoE 款（26B 总参 / 3.8B 激活）[开·摘要]；MoE 是加在 MLP 旁边、两路求和 [摘，Raschka 二手] | 摘要 [开]，细节 [摘] |
| **Qwen3.5**（2026） | — | — | — | Gated DeltaNet : 门控注意力 = 3:1 [摘，来自第三方论文] | 混合注意力 MoE [摘，来自 Qwen3.5-Omni 报告 2604.15804] | **没找到主模型的官方技术报告** |

**要点**：到 2026 年下半年，「RMSNorm + SwiGLU（或变体）+ RoPE（或部分 RoPE / NoPE）+ GQA / MLA + 细粒度 MoE」是共同底座；分歧在注意力：滑动窗口与全局混合、稀疏 / 压缩注意力、线性注意力混合三条路线并存。

### B.2 预训练

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | A Neural Probabilistic Language Model | Bengio 等 · 2003 | https://www.jmlr.org/papers/v3/bengio03a.html | 用神经网络加分布式词表示做语言模型 | [未核实] |
| 2 | Scaling Laws for Neural Language Models | Kaplan 等 · 2020 | https://arxiv.org/abs/2001.08361 | 损失随参数、数据、算力呈幂律下降 | [开] |
| 3 | Training Compute-Optimal LLMs（Chinchilla） | Hoffmann 等 · 2022 | https://arxiv.org/abs/2203.15556 | 固定算力下模型和数据应同比例扩大；70B 的 Chinchilla 用与 280B Gopher 相同的算力、约 4 倍数据，胜过 Gopher | [开] |
| 4 | Resolving Discrepancies in Compute-Optimal Scaling | Porian 等 · 2024 | https://arxiv.org/abs/2406.19146 | Kaplan 和 Chinchilla 的分歧来自末层计算、warmup、优化器调参；修正后与 Chinchilla 一致 | [开] |
| 5 | Language Models are Few-Shot Learners（GPT-3） | Brown 等 · 2020 | https://arxiv.org/abs/2005.14165 | 规模足够大时，提示里给几个例子就能做新任务（上下文学习） | [未核实] |
| 6 | In-context Learning and Induction Heads | Olsson 等 · 2022 | https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html | 归纳头的形成与上下文学习能力同步出现 | [未核实] |
| 7 | Emergent Abilities of LLMs | Wei 等 · 2022 | https://arxiv.org/abs/2206.07682 | 有些能力在小模型上接近随机，过了某个规模突然出现 | [未核实] |
| 8 | Are Emergent Abilities of LLMs a Mirage? | Schaeffer, Miranda, Koyejo · 2023 | https://arxiv.org/abs/2304.15004 | 「涌现」多由不连续的度量造成，换成连续度量就变平滑 | [开] |
| 9 | Deduplicating Training Data Makes LMs Better | Lee 等 · 2021 | https://arxiv.org/abs/2107.06499 | 去重减少逐字背诵、提升效率 | [未核实] |
| 10 | The FineWeb Datasets / DataComp-LM | Penedo 等 2024；Li 等 2024 | https://arxiv.org/abs/2406.17557 ；https://arxiv.org/abs/2406.11794 | 公开 Common Crawl 清洗流程和消融；基于模型的质量过滤很关键 | [未核实] |

### B.3 生成与推理

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | The Curious Case of Neural Text Degeneration（top-p） | Holtzman 等 · 2019 | https://arxiv.org/abs/1904.09751 | 最大似然解码会退化；核采样截断低概率尾部 | [未核实] |
| 2 | Why Language Models Hallucinate | Kalai, Nachum, Vempala, Zhang · 2025-09-04 | https://arxiv.org/abs/2509.04664 | 训练和评测「奖励猜测、不奖励承认不确定」，幻觉源自二分类式的统计误差；建议改评分方式 | [开] |
| 3 | Efficient Memory Management for LLM Serving（PagedAttention / vLLM） | Kwon 等 · 2023 | https://arxiv.org/abs/2309.06180 | 像虚拟内存一样分页管理 KV 缓存，提高批处理吞吐 | [未核实] |
| 4 | Fast Inference via Speculative Decoding | Leviathan 等 · 2022 | https://arxiv.org/abs/2211.17192 | 小模型起草、大模型并行验证，输出分布不变 | [未核实] |
| 5 | FlashAttention | Dao 等 · 2022 | https://arxiv.org/abs/2205.14135 | 按块计算注意力、减少显存读写（只需讲概念） | [未核实] |
| 6 | GPTQ / LLM.int8() | Frantar 等 2022；Dettmers 等 2022 | https://arxiv.org/abs/2210.17323 ；https://arxiv.org/abs/2208.07339 | 训练后量化到低比特；离群特征要单独处理 | [未核实] |
| 7 | gpt-oss 模型卡（MXFP4） | OpenAI · 2025 | https://arxiv.org/abs/2508.10925 | MoE 权重约 4.25 bit / 参数，120b 可放进单张 80GB GPU | [开·正文] |
| 8 | DeepSeek-V4 / Kimi K3（KV 缓存压缩、MTP 当草稿、FP4 量化感知训练） | 2026 | 见 B.1 | 1M 上下文下，V4-Pro 的单 token 推理 FLOPs 是 V3.2 的 27%、KV 缓存是 10%（作者自报） | [开·正文] |

### B.4 强化学习

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | Reinforcement Learning: An Introduction（第 2 版） | Sutton & Barto · 2018 | http://incompleteideas.net/book/the-book-2nd.html | 奖励、策略、价值、TD 学习的标准框架 | [未核实] |
| 2 | Q-learning | Watkins & Dayan · 1992（Watkins 博士论文 1989） | *Machine Learning* 8:279–292 | 离策略 TD 控制，收敛性证明 | [未核实] |
| 3 | REINFORCE | Williams · 1992 | *Machine Learning* 8:229–256 | 策略梯度的似然比估计 | [未核实] |
| 4 | Human-level control through deep RL（DQN） | Mnih 等 · 2015 | *Nature* 518 | 神经网络 + Q 学习玩 Atari | [未核实] |
| 5 | AlphaGo / AlphaGo Zero | Silver 等 · 2016 / 2017 | *Nature* 529 / 550 | 人类棋谱监督 + 自我对弈 RL + 搜索；Zero 版不用人类棋谱 | [未核实] |
| 6 | Proximal Policy Optimization | Schulman 等 · 2017-07-20 | https://arxiv.org/abs/1707.06347 | 用截断的重要性比限制每步策略更新 | [开] |
| 7 | DeepSeekMath（GRPO） | Shao 等 · 2024-02-05 | https://arxiv.org/abs/2402.03300 | PPO 变体，用组内相对奖励代替价值网络，省显存 | [开] |
| 8 | D2L 第 14–15 章 | Zhang 等 | https://d2l.ai/ | 可作教学参照（含 KL 正则策略优化、序列生成的 RL） | [开] |

### B.5 后训练

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | Finetuned Language Models Are Zero-Shot Learners（FLAN） | Wei 等 · 2021 | https://arxiv.org/abs/2109.01652 | 用大量指令模板化任务微调，提升零样本能力 | [未核实] |
| 2 | Deep RL from Human Preferences | Christiano 等 · 2017 | https://arxiv.org/abs/1706.03741 | 人类对轨迹片段成对比较 → 学奖励 → RL | [开] |
| 3 | Training LMs to Follow Instructions with Human Feedback（InstructGPT） | Ouyang 等 · 2022-03-04 | https://arxiv.org/abs/2203.02155 | SFT → 奖励模型 → RL 三步；1.3B 的 InstructGPT 在人评中胜过 175B 的 GPT-3 | [开] |
| 4 | Direct Preference Optimization | Rafailov 等 · 2023-05-29 | https://arxiv.org/abs/2305.18290 | 把奖励重新参数化，RLHF 目标变成分类损失，不用 RL 采样 | [开] |
| 5 | Constitutional AI | Bai 等 · 2022 | https://arxiv.org/abs/2212.08073 | 用一组原则让模型自我批评、修改，并用 AI 反馈做偏好训练（RLAIF） | [未核实] |
| 6 | LoRA | Hu 等 · 2021-06-17 | https://arxiv.org/abs/2106.09685 | 冻结原权重，只训练低秩增量，推理无额外延迟 | [开] |
| 7 | Distilling the Knowledge in a Neural Network | Hinton, Vinyals, Dean · 2015 | https://arxiv.org/abs/1503.02531 | 用教师的软标签训练学生 | [未核实] |
| 8 | Self-Instruct | Wang 等 · 2022 | https://arxiv.org/abs/2212.10560 | 让模型自己生成指令数据再微调 | [未核实] |
| 9 | DeepSeek-R1 | DeepSeek-AI · 2025-01-22（v2 2026-01-04；刊于 *Nature* 645:633–638, 2025） | https://arxiv.org/abs/2501.12948 | 纯 RL 不靠人工推理轨迹也能激发反思、验证等推理行为；这些模式可迁移给小模型 | [开]（摘要页没出现「R1-Zero」「GRPO」「蒸馏」字样，这些细节在正文，没读） |
| 10 | Qwen3 技术报告（后训练四阶段） | Qwen Team · 2025 | https://arxiv.org/abs/2505.09388 | 长 CoT 冷启动 → 推理 RL（GRPO）→ 思考模式融合 → 通用 RL；小模型走 strong-to-weak 蒸馏 | [开·正文] |
| 11 | Let's Verify Step by Step（过程奖励） | Lightman 等 · 2023 | https://arxiv.org/abs/2305.20050 | 对每一步打分比只看结果更好 | [未核实] |
| 12 | Scaling LLM Test-Time Compute Optimally | Snell 等 · 2024 | https://arxiv.org/abs/2408.03314 | 推理时多花算力，有时比放大模型更划算 | [未核实] |

**推理模型：哪些公开、哪些不公开**

- 方法完整公开（论文级）：DeepSeek-R1 [开]，Qwen3 [开·正文]，DeepSeek-V4（各领域专家 SFT + GRPO + 领域奖励模型 → 反向 KL 在线蒸馏）[开·正文]，Kimi K3（SFT 冷启动 → 三类领域专家 × 三档推理力度的 RL → 多教师在线蒸馏 MOPD）[开·正文]。
- 部分公开：Kimi K3 **没公开 RL 策略优化算法本身**（指回 K2.5）、预训练 token 数、数据配比 [开·正文]；gpt-oss 只说「大规模蒸馏和强化学习」[开]。
- 闭源模型（OpenAI o 系列、Claude、Gemini 的思考模式）只公开「用 RL 训练模型先想再答」这一层，不公开算法、奖励设计、数据。这一点本次没逐家打开系统卡核对 [未核实]。

**公开的模型行为规范类文档**

- OpenAI **Model Spec**，2026-10-29 版 [开]：权限从高到低依次是 Root、System、Developer、User、Guideline；助手和工具消息、引用的不可信文本默认无权限。页面注明另有更新版，课程引用前查最新版。https://model-spec.openai.com/
- Anthropic **Claude's Constitution** [开]：优先级依次是广义安全、广义合乎伦理、遵守 Anthropic 准则、真正有帮助，整体权衡而非严格排序；文档自述在训练中起关键作用。发布日 2026-01-21（一处来源写 01-22），CC0 许可 [摘]。https://www.anthropic.com/constitution

### B.6 扩散与生成模型

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | Auto-Encoding Variational Bayes（VAE）/ GAN | Kingma & Welling 2013；Goodfellow 等 2014 | https://arxiv.org/abs/1312.6114 ；https://arxiv.org/abs/1406.2661 | 生成模型的另两条路线 | [未核实] |
| 2 | Deep Unsupervised Learning using Nonequilibrium Thermodynamics | Sohl-Dickstein 等 · 2015 | https://arxiv.org/abs/1503.03585 | 扩散模型的起点 | [开] |
| 3 | Generative Modeling by Estimating Gradients of the Data Distribution | Song & Ermon · 2019 | https://arxiv.org/abs/1907.05600 | 得分匹配 + 朗之万采样 | [开] |
| 4 | DDPM | Ho, Jain, Abbeel · 2020 | https://arxiv.org/abs/2006.11239 | 加权变分界训练，图像质量追上 GAN 级别 | [开] |
| 5 | Score-Based Generative Modeling through SDEs | Song 等 · 2020 | https://arxiv.org/abs/2011.13456 | 用 SDE 统一扩散和得分匹配 | [开] |
| 6 | Classifier-Free Diffusion Guidance | Ho & Salimans · 2022 | https://arxiv.org/abs/2207.12598 | 同时训有条件和无条件模型，组合二者实现引导 | [开] |
| 7 | Latent Diffusion Models | Rombach 等 · 2021-12-20 | https://arxiv.org/abs/2112.10752 | 在自编码器的潜空间里做扩散，省算力（Stable Diffusion 的基础） | [开] |
| 8 | Scalable Diffusion Models with Transformers（DiT） | Peebles & Xie · 2022 | https://arxiv.org/abs/2212.09748 | 用 Transformer 替代 U-Net 做去噪网络 | [未核实] |
| 9 | Flow Matching for Generative Modeling | Lipman 等 · 2022-10-06 | https://arxiv.org/abs/2210.02747 | 不用模拟就能训练连续流；最优传输路径比扩散路径更快更好 | [开] |
| 10 | Rectified Flow / Consistency Models | Liu 等 2022；Song 等 2023 | https://arxiv.org/abs/2209.03003 ；https://arxiv.org/abs/2303.01469 | 拉直路径、一步或少步采样 | [未核实] |

### B.7 多模态

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | An Image is Worth 16x16 Words（ViT） | Dosovitskiy 等 · 2020-10-22 | https://arxiv.org/abs/2010.11929 | 标准 Transformer 直接处理图像块，大规模预训练后胜过 CNN | [开] |
| 2 | CLIP | Radford 等 · 2021-02-26 | https://arxiv.org/abs/2103.00020 | 4 亿图文对上做对比学习，可零样本迁移 | [开] |
| 3 | Flamingo | Alayrac 等 · 2022 | https://arxiv.org/abs/2204.14198 | 冻结 LLM + 交叉注意力接入视觉 | [未核实] |
| 4 | Visual Instruction Tuning（LLaVA） | Liu 等 · 2023 | https://arxiv.org/abs/2304.08485 | 视觉编码器 + 投影层 + LLM，用合成的视觉指令数据微调 | [未核实] |
| 5 | Whisper | Radford 等 · 2022 | https://arxiv.org/abs/2212.04356 | 大规模弱监督语音识别 | [未核实] |
| 6 | Gemma 4 技术报告 | Gemma Team · 2026-07-02 | https://arxiv.org/abs/2607.02770 | 12B 款**不用独立编码器**，直接吃原始图像块和音频 | [开·摘要] |
| 7 | Kimi K3（MoonViT-V2 从零用下一 token 预测训练，不从 SigLIP 初始化） | Kimi Team · 2026 | https://arxiv.org/abs/2607.24653 | 原生多模态 MoE | [开·正文] |
| 8 | Genie 4（世界模型） | Google DeepMind · 2026-10-27 | TechCrunch：https://techcrunch.com/2026/10/27/googles-genie-4-world-model-adds-audio-more-realistic-worlds-and-real-time-steering/ | 实时可交互、带音频的生成世界 | [摘]（二手报道，没找到论文） |

### B.8 可解释性

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | Understanding intermediate layers using linear classifier probes | Alain & Bengio · 2016 | https://arxiv.org/abs/1610.01644 | 线性探针 | [未核实] |
| 2 | logit lens / Tuned Lens | nostalgebraist 2020（LessWrong 博文）；Belrose 等 2023 | https://arxiv.org/abs/2303.08112 | 把中间层直接投到词表看「当前猜测」；tuned lens 加可学习的变换 | [未核实] |
| 3 | Toy Models of Superposition | Elhage 等 · 2022 | https://transformer-circuits.pub/2022/toy_model/index.html | 特征数多于维度时以叠加方式存储 | [未核实] |
| 4 | Towards Monosemanticity / Sparse Autoencoders Find Highly Interpretable Features | Bricken 等 2023；Cunningham 等 2023 | https://transformer-circuits.pub/2023/monosemantic-features ；https://arxiv.org/abs/2309.08600 | 用 SAE 把神经元分解成更单义的特征 | [未核实] |
| 5 | Scaling Monosemanticity / Scaling and Evaluating SAEs | Templeton 等 2024；Gao 等 2024 | https://transformer-circuits.pub/2024/scaling-monosemanticity/ ；https://arxiv.org/abs/2406.04093 | SAE 扩到生产级模型 | [未核实] |
| 6 | **Circuit Tracing**（归因图方法） | Ameisen, Lindsey 等 · 2025-03-27 | https://transformer-circuits.pub/2025/attribution-graphs/methods.html | 用跨层转码器（CLT）搭替代模型，为单个提示画出特征级因果图；自承局限：注意力模式被冻结、存在误差节点、在约 50% 的提示上能匹配原模型输出 | [开·正文] |
| 7 | On the Biology of a Large Language Model | Lindsey 等 · 2025 | https://transformer-circuits.pub/2025/attribution-graphs/biology.html | 把归因图用到 Claude 3.5 Haiku 的案例研究 | [未核实] |
| 8 | Verbalizable Representations Form a Global Workspace | Gurnee, Sofroniew 等 · 2026-07-06 | https://transformer-circuits.pub/2026/workspace/index.html | 用「Jacobian lens」找到模型能报告、能操作的一小块表示子空间；作者自承基于它的归因图远不如基于稀疏字典的完整 | [开·正文] |
| **批评** | | | | | |
| 9 | Are Sparse Autoencoders Useful? A Case Study in Sparse Probing | Kantamneni 等 · 2025-02-23 | https://arxiv.org/abs/2502.16681 | 在探测任务上，SAE 不能稳定胜过简单基线 | [开] |
| 10 | SAEs Trained on the Same Data Learn Different Features | Paulo & Belrose · 2025-01-28 | https://arxiv.org/abs/2501.16615 | 换随机种子，特征只有约 30% 重合（某设置下）；SAE 特征不是模型「真正用的」特征清单 | [开] |
| 11 | Negative Results for SAEs on Downstream Tasks（DeepMind 机制可解释性团队） | Smith, Rajamanoharan, …, Nanda · 2025-03 | https://deepmindsafetyresearch.medium.com/negative-results-for-sparse-autoencoders-on-downstream-tasks-and-deprioritising-sae-research-6cadcfc125b9 | 检测有害意图时，SAE 探针不如稠密线性探针；团队降低 SAE 研究优先级 | [摘] |
| 12 | Open Problems in Mechanistic Interpretability | Sharkey 等 · 2025 | https://arxiv.org/abs/2501.16496 | 领域综述与未解问题 | [未核实] |

### B.9 评测

| # | 标题 | 作者 · 年份 | 链接 | 核心论点 | 核实 |
|---|---|---|---|---|---|
| 1 | Adding Error Bars to Evals | Evan Miller · 2024-11-01 | https://arxiv.org/abs/2411.00640 | 把题目看成从更大题目总体中抽样，给出比较两模型、规划样本量的公式 | [开]（具体建议在正文，没读） |
| 2 | Quantifying Variance in Evaluation Benchmarks | Madaan 等 · 2024 | https://arxiv.org/abs/2406.10229 | 种子之间的方差可能和模型差距一样大 | [未核实] |
| 3 | A Careful Examination of LLM Performance on Grade School Arithmetic（GSM1k） | Zhang 等 · 2024-05-01 | https://arxiv.org/abs/2405.00332 | 重做一套同分布新题，部分模型准确率最多掉 8%；能复述 GSM8k 的程度与掉分正相关 | [开] |
| 4 | The Leaderboard Illusion | Singh 等 · 2025-04-29 | https://arxiv.org/abs/2504.20879 | Chatbot Arena 存在私测择优、采样不均，导致分数偏差（例：Llama 4 发布前测了 27 个私有变体） | [开] |
| 5 | Judging LLM-as-a-Judge（MT-Bench） | Zheng 等 · 2023-06-09 | https://arxiv.org/abs/2306.05685 | GPT-4 当裁判与人类一致率超过 80%，与人类之间的一致率相当；有位置、冗长、自我偏好偏差 | [开] |
| 6 | Chatbot Arena | Chiang 等 · 2024 | https://arxiv.org/abs/2403.04132 | 众包成对比较 + Bradley-Terry 排名 | [未核实] |
| 7 | LLM Evaluators Recognize and Favor Their Own Generations | Panickssery 等 · 2024 | https://arxiv.org/abs/2404.13076 | 自我偏好偏差与自我识别能力相关 | [未核实] |
| 8 | Dynabench | Kiela 等 · 2021 | https://arxiv.org/abs/2104.14337 | 基准饱和问题与动态基准 | [未核实] |
| 9 | Measuring AI Ability to Complete Long Software Tasks | Kwa, West 等（METR）· 2025-03-18（v4 2026-07-10） | https://arxiv.org/abs/2503.14499 | 「50% 成功时间跨度」自 2019 年约每 7 个月翻一倍 | [开] |

---

## C. 2026 年下半年的新东西（6 月以后）

| 时间 | 进展 | 为什么课程不该漏 | 核实 |
|---|---|---|---|
| 2026-07-06 | Anthropic「全局工作区 / Jacobian lens」论文 | 可解释性从「特征」走向「哪些表示能被模型自己报告」；作者也承认基于它的归因图不完整 | [开·正文] |
| 2026-07-02 / 07-24 | Gemma 4 技术报告；12B 款不用独立编码器 | 多模态接入方式的新形态 | [开·摘要] |
| 2026-07-27（权重）/ 08-07（报告 v2） | Kimi K3：2.8T 总参 / 约 104B 激活，KDA 线性注意力为主、MLA 用 NoPE、Attention Residuals、多教师在线蒸馏 | 线性 / 混合注意力进入开源旗舰；后训练「专家 + 蒸馏」范式 | [开·正文] |
| 2026-07-31 | DiffusionGemma：从 Gemma 4 26B-A4B 微调出的开源扩散语言模型，一次并行细化 256 token 的块 | 第一个大厂开源的扩散语言模型 [摘]，「Transformer 之外」不再只是学术原型 | [摘]（arXiv 2608.00146） |
| 2026-07 | METR 时间跨度论文 v4 | 「能力增长有多快」的主流测量 | [开] |
| 2026-10-27 起 | Genie 4（实时、带音频的世界模型），11 月开放 API | 视频生成走向可交互世界模型 | [摘] |
| 2026-10 / 11 | Gemini 机器人模型新版（Argon / Hydrogen）| 具身智能 | [摘]，版本号来源互相矛盾 |
| 2026-10-29 | OpenAI Model Spec 新版本（另有更新版） | 行为规范一节 | [开] |
| 2026（ICML） | 自蒸馏做持续学习（SDFT，Shenfeld 等，arXiv 2601.19897）；11 月有反驳论文认为调好的 SFT 遗忘少得多（2611.34579） | 持续学习是公认的大缺口 | [摘] |
| 2026-12-04 | ARC Prize 2026 结果揭晓（ARC-AGI-3 是交互式游戏基准，3 月上线时前沿模型低于 1%） | AGI 测量的争论 | [摘]，结果没查到 |
| 2026-12-06 | NeurIPS 2026 开幕；最佳论文尚未公布 | 写课时补查 | [摘] |

2026 年 4 月的 DeepSeek-V4（arXiv 编号是 6 月）、Qwen3.5、π0.7（2026-04-16 [开]）严格说在 6 月之前，但同样不该漏。

### 「前沿」一章起步题目（建议 5 个）

1. **注意力之外：线性 / 混合注意力与扩散语言模型**
   一手来源：Kimi Linear 2510.26692 [开]；Kimi K3 2607.24653 [开·正文]；DeepSeek-V4 2606.19348 [开·正文]；LLaDA 2502.09992 [开]；DiffusionGemma 2608.00146 [摘]；Mamba 2312.00752 [未核实]。
2. **持续学习与记忆**
   一手来源：Shenfeld 等 2601.19897 [摘]；反驳 2611.34579 [摘]；Hendrycks 等《A Definition of AGI》2510.18212 [开]，把长期记忆列为当前模型最大短板之一。
3. **AI 做科研与自动化研究**
   一手来源：AlphaEvolve 2506.13131 [开]（4×4 复数矩阵乘法用 48 次标量乘法）；Sakana「The AI Scientist」*Nature* 2026（s41586-026-10265-5）[摘]，只有一篇论文通过了 workshop 级评审；METR 2503.14499 [开]。
4. **具身智能：VLA 与世界模型**
   一手来源：π0.7 2604.15483 [开]；RT-2 2307.15818 [未核实]；π0 2410.24164 [未核实]；Genie 4 [摘]。
5. **AGI 与 ASI：定义和测量之争**
   一手来源：Hendrycks 等 2510.18212 [开]（按 CHC 认知理论分十个领域打分，GPT-4 得 27%，GPT-5 得 57%）；Morris 等「Levels of AGI」2311.02462 [未核实]；ARC-AGI-3 [摘]；METR [开]。

备选第 6 个：**推理链能不能读、可不可信（可监控性）**。来源：Chen 等 2505.05410 [开]；Gurnee 等 2026 [开·正文]。

---

## D. 没有定论、却容易被写成定论的说法

| # | 容易写成定论的说法 | 支持 | 反对或不同意见 | 建议档位 |
|---|---|---|---|---|
| 1 | BatchNorm 有效是因为「减少内部协变量偏移」 | Ioffe & Szegedy 2015，原文标题就这么写 [开] | Santurkar 等 2018：主要作用是让损失曲面更平滑 [开] | 有争议 |
| 2 | SwiGLU / GLU 为什么更好 | Shazeer 2020 的实验结果 [摘] | 作者自己说不给解释 [摘，原句没核实] | 未知（实验事实是定论，原因未知） |
| 3 | 「涌现」是规模带来的质变 | Wei 等 2022 [未核实] | Schaeffer 等 2023：度量造成的错觉 [开] | 有争议 |
| 4 | 上下文学习就是在前向传播里隐式做梯度下降 | von Oswald 等 2022（2212.07677）[未核实] | Shen 等 2023：在真实预训练模型上这种等价「仍是开放假设」[开] | 有争议 |
| 5 | 算力最优是「每参数约 20 token」，或 Kaplan 的配比 | Hoffmann 2022 [开] | Kaplan 2020 结论不同 [开]；Porian 2024 解释了分歧 [开]。另外实际开源模型普遍远超这一配比训练（为降推理成本），不能当「应该怎么训」 | 主流解释 |
| 6 | RL（RLVR）教会了模型新的推理能力 | ProRL（Liu 等 2025）[开]；DeepSeek-R1 [开] | Yue 等 2025：pass@k 在 k 大时基座模型更高，RL 没超出基座的能力边界 [开] | 有争议 |
| 7 | 思维链就是模型真实的思考过程 | 部分场景下 CoT 监控有用（Chen 等 2025）[开] | 同一篇：模型用了提示却在 CoT 里提及的比例常低于 20% [开] | 有争议（倾向「不完全忠实」） |
| 8 | 幻觉的根本原因是 X | Kalai 等 2025：评测奖励猜测 [开] | 这是一种理论框架；其他解释（知识边界、解码随机性、微调引入新知识）并存 [未核实] | 主流解释之一 |
| 9 | SAE 找到了模型「真正的」特征 | Templeton 2024、Cunningham 2023 [未核实] | Paulo & Belrose 2025 [开]；Kantamneni 2025 [开]；DeepMind 2025 [摘] | 有争议 |
| 10 | 归因图展示了模型的完整计算 | Ameisen 等 2025 [开·正文] | 同一篇自承注意力被冻结、有误差节点、约 50% 的提示能匹配 [开·正文] | 主流方法，局限明确 |
| 11 | DPO 与 RLHF（PPO）等价或更好 | Rafailov 2023 [开] | Xu 等 2024「Is DPO Superior to PPO」（2404.10719）[未核实] | 有争议 |
| 12 | 模型当裁判与人类一样可靠 | Zheng 2023：一致率超过 80% [开] | 同一篇列出的位置、冗长、自我偏好偏差 [开]；Panickssery 2024 [未核实] | 主流解释（有条件可用） |
| 13 | 注意力权重就是解释 | — | Jain & Wallace 2019（1902.10186）vs Wiegreffe & Pinter 2019（1908.04626）[未核实] | 有争议 |
| 14 | LLM 内部有「世界模型」 | Othello-GPT（Li 等 2022，2210.13382）[未核实] | Vafa 等 2024（2406.03689）[未核实] | 有争议 |
| 15 | 混合 / 线性注意力会取代全注意力 | Kimi Linear：公平比较下胜过全注意力 [开] | 2026 年注意力综述（2609.39661）的结论是递归状态和稀疏机制目前在「补充」而非取代可按 token 寻址的注意力 [开摘要，结论来自 [摘]] | 未知 |
| 16 | 持续学习已被某方法解决 | SDFT [摘] | 2611.34579：调好的 SFT 遗忘远少于报告值 [摘] | 未知 |
| 17 | 反向传播是 1986 年发明的 | 教科书常见写法 | Linnainmaa 1970、Werbos 1982 [开，Schmidhuber 二手] | 归属有争议，写法要分层 |

---

## 会过期的事实（截至 2026-12-05）

| 事实 | 值 | 来源 | 核实 |
|---|---|---|---|
| Qwen3 旗舰规模 | 235B 总参 / 22B 激活，128K 上下文 | 2505.09388 | [开·正文] |
| gpt-oss-120b / 20b | 116.8B / 5.1B 激活；20.9B / 3.6B；上下文 131,072 | 2508.10925 | [开·正文] |
| DeepSeek-V4-Pro / Flash | 1.6T / 49B 激活；284B / 13B；1M 上下文；预训练 33T / 32T token | 2606.19348 | [开·正文] |
| Kimi K3 | 约 2.8T（表中 2.78T）/ 约 104B 激活；1M 上下文；93 层 | 2607.24653 | [开·正文] |
| Gemma 4 | 2.3B–31B；26B A4B = 25.2B 总参 / 3.8B 激活 | 2607.02770 摘要 + 二手 | 规模 [开·摘要]，细节 [摘] |
| METR 时间跨度翻倍周期 | 约 7 个月（2019 年起） | 2503.14499 v4 | [开] |
| ARC-AGI-3 上线成绩 | 前沿模型低于 1%（2026-03）；此后有报道称大幅上升 | 二手 | [摘] |
| AGI 分数（Hendrycks 框架） | GPT-4 27%，GPT-5 57% | 2510.18212 | [开] |
| OpenAI Model Spec 版本 | 2026-10-29 版已被更新版取代 | model-spec.openai.com | [开] |
| NeurIPS 2026 最佳论文 | 未公布（12-06 开幕） | 二手 | [摘] |
| 闭源前沿模型名（GPT-6 系列、Claude Opus 5、Gemini 3.x / 4） | 只在论文引用和二手报道中出现，没核实 | — | [未核实] |

---

## 建议的章节增删

**新增**

- 后训练：「在线策略蒸馏：把多个专家合成一个模型」（单独成节）。
- 后训练：「RLVR：可验证奖励」与「RLHF：人类偏好」分开成两节。
- 拼成 Transformer：「注意力的省钱路线：GQA / MLA、滑动窗口、稀疏与线性注意力」（把现在放在前沿的一部分前移）。
- 生成与推理：「投机解码与多 token 预测」。
- 生成与推理或预训练：「长上下文：位置编码怎么外推」。
- 后训练：「推理链可信吗：奖励作弊与可监控性」，可与「模型的性格与行为规范」相邻。
- 前沿：「持续学习」一题里讲灾难性遗忘、模型合并与编辑。

**合并**

- 「三种形态」并入 block 或「参数都在哪」。
- 「聊天模板」并入指令微调。
- 「Q 学习」并入「奖励 / 策略 / 价值」。
- 「logit lens」并入「探针」。

**调整顺序**

- 把「分数的统计噪声与置信区间」前置一小节到预训练章；评测章其余内容不动。

**确认覆盖**

- 分词在不在本范围，如果不在，确认前面的章节讲了。
