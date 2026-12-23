/*
 * agent-systems/agent-evals: one made-up billing task, run many times. The answer is one number the program knows.
 */
export const LINES = [
  { name: "挂耳咖啡礼盒", unit: 89, qty: 3, sale: false },
  { name: "玻璃分享壶", unit: 129, qty: 1, sale: false },
  { name: "滤纸（特价）", unit: 19, qty: 4, sale: true },
  { name: "手摇磨豆机", unit: 239, qty: 1, sale: false },
  { name: "马克杯（特价）", unit: 35, qty: 2, sale: true },
]
export const RETURNED = { name: "挂耳咖啡礼盒", qty: 1 }

export const RULES = [
  "会员价：非特价商品打 95 折；特价商品不打折。",
  "满减：非特价商品打折后的合计，每满 200 减 25。特价商品不计入、也不减。",
  "运费：满减后的全部商品合计不到 600 元收 12 元运费，达到 600 元免运费。",
  "退货：已退回的商品不计入任何一项，按没买过算。",
  "最后结果保留两位小数。",
]

/** The amount due, by the rules above, in cents to avoid float drift. */
export function amountDue(): number {
  let full = 0
  let sale = 0
  for (const l of LINES) {
    const qty = l.qty - (l.name === RETURNED.name ? RETURNED.qty : 0)
    if (l.sale) sale += l.unit * qty * 100
    else full += l.unit * qty * 95
  }
  const afterOff = full - Math.floor(full / 20000) * 2500
  const goods = afterOff + sale
  return (goods + (goods < 60000 ? 1200 : 0)) / 100
}

export const TASK = "帮会员算一下订单 DD-5190 这次实际应付多少钱。订单、退货记录和计价规则都用工具查。最后一行写：应付：X 元"

export const orderText = () => LINES.map((l) => `${l.name} 单价 ${l.unit} 元 × ${l.qty}${l.sale ? "（特价）" : ""}`).join("\n")

export function grade(answer: string): { ok: boolean; note: string; said: number | null } {
  const all = [...answer.matchAll(/应付[：:]\s*\**\s*([\d,]+(?:\.\d+)?)/g)]
  const said = all.length ? Number(all.at(-1)![1].replace(/,/g, "")) : null
  if (said === null) return { ok: false, note: "没有给出应付金额", said }
  const ok = Math.abs(said - amountDue()) < 0.005
  return { ok, note: ok ? "金额正确" : `答 ${said}，应为 ${amountDue()}`, said }
}

export const VARIANTS = [
  { id: "plain", label: "只能查资料", description: "两个查资料的工具，算术由模型直接写出来。" },
  { id: "calc", label: "多给一个计算器", description: "同样的任务，多一个算算术的工具。" },
] as const
