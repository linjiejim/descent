/*
 * agent/workflows: three customer messages and the made-up shop behind them. The recorder
 * (scripts/data/agent/workflows-suite.ts) runs each message through five ways of organising the model calls.
 */

export const ORDERS: Record<string, unknown> = {
  "DD-20481": { order_id: "DD-20481", items: [{ name: "凤凰单丛 250g", qty: 3, unit_price: 128 }, { name: "白瓷盖碗", qty: 1, unit_price: 66 }], goods_total: 450, coupon_code: "MAN300-40", paid: 410 },
  "DD-30555": { order_id: "DD-30555", items: [{ name: "正山小种 100g", qty: 2, unit_price: 120 }, { name: "白瓷盖碗", qty: 1, unit_price: 66 }], goods_total: 306, coupon_code: "MAN300-40", paid: 266 },
  "DD-30117": { order_id: "DD-30117", items: [{ name: "凤凰单丛 250g", qty: 3, unit_price: 128 }], goods_total: 384, coupon_code: "MAN300-40", paid: 344 },
}

export const COUPONS: Record<string, unknown> = {
  "MAN300-40": {
    code: "MAN300-40",
    rule: "商品金额满 300 元减 40 元",
    refund_rule: "部分退货时：如果剩下的商品金额仍满 300 元，优惠按金额比例分摊到退回的商品上，退款 = 退回金额 − 分摊的优惠；如果剩下的不足 300 元，优惠整张收回，退款 = 退回金额 − 40。",
  },
}

const parcel = { order_id: "DD-30117", now: "杭州转运中心", eta: "12 月 26 日" }
export const SHIPPING: Record<string, unknown> = { [parcel.order_id]: parcel }
const arrival = parcel.eta.replaceAll(" ", "\\s*")

export const CASES = [
  { id: "one-jar", short: "退一罐茶", task: "订单 DD-20481 里我要退一罐茶，能退我多少钱？", expect: "116.62 元", pass: /116\.62/ },
  { id: "threshold", short: "退盖碗", task: "订单 DD-30555 我只想退掉那个盖碗，能退多少钱？", expect: "26 元", pass: /(?<![\d.])26(\.00)?\s*元/ },
  { id: "where", short: "问物流", task: "订单 DD-30117 到哪了？什么时候能到？", expect: `在${parcel.now}，预计 ${parcel.eta}到达`, pass: new RegExp(`^(?=.*${parcel.now})(?=.*(?<!\\d)${arrival})`, "s") },
] as const

export function gradeReply(caseId: string, answer: string) {
  const spec = CASES.find((c) => c.id === caseId)!
  const ok = spec.pass.test(answer)
  return { ok, note: (ok ? "答对，参考答案是 " : "应当是 ") + spec.expect }
}

export const VARIANTS = [
  { id: "chain", label: "提示链", description: "固定三步：读出订单号和要退什么，算金额，写回复。中间由程序查订单和规则。" },
  { id: "route", label: "路由", description: "先分类（退款还是物流），再交给对应的那条固定路。" },
  { id: "parallel", label: "并行", description: "两个调用同时做：一个算金额，一个挑出要注意的规则；第三个合起来写回复。" },
  { id: "judge", label: "评估者-优化者", description: "一个调用写回复，另一个审；审不过就按意见改一次。" },
  { id: "agent", label: "Agent 循环", description: "给模型查订单、查规则、查物流、计算器四个工具，让它自己决定走哪几步。" },
] as const

export const SYSTEM = "你是一家茶叶网店的客服助手。回答简短，金额保留两位小数。只依据给出的资料回答，资料里没有的就直说查不到。"
