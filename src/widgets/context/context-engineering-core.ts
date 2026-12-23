/* What the lab, the page and the tests read off the recorded replies (context-engineering-runs.json). */
import runs from "./context-engineering-runs.json"
import { COMBOS, GOLD, PIECES, comboOf, onOf } from "./context-engineering-shop.ts"

export const RUNS = runs
export const runOf = (combo: string) => RUNS.runs.find((r) => r.id === combo)!

/** The first two lines of a reply are the two answers the system prompt asked for. */
export function judge(combo: string) {
  const [verdict = "", payer = ""] = runOf(combo).text.split("\n").map((l) => l.trim())
  const ok = verdict === GOLD.verdict && payer === GOLD.payer
  const unsure = verdict === "不确定"
  return { verdict, payer, ok, unsure }
}

export const tally = (combos: string[]) => ({
  n: combos.length,
  ok: combos.filter((c) => judge(c).ok).length,
  unsure: combos.filter((c) => judge(c).unsure).length,
  wrong: combos.filter((c) => !judge(c).ok && !judge(c).unsure).length,
})

/** Combinations that carry both things the answer needs: the current policy and the order record. */
export const ENOUGH = COMBOS.filter((c) => onOf(c).policy && onOf(c).order)

export { COMBOS, GOLD, PIECES, comboOf, onOf }
