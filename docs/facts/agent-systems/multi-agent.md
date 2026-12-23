# 事实底稿：agent-systems/multi-agent

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 编排者-工人：主控协调，把任务派给并行的子代理 | 定论（该文的做法） | https://www.anthropic.com/engineering/multi-agent-research-system（2025-06） | 开（"multi-agent architecture with an orchestrator-worker pattern"） | 片子、正文 |
| 2 | 子代理各有自己的上下文窗口，并行探索，再把要点压缩交回 | 主流解释 | 同上 | 开（"Subagents facilitate compression by operating in parallel with their own context windows"） | 片子、小结 |
| 3 | 内部研究评测上多 Agent 比单 Agent 高 90.2%（Opus 4 主控、Sonnet 4 子代理） | 该公司自测 | 同上 | 开 | Deeper |
| 4 | Agent 约用聊天 4 倍 token，多 Agent 约 15 倍 | 该公司数据 | 同上 | 开 | 片子、Deeper |
| 5 | 要共享同一上下文或互相依赖多的领域，目前不太适合多 Agent | 主流解释 | 同上 | 开 | 片子、Deeper |
| 6 | 任务说明不细，子代理会重复、漏掉 | 该公司经验 | 同上 | 开（"agents duplicate work, leave gaps, or fail to find necessary information"） | 片子、小测 |
| 7 | 260 种配置；中心协调在金融分析任务上 +80.8%；顺序规划任务上中心协调 −50.3%，独立式多 Agent −70.0% | 该研究的测量 | https://arxiv.org/html/2512.08296v3 （摘要页 v3 日期 2026-04-08） | 开（4.2 节 "Centralized reaches +80.8%"、"Independent to −70.0%"）。注意 −70.0% 是独立式（子代理互不协调），不是中心协调 | Deeper |
| 8 | 记录：营地任务 单次输出请求 12 页，程序逐页读完统一返回，单 3 次调用/输入 3317/16 项，团队 15/10682/16；包裹 单 6/4470/4，团队（上限 4，只派 1 个查订单页）6/3301/0，团队（上限 12，补录改派 4 个，也读了无关营地页）23/28164/4；共 53 次调用 | 本课实测，各一次 | `multi-agent.test.tsx` | 开 | 实验、正文 |
