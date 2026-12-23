# 事实底稿：ship/injection-defense

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 目前没有公认万无一失的防法，防御重心之一是限制后果 | 主流解释 | https://genai.owasp.org/llmrisk/llm01-prompt-injection/ ；https://arxiv.org/abs/2506.08837 | 开 | 片子 |
| 2 | 设计模式的原则：模型读进不可信输入后，必须被限制到该输入无法触发任何有后果的动作 | 一篇论文的主张 | https://arxiv.org/html/2506.08837 （"it must be constrained so that it is impossible for that input to trigger any consequential actions"） | 开 | 片子、Deeper |
| 3 | 六种模式里有 Plan-Then-Execute（读不可信数据前定好动作计划）和 Dual LLM（有工具的特权模型与没有工具的隔离模型，传递的字段还须限制内容） | 论文 | 同上 | 开 | 片子、Deeper |
| 4 | 作者认为通用 Agent 很难给出有意义且可靠的安全保证；模式在效用和安全间取舍 | 作者主张 | 同上 | 开 | 正文、Deeper |
| 5 | CaMeL 从可信的用户请求提取控制流和数据流，不可信数据不能影响程序流程；AgentDojo 上可证明安全地完成 77% 任务，不设防系统 84%；不处理对数据流没有影响的文本对文本攻击 | 论文 | https://arxiv.org/html/2503.18813 摘要和 3.1 节 | 开 | Deeper |
| 6 | Meta Rule of Two 三项最多占两项 | 一家的建议 | https://simonwillison.net/2025/Nov/2/new-prompt-injection-papers/ （转述原文） | 开 | 片子、Deeper |
| 7 | Simon Willison：私人数据访问、暴露于不可信内容、对外通信三者并具即「致命三要素」 | 个人文章 | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ | 开 | 片子、Deeper |
| 8 | 权限提示多了用户会不细看（约 93% 被批准） | 一家实测 | https://www.anthropic.com/engineering/claude-code-auto-mode | 开（见 agent/permissions 底稿 4） | 片子、实验 |
| 9 | 模拟单独算任务完成情况和防线覆盖，未执行的任务也列风险。地址限制只防改发，不能验证收件资格。全拆掉 3 件完成、动作类 3 文字类 2 没有对应防线；答案 3 件、0、2、确认 0 次；全装上 2 件完成（先定步骤做不了第二件）、确认 1 次；任何设置文字类都是 2 | 示意，规则在代码里 | `injection-defense-core.ts` 和测试 | 推导 | 实验、押注题 |
