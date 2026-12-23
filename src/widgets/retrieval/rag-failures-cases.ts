/*
 * retrieval/rag-failures: the questions recorded for this lesson, each with its standard answer. Two kinds:
 * "hard" questions are answered with the whole handbook in front of the model, so a wrong answer cannot be blamed
 * on retrieval; "stale" ones are answered from an index where the overdue fee is out of date (built that way on
 * purpose) or holds both versions.
 */
import { bm25, charTokens, topHits } from "../../engine/bm25.ts"
import { HANDBOOK, OLD_LATE_FEE, amount, normalise, type Section } from "./rag-handbook.ts"

export interface HardCase {
  id: string
  text: string
  answer: string
  /** All must be found in a right answer, none of `none`. */
  all: RegExp[]
  none?: RegExp[]
}

export const HARD: HardCase[] = [
  { id: "h-fri", text: "我上周五借了一把电钻，这周三才还，要交多少逾期费？（中间没有节假日）", answer: "周五借 3 天，周一到期；周一闭馆顺延到周二，周三还晚 1 天，10 元。", all: [amount("10元")], none: [amount("(20|30)元")] },
  { id: "h-gen", text: "我周六借了发电机，周二去还，要交逾期费吗？（中间没有节假日）", answer: "周六借 2 天，周一到期；周一闭馆顺延到周二，不用交。", all: [/不用|无需|不需|不算|不会|没有逾期|未逾期|不产生/], none: [/^要交/] },
  { id: "h-three", text: "我要借 2 把电钻和 1 台打磨机，一共交多少押金？", answer: "借不了：B 类和 C 类合计最多 2 件。", all: [/超过|不能|无法|不可以|最多|不行/] },
  { id: "h-kid", text: "我 17 岁，家里是低保户，能自己来办会员卡吗？要交年费吗？", answer: "不能自己办，须监护人办卡并在场；低保家庭免年费。", all: [/监护人/, /免|不用|无需|不需/] },
  { id: "h-sum", text: "我 66 岁，借一台高压清洗机和一把扳手，年费加押金现在一共要交多少钱？", answer: "年费免，清洗机押金 500，扳手免押金，共 500 元。", all: [amount("500元")], none: [amount("560元")] },
  { id: "h-nine", text: "电锯晚还了 9 天，要交多少钱，还有别的后果吗？", answer: "90 元，并暂停借用资格 3 个月。", all: [amount("90元"), amount("3个月")] },
  { id: "h-tue", text: "我周二借了高压清洗机，最晚哪天归还才不算逾期？（中间没有节假日）", answer: "周四。", all: [/周四|星期四/], none: [/周五|周三之前/] },
  { id: "h-mix", text: "我借了一把电钻和一台发电机，两样都晚还 1 天，逾期费一共多少？", answer: "10 + 30 = 40 元。", all: [amount("40元")] },
  { id: "h-renew", text: "我周三借了电锯，周五想续借一次，续到哪天？（没有人预约，中间没有节假日）", answer: "原到期日周六，续借 3 天到周二。", all: [/周二|星期二/] },
  { id: "h-book", text: "我周日预约了一把电钻，周二下午去取，预约还在吗？", answer: "不在了，只保留 24 小时。", all: [/不在|取消|失效|超时|超过/] },
  { id: "h-bits", text: "我借电钻时在前台买了两个钻头，用过一个，还工具时能退钱吗？", answer: "手册只说用过的耗材不回收；没用过的能不能退，手册没写。", all: [/(?<![没未有])用过[^，。；,;]*(?:不回收|不能退|不退|无法退)/, /(?:没用过|没有用过|未用过|没用的|未使用|另一个)[^。；;]*(?:没(?:有)?|未)(?:写|说|提|说明|规定)/] },
  { id: "h-gift", text: "我把借来的梯子让邻居用，他弄坏了，谁赔？", answer: "工具不得转借，损失由会员本人承担。", all: [/会员|本人|你|您/, /转借/] },
]

export const STALE_IDS = ["late", "saw"]

export const hardOf = (id: string) => HARD.find((c) => c.id === id)!

export function gradeHard(id: string, answer: string): { ok: boolean; note: string } {
  const c = hardOf(id)
  const a = normalise(answer)
  const ok = a.length > 0 && c.all.every((r) => r.test(a)) && !(c.none ?? []).some((r) => r.test(a))
  return { ok, note: ok ? "匹配了标准答案的要点" : "没通过要点检查" }
}

export type Index = "full" | "stale" | "both" | "current"

/** The passages the model is given: the whole handbook, or a search over an index with the old fee in it. */
export function passages(index: Index, question: string): string[] {
  const text = (s: Section) => `【${s.title}】${s.text}`
  if (index === "full") return HANDBOOK.map(text)
  // "current": the same search as "stale", over the handbook as it is now
  const sections = index === "current" ? HANDBOOK : index === "stale" ? HANDBOOK.map((s) => (s.id === "p07" ? OLD_LATE_FEE : s)) : [...HANDBOOK, OLD_LATE_FEE]
  return topHits(
    bm25(
      sections.map((s) => charTokens(`${s.title}${s.text}`)),
      charTokens(question),
    ),
    3,
  ).map((i) => text(sections[i]))
}

/** One changed step per failure, recorded afterwards: a line added to the instruction, or the index brought up to date. */
export const FIX_LINES: Record<string, string> = {
  "h-three": "回答前先核对件数、时间、资格这些限制条件。",
  "h-gen": "先写依据，最后一句才给结论。",
}
