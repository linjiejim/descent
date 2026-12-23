/* What the labs, the film and the tests read off the three recordings. */
import check from "./planning-check-runs.json"
import low from "./planning-runs-1024.json"
import runs from "./planning-runs.json"
import { PUZZLES, VARIANTS, readAnswer } from "./planning-shop.ts"

/** The output caps the same five-by-five was recorded at; nothing else differs. */
export const CAP = 4096
export const CAP_LOW = 1024
export const CAPS = [CAP, CAP_LOW] as const
export type Cap = (typeof CAPS)[number]

export const RUNS = runs
export const RECORDS: Record<Cap, typeof runs> = { [CAP]: runs, [CAP_LOW]: low }
export const CHECK = check
export const trialOf = (variant: string, puzzle: string, cap: Cap = CAP) => RECORDS[cap].trials.find((t) => t.variant === variant && t.case === puzzle)!
export const checkOf = (variant: string, puzzle: string) => CHECK.trials.find((t) => t.variant === variant && t.case === puzzle)!

export type Outcome = "对" | "错" | "截断"
/** A run that wrote no answer line and whose last call hit the cap was cut off; otherwise the program check decides. */
export function outcome(variant: string, puzzle: string, cap: Cap = CAP): Outcome {
  const t = trialOf(variant, puzzle, cap)
  if (t.ok) return "对"
  return !readAnswer(t.answer).length && t.steps.at(-1)!.output >= cap ? "截断" : "错"
}

/** These four ways open with the very same request, so their first calls are four tries at one thing. */
export const SAME_FIRST = ["direct", "self", "other", "program"] as const
export const firstOutputs = (puzzle: string, cap: Cap = CAP) => SAME_FIRST.map((v) => trialOf(v, puzzle, cap).steps[0].output)

export function totals(variant: string, cap: Cap = CAP) {
  const ids = PUZZLES.map((p) => p.id)
  const ts = ids.map((id) => trialOf(variant, id, cap))
  return {
    right: ts.filter((t) => t.ok).length,
    cut: ids.filter((id) => outcome(variant, id, cap) === "截断").length,
    calls: ts.reduce((s, t) => s + t.modelCalls, 0),
    output: ts.reduce((s, t) => s + t.outputTokens, 0),
  }
}
export const tableAt = (cap: Cap) => VARIANTS.map((v) => ({ ...v, ...totals(v.id, cap) }))
export { PUZZLES, VARIANTS }
