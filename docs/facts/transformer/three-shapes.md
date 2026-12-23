# transformer/three-shapes 事实底稿

- [V] Vaswani 等 2017，https://arxiv.org/html/1706.03762v7
- [B] Devlin 等 2018，BERT，https://arxiv.org/html/1810.04805v2
- [G] Radford 等 2018（GPT），https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf
- [T] Raffel 等 2019，T5，https://arxiv.org/html/1910.10683v4
- [算] `scripts/data/transformer/three-shapes-train.py`（种子 1）→ `public/data/transformer/three-shapes/runs.json`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 原论文编码器和解码器各 6 层；解码器每层多一个读编码器输出的子层 | 定论 | [V] 3.1 | 开：「The decoder is also composed of a stack of N=6 identical layers」 | 细究，片 `paper` |
| 2 | 解码器自注意力挡住后面的位置（softmax 前设为负无穷） | 定论 | [V] 3.2.3 | 开：「to prevent positions from attending to subsequent positions」 | 片 `mask`，正文 |
| 3 | 交叉注意力：查询来自解码器，键和值来自编码器输出，解码器每个位置能读整个输入 | 定论 | [V] 3.2.3 | 开：「The memory keys and values come from the output of the encoder」 | 片 `cross`，小测 2，术语 |
| 4 | 原论文用这个结构做机器翻译 | 定论 | [V] 摘要与第 6 节 | 开 | 细究，片 `paper` |
| 5 | BERT 是多层双向 Transformer 编码器；训练时遮住一部分词，用两边内容预测 | 定论 | [B] 第 3 节 | 开：「BERT's model architecture is a multi-layer bidirectional Transformer encoder」 | 细究，片 `bert` |
| 6 | GPT（2018）是 12 层只解码 Transformer，带掩码的自注意力 | 定论 | [G] Model specifications | 开：「We trained a 12-layer decoder-only transformer with masked self-attention heads」 | 细究，片 `gpt` |
| 7 | T5 用编码加解码结构，把文字任务写成文字进、文字出 | 定论 | [T] 引言、2.1 | 开：「treat every text processing problem as a "text-to-text" problem」「encoder-decoder Transformer implementation closely follows its originally-proposed form」 | 细究，片 `t5` |
| 8 | 三个小模型的参数量 26570、26570、30922；1000 道没练过的题全对 | 实测（一个种子） | [算] | 推导（测试守着） | 实验，片 `same` |
| 9 | 可见格子数：36（6×6 全看）、78（12×12 下三角）、93（编解码） | 数学 | `three-shapes-data.ts` 的 `visible` | 推导 | 片画面 |
