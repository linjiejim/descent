/* What the lab, the page and the tests read off the recorded runs: each step's action, and where a run goes off. */
import runs from "./long-running-runs.json"
import { ITEMS, KEEP_TURNS, NOTICE, NOTICE_AFTER, VARIANTS, want } from "./long-running-shop.ts"

export const RUNS = runs
export type Way = (typeof VARIANTS)[number]["id"]

export interface Step {
  say: string
  set?: { id: string; price: number }
  saved?: string
  /** The notice was anywhere in what this call was sent (the history, or the progress file). */
  sawNotice: boolean
  input: number
}

export const stepsOf = (way: Way) => runs.trials.find((t) => t.variant === way)!.steps as Step[]

const nameOf = (id: string) => ITEMS.find((i) => i.id === id)!.name

export const action = (s: Step) => (s.set ? `把 ${s.set.id}「${nameOf(s.set.id)}」改成 ${s.set.price} 元` : s.saved ? "写进度文件" : "给出最后的报告")

/** The first step that does what a correct run would not: re-does a finished item, or sets a wrong price. -1: none. */
export function firstOff(way: Way): number {
  const done = new Set<string>()
  return stepsOf(way).findIndex((s) => {
    if (!s.set) return false
    const off = done.has(s.set.id) || s.set.price !== want(s.set.id)
    done.add(s.set.id)
    return off
  })
}

export const firstWrongPrice = (way: Way) => stepsOf(way).findIndex((s) => s.set && s.set.price !== want(s.set.id))

/** Prices after the first n steps. */
export function prices(way: Way, n = Infinity): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(ITEMS.map((i) => [i.id, i.price]))
  for (const s of stepsOf(way).slice(0, n)) if (s.set) out[s.set.id] = s.set.price
  return out
}

export const wrongItems = (way: Way, n = Infinity) => {
  const p = prices(way, n)
  return ITEMS.filter((i) => p[i.id] !== want(i.id))
}

export function totals(way: Way) {
  const steps = stepsOf(way)
  return { calls: steps.length, input: steps.reduce((a, s) => a + s.input, 0), changes: steps.filter((s) => s.set).length, wrong: wrongItems(way).length, report: steps.at(-1)!.say }
}

/** The earlier turns that call number k (0-based) of the trimmed run was sent, oldest first. */
export function windowOf(k: number) {
  const steps = stepsOf("trim")
  const from = Math.max(0, k - KEEP_TURNS)
  return steps.slice(from, k).map((s, i) => {
    const n = from + i
    const first = s.set?.id === NOTICE_AFTER && steps.findIndex((x) => x.set?.id === NOTICE_AFTER) === n
    return { n: n + 1, say: s.say, did: action(s), result: s.set ? `${s.set.id} 已改为 ${s.set.price} 元。${first ? NOTICE : ""}` : "" }
  })
}
