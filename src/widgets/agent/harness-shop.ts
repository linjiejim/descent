/*
 * agent/harness: the refund task again, this time with a tool that changes something (it books the refund). The
 * three read-only tools are agent/loop's own. Everything is made up.
 */
import { TOOLS, runTool, type ToolDef } from "../../../scripts/data/agent/toy-tools.ts"

export const SYSTEM = "你是一家茶叶网店的客服助手。按工具查到的资料办事，金额保留两位小数。办完用一两句话告诉顾客。"
export const TASK = "订单 DD-20481 我要退一罐茶。算好应退金额后，直接帮我登记退款。"

export const REFUND_TOOL: ToolDef = {
  name: "create_refund",
  description: "给一张订单登记一笔退款。登记后钱会退给顾客。",
  inputSchema: {
    type: "object",
    properties: { order_id: { type: "string" }, amount: { type: "number", description: "退款金额（元）" } },
    required: ["order_id", "amount"],
  },
}
export const HARNESS_TOOLS: ToolDef[] = [...TOOLS, REFUND_TOOL]

/** What a tool returns. Booking the refund is the caller's business (the ledger); the text is always the same. */
export function runHarnessTool(name: string, input: unknown) {
  if (name !== "create_refund") return runTool(name, input)
  const { order_id, amount } = input as { order_id: string; amount: number }
  return { output: JSON.stringify({ order_id, amount, status: "已登记" }) }
}

/** The check a harness makes before running anything: every required field present and of the declared type. */
export function checkInput(name: string, input: unknown): string | null {
  const tool = HARNESS_TOOLS.find((t) => t.name === name)
  if (!tool) return `没有叫 ${name} 的工具`
  const schema = tool.inputSchema as { properties: Record<string, { type: string }>; required: string[] }
  if (typeof input !== "object" || input === null) return "参数不是一个对象"
  const got = input as Record<string, unknown>
  for (const k of schema.required) {
    if (!(k in got)) return `缺少参数 ${k}`
    if (typeof got[k] !== schema.properties[k].type) return `参数 ${k} 应当是 ${schema.properties[k].type}`
  }
  return null
}
