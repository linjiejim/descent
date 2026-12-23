import { pct0, pts1 } from "./noise-format"
import { DISC, P_STRONG, P_WEAK, Z95, boxes, difference, expectedTop, questionsFor, ruleRight, varPaired, varUnpaired, type Exam } from "./noise"

/* Numbers the noise text quotes, all from noise.ts. <NoiseNum k="rule100" /> in the MDX. */

/** The quiz's batch: 500 questions, one model alone right on 30, the other alone right on 24. */
export const QUIZ = { n: 500, onlyA: 30, onlyB: 24 } as const
export const QUIZ_EXAM: Exam = { n: QUIZ.n, counts: [320, QUIZ.onlyA, QUIZ.onlyB, 126], strong: 320 + QUIZ.onlyA, weak: 320 + QUIZ.onlyB }
export const QUIZ_DIFF = difference(QUIZ_EXAM)
/** The leaderboard example: this many equally good models, this many questions each. */
export const TOP = { models: 10, n: 100, p: 0.7 } as const

export const NOISE_VALUES = {
  pStrong: pct0(P_STRONG),
  pWeak: pct0(P_WEAK),
  disc: pct0(DISC),
  onlyStrong: pct0(boxes().onlyStrong),
  onlyWeak: pct0(boxes().onlyWeak),
  rule100: pct0(ruleRight(100)),
  rule1000: pct0(ruleRight(1000)),
  rule2000: pct0(ruleRight(2000)),
  sdPaired: Math.sqrt(varPaired()).toFixed(3),
  sdUnpaired: Math.sqrt(varUnpaired).toFixed(3),
  varPaired: varPaired().toFixed(4),
  varUnpaired: varUnpaired.toFixed(4),
  needPaired: String(questionsFor(varPaired())),
  needUnpaired: String(questionsFor(varUnpaired)),
  quizDiff: pts1(QUIZ_DIFF.diff),
  quizHalf: pts1(Z95 * QUIZ_DIFF.sePaired),
  quizLo: `−${pts1(Z95 * QUIZ_DIFF.sePaired - QUIZ_DIFF.diff)}`,
  quizHi: `+${pts1(QUIZ_DIFF.diff + Z95 * QUIZ_DIFF.sePaired)}`,
  top10: pct0(expectedTop(TOP.models, TOP.n, TOP.p)),
}
export type NoiseKey = keyof typeof NOISE_VALUES
