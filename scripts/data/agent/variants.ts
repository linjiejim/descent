/*
 * The refund task and its three variants. Same system prompt, same question every time; only what the program
 * gives the model (tools or none) and when it stops differ.
 */
import { TOOLS, type ToolDef } from "./toy-tools.ts"

export const SYSTEM = "你是一家茶叶网店的客服助手，帮客服同事处理售后问题。回答简短，金额保留两位小数。"

export const TASK = "顾客要退订单 DD-20481 里的一罐茶，应该退给他多少钱？"

export type VariantId = "tools" | "none" | "limit"

export interface Variant {
  id: VariantId
  label: string
  description: string
  tools?: ToolDef[]
  /** The program's own stopping condition: at most this many calls to the model. */
  maxCalls: number
}

export const VARIANTS: Variant[] = [
  { id: "tools", label: "有工具", description: "程序给模型三个工具：查订单、查优惠券、计算器。最多调用模型 10 次。", tools: TOOLS, maxCalls: 10 },
  { id: "none", label: "没有工具", description: "同一个问题，程序不给任何工具。", maxCalls: 10 },
  { id: "limit", label: "最多 2 次调用", description: "同样的三个工具，但程序最多调用模型 2 次，到了就停，不管任务做完没有。", tools: TOOLS, maxCalls: 2 },
]
