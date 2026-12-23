# multimodal/vlm 事实底稿

- [L] Liu 等 2023，Visual Instruction Tuning（LLaVA），https://arxiv.org/html/2304.08485
- [F] Alayrac 等 2022，Flamingo，https://arxiv.org/html/2204.14198
- [W] Radford 等 2022，Whisper，https://arxiv.org/html/2212.04356
- [G] Gemma Team 2026，Gemma 4 Technical Report，https://arxiv.org/html/2607.02770
- [算] `scripts/data/multimodal/vlm-train.py`（种子 1）→ `public/data/multimodal/vlm.json`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | LLaVA 用预训练的 CLIP 图像编码器（ViT-L/14），一个可训练的线性层把图像特征变到语言模型词向量的维度，和文字一起送进语言模型 | 定论 | [L] 4.1 | 开：「we apply a trainable projection matrix W to convert Z_v into language embedding tokens」 | 片、正文 |
| 2 | LLaVA 第一阶段冻结图像编码器和语言模型、只训投影；第二阶段图像编码器仍冻结，继续训投影和语言模型 | 定论 | [L] 4.3 | 开：「we keep both the visual encoder and LLM weights frozen」「We always keep the visual encoder weights frozen」 | 细究 |
| 3 | Flamingo 在冻结的语言模型层之间插入新的交叉注意力层，查询来自文字，键和值来自视觉特征；前面用 Perceiver Resampler 把视觉特征压成固定的 64 个 | 定论 | [F] 2.1、2.2 | 开：「The keys and values in these layers are obtained from the vision features while the queries are derived from the language inputs」「produces a fixed number of visual outputs (64)」 | 片、细究 |
| 4 | Gemma 4 的 12B 款不用独立编码器，把图像块和 40 毫秒一段的原始音频直接投影到语言模型的向量空间；同系列其他款用冻结的视觉和音频编码器 | 定论（该报告，2026） | [G] 摘要、1 | 开：「projects raw 40ms audio chunks and image patches into the LLM embedding space, alleviating the need for separate encoders」 | 片、细究 |
| 5 | Whisper 把音频重采样到 16 kHz，每 10 毫秒取 25 毫秒的窗算 80 个频带的对数梅尔谱，再进卷积层和 Transformer 编码器 | 定论 | [W] 2.2 | 开：「80-channel log-magnitude Mel spectrogram representation is computed on 25-millisecond windows with a stride of 10 milliseconds」 | 片、细究 |
| 6 | 本课小模型：图像编码器借自 clip 一节并冻结；投影层和语言模型 43320 个参数，从头训；1000 张新图四个问题全答对，没进训练的组合也全对 | 实测（一个种子） | [算] | 推导（测试守着） | 实验 |
| 7 | 离线把图换成另一张测试图，四题碰对 22.3%、23.1%、33.0%、2.0%。网页抹白是全零输入，按最高概率逐字选，另算 | 实测 | [算] | 推导 | 正文 |
| 8 | 形状：16×108 → 16×32 → 16×48，拼上问题并逐行加位置向量后 (16+字数)×48 | 数学 | `vlm-model.ts` | 推导（测试） | 实验、小测 |
| 9 | 图像输入沿用 8 位像素。问答只考个数、颜色、形状及组合，无位置题和拒答样本 | 实验定义 | `shapes-set.ts`、`vlm-train.py` | 推导 | 小结、实验 |
