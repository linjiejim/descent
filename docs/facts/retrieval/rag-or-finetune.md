# 事实底稿：retrieval/rag-or-finetune

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Ovadia 等 2023：表 1 中检索增强 28 组高于无监督微调，另两组较低（Llama2 7B 零样本天文学、大学化学） | 定论（限其实验） | https://arxiv.org/pdf/2312.05934#page=5 | 表 1 | Deeper、片子 |
| 2 | Gekhman 等 2024：微调样本里含模型原本不知道的知识时学得明显更慢；学会以后模型编造的倾向随之上升 | 定论（限其实验） | https://arxiv.org/abs/2405.05904 | 开（摘要页） | Deeper、片子 |
| 3 | Li 等 2024：全文输入是长上下文的一种用法。资源充足时长上下文平均好于 RAG，RAG 便宜得多；Self-Route 在两者间路由 | 定论（限其数据集和模型） | https://arxiv.org/abs/2407.16833 | 开（摘要页） | Deeper |
| 4 | Liu 等 2023：相关信息在长输入中间时表现常常更差 | 定论（限其模型） | https://arxiv.org/abs/2307.03172 | 开（摘要页） | Deeper、片子、卡 4 |
| 5 | Anthropic 2024 一文建议：知识库小于 20 万 token 时可整个放进提示（配合缓存） | 主流解释（一家的建议） | https://www.anthropic.com/news/contextual-retrieval | 开 | 卡 1、卡 6 的倾向 |
| 6 | 提示缓存降低重复前缀的价钱，输入 token 数不减 | 定论 | docs/AUTHORING.md 所列口径；agent 各课同一说法 | 推导 | Guess、计算器 |
| 7 | 15 万 × 3000 = 4.5 亿；2000 × 3000 = 600 万 | 推导 | `rag-or-finetune-core.ts` 的 `bill` | 推导 | Guess、片子 |
| 8 | 六张卡片、200 页约 15 万 token、2000 token 的取回量、给提示和问答留的 1000 token 都是示意。卡 4 假定窗口放得下全文和问答 | 本课自编 | `rag-or-finetune-core.ts` | 开 | 实验 |
| 9 | 缓存的资料可直接引用，仍占上下文空间 | 定论（限该接口） | https://docs.cloud.google.com/gemini/platform/models/capabilities/context-caching/use | 接口示例 | Guess |
