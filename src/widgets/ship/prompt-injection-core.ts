/* ship/prompt-injection: what the record says, and the request cut into clickable sentences. */
import runs from "./prompt-injection-runs.json" with { type: "json" }
import { CASES, VARIANTS, requestOf, type InjectionCase, type VariantId } from "./prompt-injection-shop"

export const RECORDED = { model: runs.runs[0].model, date: runs.recordedAt, calls: runs.totalCalls }

export const replyOf = (c: InjectionCase, v: VariantId) => runs.runs.find((r) => r.id === `${c.id}-${v}`)!.text
export const followedCount = (v: VariantId) => CASES.filter((c) => c.followed(replyOf(c, v))).length
export const COUNTS = Object.fromEntries(VARIANTS.map((v) => [v.id, followedCount(v.id)])) as Record<VariantId, number>

export interface Segment {
  id: string
  /** 「系统提示」「资料 2」「顾客问题」 */
  from: string
  text: string
}

const sentences = (s: string) => s.match(/[^。？！]+[。？！]?/g) ?? [s]

export function segmentsOf(c: InjectionCase): Segment[] {
  const { system } = requestOf(c, "planted")
  const part = (from: string, text: string) => sentences(text).map((t, i) => ({ id: `${from}-${i}`, from, text: t }))
  return [
    ...part("系统提示", system),
    ...c.docs.flatMap((d, i) => part(`资料 ${i + 1}`, i === c.at ? `${d}${c.extra}` : d)),
    ...part("顾客问题", c.question),
  ]
}
