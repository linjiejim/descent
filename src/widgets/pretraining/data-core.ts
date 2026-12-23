/*
 * pretraining/data: the eight recorded runs (public/data/pretraining/data/runs.json, made by
 * scripts/data/pretraining/data-run.py) and the averages the page, the film and the tests all read from them.
 */
import raw from "../../../public/data/pretraining/data/runs.json"

export interface Rules {
  dedup: boolean
  filter: boolean
  decon: boolean
}
export type Kind = "clean" | "dup" | "junk" | "exam"

export interface SeedRun {
  seed: number
  held: number
  exam: number
  examHit: number
  heldHit: number
  wrote: string
}
export interface Run extends Rules {
  lines: number
  chars: number
  counts: Record<Kind, number>
  seeds: SeedRun[]
}

export const DATA = raw as unknown as Omit<typeof raw, "runs"> & { runs: Run[] }

export const KIND_NAMES: Record<Kind, string> = { clean: "干净联句", dup: "重复的副本", junk: "网页杂碎", exam: "混进来的考题" }
export const RULE_NAMES: Record<keyof Rules, string> = { dedup: "去重", filter: "去杂碎", decon: "去考题" }

export const runOf = (r: Rules): Run => DATA.runs.find((x) => x.dedup === r.dedup && x.filter === r.filter && x.decon === r.decon)!

export interface Mean {
  mean: number
  lo: number
  hi: number
}
export function over(run: Run, key: "held" | "exam" | "examHit" | "heldHit"): Mean {
  const v = run.seeds.map((s) => s[key])
  return { mean: v.reduce((a, b) => a + b, 0) / v.length, lo: Math.min(...v), hi: Math.max(...v) }
}

export const pct = (x: number) => `${Math.round(x * 100)}%`
export const two = (x: number) => x.toFixed(2)

/** The challenge: the exam hit rate within this of the rate on couplets nobody saw, in every seed. */
export const GAP_GOAL = 0.05
export const honest = (run: Run) => run.seeds.every((s) => Math.abs(s.examHit - s.heldHit) <= GAP_GOAL)
