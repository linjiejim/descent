/*
 * context/prompting: one extraction task, three switches. The recording script sends every combination, the lab
 * shows the recorded replies. Messages and order numbers are made up.
 */
export const TASK = "从客服消息里抽出订单号、问题类别（物流、质量、价格、其他）和顾客要的处理（退款、换货、查询、无）。"

export type Switch = "role" | "format" | "examples"

export const SWITCHES: { id: Switch; label: string; text: string }[] = [
  { id: "role", label: "角色", text: "你是一名有十年经验的电商客服质检专员。" },
  { id: "format", label: "格式要求", text: "只输出一个 JSON 对象，不要别的文字。字段：order_id（没有订单号就写 null）、category、action。" },
  {
    id: "examples",
    label: "示例",
    text: [
      "例子：",
      "消息：买的是白瓷壶，寄来的是紫砂壶，单号 DD-20011，我要换。",
      '输出：{"order_id":"DD-20011","category":"其他","action":"换货"}',
      "消息：你们家包装真用心。",
      '输出：{"order_id":null,"category":"其他","action":"无"}',
      "消息：dd20057 到哪了",
      '输出：{"order_id":"DD-20057","category":"物流","action":"查询"}',
    ].join("\n"),
  },
]

export interface Gold {
  order_id: string | null
  category: string
  action: string
}

export const CASES: { id: string; message: string; gold: Gold }[] = [
  { id: "crack", message: "订单 DD-30518 的茶杯收到就裂了，给我换一个。", gold: { order_id: "DD-30518", category: "质量", action: "换货" } },
  { id: "late", message: "我上周买的龙井怎么还没到？单号 DD-30544。", gold: { order_id: "DD-30544", category: "物流", action: "查询" } },
  { id: "price", message: "刚买完就降价了，订单 DD-30602，差价能退我吗？", gold: { order_id: "DD-30602", category: "价格", action: "退款" } },
  { id: "praise", message: "礼盒很好看，朋友很喜欢，下次还来。", gold: { order_id: null, category: "其他", action: "无" } },
  { id: "wrong", message: "DD-30777 发成了红茶，我要的是绿茶，退钱吧。", gold: { order_id: "DD-30777", category: "其他", action: "退款" } },
  { id: "signed", message: "快递显示签收了，可我没拿到，单号 DD-30815，帮我查查。", gold: { order_id: "DD-30815", category: "物流", action: "查询" } },
  { id: "promo", message: "说好的满减没减，帮我看一下，订单是 dd30901。", gold: { order_id: "DD-30901", category: "价格", action: "查询" } },
]

export type On = Record<Switch, boolean>

/** Every combination, "000" to "111": role, format, examples. */
export const COMBOS = ["000", "100", "010", "001", "110", "101", "011", "111"]
export const onOf = (combo: string): On => ({ role: combo[0] === "1", format: combo[1] === "1", examples: combo[2] === "1" })
export const comboOf = (on: On) => `${+on.role}${+on.format}${+on.examples}`

/** The system prompt of one combination: the chosen pieces around the task, role first. */
export function systemOf(on: On) {
  const [role, format, examples] = SWITCHES
  return [on.role && role.text, TASK, on.format && format.text, on.examples && examples.text].filter(Boolean).join("\n")
}
