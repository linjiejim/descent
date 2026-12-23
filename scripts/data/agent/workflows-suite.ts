/*
 * agent/workflows: three customer messages, five ways of organising the model calls. In the four fixed ways the
 * program fetches the data by code (the order number is in the message); only the agent loop lets the model choose
 * what to look up.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/workflows-suite.ts
 */
import { recordSuite, type Ctx, type Suite } from "./suite.ts"
import { evaluate, type ToolDef, type ToolOutput } from "./toy-tools.ts"
import { CASES, COUPONS, ORDERS, SHIPPING, SYSTEM, VARIANTS } from "../../../src/widgets/agent/workflows-shop.ts"

const orderId = (s: string) => /DD-\d+/.exec(s)?.[0] ?? ""

/** What the refund path's code fetches: the order and its coupon's rules. */
const refundData = (task: string) => `订单：${JSON.stringify(ORDERS[orderId(task)])}\n优惠券规则：${JSON.stringify(COUPONS["MAN300-40"])}`
const shippingData = (task: string) => `物流：${JSON.stringify(SHIPPING[orderId(task)] ?? "没有记录")}`

const one = (name: string, description: string, param: string): ToolDef => ({
  name,
  description,
  inputSchema: { type: "object", properties: { [param]: { type: "string" } }, required: [param] },
})
export const AGENT_TOOLS: ToolDef[] = [
  one("get_order", "按订单号查订单的商品、金额和用了哪张优惠券。", "order_id"),
  one("get_coupon", "按券码查优惠规则和部分退货时怎么算。", "code"),
  one("get_shipping", "按订单号查包裹走到哪里、预计什么时候到。", "order_id"),
  one("calculate", "计算一个算术表达式，支持 + - * / 和括号。", "expression"),
]

function runShop(name: string, input: unknown): ToolOutput {
  const v = String(Object.values(input as Record<string, unknown>)[0] ?? "")
  const table: Record<string, Record<string, unknown>> = { get_order: ORDERS, get_coupon: COUPONS, get_shipping: SHIPPING }
  if (name === "calculate") {
    try {
      return { output: String(Math.round(evaluate(v) * 1e6) / 1e6) }
    } catch {
      return { output: "算不了", isError: true }
    }
  }
  const hit = table[name]?.[v]
  return hit ? { output: JSON.stringify(hit) } : { output: "没有找到", isError: true }
}

async function flow(ctx: Ctx, variant: string, task: string): Promise<string> {
  if (variant === "chain") {
    const read = await ctx.ask("读出要办什么", "从顾客的话里提取订单号和要退的商品，只输出一行 JSON。", task)
    const sum = await ctx.ask("算金额", `${SYSTEM}\n按资料算应退金额，写出算式和结果。`, `${refundData(task)}\n提取结果：${read}`)
    return ctx.ask("写回复", `${SYSTEM}\n根据计算结果给顾客写一两句回复。`, `顾客的话：${task}\n计算：${sum}`)
  }
  if (variant === "route") {
    const kind = await ctx.ask("分类", "判断顾客在问什么，只输出两个字之一：退款 或 物流。", task)
    return kind.includes("物流")
      ? ctx.ask("物流路", SYSTEM, `${shippingData(task)}\n顾客：${task}`)
      : ctx.ask("退款路", SYSTEM, `${refundData(task)}\n顾客：${task}`)
  }
  if (variant === "parallel") {
    const [sum, rules] = await Promise.all([
      ctx.ask("算金额", `${SYSTEM}\n按资料算应退金额，写出算式和结果。`, `${refundData(task)}\n顾客：${task}`),
      ctx.ask("挑规则", "列出这件事里客服要注意的规则条款，最多三条。", `${refundData(task)}\n顾客：${task}`),
    ])
    return ctx.ask("合起来写", `${SYSTEM}\n根据计算和要注意的规则给顾客写一两句回复。`, `顾客：${task}\n计算：${sum}\n规则：${rules}`)
  }
  if (variant === "judge") {
    const data = refundData(task)
    const draft = await ctx.ask("写回复", SYSTEM, `${data}\n顾客：${task}`)
    const review = await ctx.ask(
      "审",
      "你是严格的审核员。对照资料检查回复：有没有答到顾客问的事、规则用得对不对、金额算得对不对。第一行只写「通过」或「不通过」，不通过就在下面写原因。",
      `${data}\n顾客：${task}\n回复：${draft}`,
    )
    if (review.trim().startsWith("通过")) return draft
    return ctx.ask("改一次", SYSTEM, `${data}\n顾客：${task}\n上一稿：${draft}\n审核意见：${review}\n按意见改，只输出给顾客的回复。`)
  }
  return ctx.agent("循环", { system: SYSTEM, task, tools: AGENT_TOOLS, run: runShop, maxCalls: 6 })
}

export const suite: Suite = {
  id: "workflows",
  variants: VARIANTS.map((v) => ({ ...v })),
  cases: CASES.map(({ id, task }) => ({ id, task })),
  flow: (ctx, v, c) => flow(ctx, v.id, c.task),
  judge({ answer }, _v, c) {
    const spec = CASES.find((x) => x.id === c.id)!
    const ok = spec.pass.test(answer)
    return { ok, note: ok ? `回复里有 ${spec.expect}` : `应当是 ${spec.expect}` }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
