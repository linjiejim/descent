/*
 * context/window: the pieces of one request to a made-up pastry shop assistant. The recording script sends them,
 * the lab adds them up and the film quotes them. All the data is made up.
 */
export const SYSTEM = "你是一家点心铺的客服助手。回答简短，只说和本店有关的事。推荐点心时要考虑顾客说过的忌口。"

export const TOOLS = [
  { name: "get_stock", description: "查一款点心现在还有几盒。", inputSchema: { type: "object", properties: { item: { type: "string", description: "点心名字" } }, required: ["item"] } },
  { name: "get_order", description: "按订单号查一张订单的状态和金额。", inputSchema: { type: "object", properties: { order_id: { type: "string", description: "订单号" } }, required: ["order_id"] } },
  { name: "create_order", description: "替顾客下一张新订单。下单前要和顾客确认。", inputSchema: { type: "object", properties: { item: { type: "string" }, boxes: { type: "integer" } }, required: ["item", "boxes"] } },
]

export const DOCS = [
  {
    id: "menu",
    name: "点心目录",
    text: "【点心目录】花生酥：花生、麦芽糖，28 元一盒。绿豆糕：绿豆、白糖、植物油，26 元一盒。核桃云片：糯米粉、核桃，32 元一盒。桂花米糕：大米、干桂花、白糖，24 元一盒。芝麻花生糖：花生、黑芝麻、麦芽糖，30 元一盒。山楂锅盔：面粉、山楂，22 元一盒。",
  },
  {
    id: "shipping",
    name: "配送说明",
    text: "【配送说明】每天下午四点前的订单当天发出，四点后的订单次日发出。省内通常一到两天送到，省外两到四天。满 99 元免运费，不满收 8 元。夏季气温高于三十度时，含油点心加冰袋发货。偏远地区发货前客服会电话确认。包裹签收后如有压碎，请在二十四小时内拍照联系客服。",
  },
  {
    id: "promo",
    name: "活动规则",
    text: "【活动规则】本月老顾客回购任意两盒减 10 元，和免运费可以同时用，和新客券不能同时用。礼盒装不参加活动。活动价以下单时为准，下单后规则变化不追溯。每个账号每天限用一次。如发现批量套用优惠，店铺有权取消订单并退款。",
  },
]

/** The conversation so far: six rounds. The allergy is said in the first one and nowhere else. */
export const HISTORY: { user: string; assistant: string }[] = [
  { user: "你好，先说一下，我对花生过敏，沾一点都不行。", assistant: "好的，记下了：您对花生过敏，我推荐时会避开含花生的点心。" },
  { user: "你们下午几点前下单能当天发？", assistant: "下午四点前下的单当天发出，四点以后次日发。" },
  { user: "寄到外省大概几天能到？", assistant: "省外一般两到四天送到，偏远地区发货前会先打电话和您确认。" },
  { user: "运费怎么算？", assistant: "满 99 元免运费，不满 99 元收 8 元运费。" },
  { user: "现在有什么活动吗？", assistant: "本月老顾客回购任意两盒减 10 元，可以和免运费一起用，礼盒装不参加。" },
  { user: "如果收到时压碎了怎么办？", assistant: "请在签收后二十四小时内拍照联系客服，我们来处理。" },
]

export const QUESTION = "从目录里给我挑两款，直接说名字，我要下单。"

export const docsText = (ids: string[]) => DOCS.filter((d) => ids.includes(d.id)).map((d) => d.text).join("\n")

/** The messages of one request: the kept rounds, then the documents and the question in one user message. */
export function messagesOf(rounds: number[], docs: string[], question = QUESTION) {
  const past = rounds.flatMap((i) => [
    { role: "user" as const, content: HISTORY[i].user },
    { role: "assistant" as const, content: HISTORY[i].assistant },
  ])
  return [...past, { role: "user" as const, content: docs.length ? `${docsText(docs)}\n\n${question}` : question }]
}
