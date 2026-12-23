# 事实底稿：context/window

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 上下文是模型能参考的内容，窗口大小限制输入和回答的总长度（"all the text a language model can reference when generating a response, including the response itself"） | 定论 | https://platform.claude.com/docs/en/build-with-claude/context-windows | 开 | 片子、正文 |
| 2 | 同页：系统提示（程序给模型的总说明）、每条消息（含工具结果、图片、文档）和工具定义都计入窗口，本次生成的输出也计入（"Everything in the request counts toward the context window"）。OpenAI："includes input, output, and reasoning tokens" | 定论 | 同上；https://developers.openai.com/api/docs/guides/conversation-state | 开 | 片子、正文 |
| 3 | DeepSeek 的 chat 接口无状态，服务器不记录请求的上下文，程序每次要把之前的对话一起发（"the server does not record the context of the user's requests"） | 定论（这一家） | https://api-docs.deepseek.com/guides/multi_round_chat | 开 | 片子 |
| 4 | 有的接口可以在服务端保存对话并补入历史（OpenAI 的 Responses / Conversations 对象） | 定论（这一家） | https://developers.openai.com/api/docs/guides/conversation-state | 开 | 片子 |
| 5 | Anthropic：光输入超出窗口返回 400（"prompt is too long"）；Claude 4.5 及以后，输入加 max_tokens 超出时请求被接收，写到窗口上限以 model_context_window_exceeded 停止 | 定论（这一家） | https://platform.claude.com/docs/en/build-with-claude/context-windows | 开 | 正文 Deeper、片子 |
| 6 | 同页：接近上限时服务端压缩把旧内容摘要掉；claude.ai 这类聊天界面也可能按先进先出滚动管理 | 定论（这一家） | 同上 | 开 | Deeper、片子 |
| 7 | deepseek-flash 上下文 1M，最多输出 384K（会过期，登记为 deepseek-window） | 定论 | https://api-docs.deepseek.com/quick_start/pricing | 开 | Deeper |
| 8 | 记录：`window.raw.json`，15 次调用。各块大小 = 加上该块的输入数 − 只有问题的输入数（18）：系统 29、工具 396、资料 99/85/73、六轮历史 36/26/33/28/34/24；整包实发 879，各块相加预估 881，超过实验上限且无法再裁减时不发送 | 本课实测 | `window-runs.json`、`window.test.tsx` | 开 | 实验、正文、片子 |
| 9 | 同记录：整包的回答推荐绿豆糕、桂花米糕；删掉第 1 轮后推荐花生酥和绿豆糕；输出上限 16 的一次以 length 结束 | 本课实测（各一次） | 同上 | 开 | 正文、实验 |
| 10 | 一次请求里的工具定义、历史等 token 都要计费和处理（按输入 token 计价） | 定论 | https://api-docs.deepseek.com/quick_start/pricing | 开 | 正文「哪里会错」 |
| 11 | 温度调整抽样的随机程度，不能恢复已删的对话。碰巧答对不能证明看过历史 | 定论 | https://api-docs.deepseek.com/api/create-chat-completion/ 及第 3、4 项 | 开 | 小测 |
