/* What the lab, the film, the page and the tests read off the recorded requests (prompt-caching-runs.json). */
import runs from "./prompt-caching-runs.json"
import { BLOCKS, ORDERS, orderId, type Block } from "./prompt-caching-shop.ts"

export const RUNS = runs
export const runOf = (id: string) => RUNS.runs.find((r) => r.id === id)!
export const sequenceOf = (o: Block[]) => [0, 1, 2, 3].map((i) => runOf(`${orderId(o)}-${i}`))

/** Off-peak price of deepseek-flash input, US dollars per million tokens (dated fact "deepseek-flash-price"). */
export const PRICE = { hit: 0.003, miss: 0.15 }
export const dollars = (hit: number, miss: number) => (hit * PRICE.hit + miss * PRICE.miss) / 1e6

/** Averages over the 2nd to 4th request of an order: the first has nothing to reuse. */
export function steadyOf(o: Block[]) {
  const rest = sequenceOf(o).slice(1)
  const mean = (f: (r: (typeof rest)[number]) => number) => rest.reduce((s, r) => s + f(r), 0) / rest.length
  const hit = mean((r) => r.cacheHit)
  const input = mean((r) => r.input)
  return { hit, miss: input - hit, input, share: hit / input }
}

export const costPerDay = (o: Block[], requests: number) => {
  const s = steadyOf(o)
  return dollars(s.hit, s.miss) * requests
}

export const BEST = ORDERS[0]
export { BLOCKS, ORDERS, orderId }
export type { Block }
