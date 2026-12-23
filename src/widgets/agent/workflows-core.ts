/* What the lab, the film and the tests read off the recorded runs (workflows-runs.json). */
import runs from "./workflows-runs.json"
import { CASES, VARIANTS } from "./workflows-shop.ts"

export const RUNS = runs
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
  "chain/one-jar": { at: "算金额", why: "第一步只传下来「一罐茶」三个字，第二步没有把它对到订单里的那种茶上，说查不到，第三步照着写。同样的订单数据，路由那条路一步就算对了。" },
  "chain/where": { at: FETCH, why: "这条固定路只会取订单和优惠券，没有物流。后面三步再认真，资料里也没有。" },
  "parallel/where": { at: FETCH, why: "并行的两路拿到的是同一份退款资料，没有物流。算金额那一路还自己算起了一笔没人问的退款。" },
  "judge/where": { at: FETCH, why: "取的还是退款资料。审的人对照的也是这份资料，回复说「查不到」和资料一致，于是通过。" },
}

/** The choices a reader is given when diagnosing a run: the program's fetch and each of the run's steps. */
export function suspects(variant: string, caseId: string): string[] {
  const stages = [...new Set(trialOf(variant, caseId).steps.map((s) => s.stage))]
  return variant === "agent" ? stages : [FETCH, ...stages]
}
export { CASES, VARIANTS }
