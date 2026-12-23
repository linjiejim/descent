# 事实底稿：agent/protocols

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 函数调用：程序在请求里给出工具定义，模型回 `tool_calls`（id、type function、名字、JSON 字符串参数），程序以 `role: tool` + `tool_call_id` 把结果放回；模型不执行函数 | 定论 | https://api-docs.deepseek.com/api/create-chat-completion/ 和 /guides/tool_calls/ | 开 | 实验、片子、正文 |
| 2 | MCP 是 client-host-server 架构，建在 JSON-RPC 上；2026-07-28 版是无状态的，每个请求自带协议版本和能力（`_meta`） | 定论 | https://modelcontextprotocol.io/specification/2026-07-28/architecture | 开 | 实验、Deeper |
| 3 | 工具用 `tools/list` 列出、`tools/call` 调用，结果在 `result.content`，`isError` 标执行出错 | 定论 | https://modelcontextprotocol.io/specification/2026-07-28/server/tools | 开 | 实验、片子 |
| 4 | HTTP 上每个 POST 要带 `MCP-Protocol-Version`、`Mcp-Method`，`tools/call` 还要 `Mcp-Name`，`Accept` 列两种类型 | 定论 | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http | 开 | 实验、Deeper |
| 5 | A2A 1.0：Agent Card 在 `/.well-known/agent-card.json`；JSON-RPC 方法名 `SendMessage`、`GetTask`；请求带 `A2A-Version`；`SendMessage` 可直接回消息或返回任务。默认等待结束或需要输入，本例设 `params.configuration.returnImmediately: true` 后先回任务状态 `TASK_STATE_WORKING`，再用 `GetTask` 查到 `TASK_STATE_COMPLETED`，结果在 artifacts | 定论 | https://raw.githubusercontent.com/a2aproject/A2A/v1.0.1/docs/specification.md（§3.1.1、§3.2.2、§3.6.1、§4.1.3、§8.2、§8.5、§9.4） | 开 | 实验、片子 |
| 6 | A2A 管 Agent 之间协作，MCP 管一个 Agent 用工具和资源，两者互补（"A2A connects the agents to each other; MCP connects each agent to its own tools."） | 定论 | https://a2a-protocol.org/latest/topics/a2a-and-mcp/ | 开 | 正文、片子 |
| 7 | 实验里的报文是按以上规范手写删短的示意，未发送。发给模型的内容由程序决定，本例沿用原接口和工具定义，所以接入 MCP 前后模型请求相同 | 本课设定 | `src/widgets/agent/protocols-core.ts` | 开 | 实验 |
