/*
 * agent-systems/agent-evals: the same billing task, ten runs with and ten without a calculator, temperature 1.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent-systems/agent-evals-suite.ts
 */
import { recordSuite, type Suite } from "../agent/suite.ts"
import { evaluate, type ToolDef, type ToolOutput } from "../agent/toy-tools.ts"
import { RETURNED, RULES, TASK, VARIANTS, grade, orderText } from "../../../src/widgets/agent-systems/agent-evals-shop.ts"
import { DIRS } from "./dirs.ts"

const NONE = { type: "object", properties: {} }
const LOOKUP: ToolDef[] = [
  { name: "get_order", description: "查订单 DD-5190 的商品明细和退货记录。", inputSchema: NONE },
  { name: "get_rules", description: "查现行计价规则。", inputSchema: NONE },
]
const CALC: ToolDef = { name: "calculate", description: "计算一个算术表达式，支持 + - * / 和括号。", inputSchema: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] } }

function run(name: string, input: unknown): ToolOutput {
  if (name === "get_order") return { output: `${orderText()}\n退货记录：${RETURNED.name} 已退回 ${RETURNED.qty} 盒。` }
  if (name === "get_rules") return { output: RULES.join("\n") }
  try {
    return { output: String(Math.round(evaluate(String((input as { expression?: unknown }).expression)) * 1e6) / 1e6) }
  } catch {
    return { output: "算不了", isError: true }
  }
}

export const suite: Suite = {
  id: "agent-evals",
  variants: VARIANTS.map((v) => ({ ...v })),
  cases: [{ id: "bill", task: TASK }],
  trials: 10,
  maxTokens: 4096,
  temperature: 1,
  ...DIRS,
  flow: (ctx, v, c) => ctx.agent("循环", { system: "你是客服助手。只按工具返回的内容和规则计算。", task: c.task, tools: v.id === "calc" ? [...LOOKUP, CALC] : LOOKUP, run, maxCalls: v.id === "calc" ? 4 : 3 }),
  judge: ({ answer }) => grade(answer),
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
