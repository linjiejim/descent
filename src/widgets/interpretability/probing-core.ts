/*
 * interpretability/probing: linear probes on the poem model's residual stream. Everything is computed from the
 * shipped weights: collect the 64 numbers at every position of a set of poems, fit a linear read-out on the
 * training poems (ridge regression on one-hot targets, solved exactly), score it on held-out poems.
 */
import { rng } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"
import { idsOf, residuals, splitPoems, type Layer } from "./interp-activations.ts"

/** Characters this lesson calls 景物字. A list written by hand: it defines the property, nothing more. */
export const SCENERY = "山水风月云花雪雨江天日春秋烟松竹"

export const TRAIN_POEMS = 240
export const TEST_POEMS = 120
export const RIDGE = 1

export interface Point {
  poem: number
  /** index of the character in the poem text (0…23) */
  at: number
  ch: string
  prev: string
  /** the 64 numbers at each of the three layers */
  x: [Float32Array, Float32Array, Float32Array]
}

export function collect(play: PlayModel, poems: readonly number[]): Point[] {
  const out: Point[] = []
  for (const poem of poems) {
    const chars = Array.from(play.corpus.poems[poem][2])
    const res = residuals(play, idsOf(play, play.corpus.poems[poem][2]))
    chars.forEach((ch, at) => {
      const t = at + 1
      out.push({ poem, at, ch, prev: at > 0 ? chars[at - 1] : "\n", x: [res[0].slice(t * 64, (t + 1) * 64), res[1].slice(t * 64, (t + 1) * 64), res[2].slice(t * 64, (t + 1) * 64)] })
    })
  }
  return out
}

export type PropId = "inLine" | "line" | "scenery" | "prevScenery"

export interface Prop {
  id: PropId
  name: string
  classes: string[]
  /** class of a point, or null when the point is not part of this question */
  of: (p: Point) => number | null
  /** the colour a point gets in the guessing game (every point is drawn) */
  paint: (p: Point) => number
  /** draw equally many points of every class, so guessing scores 1 / classes */
  balance: boolean
}

const scenery = (c: string) => SCENERY.includes(c)
const mark = (c: string) => c === "，" || c === "。" || c === "\n"

export const PROPS: Record<PropId, Prop> = {
  inLine: { id: "inLine", name: "这个位置在句子里第几个", classes: ["第 1 字", "第 2 字", "第 3 字", "第 4 字", "第 5 字", "标点"], of: (p) => p.at % 6, paint: (p) => p.at % 6, balance: false },
  line: { id: "line", name: "这个位置在第几句", classes: ["第 1 句", "第 2 句", "第 3 句", "第 4 句"], of: (p) => Math.floor(p.at / 6), paint: (p) => Math.floor(p.at / 6), balance: false },
  scenery: { id: "scenery", name: "这个字是不是景物字", classes: ["不是", "是"], paint: (p) => (scenery(p.ch) ? 1 : 0), of: (p) => (mark(p.ch) ? null : scenery(p.ch) ? 1 : 0), balance: true },
  prevScenery: { id: "prevScenery", name: "前一个字是不是景物字", classes: ["不是", "是"], paint: (p) => (scenery(p.prev) ? 1 : 0), of: (p) => (mark(p.ch) || mark(p.prev) ? null : scenery(p.prev) ? 1 : 0), balance: true },
}

export interface Set_ {
  x: Float32Array[]
  y: number[]
  points: Point[]
}

/** The points and labels of one question at one layer, balanced if the question asks for it. */
export function dataset(points: readonly Point[], prop: Prop, layer: Layer, seed = 3): Set_ {
  let rows = points.map((p) => ({ p, y: prop.of(p) })).filter((r): r is { p: Point; y: number } => r.y !== null)
  if (prop.balance) {
    const r = rng(seed)
    const by = prop.classes.map((_, c) => r.shuffle(rows.filter((v) => v.y === c)))
    const n = Math.min(...by.map((v) => v.length))
    rows = by.flatMap((v) => v.slice(0, n))
  }
  return { x: rows.map((r) => r.p.x[layer]), y: rows.map((r) => r.y), points: rows.map((r) => r.p) }
}

/** Solve A·W = B for symmetric positive definite A (Cholesky), B with k columns. */
export function solveSpd(A: Float64Array, B: Float64Array, n: number, k: number): Float64Array {
  const L = new Float64Array(n * n)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i * n + j]
      for (let q = 0; q < j; q++) s -= L[i * n + q] * L[j * n + q]
      L[i * n + j] = i === j ? Math.sqrt(s) : s / L[j * n + j]
    }
  }
  const W = new Float64Array(n * k)
  for (let c = 0; c < k; c++) {
    const z = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      let s = B[i * k + c]
      for (let q = 0; q < i; q++) s -= L[i * n + q] * z[q]
      z[i] = s / L[i * n + i]
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = z[i]
      for (let q = i + 1; q < n; q++) s -= L[q * n + i] * W[q * k + c]
      W[i * k + c] = s / L[i * n + i]
    }
  }
  return W
}

export interface Probe {
  /** (64 inputs + 1) × classes */
  W: Float64Array
  k: number
}

export function fitProbe(x: readonly Float32Array[], y: readonly number[], k: number, ridge = RIDGE): Probe {
  const n = x[0].length + 1
  const A = new Float64Array(n * n)
  const B = new Float64Array(n * k)
  const v = new Float64Array(n)
  x.forEach((row, r) => {
    v.set(row)
    v[n - 1] = 1
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) A[i * n + j] += v[i] * v[j]
      B[i * k + y[r]] += v[i]
    }
  })
  for (let i = 0; i < n - 1; i++) A[i * n + i] += ridge
  A[n * n - 1] += 1e-9
  return { W: solveSpd(A, B, n, k), k }
}

export function predict(probe: Probe, row: Float32Array): number {
  const n = row.length + 1
  let best = 0
  let top = -Infinity
  for (let c = 0; c < probe.k; c++) {
    let s = probe.W[(n - 1) * probe.k + c]
    for (let i = 0; i < row.length; i++) s += row[i] * probe.W[i * probe.k + c]
    if (s > top) {
      top = s
      best = c
    }
  }
  return best
}

export function accuracy(probe: Probe, x: readonly Float32Array[], y: readonly number[]): number {
  return x.reduce((s, row, i) => s + (predict(probe, row) === y[i] ? 1 : 0), 0) / y.length
}

export interface ProbeResult {
  /** accuracy on held-out poems */
  real: number
  /** same probe fitted on shuffled labels */
  shuffled: number
  /** fitted on a random label given to each character (same character, same label) */
  byChar: number
  trainN: number
  testN: number
}

export interface Bank {
  train: Point[]
  test: Point[]
}

export function makeBank(play: PlayModel): Bank {
  const { train, held } = splitPoems(play)
  return { train: collect(play, train.slice(0, TRAIN_POEMS)), test: collect(play, held.slice(0, TEST_POEMS)) }
}

/** A random class for every character type, fixed by the seed. */
export function charLabels(k: number, seed = 5): (ch: string) => number {
  const r = rng(seed)
  const seen = new Map<string, number>()
  return (ch) => {
    let c = seen.get(ch)
    if (c === undefined) seen.set(ch, (c = r.int(k)))
    return c
  }
}

export function runProbe(bank: Bank, id: PropId, layer: Layer): ProbeResult {
  const prop = PROPS[id]
  const k = prop.classes.length
  const tr = dataset(bank.train, prop, layer)
  const te = dataset(bank.test, prop, layer)
  const real = accuracy(fitProbe(tr.x, tr.y, k), te.x, te.y)
  const shuffled = accuracy(fitProbe(tr.x, rng(7).shuffle([...tr.y]), k), te.x, te.y)
  const label = charLabels(k)
  const byChar = accuracy(fitProbe(tr.x, tr.points.map((p) => label(p.ch)), k), te.x, te.points.map((p) => label(p.ch)))
  return { real, shuffled, byChar, trainN: tr.y.length, testN: te.y.length }
}

/** The first two principal directions of a set of rows (power iteration), and each row's two coordinates. */
export function pca2(x: readonly Float32Array[]): [number, number][] {
  const n = x[0].length
  const mean = new Float64Array(n)
  for (const r of x) for (let i = 0; i < n; i++) mean[i] += r[i] / x.length
  const centered = x.map((r) => Float64Array.from(r, (v, i) => v - mean[i]))
  const C = new Float64Array(n * n)
  for (const r of centered) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) C[i * n + j] += r[i] * r[j]
  const dirs: Float64Array[] = []
  for (let d = 0; d < 2; d++) {
    let v = Float64Array.from({ length: n }, (_, i) => Math.cos(i + d * 2 + 1))
    for (let it = 0; it < 200; it++) {
      const w = new Float64Array(n)
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) w[i] += C[i * n + j] * v[j]
      for (const u of dirs) {
        const p = w.reduce((s, q, i) => s + q * u[i], 0)
        for (let i = 0; i < n; i++) w[i] -= p * u[i]
      }
      const len = Math.hypot(...w)
      v = w.map((q) => q / len)
    }
    dirs.push(v)
  }
  return centered.map((r) => dirs.map((u) => u.reduce((s, q, i) => s + q * r[i], 0)) as [number, number])
}

/** The four questions of the guessing game, in order, and the order the answer buttons are shown in. */
export const ROUNDS: PropId[] = ["line", "scenery", "inLine", "prevScenery"]
export const OPTIONS: PropId[] = ["inLine", "line", "scenery", "prevScenery"]
/** Poems of the test set drawn in the picture, and the layer it shows. */
export const DRAWN_POEMS = 10
export const DRAWN_LAYER: Layer = 1

export function drawn(bank: Bank): { point: Point; xy: [number, number] }[] {
  const points = bank.test.slice(0, DRAWN_POEMS * 24)
  const xy = pca2(points.map((p) => p.x[DRAWN_LAYER]))
  return points.map((point, i) => ({ point, xy: xy[i] }))
}
