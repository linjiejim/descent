# 事实底稿：context/context-engineering

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 上下文工程：在模型推理时挑选和维护最合适的一组 token（"the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference"） | 主流说法 | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | 开 | 片子、正文 |
| 2 | 同文的原则：用尽量少的高信号 token（"the smallest set of high-signal tokens that maximize the likelihood of your desired outcome"）；注意力是有限预算 | 主流解释 | 同上 | 开 | 片子、小结 |
| 3 | 同文：长任务用压缩、结构化笔记、子代理（干净上下文）、按需加载引用 | 主流做法 | 同上；docs/research/agents.md B.2 第 7 条（开） | 开 | Deeper、片子 |
| 4 | Anthropic 提示指南：长文档放前面、问题放末尾，"Queries at the end can improve response quality by up to 30 percent in tests"；测试细节未公开 | 一家内部测试 | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices | 开 | Deeper、片子 |
| 5 | 记录：32 组各一次。新政策和订单记录都在的 8 组对 6 组，错的是 11101 和 11111（答不能退）；对的组合都含这两样；只有旧版政策且有订单的 4 组都答「不能退」。缺订单或两版政策都没放的 20 组都答「不确定」 | 本课实测 | `context-engineering-runs.json`、`context-engineering.test.tsx` | 开 | 实验、正文 |
| 6 | 按输入 token 计费的接口会收取输入费用，例见 DeepSeek | 定论（这一家） | 见 [window 底稿第 10 项](window.md) | 开 | 片子 |
