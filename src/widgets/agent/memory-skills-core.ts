/* What the labs, the film and the tests read off the two recordings. Answers were graded by hand. */
import notes from "./memory-notes-runs.json"
import skill from "./memory-skill-runs.json"
import { NOTE_MODES, QUESTIONS, SKILL_MODES, SKILL_QUESTIONS, SKILLS, VISITS, TODAY } from "./memory-skills-shop.ts"

export const NOTES = notes
export const SKILL = skill
export type Grade = "答对" | "答错" | "没答出"

/** Question by question in QUESTIONS order. */
export const NOTE_GRADES: Record<string, Grade[]> = {
  none: ["没答出", "没答出", "没答出"],
  old: ["答错", "答错", "答错"],
  new: ["答对", "答错", "答对"],
}
export const SKILL_GRADES: Record<string, Grade[]> = {
  noskill: ["没答出", "没答出", "答对"],
  skill: ["答对", "答对", "答对"],
  stale: ["答错", "答错", "答对"],
}

export const noteTrial = (mode: string, q: string) => NOTES.trials.find((t) => t.variant === mode && t.case === q)!
export const skillTrial = (mode: string, q: string) => SKILL.trials.find((t) => t.variant === mode && t.case === q)!
export const right = (g: Grade[]) => g.filter((x) => x === "答对").length

const written = (stage: string) => NOTES.trials.flatMap((t) => t.steps).find((s) => s.stage === stage)!.text
/** The notebook after the first visit, and the one the model rewrote after the second. */
export const BOOK_OLD = written("第一次来访后记")
export const BOOK_NEW = written("第二次来访后改")
export const bookOf = (mode: string) => (mode === "old" ? BOOK_OLD : mode === "new" ? BOOK_NEW : "")
/** The skill file the model asked to read in a trial, if it did. */
export const readIn = (mode: string, q: string) => {
  const call = skillTrial(mode, q).steps.flatMap((s) => s.calls)[0]
  if (!call) return null
  const s = SKILLS[(call.input as { id: keyof typeof SKILLS }).id]
  return { name: s.name, text: mode === "stale" ? s.stale : s.text }
}
export { NOTE_MODES, QUESTIONS, SKILL_MODES, SKILL_QUESTIONS, SKILLS, VISITS, TODAY }
