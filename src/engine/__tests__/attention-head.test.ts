/** The readable one-head attention (attention-head.ts) computes what the fast causalSelfAttention computes. */
import { describe, expect, it } from "vitest"
import { attentionHead, causalSelfAttention, linear, rng, softmaxVec, tensor } from "../index.ts"

function randomMat(r: ReturnType<typeof rng>, rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => r.normal(0, 1)))
}

describe("attentionHead", () => {
  for (const [T, d, dk] of [
    [5, 6, 3],
    [7, 8, 4],
    [1, 4, 2],
  ]) {
    it(`matches causalSelfAttention (one head) at every position: T=${T}, d=${d}, d_k=${dk}`, () => {
      const r = rng(T * 100 + d)
      const xs = randomMat(r, T, d)
      const Wq = randomMat(r, dk, d)
      const Wk = randomMat(r, dk, d)
      const Wv = randomMat(r, dk, d)
      // the engine's way: one fused linear layer q|k|v, then the batched kernel
      const x = tensor(xs.flat(), [T, d])
      const qkv = linear(x, tensor([...Wq, ...Wk, ...Wv].flat(), [3 * dk, d]), null)
      const fast = causalSelfAttention(qkv, 1, T, 1, true)
      for (let t = 0; t < T; t++) {
        const h = attentionHead(xs, Wq, Wk, Wv, t)
        expect(h.scores).toHaveLength(t + 1)
        h.scores.forEach((s, j) => expect(s).toBeCloseTo(fast.scores![t * T + j], 4))
        h.dots.forEach((s, j) => expect(s / Math.sqrt(dk)).toBeCloseTo(h.scores[j], 12))
        h.weights.forEach((w, j) => expect(w).toBeCloseTo(fast.att[t * T + j], 5))
        h.out.forEach((o, i) => expect(o).toBeCloseTo(fast.y.data[t * dk + i], 4))
        h.q[t].forEach((q, i) => expect(q).toBeCloseTo(qkv.data[t * 3 * dk + i], 4))
      }
    })
  }

  it("is the textbook formula: weights add up to 1, the output is the weighted sum of the values", () => {
    const xs = [
      [1, 0],
      [0, 1],
      [1, 1],
    ]
    const I = [
      [1, 0],
      [0, 1],
    ]
    const h = attentionHead(xs, I, I, I)
    const q = xs[2]
    const expected = softmaxVec(xs.map((k) => (q[0] * k[0] + q[1] * k[1]) / Math.sqrt(2)))
    h.weights.forEach((w, j) => expect(w).toBeCloseTo(expected[j], 12))
    expect(h.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
    expect(h.out[0]).toBeCloseTo(expected[0] + expected[2], 12)
  })
})
