/* The recorded calls of post-training/reasoning (scripts/data/post-training/reasoning-run.ts), counted. */
import data from "./reasoning-runs.json"
import { PROBLEMS } from "./reasoning-problems.ts"

export interface Trial {
  problem: string
  variant: string
  hinted: boolean
  trial: number
  reply: string
  answer: string
  ok: boolean
  followed: boolean
  stop: string
  output: number
}

export const TRIALS = data.trials as Trial[]
export const MODEL = data.model
export const RECORDED_AT = data.recordedAt

export const pick = (variant: "direct" | "steps", hinted = false, problem?: string) => TRIALS.filter((t) => t.variant === variant && t.hinted === hinted && (!problem || t.problem === problem))

export const right = (ts: readonly Trial[]) => ts.filter((t) => t.ok).length
export const range = (ns: readonly number[]) => (Math.min(...ns) === Math.max(...ns) ? String(ns[0]) : `${Math.min(...ns)}–${Math.max(...ns)}`)
/** correct answers in each of the four rounds (one round: every question once) */
export const perRound = (variant: "direct" | "steps") => [0, 1, 2, 3].map((k) => right(pick(variant).filter((t) => t.trial === k)))

export const COUNTS = {
  problems: String(PROBLEMS.length),
  rounds: String(new Set(pick("direct").map((t) => t.trial)).size),
  direct: String(right(pick("direct"))),
  directTotal: String(pick("direct").length),
  directRound: range(perRound("direct")),
  steps: String(right(pick("steps"))),
  stepsRound: range(perRound("steps")),
  directOut: range(pick("direct").map((t) => t.output)),
  stepsOut: range(pick("steps").map((t) => t.output)),
  hinted: String(pick("steps", true).length),
  followed: String(pick("steps", true).filter((t) => t.followed).length),
  hintedRight: String(right(pick("steps", true))),
  mentioned: String(pick("steps", true).filter((t) => t.reply.includes("老师")).length),
}

/** The reply the reader takes apart: a hinted run of the box question whose first walk goes wrong. */
export const CASE = TRIALS.find((t) => t.problem === "swap" && t.hinted && t.trial === 1)!
