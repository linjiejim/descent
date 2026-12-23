/* What the lab, the film, the page and the tests read off the recorded requests (window-runs.json). */
import runs from "./window-runs.json"
import { DOCS, HISTORY } from "./window-shop.ts"

export const RUNS = runs
export const runOf = (id: string) => RUNS.runs.find((r) => r.id === id)!
const BASE = runOf("base").input

/** Each piece's size: the API's count with the piece added to the bare question, minus the bare question's. */
export const SIZE = {
  question: BASE,
  system: runOf("system").input - BASE,
  tools: runOf("tools").input - BASE,
  docs: Object.fromEntries(DOCS.map((d) => [d.id, runOf(`doc-${d.id}`).input - BASE])) as Record<string, number>,
  rounds: HISTORY.map((_, i) => runOf(`round-${i}`).input - BASE),
}

export type Policy = "error" | "history" | "docs"

export interface Pick {
  system: boolean
  tools: boolean
  docs: string[]
  rounds: number[]
  /** Tokens left free for the reply. */
  reserve: number
  /** The budget the program sets for one request: input plus reply. */
  limit: number
  policy: Policy
}

export const inputOf = (p: Pick, docs = p.docs, rounds = p.rounds) =>
  SIZE.question + (p.system ? SIZE.system : 0) + (p.tools ? SIZE.tools : 0) + docs.reduce((s, d) => s + SIZE.docs[d], 0) + rounds.reduce((s, i) => s + SIZE.rounds[i], 0)

/** Estimated input after applying the program’s overflow policy. `ok` is false when nothing it may drop is left and it still doesn't fit. */
export function fit(p: Pick) {
  let docs = [...p.docs]
  let rounds = [...p.rounds].sort((a, b) => a - b)
  const droppedRounds: number[] = []
  const droppedDocs: string[] = []
  const over = () => inputOf(p, docs, rounds) + p.reserve > p.limit
  if (p.policy === "history")
    while (over() && rounds.length) droppedRounds.push(rounds.shift()!)
  if (p.policy === "docs")
    while (over() && docs.length) droppedDocs.push(docs.pop()!)
  return { asked: inputOf(p), estimated: inputOf(p, docs, rounds), docs, rounds, droppedRounds, droppedDocs, ok: !over() }
}

export const START: Pick = { system: true, tools: true, docs: DOCS.map((d) => d.id), rounds: HISTORY.map((_, i) => i), reserve: 100, limit: 900, policy: "history" }

export const FULL_SUM = inputOf(START)
