/*
 * agent-systems/multi-agent: the made-up material both set-ups read, and the program that scores the answers.
 * No real place, company or order. Deterministic: the same page id always returns the same text.
 */
export interface Fact {
  /** What the reader sees in the score sheet. */
  label: string
  /** The line of the answer must be about this (empty: anywhere in the answer). */
  line: string
  want: RegExp
}

const CAMPS = [
  { key: "松风谷", id: "a", price: 268, cap: 90, drive: 75, rain: "改到室内礼堂", rainWant: /礼堂/, season: "松林步道" },
  { key: "白鹭湾", id: "b", price: 315, cap: 60, drive: 50, rain: "提前一天通知可改期一次", rainWant: /改期/, season: "湖边栈道" },
  { key: "青石坡", id: "c", price: 198, cap: 120, drive: 130, rain: "照常进行，营地发雨衣", rainWant: /雨衣|照常/, season: "石滩溪流" },
  { key: "云杉岭", id: "d", price: 356, cap: 45, drive: 95, rain: "全额退款", rainWant: /退款/, season: "观星平台" },
]

export const PAGES: Record<string, { title: string; text: string }> = {}
for (const c of CAMPS) {
  PAGES[`${c.id}1`] = {
    title: `${c.key}营地 · 价目`,
    text: `${c.key}营地秋季团建价目（2026 年版）。一日营：每人 ${c.price} 元，含场地、午餐和基础器材，10 人起订。单独加订晚餐每人另付 68 元，篝火柴火每堆 120 元。帐篷过夜套餐另有价目，本页不含。开票抬头请在预订时提供，款项需在活动前七天付清。老客户推荐新团队可获赠饮品一箱。节假日不打折。`,
  }
  PAGES[`${c.id}2`] = {
    title: `${c.key}营地 · 场地与交通`,
    text: `场地说明：主营区同一时段最多接待 ${c.cap} 人，超过需拆成两批。特色是${c.season}。从贵公司所在园区出发，大巴车程约 ${c.drive} 分钟；营地门口可停两辆大巴和十辆小车。最后两公里是村道，路窄，请司机减速。园区内禁止燃放烟花，吸烟请到指定区域。移动信号在营区北侧偏弱。`,
  }
  PAGES[`${c.id}3`] = {
    title: `${c.key}营地 · 预订须知`,
    text: `预订须知：定金为总价的三成。雨天安排：当天降雨时，${c.rain}。参加者需自备防滑鞋，营地不提供换洗衣物。宠物需事先报备。食物过敏请提前三天告知厨房。活动保险由组织方自行购买，营地可代办，费用另计。损坏器材按进价赔偿。`,
  }
}

/** The second task: each page names the next one to look up, so nothing can be fetched before the step before it. */
Object.assign(PAGES, {
  "DD-7731": { title: "订单 DD-7731", text: "订单 DD-7731：一台便携投影仪，实付 1299 元。由 3 号仓发货，运单号在该仓的出库记录里查（页面编号 CK-3）。" },
  "CK-3": { title: "3 号仓出库记录", text: "3 号仓出库记录：订单 DD-7731 交给了飞帆速运，运单 FF-5520。该仓 12 月 3 日起因系统切换，部分包裹漏贴易碎标，详情见异常通报（页面编号 TB-12）。" },
  "TB-12": { title: "异常通报 TB-12", text: "异常通报 TB-12：运单 FF-5520 在中转时外箱破损，原因记录为「漏贴易碎标」。按通报，此类情况走承运商的 B 类赔付，规则见页面编号 PF-B。" },
  "PF-A": { title: "飞帆速运 A 类赔付", text: "A 类（丢件）：按实付金额全额赔付，另退运费。" },
  "PF-B": { title: "飞帆速运 B 类赔付", text: "B 类（破损，发货方责任）：承运商赔实付金额的 40%，发货仓另发 50 元优惠券。需在签收后 7 天内提交照片。" },
  "PF-C": { title: "飞帆速运 C 类赔付", text: "C 类（延误）：每延误一天赔 5 元，上限 30 元。" },
})

export const CASES = [
  {
    id: "camps",
    short: "比四个营地",
    task: "公司要办一日团建。候选营地：松风谷、白鹭湾、青石坡、云杉岭。查清每个营地的每人价格、最多接待人数、大巴车程和雨天安排。最后每个营地单独一行，格式：营地名｜每人价格｜最多人数｜车程分钟｜雨天安排。",
  },
  {
    id: "parcel",
    short: "追一个破损包裹",
    task: "订单 DD-7731 的包裹到手时外箱破了。查清：哪个仓发的、哪家快递、破损原因，以及快递应赔多少钱。先查订单页。",
  },
] as const

export const FACTS: Record<string, Fact[]> = {
  camps: CAMPS.flatMap((c) => [
    { label: `${c.key} 价格`, line: c.key, want: new RegExp(`(?<!\\d)${c.price}(?!\\d)`) },
    { label: `${c.key} 人数`, line: c.key, want: new RegExp(`(?<!\\d)${c.cap}(?!\\d)`) },
    { label: `${c.key} 车程`, line: c.key, want: new RegExp(`(?<!\\d)${c.drive}(?!\\d)`) },
    { label: `${c.key} 雨天`, line: c.key, want: c.rainWant },
  ]),
  parcel: [
    { label: "发货仓", line: "", want: /3\s*号仓/ },
    { label: "快递", line: "", want: /飞帆/ },
    { label: "破损原因", line: "", want: /易碎/ },
    { label: "赔付金额", line: "", want: /519\.6|40\s*[%％]/ },
  ],
}

/** Which facts the final answer states. */
export function found(caseId: string, answer: string): boolean[] {
  const lines = answer.split("\n")
  return FACTS[caseId].map((f) => (f.line ? lines.some((l) => l.includes(f.line) && f.want.test(l.replace(f.line, ""))) : f.want.test(answer)))
}

export const VARIANTS = [
  { id: "single", label: "单个 Agent", description: "一个模型调用的循环，自己列页面、自己读、自己写答案。" },
  { id: "team", label: "编排者加子代理", description: "编排者先把任务拆给最多 4 个子代理；子代理各开一段新对话并行去查，只把结论交回；编排者汇总。" },
] as const
