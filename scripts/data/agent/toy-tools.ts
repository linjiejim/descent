/*
 * The three toy tools of the refund task, and the made-up shop data behind them. Deterministic: the same call always
 * returns the same text, so only the model's output differs between recordings.
 *
 * The names and descriptions are what the model is sent (they are part of every request body). The data is invented
 * for the lesson: no real shop, order or customer. The examples in the descriptions are deliberately unlike the real
 * order and coupon, so a recording shows where the model got the coupon code from: the tool result, not the definition.
 */

export interface ToolDef {
  name: string
  description: string
  /** JSON Schema of the input object. */
  inputSchema: Record<string, unknown>
}

export const TOOLS: ToolDef[] = [
  {
    name: "get_order",
    description: "按订单号查询订单：商品明细（SKU、名称、数量、单价）、商品总额、用了哪张优惠券、实付金额和订单状态。",
    inputSchema: {
      type: "object",
      properties: { order_id: { type: "string", description: "订单号，例如 DD-10001" } },
      required: ["order_id"],
    },
  },
  {
    name: "get_coupon",
    description: "按优惠券码查询优惠规则，包括满减条件，以及部分退货时优惠怎么分摊。",
    inputSchema: {
      type: "object",
      properties: { code: { type: "string", description: "优惠券码，例如 NEWUSER-5" } },
      required: ["code"],
    },
  },
  {
    name: "calculate",
    description: "计算一个算术表达式，支持 + - * / 和括号。涉及金额的计算都用它算，不要心算。",
    inputSchema: {
      type: "object",
      properties: { expression: { type: "string", description: "算术表达式，例如 (7 + 5) * 2 / 3" } },
      required: ["expression"],
    },
  },
]

const ORDERS: Record<string, unknown> = {
  "DD-20481": {
    order_id: "DD-20481",
    status: "已签收",
    items: [
      { sku: "TEA-DC-250", name: "凤凰单丛 250g 罐装", qty: 3, unit_price: 128.0 },
      { sku: "CUP-GW-01", name: "白瓷盖碗", qty: 1, unit_price: 66.0 },
    ],
    goods_total: 450.0,
    coupon_code: "MAN300-40",
    shipping_fee: 0,
    paid: 410.0,
  },
}

const COUPONS: Record<string, unknown> = {
  "MAN300-40": {
    code: "MAN300-40",
    rule: "商品金额满 300 元减 40 元",
    refund_rule: "部分退货时，优惠按每件商品金额占订单商品总额的比例分摊。退款 = 退回商品的金额 − 分摊到这些商品上的优惠。",
  },
}

export interface ToolOutput {
  output: string
  isError?: boolean
}

/** Run one tool the model asked for. Unknown tools and bad input come back as errors, the way a real program would. */
export function runTool(name: string, input: unknown): ToolOutput {
  const arg = (key: string) => (typeof input === "object" && input !== null ? (input as Record<string, unknown>)[key] : undefined)
  switch (name) {
    case "get_order": {
      const order = ORDERS[String(arg("order_id"))]
      return order ? { output: JSON.stringify(order) } : { output: `没有找到订单 ${String(arg("order_id"))}`, isError: true }
    }
    case "get_coupon": {
      const coupon = COUPONS[String(arg("code"))]
      return coupon ? { output: JSON.stringify(coupon) } : { output: `没有找到优惠券 ${String(arg("code"))}`, isError: true }
    }
    case "calculate": {
      try {
        const expression = String(arg("expression"))
        return { output: JSON.stringify({ expression, result: formatNumber(evaluate(expression)) }) }
      } catch (err) {
        return { output: `算不了：${err instanceof Error ? err.message : String(err)}`, isError: true }
      }
    }
  }
  return { output: `没有叫 ${name} 的工具`, isError: true }
}

/** Up to 6 decimals, trailing zeros dropped: 116.622222 */
function formatNumber(v: number): number {
  return Math.round(v * 1e6) / 1e6
}

/**
 * A small arithmetic parser (+ − × ÷, parentheses, decimals, unary minus). No eval: the model's text never runs as code.
 */
export function evaluate(expression: string): number {
  const src = expression.replace(/[×＊]/g, "*").replace(/[÷／]/g, "/").replace(/（/g, "(").replace(/）/g, ")").replace(/−/g, "-")
  let i = 0
  const peek = () => {
    while (src[i] === " ") i++
    return src[i]
  }
  const fail = (what: string): never => {
    throw new Error(`${what}（位置 ${i}）`)
  }
  const number = (): number => {
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(src.slice(i))
    if (!m) return fail("这里应该是一个数")
    i += m[0].length
    return Number(m[0])
  }
  const factor = (): number => {
    const c = peek()
    if (c === "-") {
      i++
      return -factor()
    }
    if (c === "+") {
      i++
      return factor()
    }
    if (c === "(") {
      i++
      const v = sum()
      if (peek() !== ")") fail("缺一个右括号")
      i++
      return v
    }
    return number()
  }
  const product = (): number => {
    let v = factor()
    for (let c = peek(); c === "*" || c === "/"; c = peek()) {
      i++
      const r = factor()
      if (c === "/" && r === 0) fail("除数是 0")
      v = c === "*" ? v * r : v / r
    }
    return v
  }
  const sum = (): number => {
    let v = product()
    for (let c = peek(); c === "+" || c === "-"; c = peek()) {
      i++
      v = c === "+" ? v + product() : v - product()
    }
    return v
  }
  const v = sum()
  if (peek() !== undefined) fail(`多出来的字符「${src[i]}」`)
  return v
}
