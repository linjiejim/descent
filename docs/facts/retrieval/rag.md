# 事实底稿：retrieval/rag

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Lewis 等 2020 提出 RAG 模型：参数记忆是预训练 seq2seq 模型，非参数记忆是维基百科的稠密向量索引 | 定论 | https://arxiv.org/abs/2005.11401 | 开（摘要原句 "the parametric memory is a pre-trained seq2seq model and the non-parametric memory is a dense vector index of Wikipedia"） | 片子 |
| 2 | 切成块以后，一块可能丢掉理解它需要的上下文（例：只写「营收增长 3%」的块没写是哪家公司） | 主流解释 | https://www.anthropic.com/news/contextual-retrieval | 开 | 片子、正文 |
| 3 | Sun 等 2023 测了用大模型（ChatGPT、GPT-4）给段落重排，在常用基准上可与有监督方法相当或更好 | 定论（限其基准） | https://arxiv.org/abs/2304.09542 | 开（摘要） | Deeper |
| 4 | 本课实测：8 题，小/中/大块答对 5、8、8，不给资料 0；小块失败三题中 1 题召回缺话、2 题重排丢掉；生成调用输入合计见页面；56 次调用，无截断 | 本课实测 | `rag-runs.json`、`public/data/retrieval/rag.raw.json`，`rag.test.tsx` 断言 | 开 | 正文、实验 |
| 5 | 借用站和手册是编的。本例只更新输入，无需调参数。按句号切，目标 30、90、240 字，长句独立成块 | 本课自编 | `rag-handbook.ts` | 开 | 正文、实验 |
| 6 | 判分是程序按正则查标准答案的要点；56 条回答录后人工逐条读过，与判分一致（不给资料一组里的数字是模型编的） | 本课实测 | 同 4 | 开 | 实验 |
| 7 | 小块 28 块，最长 45 字。使用范围分两块，大块与预约合并。周一题需闭馆和顺延两处，三档均保留两处 | 本课实测 | `rag-pipeline.ts`、`rag-core.ts` | 重算 | 片子、实验 |
