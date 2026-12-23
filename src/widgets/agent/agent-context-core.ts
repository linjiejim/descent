/* What the lab, the film and the tests read off the recording. The answers were graded by hand (see gradeOf). */
import runs from "./agent-context-runs.json"
import { ITEMS, KEEP, PICKS, QUESTIONS, recordOf } from "./agent-context-shop.ts"

export const RUNS = runs
export type QuestionId = (typeof QUESTIONS)[number]["id"]
export const trialOf = (variant: string, q: QuestionId) => RUNS.trials.find((t) => t.variant === variant && t.case === q)!

export type Grade = "答对" | "答错" | "没答出"
/** Hand grades for this recording, by question. A quoted clue alone is insufficient.
 * For peanut and sweet, require the allergy and closure respectively as well as the conclusion.
 * Day assumes same-day delivery. For day and total, count the final answer even after a disclaimer.
 */
const correct: Record<QuestionId, string[]> = {
  day: ["ACD", "ACE", "full"],
  peanut: ["ABC", "ABD", "ABE", "ACD", "ACE", "ADE", "full", "model"],
  sweet: ["ABC", "ABD", "ABE", "BCD", "BDE", "full", "model"],
  total: ["ADE", "BDE", "CDE", "full"],
}
export function gradeOf(variant: string, q: QuestionId): Grade {
  if ((variant === "ADE" && q === "day") || (variant === "BDE" && q === "peanut")) return "答错"
  return correct[q].includes(variant) ? "答对" : "没答出"
}

export const scoreOf = (variant: string) => QUESTIONS.filter((q) => gradeOf(variant, q.id) === "答对").length
export const BEST_PICK = Math.max(...PICKS.map(scoreOf))
/** The one summary the model wrote. */
export const MEMO = trialOf("model", "day").steps[0].text
export const pickId = (ids: string[]) => ITEMS.map((i) => i.id).filter((i) => ids.includes(i)).join("")
export { ITEMS, KEEP, PICKS, QUESTIONS, recordOf }
