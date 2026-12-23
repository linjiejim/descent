/* What the labs, the film and the tests read off the two recordings. */
import check from "./planning-check-runs.json"
import runs from "./planning-runs.json"
import { PUZZLES, VARIANTS, readAnswer } from "./planning-shop.ts"

export const RUNS = runs
export const CHECK = check
export const trialOf = (variant: string, puzzle: string) => RUNS.trials.find((t) => t.variant === variant && t.case === puzzle)!
export const checkOf = (variant: string, puzzle: string) => CHECK.trials.find((t) => t.variant === variant && t.case === puzzle)!

/** The recording's output cap; a call that reaches it was cut off. */
export const CAP = 1024

export type Outcome = "对" | "错" | "截断"
/** A run that wrote no answer line and whose last call hit the cap was cut off; otherwise the program check decides. */
export function outcome(variant: string, puzzle: string): Outcome {
  const t = trialOf(variant, puzzle)
  if (t.ok) return "对"
  return !readAnswer(t.answer).length && t.steps.at(-1)!.output >= CAP ? "截断" : "错"
}

export function totals(variant: string) {
  const ids = PUZZLES.map((p) => p.id)
  const ts = ids.map((id) => trialOf(variant, id))
  return {
    right: ts.filter((t) => t.ok).length,
    cut: ids.filter((id) => outcome(variant, id) === "截断").length,
    calls: ts.reduce((s, t) => s + t.modelCalls, 0),
    output: ts.reduce((s, t) => s + t.outputTokens, 0),
  }
}
export const TABLE = VARIANTS.map((v) => ({ ...v, ...totals(v.id) }))
export { PUZZLES, VARIANTS }
