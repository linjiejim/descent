/** The toy model's numbers the lesson quotes. */
import { describe, expect, it } from "vitest"
import { SPARSITIES, START_ANGLES, TARGET, readback } from "./SuperpositionLab"
import { EVAL_COUNT, EVAL_SEED, arrowsFrom, bestBias, errors, gaps, keptCount, sample, total, train } from "./superposition-core"
import data from "./superposition-numbers.json"

const loss = (angles: number[], on: boolean[], S: number) => {
  const d = sample(S, EVAL_COUNT, EVAL_SEED)
  const W = arrowsFrom(angles, on)
  return total(errors(W, bestBias(W, d), d))
}

describe("interpretability/superposition", () => {
  const runs = SPARSITIES.map((S) => train(S))

  it("dense keeps two at right angles, sparse keeps five as a pentagon", () => {
    expect(runs.map((r) => keptCount(r.W))).toEqual([2, 4, 4, 4, 5, 5, 5])
    expect(gaps(runs[4].W).every((g) => g > 67 && g < 77)).toBe(true)
    expect(runs.map((r) => ({ W: r.W.map((c) => c.map((x) => Math.round(x * 1000) / 1000 + 0)), err: Math.round(total(r.err) * 1e4) / 1e4 }))).toEqual(data.trained)
  })

  it("the challenge: a hand pentagon passes, two arrows do not", () => {
    expect(loss([90, 162, 234, 306, 18], [true, true, true, true, true], TARGET.S)).toBeLessThan(TARGET.loss)
    expect(loss([0, 90, 0, 0, 0], [true, true, false, false, false], TARGET.S)).toBeGreaterThan(TARGET.loss)
    expect(loss(START_ANGLES, [true, true, true, false, false], TARGET.S)).toBeGreaterThan(TARGET.loss)
  })

  it("dropped directions read back the same bias for every input", () => {
    const W = arrowsFrom(START_ANGLES, [true, true, true, false, false])
    const b = bestBias(W, sample(TARGET.S, EVAL_COUNT, EVAL_SEED))
    for (const i of W.keys()) expect(readback(W, b, i).slice(3).map((x) => x.toFixed(2))).toEqual(["0.05", "0.05"])
  })

  it("stays finite at the ends of every control", () => {
    for (const on of [[false, false, false, false, false], [true, true, true, true, true]])
      for (const S of [0, 0.99]) {
        const d = sample(S, EVAL_COUNT, EVAL_SEED)
        const W = arrowsFrom([0, 0, 359, 359, 0], on)
        const b = bestBias(W, d)
        expect([...errors(W, b, d), ...readback(W, b, 4)].every(Number.isFinite)).toBe(true)
      }
  })
})
