# 事实底稿：retrieval/agentic-search

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 即时检索：Agent 只留轻量的标识（路径、查询），运行时用工具取数；比预先算好的检索慢，没有引导时会浪费上下文；可以混合 | 主流解释 | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | 开 | 片子、Deeper |
| 2 | ReAct（Yao 等 2022）让模型交替输出推理和动作（如查维基百科），在问答、事实核查和交互决策任务上超过基线 | 定论（限其任务） | https://arxiv.org/abs/2210.03629 | 开（摘要） | Deeper |
| 3 | 本课实测：本页固定流水线只查一次，最多取 3 段原文，不重排，答对 5/9，Agent 9/9；模型调用 9 和 28；输入 token 合计之比约十倍；最多 5 次模型调用；无截断 | 本课实测 | `agentic-search-runs.json`，`agentic-search.test.tsx` 断言 | 开 | 正文、实验 |
| 4 | 判分按标准答案要点的正则，金额和天数检查数字边界，年费和押金分别检查免交；录后人工读过 18 条回答，改过一处误判（「无法回答」曾被当成「不能」），页面按改后的规则现判 | 本课实测 | `rag-handbook.ts` | 开 | 实验 |
