/* What the lab, the film, the page and the tests read off the recorded runs. */
import main from "./multi-agent-runs.json"
import cap from "./multi-agent-cap-runs.json"
import { CASES, FACTS, VARIANTS, found } from "./multi-agent-shop.ts"

export const MODEL = main.model
export const RECORDED_AT = main.recordedAt
export const TOTAL_CALLS = main.totalCalls + cap.totalCalls

type Trial = (typeof main.trials)[number]

/** Wall time in ms: the orchestrator's calls one after another, the subagents side by side (the slowest one counts). */
export function wallMs(t: Trial): number {
  const by = new Map<string, number>()
  for (const s of t.steps) by.set(s.stage, (by.get(s.stage) ?? 0) + (s.ms ?? 0))
  let serial = 0
  let parallel = 0
  for (const [stage, ms] of by) {
    if (stage.startsWith("子代理")) parallel = Math.max(parallel, ms)
    else serial += ms
  }
  return serial + parallel
}

export function sum(t: Trial) {
  const marks = found(t.case, t.answer)
  return {
    trial: t,
    calls: t.modelCalls,
    input: t.inputTokens,
    output: t.outputTokens,
    ms: wallMs(t),
    marks,
    got: marks.filter(Boolean).length,
    of: FACTS[t.case].length,
    subagents: new Set(t.steps.map((s) => s.stage).filter((s) => s.startsWith("子代理"))).size,
  }
}

export const run = (variant: "single" | "team", caseId: string) => sum(main.trials.find((t) => t.variant === variant && t.case === caseId)!)
export const CAPPED = sum(cap.trials[0] as Trial)

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} 秒`
export const times = (a: number, b: number) => (a / b).toFixed(1)
export { CASES, FACTS, VARIANTS }
