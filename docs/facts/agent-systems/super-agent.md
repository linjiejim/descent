# 事实底稿：agent-systems/super-agent

「归纳」：四个开关（事件、多会话、记录在外、跨渠道）是本课对下列材料的归纳，不是任何一家的定义，正文和片子照此写明。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Genspark Super Agent：9 个大语言模型、80 多个工具、10 个以上数据集（2025 年 6 月） | 该公司说法，经媒体转述 | https://venturebeat.com/ai/whats-inside-genspark-a-new-vibe-working-approach-that-ditches-rigid-workflows-for-autonomous-agents （2025-06-24；官方博客 403 打不开） | 开（"nine different large language models"、"over 80 tools"、"10+ premium datasets"） | 表 |
| 2 | Airtable Superagent：中央编排者计划、派发、监督子任务，专门的 Agent 并行研究（2026 年 1 月） | 该公司说法，经媒体报道 | https://venturebeat.com/data/airtables-superagent-maintains-full-execution-visibility-to-solve-multi （2026-01-28） | 开 | 表 |
| 3 | IBM Think 2026-01-01：Chris Hay 说 "the rise of what I call the 'super agent'"；从一处发任务，Agent 跨浏览器、编辑器、收件箱 | 个人观点 | https://www.ibm.com/think/news/ai-tech-trends-predictions-2026 | 开 | 表、片子 |
| 4 | DeepSeek 原型：研究原型、非官方产品；监听 GitHub，可选飞书；每个工单自己的会话和目录；相关设计文章题为 Super-agent 设计探索 | 定论（仓库自述） | https://github.com/deepseek-ai/dsh-superagent-prototype | 开（"Research prototype for reference only, not an official DeepSeek product."）。文章本体未打开，不引它的内容和数字 | 表、Deeper |
| 5 | 原型架构：主会话 router 做接/转/停/忽略的决定；每个 Ticket 一个会话；外部载荷转成 Trigger；状态在一个 SQLite 文件 | 定论（仓库文档） | https://raw.githubusercontent.com/deepseek-ai/dsh-superagent-prototype/main/docs/007-architecture.md | 开 | Deeper |
| 6 | Anthropic Managed Agents（2026-04-08）：session、harness、sandbox 解耦，可独立出错和替换；session 是只追加日志；凭证不让沙箱里的代码够到 | 该公司做法 | https://www.anthropic.com/engineering/managed-agents | 开 | Deeper |
| 7 | OpenAI Agents API（2026-09-10）：会话、环境、并行子代理、自动压缩 | 该公司做法 | https://openai.com/index/introducing-the-agents-api/ | 开 | Deeper |
| 8 | 实验用手写规则，不调用模型。半夜测试失败无人发消息，后续三件事都以接下故障为前提。实际交给模型判断才有这笔调用 | 本课设置 | `super-agent-core.ts` | 开 | 实验 |
