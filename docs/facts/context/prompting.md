# 事实底稿：context/prompting

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 示例是引导输出格式、语气和结构的最可靠方法之一（"Examples are one of the most reliable ways to steer Claude's output format, tone, and structure"） | 主流解释（一家的建议） | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices | 开 | 片子 |
| 2 | 同页：在系统提示里给角色能聚焦行为和语气（"Setting a role in the system prompt focuses Claude's behavior and tone"） | 主流解释（一家的建议） | 同上 | 开 | 片子、正文「哪里会错」 |
| 3 | 162 种人设、4 个模型家族、2410 道 MMLU 事实题：系统提示里加人设不提高表现（"adding personas in system prompts does not improve model performance across a range of questions"） | 这项研究的结果 | https://arxiv.org/html/2311.10054v3 | 开 | 正文 |
| 4 | Min 等 2022：分类和选择题上，从候选标签随机抽取（可抽对）整体影响小，强制全标错对部分模型影响更大。作者认为标签集合、输入分布和格式也起作用 | 这项研究的结果 | https://arxiv.org/html/2202.12837 | 开 | Deeper |
| 5 | OpenAI Structured Outputs 把完整且未拒答的输出约束到给定的 JSON Schema；应用仍需处理拒答、不完整和 schema 之外的规则 | 定论（这一家） | https://developers.openai.com/api/docs/guides/structured-outputs | 开 | 片子、Deeper |
| 6 | 示例放在请求里，不改参数 | 定论 | 同 pretraining/in-context 底稿；Brown 等 2020 https://arxiv.org/abs/2005.14165 摘要说不做梯度更新 | 开 | 片子、小结 |
| 7 | 记录：56 次调用。角色原文见 `prompting-shop.ts` 的 `SWITCHES[0].text`，片中 JSON 交给实验的 `judge()` 可读且三项全对。全对：只有任务 0、角色 0、格式 5、示例 7、角色＋格式 5、角色＋示例 7、格式＋示例 7、全开 7（满分 7）；格式要求的两处错是发错货归成「质量」、订单号保持小写 | 本课实测（各一次） | `prompting-runs.json`、`prompting.test.tsx` | 开 | 实验、正文 |
