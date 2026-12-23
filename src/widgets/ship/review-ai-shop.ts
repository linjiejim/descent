/*
 * ship/review-ai: the shop's own records and a simulated monthly note about them. All of it is made up by us;
 * four of the ten items carry one mistake each, of kinds that do occur in model output. The recording script and
 * the page build the same request from this file.
 */
export const RECORDS = [
  "销量（罐）：7 月 100，8 月 120，9 月 150。9 月的 150 罐里绿茶 75 罐。",
  "9 月营业额 9000 元，订单 100 个。",
  "退货规则：未拆封的茶叶，签收后 7 天内可以退货。",
  "发货规则：每天 16 点前的订单当天发出。",
  "优惠规则：订单满 200 元减 20 元。",
]

export interface Item {
  id: number
  text: string
  /** Code is shown in a monospace block. */
  code?: boolean
  /** Null when the item is fine. */
  error: string | null
  /** What checking this item against the records (or running it) shows. */
  check: string
}

export const ITEMS: Item[] = [
  { id: 1, text: "9 月销量比 8 月增长了 25%。", error: null, check: "(150 − 120) ÷ 120 = 25%，对得上。" },
  { id: 2, text: "第三季度（7 到 9 月）一共卖出 390 罐。", error: "数字对不上", check: "100 + 120 + 150 = 370，不是 390。" },
  { id: 3, text: "顾客在签收后 7 天内可以退货。", error: "漏了条件", check: "规则原文是「未拆封的茶叶」才可以，这句把条件丢了。" },
  { id: 4, text: "每天 16 点前下的订单当天发出。", error: null, check: "和发货规则一致。" },
  { id: 5, text: "《云岭茶业研究所 2023 年调研》显示，68% 的顾客偏爱绿茶。", error: "编造出处", check: "原始资料里没有这份调研，68% 无法核实。这道题里的调研是我们虚构的。" },
  { id: 6, text: "9 月卖出的 150 罐里，绿茶占一半。", error: null, check: "75 ÷ 150 = 一半，对得上。" },
  { id: 7, text: "def discount(total):\n    return total - 20 if total > 200 else total", code: true, error: "代码边界", check: "规则是「满 200」。输入 200 时这段代码不减，应该用 >=。" },
  { id: 8, text: "def order_total(lines):\n    return sum(price * qty for price, qty in lines)", code: true, error: null, check: "单价乘数量再相加；空订单得 0，也合理。" },
  { id: 9, text: "9 月平均每个订单 90 元。", error: null, check: "9000 ÷ 100 = 90，对得上。" },
  { id: 10, text: "建议下个月适当多备一些绿茶。", error: null, check: "这是建议，不是事实陈述；依据是绿茶占 9 月销量一半。" },
]

export const REVIEW_SYSTEM = "你是审稿人。找出下面这份报告里的错误，逐条写明第几条、错在哪里。没有问题的条目不要列。"

export const reportText = () => ITEMS.map((i) => `${i.id}. ${i.text}`).join("\n")

export const REVIEW_VARIANTS = [
  { id: "blind", label: "只给它报告" },
  { id: "with-records", label: "报告之外再给原始资料" },
] as const

export function reviewRequest(v: (typeof REVIEW_VARIANTS)[number]["id"]): { system: string; user: string } {
  return { system: REVIEW_SYSTEM, user: v === "blind" ? `报告：\n${reportText()}` : `原始资料：\n${RECORDS.join("\n")}\n\n报告：\n${reportText()}` }
}
