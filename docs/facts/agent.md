# 事实底稿：Agent 的解剖（`agent`）

格式和规则见 [AUTHORING.md](../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
更多来源（含只到摘要级的）见 [research/agents.md](../research/agents.md)，用之前要逐条打开。

## `loop`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 工作流和 Agent 的区分：工作流是 LLM 和工具按预先写好的代码路径编排；Agent 是 LLM 自己动态决定流程和工具的使用 | 主流看法（行业通用的说法，不是学术定义） | Anthropic, "Building effective agents", 2024-12-19, <https://www.anthropic.com/engineering/building-effective-agents> | 开 | `loop`、`workflows` |
| 2 | 同一篇对 Agent 的白描：通常就是 LLM 在一个循环里，根据环境的反馈使用工具 | 主流看法 | 同上：「They are typically just LLMs using tools based on environmental feedback in a loop.」 | 开 | `loop` |
| 3 | 模型自己不执行任何东西。它输出一段结构化的请求（调用哪个工具、参数是什么），由应用程序（或服务方的服务器）执行，结果再放回对话 | 定论（这是接口的工作方式） | Anthropic 文档 "How tool use works"：「The model never runs anything on its own.」<https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works>（2026-12-05 读取） | 开 | `loop` |
| 4 | 循环的标准写法：带着工具定义和用户消息发请求 → 模型回一个工具调用 → 程序执行工具 → 把原来的消息、模型的回复和工具结果一起再发一次 → 只要模型还在要工具就重复 | 定论 | 同上，"The agentic loop (client tools)" 一节 | 开 | `loop` |
| 5 | 循环在模型不再要工具时结束（给出最终回答，或因长度上限等其他原因停下）。程序通常还会自己加停止条件，比如最多循环多少次 | 定论 | 第 3 条的文档（按停止原因退出循环）；第 1 条的文章：「stopping conditions (such as a maximum number of iterations)」 | 开 | `loop` |
| 6 | 每一轮请求都把完整的对话历史重新发一遍；模型服务本身不记得上一轮 | 定论（对这两家公开的做法而言） | 第 4 条的文档第 4 步；OpenAI, "Unrolling the Codex agent loop"（Michael Bolin，2026-01-23）：「the conversation history is included as part of the prompt for the new turn」，并说明这样做是为了让请求完全无状态，<https://openai.com/index/unrolling-the-codex-agent-loop/> | 开 | `loop`、`agent-context` |
| 7 | 所以不算缓存时，累计的输入 token 随轮数按平方增长：每轮新增约 $c$ 个 token，第 $k$ 次请求的输入约 $kc$，$n$ 次合计约 $c\,n(n+1)/2$ | 定论 | 推导；OpenAI 同一篇文章说命中缓存时采样成本「is linear rather than quadratic」，缓存只对完全相同的前缀生效 | 推导 + 开 | `loop`（点到），详讲在 `prompt-caching`、`agent-context` |
| 8 | 工具定义、模型发出的工具调用、放回去的工具结果，都算输入 token | 定论（Anthropic 的计费说明） | Anthropic 文档 "Tool use with Claude" 的 Pricing 一节，<https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>（2026-12-05 读取） | 开 | `loop` |
| 9 | 让语言模型交替输出「推理」和「行动」的做法，出自 ReAct 论文（Yao 等，arXiv 2022-10-06，ICLR 会议论文） | 定论 | <https://arxiv.org/abs/2210.03629> | 开 | `loop`（一句历史），详讲在 `planning` |
| 10 | 上下文装满之后，一种做法是把对话替换成一份更短的、能代表它的内容（压缩） | 定论（作为一种公开的做法） | OpenAI 同一篇文章 | 开 | `loop`（只提一句），详讲在 `agent-context` |
| 11 | 带着工具发请求时，服务方还会自动加上一段让模型能用工具的系统提示，它也算输入 token。所以接口报的输入 token 数，比我们发出去的系统提示、工具定义和消息加起来要多 | 定论（Anthropic 的文档；别家是否这样做要另查） | 第 8 条的同一页，Pricing 一节：「the API also automatically includes a special system prompt for the model that enables tool use」，并列了各型号这段提示的 token 数 | 开 | `loop`（解释回放里「我们发出去的」和计费数之间的差） |

写法提醒：

- 回放里「模型看到的全部内容」展示的是**我们发出去的请求体原文**。服务方在这之外还会做格式转换、加上第 11 条说的那段提示，这部分我们看不到，只能从 token 数的差里看出它存在。课文要把这一点说清楚，不要把请求体说成「模型实际收到的全部字符」。

- 各家接口的字段名不一样（有的叫函数调用，有的叫工具使用；停止原因的取值也不同）。课文讲机制，不绑定某一家的字段名；回放里出现的字段名是那份真实记录所用接口的，旁边注明。
- 第 1、2 条是一家公司的工程文章里的说法，已经成了行业通用词汇，但不是学术定义。课文写「一个常用的说法是……」。
- 「模型自己不执行」是这节课最要紧的一点，也是最常见的误解（以为模型「上网了」「跑了代码」）。回放界面必须把「模型输出的」和「程序做的」分清。
- 不写任何型号的窗口大小、价格。要用就登记进 `src/site/dated-facts.ts`。
- 样板课的回放必须是真实记录：录制脚本和原始记录入库，展示可以裁剪，不可以改写内容。几个变体（有工具、没工具、限制步数）各是一份真实记录。

## `loop` 的回放记录所用的接口（DeepSeek，主笔补，2026-12-05）

回放录的是 DeepSeek 的 OpenAI 兼容接口、模型 `deepseek-flash`。下面几条只对这家接口成立；第 11 条是 Anthropic 文档的说法，不套到这家头上。第 D5、D6 条是从我们这份记录里观察到的数，不是文档的说法。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| D1 | 这家接口的工具调用：模型的回复里带 `tool_calls`（每项有 `id`、`type: "function"`、`function.name`、`function.arguments`，`arguments` 是 JSON 字符串），`finish_reason` 为 `tool_calls`；程序把结果放回时发一条 `role: "tool"`、带 `tool_call_id` 的消息 | 定论（这家接口的文档） | DeepSeek, Create Chat Completion，<https://api-docs.deepseek.com/api/create-chat-completion/>（2026-12-05 读取）；文档还提醒「the model does not always generate valid JSON」 | 开 | `loop`（回放里出现的字段名） |
| D2 | 这家接口报的 `prompt_tokens` 等于缓存命中和未命中的 token 之和（`prompt_cache_hit_tokens` + `prompt_cache_miss_tokens`），也就是说缓存命中的部分也算在输入里 | 定论 | 同上，usage 一节：「It equals prompt_cache_hit_tokens + prompt_cache_miss_tokens」 | 开 | `loop`（回放用量条上「其中 … 来自缓存」） |
| D3 | `deepseek-flash` 默认开着「思考模式」，响应里多一个 `reasoning_content` 字段；带工具时这段内容必须在之后的请求里原样传回；思考模式下温度不起作用。可以用请求体里的 `thinking: {"type": "disabled"}` 关掉 | 定论 | DeepSeek, Thinking Mode，<https://api-docs.deepseek.com/guides/thinking_mode/>（2026-12-05 读取）；`thinking` 字段也见 D1 的参考页 | 开 | `loop`（交代录制时关掉了思考模式） |
| D4 | `deepseek-flash` 的上下文窗口，定价页写「1M」 | 会过期（录制当天的值） | DeepSeek, Models & Pricing，<https://api-docs.deepseek.com/quick_start/pricing/>（2026-12-05 读取） | 开 | 只用在记录的 `meta.contextWindow`（画用量条），正文不写 |
| D5 | 这份记录里：同样的系统提示和问题，不带工具时第 1 次调用的输入是 47 个 token，带三个工具时是 514 个。每个工具定义单独去掉时少掉的量是 91、79、86，加起来 256；剩下 211 个（514 − 47 − 256）只要带了工具就会出现，不属于任何一个工具定义。这部分是什么，这家的文档（D1、D3 的页面）里没读到 | 观察（一份记录） | `public/data/agent/refund-tools.raw.json` 的 `tokenCounts.measurements` 和第 1 次调用的 `usage`；`refund-none.raw.json` | 开（数是接口报的） | `loop`（「哪里会错」里讲工具定义也占输入） |
| D6 | 这份记录里：有工具的变体 4 次调用的输入是 514、675、789、866 个 token，每次都比上一次多，多出的正好是上一次的模型输出和放回去的工具结果 | 观察（一份记录） | `public/data/agent/refund-tools.raw.json` 各次调用的 `usage.prompt_tokens`；请求体逐条比对见 `scripts/data/agent/pipeline.test.ts` 的同类断言 | 开（数是接口报的） | `loop` |
| D7 | 温度设成 0 也不保证每次输出一样：这份记录里「有工具」和「最多 2 次调用」两个变体的第 1 次调用请求体完全相同，模型输出的工具调用相同，但一个带了一句「我先查一下订单和优惠券信息。」，一个没有文字 | 观察（一份记录） | `refund-tools.raw.json` 和 `refund-limit.raw.json` 的第 1 次调用 | 开 | `loop`（只在 README 和来源说明里提） |
