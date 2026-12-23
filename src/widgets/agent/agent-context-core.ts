/* What the lab, the film and the tests read off the recording. The answers were graded by hand (see gradeOf). */
import runs from "./agent-context-runs.json"
import { ITEMS, KEEP, PICKS, QUESTIONS, recordOf } from "./agent-context-shop.ts"

export const RUNS = runs
export type QuestionId = (typeof QUESTIONS)[number]["id"]
export const trialOf = (variant: string, q: QuestionId) => RUNS.trials.find((t) => t.variant === variant && t.case === q)!

export type Grade = "答对" | "答错" | "没答出"
/** The two answers that state a wrong conclusion, read one by one. */
const WRONG = new Set(["ADE/day", "BDE/peanut"])
/**
 * By hand, one rule: an answer only counts if it states the wanted conclusion. One that says the record does not say
 * is 没答出, even if the clue is quoted alongside.
 */
export function gradeOf(variant: string, q: QuestionId): Grade {
  if (WRONG.has(`${variant}/${q}`)) return "答错"
  const a = trialOf(variant, q).answer
  // one answer opens with 「记录里没有这项计算」 and then gives the right total
  if (variant === "CDE" && q === "total") return "答对"
  // one says 不用, for no reason the question turns on
  if (variant === "CDE" && q === "sweet") return "没答出"
  return a.startsWith("记录里没有") ? "没答出" : "答对"
}

export const scoreOf = (variant: string) => QUESTIONS.filter((q) => gradeOf(variant, q.id) === "答对").length
export const BEST_PICK = Math.max(...PICKS.map(scoreOf))
/** The one summary the model wrote. */
export const MEMO = trialOf("model", "day").steps[0].text
export const pickId = (ids: string[]) => ITEMS.map((i) => i.id).filter((i) => ids.includes(i)).join("")
export { ITEMS, KEEP, PICKS, QUESTIONS, recordOf }
