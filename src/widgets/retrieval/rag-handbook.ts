/*
 * The made-up handbook the chapter's last three experiments share: the rules of 青瓦社区工具借用站, a place that does
 * not exist. A model cannot have learned these rules in training, so a right answer has to come from what it was
 * given. Every question has a standard answer the program checks; a question with two parts is checked on both.
 */

export interface Section {
  id: string
  title: string
  text: string
}

export const STATION = "青瓦社区工具借用站"

export const HANDBOOK: Section[] = [
  { id: "p01", title: "借用资格", text: "年满 18 周岁、住在本街道的居民，凭身份证办理会员。不满 18 周岁的，须由监护人办卡并在场。" },
  { id: "p02", title: "会员费", text: "会员年费 60 元。65 岁及以上居民和低保家庭免年费。" },
  { id: "p03", title: "工具分级", text: "工具分三类。A 类是手动工具，例如扳手、手锯、梯子。B 类是电动工具，例如电钻、电锯、打磨机。C 类是大件设备，例如高压清洗机、发电机。" },
  { id: "p04", title: "押金", text: "A 类免押金。B 类每件押金 200 元。C 类每件押金 500 元。归还且无损坏，当场退还。" },
  { id: "p05", title: "借期和件数", text: "A 类借期 7 天，B 类 3 天，C 类 2 天。每人同时最多借 4 件，其中 B 类和 C 类合计不超过 2 件。" },
  { id: "p06", title: "续借", text: "到期前一天可以续借一次，续借期与原借期相同。已有他人预约的工具不能续借。C 类不能续借。" },
  { id: "p07", title: "逾期费", text: "逾期费按每件每天计算：A 类 2 元，B 类 10 元，C 类 30 元。逾期超过 7 天的，暂停借用资格 3 个月。" },
  { id: "p08", title: "闭馆和顺延", text: "借用站每周一和法定节假日闭馆。到期日遇到闭馆日，顺延到下一个开放日，不算逾期。" },
  { id: "p09", title: "开放时间", text: "周二至周五 14:00 到 20:00，周六和周日 9:00 到 17:00。归还须在开放时间内办理，本站没有自助还货箱。" },
  { id: "p10", title: "安全课", text: "首次借用 B 类工具前，须参加 30 分钟的安全课。安全课每周六上午 10 点开课，结业记录长期有效。" },
  { id: "p11", title: "损坏和丢失", text: "正常磨损不赔。损坏按维修费赔偿，丢失按购置价赔偿，先从押金里扣，不足部分补交。" },
  { id: "p12", title: "耗材", text: "钻头、锯片、砂纸等耗材请自备，也可以在前台按成本价购买。用过的耗材不回收。" },
  { id: "p13", title: "预约", text: "可以在前台或电话预约工具，预约保留 24 小时，超时自动取消。" },
  { id: "p14", title: "使用范围", text: "借出的工具只能在本市使用，不得转借他人。因转借造成的损失由会员本人承担。" },
]

/** The overdue rule as it stood before: left in the index in one of the failure cases. */
export const OLD_LATE_FEE: Section = { id: "p07-old", title: "逾期费（2025 年版）", text: "逾期费按每件每天计算：A 类 1 元，B 类 5 元，C 类 15 元。" }

export interface Item {
  id: string
  text: string
  /** The paragraphs a right answer rests on. */
  need: string[]
  /** Phrases of the handbook the answer rests on: what has to reach the model for it to answer all of the question. */
  facts: string[]
  /** The standard answer, for people. */
  answer: string
  /** Every one of these must be found in a right answer. */
  all: RegExp[]
  /** None of these may be. */
  none?: RegExp[]
}

const NO = "(不能|不行|不可以|不可|无法)"
/** Match the fee next to its own waiver, or an explicit joint waiver. */
const free = "(?:免(?:交|缴纳|缴|收)?|(?:不用|不需(?:要)?|无需|无须)(?:交|缴纳|缴)?)"
const both = "(?:年费(?:和|与|、)押金|押金(?:和|与|、)年费)"
const waived = (word: string) => new RegExp(
  `(?<![不未])${free}(?:会员)?${word}|${word}(?:也|都|均|可)?${free}|${both}(?:都|均)?${free}`,
)
const mustPay = /(?:年费|押金)(?:也|都|均)?(?:要交|需交|需要交|必须交|不免|不能免)|(?<![不无需])(?:需要交|要交|需交|必须交)(?:会员)?(?:年费|押金)/

/** Reject suffixes of longer numbers, including partly normalised Chinese numerals. */
export const amount = (value: string) => new RegExp(String.raw`(?<![\d.零一二两三四五六七八九十百千万点])` + value)

export const ITEMS: Item[] = [
  { id: "drill", text: "借一把电钻要交多少押金，能借几天？", need: ["p03", "p04", "p05"], facts: ["例如电钻", "B 类每件押金 200 元", "B 类 3 天"], answer: "押金 200 元，借 3 天。", all: [amount("200元"), amount("3天")] },
  { id: "generator", text: "发电机能借几天？到期想续借行不行？", need: ["p03", "p05", "p06"], facts: ["高压清洗机、发电机", "C 类 2 天", "C 类不能续借"], answer: "借 2 天，不能续借。", all: [amount("2天"), new RegExp(`${NO}(再)?续|续借(是)?${NO}|不支持续借`)] },
  { id: "late", text: "我借的电钻晚还了 2 天，要交多少逾期费？", need: ["p03", "p07"], facts: ["例如电钻", "B 类 10 元"], answer: "20 元。", all: [amount("20元")] },
  { id: "monday", text: "我的工具周一到期，我周二去还，算逾期吗？", need: ["p08"], facts: ["每周一和法定节假日闭馆", "顺延到下一个开放日"], answer: "不算。", all: [/不算|不会算|不计(为)?逾期|不属于逾期/] },
  { id: "course", text: "我第一次借打磨机，借之前要先做什么？什么时候开？", need: ["p03", "p10"], facts: ["电钻、电锯、打磨机", "30 分钟的安全课", "每周六上午 10 点"], answer: "先上安全课，每周六上午 10 点。", all: [/安全课/, /周六[^。]{0,6}10(点|:00)/] },
  { id: "senior", text: "我 70 岁，办会员要交年费吗？借梯子要交押金吗？", need: ["p02", "p03", "p04"], facts: ["65 岁及以上居民和低保家庭免年费", "扳手、手锯、梯子", "A 类免押金"], answer: "年费免，梯子是 A 类，押金也免。", all: [waived("年费"), waived("押金")], none: [mustPay] },
  { id: "count", text: "我想同时借一个电钻、一个电锯和一台发电机，行吗？", need: ["p03", "p05"], facts: ["例如电钻", "高压清洗机、发电机", "合计不超过 2 件"], answer: "不行：B 类和 C 类合计最多 2 件。", all: [new RegExp(NO)], none: [/无法(确定|回答|判断)|没有(说明|提到|相关)/] },
  { id: "bit", text: "电钻的钻头要自己带吗？不带的话怎么办？", need: ["p12"], facts: ["请自备", "成本价购买"], answer: "自备，也可以在前台按成本价买。", all: [/自备|自己带|自带/, /成本价/] },
  { id: "saw", text: "手锯晚还 3 天，要交多少逾期费？", need: ["p03", "p07"], facts: ["扳手、手锯", "A 类 2 元"], answer: "6 元。", all: [amount("6元")] },
  { id: "washer", text: "借的高压清洗机弄丢了，要怎么赔？", need: ["p11"], facts: ["丢失按购置价赔偿", "先从押金里扣"], answer: "按购置价赔，先扣押金，不够补交。", all: [/购置价/, /押金/] },
  { id: "wednesday", text: "周三上午 10 点能去还工具吗？", need: ["p09"], facts: ["周二至周五 14:00"], answer: "不能，周二到周五 14:00 才开门。", all: [new RegExp("不能|不行|不可以|不开放|未开放|还没开")], none: [/无法回答|没有提到|没有说明/] },
  { id: "tent", text: "借用站能借帐篷吗？", need: [], facts: [], answer: "手册里没有写。", all: [/没有(提|写|说|列|相关|找到|关于|包含)|未(提|列|说明|包含|找到)|无法(确定|得知|判断)|资料(里|中)?(并)?没有|没提到|不清楚|查不到/] },
]

export const itemOf = (id: string) => ITEMS.find((q) => q.id === id) ?? ITEMS[0]

const NUMERALS: Record<string, string> = { 一: "1", 二: "2", 两: "2", 三: "3", 六: "6", 十: "10", 二十: "20", 二百: "200", 两百: "200" }

/** Spaces dropped and small Chinese numerals before 天/元/件/点 written as digits, so 「两天」 counts as 「2天」. */
export function normalise(answer: string): string {
  return answer
    .replace(/[\s*]/g, "")
    .replace(/(二十|二百|两百|一|二|两|三|六|十)(?=天|元|件|点)/g, (m) => NUMERALS[m])
}

export function grade(id: string, answer: string): { ok: boolean; note: string } {
  const item = itemOf(id)
  const a = normalise(answer)
  const missing = item.all.filter((r) => !r.test(a)).length
  const wrong = (item.none ?? []).some((r) => r.test(a))
  const ok = a.length > 0 && missing === 0 && !wrong
  return { ok, note: ok ? "匹配了标准答案的要点" : !wrong && missing < item.all.length ? "只匹配了部分要点" : "没通过要点检查" }
}
