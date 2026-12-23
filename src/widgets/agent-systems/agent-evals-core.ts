/* What the lab, the page, the film and the tests read off the 20 recorded runs. */
import runs from "./agent-evals-runs.json"
import { VARIANTS, amountDue, grade } from "./agent-evals-shop.ts"

export const RUNS = runs
export type Way = (typeof VARIANTS)[number]["id"]
export const CAPS: Record<Way, number> = { plain: 3, calc: 4 }

export const trials = (way: Way) => runs.trials.filter((t) => t.variant === way).map((t) => ({ ...t, ...grade(t.answer) }))

export function stats(way: Way) {
  const all = trials(way)
  const n = all.length
  const ok = all.filter((t) => t.ok).length
  const tokens = all.reduce((s, t) => s + t.inputTokens + t.outputTokens, 0)
  return { n, ok, rate: ok / n, anyOk: ok > 0, allOk: ok === n, tokens, perSuccess: ok ? Math.round(tokens / ok) : Infinity, calls: all.reduce((s, t) => s + t.modelCalls, 0) }
}

/** At the call limit the recorder keeps the original JSON request without a tool result. */
export function calculation(call: { input: unknown; output?: string }) {
  const input = typeof call.input === "string" ? JSON.parse(call.input) : call.input
  return `（${input.expression}）${call.output === undefined ? "，已到调用上限，未执行" : ` → ${call.output}`}`
}

/** A 95% Wilson interval for k successes in n: how much a small sample can tell. */
export function wilson(k: number, n: number): [number, number] {
  const z = 1.96
  const p = k / n
  const mid = (p + (z * z) / (2 * n)) / (1 + (z * z) / n)
  const half = (z / (1 + (z * z) / n)) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  return [Math.max(0, mid - half), Math.min(1, mid + half)]
}

export { VARIANTS, amountDue }
