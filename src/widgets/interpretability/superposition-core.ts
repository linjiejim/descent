/*
 * interpretability/superposition: the toy model of Elhage et al. 2022 at its smallest. Five features, two
 * numbers in the middle:  h = W·x,  x' = ReLU(Wᵀ·h + b).  A feature is 0 with probability S (the sparsity),
 * otherwise uniform in [0, 1]; the loss is Σ I_i (x_i − x'_i)², with importance I_i = DECAY^i (our choice).
 * Column i of W is the direction feature i gets in the plane.
 */
import { rng } from "../../engine/rng.ts"

export const N = 5
export const DECAY = 0.9
export const IMPORTANCE = Array.from({ length: N }, (_, i) => DECAY ** i)
export const FEATURE_NAMES = ["甲", "乙", "丙", "丁", "戊"]

/** column i of W: feature i's arrow */
export type Arrows = [number, number][]

export function sample(S: number, count: number, seed: number): Float64Array {
  const r = rng(seed)
  return Float64Array.from({ length: count * N }, () => {
    const on = r.next() >= S
    const v = r.next()
    return on ? v : 0
  })
}

export const EVAL_SEED = 11
export const EVAL_COUNT = 4000

/** Weighted squared error of each feature, averaged over the samples. */
export function errors(W: Arrows, b: readonly number[], data: Float64Array): number[] {
  const count = data.length / N
  const err = new Array<number>(N).fill(0)
  for (let s = 0; s < count; s++) {
    let h0 = 0
    let h1 = 0
    for (let i = 0; i < N; i++) {
      h0 += W[i][0] * data[s * N + i]
      h1 += W[i][1] * data[s * N + i]
    }
    for (let i = 0; i < N; i++) {
      const out = Math.max(0, W[i][0] * h0 + W[i][1] * h1 + b[i])
      err[i] += IMPORTANCE[i] * (out - data[s * N + i]) ** 2
    }
  }
  return err.map((e) => e / count)
}

export const total = (e: readonly number[]) => e.reduce((a, c) => a + c, 0)

/** For arrows chosen by hand: the bias of each feature that makes its own error smallest (each is independent). */
export function bestBias(W: Arrows, data: Float64Array): number[] {
  const at = (v: number) => errors(W, new Array(N).fill(v), data)
  const grid = Array.from({ length: 61 }, (_, k) => -1 + k * 0.025)
  const all = grid.map(at)
  return Array.from({ length: N }, (_, i) => grid[all.reduce((best, e, k) => (e[i] < all[best][i] ? k : best), 0)])
}

export const arrowsFrom = (angles: readonly number[], kept: readonly boolean[]): Arrows => angles.map((a, i) => (kept[i] ? [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)] : [0, 0]))

export interface Trained {
  W: Arrows
  b: number[]
  /** error per feature on the evaluation samples */
  err: number[]
}

export const STEPS = 2500
export const BATCH = 256
export const RESTARTS = 4

/** Gradient descent (Adam) from a seeded random start; fresh samples every step. */
export function trainOnce(S: number, seed: number): Trained {
  const r = rng(seed)
  const p = Float64Array.from({ length: 3 * N }, (_, i) => (i < 2 * N ? r.normal(0, 0.4) : 0))
  const m = new Float64Array(p.length)
  const v = new Float64Array(p.length)
  const g = new Float64Array(p.length)
  const x = new Float64Array(N)
  const d = new Float64Array(N)
  for (let step = 1; step <= STEPS; step++) {
    g.fill(0)
    for (let s = 0; s < BATCH; s++) {
      let h0 = 0
      let h1 = 0
      for (let i = 0; i < N; i++) {
        const on = r.next() >= S
        x[i] = on ? r.next() : 0
        h0 += p[2 * i] * x[i]
        h1 += p[2 * i + 1] * x[i]
      }
      let e0 = 0
      let e1 = 0
      for (let i = 0; i < N; i++) {
        const z = p[2 * i] * h0 + p[2 * i + 1] * h1 + p[2 * N + i]
        d[i] = z > 0 ? (2 * IMPORTANCE[i] * (z - x[i])) / BATCH : 0
        g[2 * N + i] += d[i]
        g[2 * i] += d[i] * h0
        g[2 * i + 1] += d[i] * h1
        e0 += d[i] * p[2 * i]
        e1 += d[i] * p[2 * i + 1]
      }
      for (let j = 0; j < N; j++) {
        g[2 * j] += e0 * x[j]
        g[2 * j + 1] += e1 * x[j]
      }
    }
    const lr = 0.02 * (1 - step / STEPS) + 0.001
    for (let i = 0; i < p.length; i++) {
      m[i] = 0.9 * m[i] + 0.1 * g[i]
      v[i] = 0.99 * v[i] + 0.01 * g[i] * g[i]
      p[i] -= (lr * (m[i] / (1 - 0.9 ** step))) / (Math.sqrt(v[i] / (1 - 0.99 ** step)) + 1e-8)
    }
  }
  const W: Arrows = Array.from({ length: N }, (_, i) => [p[2 * i], p[2 * i + 1]])
  const b = Array.from(p.slice(2 * N))
  return { W, b, err: errors(W, b, sample(S, EVAL_COUNT, EVAL_SEED)) }
}

/** The best of a few random starts: gradient descent here often stops in a worse arrangement. */
export function train(S: number, restarts = RESTARTS): Trained {
  const runs = Array.from({ length: restarts }, (_, k) => trainOnce(S, 100 + k))
  return runs.reduce((a, c) => (total(c.err) < total(a.err) ? c : a))
}

/** An arrow longer than this counts as "kept". */
export const KEPT = 0.5
export const kept = (W: Arrows) => W.map((c) => Math.hypot(c[0], c[1]) > KEPT)
export const keptCount = (W: Arrows) => kept(W).filter(Boolean).length
/** Angles between neighbouring kept arrows, in degrees, going round the circle. */
export function gaps(W: Arrows): number[] {
  const a = W.filter((_, i) => kept(W)[i]).map((c) => (Math.atan2(c[1], c[0]) * 180) / Math.PI).sort((x, y) => x - y)
  return a.map((v, i) => (i + 1 < a.length ? a[i + 1] - v : 360 + a[0] - v))
}
