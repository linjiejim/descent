/*
 * agent/protocols: one 「查订单」 written three ways, message by message. Every message is hand-written after the
 * public specifications (read 2026-12-24) and shortened: MCP revision 2026-07-28, A2A 1.0, and the OpenAI-compatible
 * chat completions format for function calling. Nothing here was sent anywhere; the order data is made up.
 */

export type Party = "program" | "model" | "server" | "agent"

export const PARTIES: Record<Party, string> = { program: "你的程序", model: "模型服务", server: "MCP 服务器", agent: "订单 Agent" }

export interface Msg {
  from: Party
  to: Party
  title: string
  note: string
  /** The message as text; headers first where the protocol requires them. */
  wire: string
}

export interface Track {
  id: "fc" | "mcp" | "a2a"
  label: string
  /** Which two parties this protocol is between. */
  between: string
  parties: Party[]
  steps: Msg[]
}

const j = (v: unknown) => JSON.stringify(v, null, 2)

const PARAMS = { type: "object", properties: { order_id: { type: "string" } }, required: ["order_id"] }
const ORDER = '{"order_id":"DD-20481","status":"已签收","paid":410}'
const META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "ShopHelper", version: "1.0.0" },
  "io.modelcontextprotocol/clientCapabilities": {},
}
const http = (method: string, name?: string) =>
  `POST /mcp\nContent-Type: application/json\nAccept: application/json, text/event-stream\nMCP-Protocol-Version: 2026-07-28\nMcp-Method: ${method}${name ? `\nMcp-Name: ${name}` : ""}\n\n`

export const TRACKS: Track[] = [
  {
    id: "fc",
    label: "函数调用",
    between: "程序和模型之间",
    parties: ["program", "model"],
    steps: [
      {
        from: "program",
        to: "model",
        title: "问题和工具定义",
        note: "工具是程序写进请求里的一段说明。",
        wire: j({ messages: [{ role: "user", content: "查一下订单 DD-20481" }], tools: [{ type: "function", function: { name: "get_order", description: "按订单号查订单", parameters: PARAMS } }] }),
      },
      {
        from: "model",
        to: "program",
        title: "一个工具调用",
        note: "模型输出的只是结构化的文字：名字和参数。",
        wire: j({ role: "assistant", tool_calls: [{ id: "call_1", type: "function", function: { name: "get_order", arguments: '{"order_id":"DD-20481"}' } }] }),
      },
      {
        from: "program",
        to: "program",
        title: "程序自己执行",
        note: "这一步不经过任何协议：程序调用自己的代码。",
        wire: 'get_order({ order_id: "DD-20481" })\n// 返回 ' + ORDER,
      },
      {
        from: "program",
        to: "model",
        title: "结果放回对话",
        note: "tool_call_id 对上刚才那次调用。",
        wire: j({ role: "tool", tool_call_id: "call_1", content: ORDER }),
      },
      { from: "model", to: "program", title: "回答", note: "模型读到结果，写出答复。", wire: j({ role: "assistant", content: "订单 DD-20481 已签收，实付 410 元。" }) },
    ],
  },
  {
    id: "mcp",
    label: "MCP",
    between: "程序和工具服务之间",
    parties: ["model", "program", "server"],
    steps: [
      {
        from: "program",
        to: "server",
        title: "tools/list：有哪些工具",
        note: "不用把工具写死在程序里，向服务器问。",
        wire: http("tools/list") + j({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: META } }),
      },
      {
        from: "server",
        to: "program",
        title: "工具清单",
        note: "名字、说明、参数格式，和函数调用里要的东西差不多。",
        wire: j({ jsonrpc: "2.0", id: 1, result: { resultType: "complete", tools: [{ name: "get_order", description: "按订单号查订单", inputSchema: PARAMS }] } }),
      },
      {
        from: "program",
        to: "model",
        title: "照旧发给模型",
        note: "发给模型什么由程序决定。这次程序沿用原来的工具定义，所以请求没变。",
        wire: j({ messages: [{ role: "user", content: "查一下订单 DD-20481" }], tools: [{ type: "function", function: { name: "get_order", description: "按订单号查订单", parameters: PARAMS } }] }),
      },
      {
        from: "model",
        to: "program",
        title: "一个工具调用",
        note: "模型只看到工具定义，输出的还是工具调用。",
        wire: j({ role: "assistant", tool_calls: [{ id: "call_1", type: "function", function: { name: "get_order", arguments: '{"order_id":"DD-20481"}' } }] }),
      },
      {
        from: "program",
        to: "server",
        title: "tools/call：替它去调",
        note: "执行搬到了服务器上，程序转发名字和参数。",
        wire: http("tools/call", "get_order") + j({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_order", arguments: { order_id: "DD-20481" }, _meta: META } }),
      },
      {
        from: "server",
        to: "program",
        title: "工具结果",
        note: "程序把文字放回对话，再调一次模型。",
        wire: j({ jsonrpc: "2.0", id: 2, result: { resultType: "complete", content: [{ type: "text", text: ORDER }], isError: false } }),
      },
    ],
  },
  {
    id: "a2a",
    label: "A2A",
    between: "两个 Agent 之间",
    parties: ["program", "agent"],
    steps: [
      {
        from: "program",
        to: "agent",
        title: "先拿名片",
        note: "Agent Card 放在约定的网址上。",
        wire: "GET /.well-known/agent-card.json",
      },
      {
        from: "agent",
        to: "program",
        title: "Agent Card：我会什么",
        note: "写的是能力，不是一个个函数。",
        wire: j({ name: "订单 Agent", description: "处理订单查询和售后", supportedInterfaces: [{ url: "https://orders.example.com/a2a/v1", protocolBinding: "JSONRPC", protocolVersion: "1.0" }], skills: [{ id: "order-lookup", name: "查订单" }] }),
      },
      {
        from: "program",
        to: "agent",
        title: "SendMessage：交给它一件事",
        note: "发过去的是一句话。这里还要求立即返回，不等任务办完。",
        wire: "A2A-Version: 1.0\n\n" + j({ jsonrpc: "2.0", id: 1, method: "SendMessage", params: { message: { role: "ROLE_USER", messageId: "msg-1", parts: [{ text: "查一下订单 DD-20481" }] }, configuration: { returnImmediately: true } } }),
      },
      {
        from: "agent",
        to: "program",
        title: "开了一个任务",
        note: "对方可以直接回复。这次它开了任务，先返回编号和状态。",
        wire: j({ jsonrpc: "2.0", id: 1, result: { task: { id: "task-1", contextId: "ctx-1", status: { state: "TASK_STATE_WORKING" } } } }),
      },
      {
        from: "program",
        to: "agent",
        title: "GetTask：做完没有",
        note: "事情可能很久才做完，可以回头再问。",
        wire: "A2A-Version: 1.0\n\n" + j({ jsonrpc: "2.0", id: 2, method: "GetTask", params: { id: "task-1" } }),
      },
      {
        from: "agent",
        to: "program",
        title: "做完了，交付物",
        note: "结果放在 artifacts 里。",
        wire: j({ jsonrpc: "2.0", id: 2, result: { id: "task-1", contextId: "ctx-1", status: { state: "TASK_STATE_COMPLETED" }, artifacts: [{ artifactId: "a-1", parts: [{ text: "订单 DD-20481 已签收，实付 410 元。" }] }] } }),
      },
    ],
  },
]
