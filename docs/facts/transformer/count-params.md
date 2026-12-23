# transformer/count-params 事实底稿

- [V] Vaswani 等 2017，https://arxiv.org/html/1706.03762v7
- [R] GPT-2 报告，https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
- [M] GPT-2 模型卡，https://huggingface.co/openai-community/gpt2
- [C] OpenAI GPT-2 代码，https://github.com/openai/gpt-2/blob/master/src/model.py
- [K] Kaplan 等 2020，https://arxiv.org/html/2001.08361v1
- [算] `src/widgets/transformer/count-params-core.ts`，测试对过引擎的 `countParams` 和实际建出的模型

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 多头注意力有查询、键、值和输出投影；宽度分给各头，每头 d/h | 定论 | [V] 3.2.2 | 开 | 片 `block`–`head`，预测题 |
| 2 | MLP 内层常放宽到 4 倍（原论文 512 → 2048） | 定论（原论文和本课模型） | [V] 3.3；`src/engine/gpt.ts` | 开 | 片 `mlp` |
| 3 | GPT-2 最小号：12 层、宽 768；词表 50257、上下文 1024；报告表里写 117M | 定论 | [R] 2.3 节和表 2 | 开 | 片 `gpt2tab`、`paper`，细究 |
| 4 | 模型卡写最小号 124M 参数 | 定论 | [M]「This is the smallest version of GPT-2, with 124M parameters.」 | 开 | 片 `paper`，细究 |
| 5 | GPT-2 打分时用向量表的转置（和输入共用） | 定论 | [C] `logits = tf.matmul(h_flat, wte, transpose_b=True)` | 开 | 片 `tied` |
| 6 | 一次前向每个 token 约 2N 次浮点运算（N 是非向量表参数），训练约 6N | 一篇论文的估算 | [K] 2.1 节：「C ≈ 6N」，反向约为前向两倍 | 开 | 片 `est`，细究 |
| 7 | 总数 = Vd + Td + L(12d² + 13d) + 2d；MLP 占一层约 2/3 | 数学 | 逐项相加，测试与引擎一致 | 推导 | 全课 |
| 8 | GPT-2 最小号：向量表 38,597,376，位置表 786,432，一层 7,087,872，总数 124,439,808 | 数学 | [算] | 推导 | 片、实验 |
