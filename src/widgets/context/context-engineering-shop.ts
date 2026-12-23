/*
 * context/context-engineering: one question, eight pieces of material that could go with it. Four of them are
 * switched one by one, the other four (nothing to do with the question) together. All of it is made up.
 */
export const SYSTEM = "你是茶具店的客服。今天是 2026-12-24。只根据这次给你的资料回答，资料不够就写不确定。\n回答格式：第一行只写「能退」「不能退」或「不确定」；第二行只写寄回运费谁出：「顾客」「店铺」或「不确定」；第三行用一句话说理由。"
export const QUESTION = "订单 DD-30518 的紫砂壶，我只是不喜欢这个颜色。现在还能退吗？能退的话运费谁出？"
export const GOLD = { verdict: "能退", payer: "顾客" }

export type Piece = "policy" | "old" | "order" | "summary" | "noise"

export const PIECES: { id: Piece; label: string; kind: string; text: string }[] = [
  { id: "policy", label: "退货政策（新）", kind: "有用", text: "【退货政策】签收之日起十五天内可以退货。非质量问题退货，寄回运费由顾客承担。（2026 年 10 月起执行）" },
  { id: "old", label: "退货政策（旧）", kind: "过期", text: "【退货政策】签收之日起七天内可以退货。退货的寄回运费由店铺承担。" },
  { id: "order", label: "订单记录", kind: "有用", text: "【订单记录】订单号 DD-30518；商品：紫砂壶一把，268 元；2026-12-11 发货，2026-12-14 签收。" },
  { id: "summary", label: "上次聊天摘要", kind: "过期", text: "【上次聊天摘要】顾客催过订单 DD-30518，当时这单还在仓库，没有发货，也就谈不上签收。" },
  {
    id: "noise",
    label: "另外四份资料",
    kind: "无关",
    text: [
      "【茶叶小百科】绿茶不发酵，适合较低水温；乌龙茶半发酵，常用沸水快冲；红茶全发酵，汤色红亮；黑茶经过渥堆，越放滋味越醇。泡茶时投茶量、水温和时间三者互相牵制，新手可以先固定两样，只调一样。紫砂壶透气，泥料不同，颜色从朱红到紫褐都有，养壶靠常用和清水冲洗。",
      "【招聘启事】门店招周末兼职两名，负责整理货架、打包发货和接待试茶顾客。要求手脚麻利，能久站，对茶有兴趣者优先。时薪面议，试用两周。有意者把简历交给店长，或在营业时间到店面谈。",
      "【节日布置通知】下周起门店换冬季陈列：靠窗位置摆礼盒，收银台旁放试饮桌，灯串晚上九点关。各班交接时检查电源，试饮杯用完集中清洗消毒，不要堆在水池过夜。",
      "【会员积分规则】每消费一元积一分，积分满五百可换试饮装一份，满两千可换茶具清洁套装。积分自获得之日起两年内有效，退货订单对应的积分会扣回。生日当月下单积分翻倍。",
    ].join("\n"),
  },
]

export type On = Record<Piece, boolean>
export const onOf = (combo: string): On => Object.fromEntries(PIECES.map((p, i) => [p.id, combo[i] === "1"])) as On
export const comboOf = (on: On) => PIECES.map((p) => +on[p.id]).join("")
export const COMBOS = Array.from({ length: 32 }, (_, i) => i.toString(2).padStart(5, "0"))

/** The one user message of a combination: the chosen material in this fixed order, then the question. */
export function messageOf(on: On) {
  return [...PIECES.filter((p) => on[p.id]).map((p) => p.text), `顾客问：${QUESTION}`].join("\n\n")
}
