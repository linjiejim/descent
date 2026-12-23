import runs from "./benchmarks-runs.json"

/*
 * evals/benchmarks: report cards from tiny addition models trained for this lesson
 * (scripts/data/evals/benchmarks-train.py). Every score the page and the film show is counted here from each model's
 * own answers.
 */

export type ModelId = "top" | "big" | "mid" | "small" | "leak-plain" | "leak-both"
export type Which = "exam-plain" | "exam-reworded" | "fresh-plain" | "fresh-reworded"

const MODELS = Object.fromEntries(runs.models.map((m) => [m.id, m])) as unknown as Record<ModelId, (typeof runs.models)[number]>
export const EXAM = runs.exam as [number, number][]
export const FRESH = runs.fresh as [number, number][]
export const N = EXAM.length
const [a, b] = EXAM[0]
export const EXAMPLE = { q: `${a}+${b}=`, reworded: `${a}加${b}得` }

export const model = (id: ModelId) => MODELS[id]
export const contaminated = (id: ModelId) => model(id).leak.length > 0

const problemsOf = (w: Which) => (w.startsWith("exam") ? EXAM : FRESH)
export const said = (id: ModelId, w: Which) => model(id).answers[w]
export const isRight = (id: ModelId, w: Which, i: number) => said(id, w)[i] === String(problemsOf(w)[i][0] + problemsOf(w)[i][1])
/** Right answers out of 100. */
export const score = (id: ModelId, w: Which) => problemsOf(w).filter((_, i) => isRight(id, w, i)).length

/** A carry in either column makes a problem harder to do by hand. */
export const carries = ([a, b]: [number, number]) => (a % 10) + (b % 10) >= 10 || Math.floor(a / 10) + Math.floor(b / 10) >= 10
/** The exam split by difficulty: [right, of] without a carry and with one. */
export function byCarry(id: ModelId, w: Which = "exam-plain") {
  const of = (hard: boolean) => {
    const idx = problemsOf(w).map((p, i) => [p, i] as const).filter(([p]) => carries(p) === hard)
    return { right: idx.filter(([, i]) => isRight(id, w, i)).length, of: idx.length }
  }
  return { easy: of(false), hard: of(true) }
}

export interface Case {
  cards: readonly ModelId[]
  /** cards whose training data is not public: the duplicate check cannot run on them */
  closed: readonly ModelId[]
}
export const CASES: readonly Case[] = [
  { cards: ["mid", "top", "small", "leak-plain"], closed: ["top", "leak-plain"] },
  { cards: ["leak-both", "big", "top", "mid"], closed: ["leak-both", "top"] },
]
export const CARD_NAMES = ["甲", "乙", "丙", "丁"] as const

export type Probe = "dup" | "reword" | "fresh" | "carry"
export const PROBE_LABEL: Record<Probe, string> = { dup: "查重", reword: "换说法重测", fresh: "换一批新题", carry: "按进位拆开" }
export const BUDGET = 3

/** What one piece of forensics on one card says. */
export function probe(c: Case, id: ModelId, p: Probe): string {
  if (p === "dup") return c.closed.includes(id) ? "训练数据没有公开，查不了" : `训练数据里有 ${model(id).examInTraining} / ${N} 道考题原文`
  if (p === "reword") return `换说法：${score(id, "exam-reworded")} 分（原来 ${score(id, "exam-plain")}）`
  if (p === "fresh") return `新题：${score(id, "fresh-plain")} 分（原来 ${score(id, "exam-plain")}）`
  const s = byCarry(id)
  return `考题里不进位 ${s.easy.right}/${s.easy.of}，进位 ${s.hard.right}/${s.hard.of}`
}

/** The drop from the exam's own score on a retest, in points. */
export const drop = (id: ModelId, w: "exam-reworded" | "fresh-plain") => score(id, "exam-plain") - score(id, w)
