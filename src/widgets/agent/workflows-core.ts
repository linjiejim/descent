/* What the lab, the film and the tests read off the recorded runs (workflows-runs.json). */
import runs from "./workflows-runs.json"
import { CASES, VARIANTS, gradeReply } from "./workflows-shop.ts"

// Regrade the recorded replies with the same rules as the recorder.
export const RUNS = {
  ...runs,
  trials: runs.trials.map((t) => ({ ...t, ...gradeReply(t.case, t.answer) })),
}
export const trialOf = (variant: string, caseId: string) => RUNS.trials.find((t) => t.variant === variant && t.case === caseId)!

export function totals(variant: string) {
  const ts = RUNS.trials.filter((t) => t.variant === variant)
  return {
    right: ts.filter((t) => t.ok).length,
    n: ts.length,
    calls: ts.reduce((s, t) => s + t.modelCalls, 0),
    input: ts.reduce((s, t) => s + t.inputTokens, 0),
  }
}
export const TABLE = VARIANTS.map((v) => ({ ...v, ...totals(v.id) }))

/** The step where each wrong run went wrong, read off its record; "取数据" is the program's own fetch. */
export const FETCH = "程序取数据"
export const DIAGNOSIS: Record<string, { at: string; why: string }> = {
  "chain/one-jar": { at: "算金额", why: "第一步提取了订单号和「一罐茶」。第二步拿到了完整订单，却没把「一罐茶」对应到唯一的茶叶商品上。第三步照着这个结论写了回复。" },
  "chain/where": { at: FETCH, why: "这条固定路只会取订单和优惠券，没有物流。后面三步再认真，资料里也没有。" },
  "parallel/where": { at: FETCH, why: "并行的两路拿到的是同一份退款资料，没有物流。算金额那一路还自己算起了一笔没人问的退款。" },
  "judge/where": { at: FETCH, why: "程序只取了退款资料。审稿的也没拿到物流记录，这次放行了「查不到」的回复。" },
}

/** The choices a reader is given when diagnosing a run: the program's fetch and each of the run's steps. */
export function suspects(variant: string, caseId: string): string[] {
  const stages = [...new Set(trialOf(variant, caseId).steps.map((s) => s.stage))]
  return variant === "agent" ? stages : [FETCH, ...stages]
}
export { CASES, VARIANTS }
