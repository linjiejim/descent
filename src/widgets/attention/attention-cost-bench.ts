/*
 * Timing the engine's own attention (causalSelfAttention) at a few lengths. Runs inside the timing experiment's
 * worker (attention-cost.worker.ts) so the page stays usable; a plain function, so Node can run it too.
 */
import { causalSelfAttention } from "@/engine/ops"
import { rng } from "@/engine/rng"
import { noGrad, tensor } from "@/engine/tensor"

export const BENCH = { C: 64, heads: 4, sizes: [8, 16, 32, 64, 128, 256, 512, 1024, 2048], seed: 5 }

export interface Timing {
  T: number
  /** milliseconds for one call */
  ms: number
}

/** Median of `rounds` rounds; each calls attention until `minMs` has passed and divides. One warm-up call first. */
export function timeAttention(T: number, minMs = 40, rounds = 3, now: () => number = () => performance.now()): number {
  const r = rng(BENCH.seed)
  const x = tensor(Float32Array.from({ length: T * 3 * BENCH.C }, () => r.normal(0, 1)), [T, 3 * BENCH.C])
  const run = () => noGrad(() => causalSelfAttention(x, 1, T, BENCH.heads))
  run()
  const per: number[] = []
  for (let i = 0; i < rounds; i++) {
    let calls = 0
    const t0 = now()
    let spent = 0
    do {
      run()
      calls++
      spent = now() - t0
    } while (spent < minMs)
    per.push(spent / calls)
  }
  per.sort((a, b) => a - b)
  return per[Math.floor(per.length / 2)]
}
