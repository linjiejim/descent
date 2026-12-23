/*
 * context/prompt-caching: one request made of three blocks, in an order the reader chooses. The manual is the
 * same from request to request; the time and the question change every time. All of it is made up.
 */
export type Block = "manual" | "time" | "question"
export const BLOCKS: { id: Block; label: string; fixed: boolean }[] = [
  { id: "manual", label: "店铺手册", fixed: true },
  { id: "time", label: "当前时间", fixed: false },
  { id: "question", label: "顾客问题", fixed: false },
]

export const ORDERS: Block[][] = [
  ["manual", "time", "question"],
  ["manual", "question", "time"],
  ["time", "manual", "question"],
  ["time", "question", "manual"],
  ["question", "manual", "time"],
  ["question", "time", "manual"],
]
export const orderId = (o: Block[]) => o.map((b) => b[0]).join("")

const TEAS = ["龙井", "碧螺春", "毛峰", "瓜片", "毛尖", "铁观音", "大红袍", "单丛", "正山小种", "祁门红茶", "滇红", "普洱熟茶", "普洱生茶", "白毫银针", "白牡丹", "寿眉", "君山银针", "黄芽", "六堡茶", "茯砖"]
const NOTES = ["清香，适合八十度水", "果香明显，适合盖碗", "味醇耐泡，适合紫砂壶", "回甘久，适合冷泡"]

/** `code` marks which run of the experiment the manual belongs to, so that different orders don't share a cache. */
export function manualOf(code: string) {
  const list = TEAS.map((t, i) => `${i + 1}. ${t}：每盒 ${48 + i * 7} 元，100 克装，${NOTES[i % NOTES.length]}。开封后密封避光，建议一年内喝完。`).join("\n")
  return `店铺手册（编号 ${code}）\n你是茶叶店的客服。只按手册回答，一句话说完。发货：下午四点前下单当天发出。退货：签收七天内、未开封可退。\n商品列表：\n${list}`
}

export const QUESTIONS = ["龙井多少钱一盒？", "几点前下单能当天发？", "拆封了还能退吗？", "白牡丹怎么保存？"]
export const timeOf = (orderIndex: number, i: number) => `当前时间：2026-12-${String(10 + orderIndex).padStart(2, "0")} ${String(9 + i).padStart(2, "0")}:${String(7 + i * 13).padStart(2, "0")}`

/** The one user message of request `i` in the sequence of order `o`. */
export function messageOf(o: Block[], i: number, code = orderId(o)) {
  const k = ORDERS.findIndex((x) => orderId(x) === orderId(o))
  const parts: Record<Block, string> = { manual: manualOf(code), time: timeOf(k, i), question: `顾客问：${QUESTIONS[i]}` }
  return o.map((b) => parts[b]).join("\n\n")
}
