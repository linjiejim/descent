/* What the lab, the film and the tests read off the recorded runs (tool-design-runs.json). */
import runs from "./tool-design-runs.json"
import { CASES, VARIANTS, kindOf } from "./tool-design-shop.ts"

export type Style = "vague" | "clear"
export type Size = "long" | "short"
export const RUNS = runs

export const trialOf = (style: Style, size: Size, caseId: string) => RUNS.trials.find((t) => t.variant === `${style}-${size}` && t.case === caseId)!

/** The tool the model asked for first in a trial. */
export const firstPick = (style: Style, size: Size, caseId: string) => trialOf(style, size, caseId).steps[0]?.calls[0]?.name ?? ""

export function totals(variant: string) {
  const ts = RUNS.trials.filter((t) => t.variant === variant)
  return {
    n: ts.length,
    firstRight: ts.filter((t) => kindOf(t.steps[0]?.calls[0]?.name ?? "") === t.case).length,
    answered: ts.filter((t) => t.ok).length,
    calls: ts.reduce((s, t) => s + t.modelCalls, 0),
    input: ts.reduce((s, t) => s + t.inputTokens, 0),
  }
}

export const TABLE = VARIANTS.map((v) => ({ ...v, ...totals(v.id) }))
export function firstInputs(caseId: string, size: Size) {
  const vague = trialOf("vague", size, caseId).steps[0].input
  const clear = trialOf("clear", size, caseId).steps[0].input
  return { vague, clear, extra: clear - vague }
}

export { CASES }
