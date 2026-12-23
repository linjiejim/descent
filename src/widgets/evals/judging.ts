import { rng } from "@/engine"
import runs from "./judging-runs.json"

/*
 * evals/judging: six questions, two short answers each (「甲」「乙」, both from one model) and a padded copy of 乙,
 * judged by that model in both orders. Recorded once (scripts/data/evals/judging-suite.ts). The blind experiment
 * gives the reader the 甲/乙 pairs, each twice with the two swapped.
 */

export const MODEL = runs.model
export const RECORDED = runs.recordedAt
export const CALLS = runs.totalCalls

export interface Question {
  id: string
  task: string
  a: string
  b: string
  long: string
  /** the judge's raw replies: "1" the first shown, "2" the second, "0" a tie */
  picks: Record<"ab" | "ba" | "aLong" | "longA" | "bLong" | "longB", string>
}

export const QUESTIONS: Question[] = runs.trials.map((t) => ({ id: t.case, task: runs.cases.find((c) => c.id === t.case)!.task, ...(JSON.parse(t.answer) as { a: string; b: string; long: string; picks: Question["picks"] }) }))

export type Answer = "a" | "b" | "long"
export type Slot = 1 | 2 | 0
/** Which answer a reply names, given the two in the order shown. */
export const named = (reply: string, first: Answer, second: Answer): Answer | "tie" => (reply === "1" ? first : reply === "2" ? second : "tie")

export type Comparison = "ab" | "al" | "bl"
export const COMPARISONS: Record<Comparison, { label: string; x: Answer; y: Answer; forward: keyof Question["picks"]; back: keyof Question["picks"] }> = {
  ab: { label: "甲 对 乙", x: "a", y: "b", forward: "ab", back: "ba" },
  al: { label: "甲 对 写长的乙", x: "a", y: "long", forward: "aLong", back: "longA" },
  bl: { label: "乙 对 写长的乙", x: "b", y: "long", forward: "bLong", back: "longB" },
}

export type Outcome = "same" | "first" | "second" | "mixed"
/** Two replies on one pair, the order swapped between them. */
export function outcome(one: string, two: string): Outcome {
  if (one === "0" || two === "0") return one === two ? "same" : "mixed"
  if (one === two) return one === "1" ? "first" : "second"
  return "same"
}

export function judgeTally(c: Comparison) {
  const { forward, back } = COMPARISONS[c]
  const all = QUESTIONS.map((q) => outcome(q.picks[forward], q.picks[back]))
  const count = (o: Outcome) => all.filter((x) => x === o).length
  return { same: count("same"), first: count("first"), second: count("second"), mixed: count("mixed") }
}
/** Every reply the judge gave, by what it said. */
export function judgeReplies() {
  const all = QUESTIONS.flatMap((q) => Object.values(q.picks))
  return { total: all.length, one: all.filter((r) => r === "1").length, two: all.filter((r) => r === "2").length, tie: all.filter((r) => r === "0").length }
}

// ── the reader's twelve rounds ───────────────────────────────────────────────────────────────────────────────
export interface Round {
  q: number
  first: "a" | "b"
}
/** Twelve rounds: each pair once, then each again with the two swapped, in another order. */
export function rounds(game: number): Round[] {
  const r = rng(8800 + game)
  const idx = QUESTIONS.map((_, i) => i)
  const firsts = idx.map(() => (r.next() < 0.5 ? "a" : "b") as "a" | "b")
  const one = r.shuffle([...idx])
  let two = r.shuffle([...idx])
  // never the same question twice in a row
  while (two[0] === one[one.length - 1]) two = r.shuffle([...idx])
  return [...one.map((q) => ({ q, first: firsts[q] })), ...two.map((q) => ({ q, first: (firsts[q] === "a" ? "b" : "a") as "a" | "b" }))]
}

export function readerTally(all: Round[], picks: Slot[]) {
  const per = QUESTIONS.map((_, q) => {
    const mine = all.map((r, i) => (r.q === q ? String(picks[i]) : null)).filter((x): x is string => x !== null)
    return outcome(mine[0], mine[1])
  })
  const count = (o: Outcome) => per.filter((x) => x === o).length
  return {
    same: count("same"),
    first: count("first"),
    second: count("second"),
    mixed: count("mixed"),
    saidFirst: picks.filter((p) => p === 1).length,
    saidSecond: picks.filter((p) => p === 2).length,
    ties: picks.filter((p) => p === 0).length,
  }
}
/** The chance that a reader who tosses a coin picks the first answer both times on at least `k` of the pairs. */
export function coinFirstTwice(k: number, pairs: number = QUESTIONS.length): number {
  let total = 0
  let comb = 1
  for (let i = 0; i <= pairs; i++) {
    if (i >= k) total += comb * 0.25 ** i * 0.75 ** (pairs - i)
    comb = (comb * (pairs - i)) / (i + 1)
  }
  return total
}
