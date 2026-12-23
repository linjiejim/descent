# transformer/modern-llm 事实底稿

- [R] Zhang、Sennrich 2019，https://arxiv.org/html/1910.07467
- [S] Shazeer 2020，https://arxiv.org/html/2002.05202
- [F] Su 等 2021，RoFormer，https://arxiv.org/html/2104.09864
- [M] Shazeer 等 2017，https://arxiv.org/html/1701.06538
- [Q] Qwen3 技术报告，https://arxiv.org/html/2505.09388
- [O] gpt-oss 模型卡，https://arxiv.org/html/2508.10925
- [算] `scripts/data/transformer/modern-llm-train.py` → `public/data/transformer/modern-llm/runs.json`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | RMSNorm 去掉减均值这一步，作者称计算更简单、更省时 | 一篇论文 | [R] 摘要 | 开：「computationally simpler and thus more efficient than LayerNorm」 | 片 `rms`、`rmswhy` |
| 2 | SwiGLU：一路过 Swish 后和另一路逐个相乘；为保持参数和计算量，中间宽度乘 2/3 | 定论（定义） | [S] 式 (6) | 开 | 片 `gate`、`thin`，细究 |
| 3 | 作者对它为什么有效不给解释 | 定论 | [S] 结论 | 开：「We offer no explanation as to why these architectures seem to work」 | 片 `nowhy` |
| 4 | RoPE 按位置旋转查询和键，点积里位置只以相对距离出现 | 定论 | [F] | 开 | 片 `rope`、`rel` |
| 5 | 专家混合由门控网络为每个输入挑少数专家，参数增加而计算不按比例增加 | 定论 | [M] 摘要 | 开：「A trainable gating network determines a sparse combination of these experts」 | 片 `moe`–`more` |
| 6 | Qwen3 稠密款用 GQA、SwiGLU、RoPE、前置 RMSNorm；MoE 款 128 个专家、每 token 8 个、无共享专家 | 一家的配置 | [Q] | 开 | 细究、dated-facts |
| 7 | gpt-oss：前置 RMSNorm、门控 SwiGLU、RoPE；120b 128 个专家、20b 32 个，每 token 4 个 | 一家的配置 | [O] 2.2 节 | 开 | 细究、dated-facts |
| 8 | 16 种搭法 × 3 个种子的验证损失和参数个数（365 首留出的诗，训 800 步；专家混合是简化版：4 个专家选 1 个、没有负载均衡） | 实测 | [算] | 推导 | 实验 |
