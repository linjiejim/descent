import { rng } from "@/engine"

/*
 * The arithmetic of representations/embeddings, in one place: the two experiments, the numbers the lesson text
 * quotes and the film all call these functions on the same stored vectors (public/data/representations/char-vectors.json,
 * written by scripts/data/representations/train_char_vectors.py), so a number reads the same everywhere and a test can
 * hold them to one another. The script computed its report with numpy on the same stored numbers; the tests check this
 * file reproduces it.
 *
 * Every vector is stored scaled to length 1 (the page only ever compares directions), 8 bits each with its own scale:
 * value = q × scale. Decoded, each row is scaled to length 1 again (8 bits leaves its length within 0.3% of 1), so a
 * dot product is the cosine similarity; the script does the same.
 */

export interface CharVecDoc {
  format: string
  seed: number
  dim: number
  window: number
  minCount: number
  epochs: number
  batch: number
  lr: number
  stats: { poems: number; lines: number; chars: number; distinct: number; vocab: number; pairs: number; steps: number; stepsPerEpoch: number; firstLoss: number; epochLosses: number[] }
  chars: string
  counts: number[]
  init: { rng: string; seed: number; lo: number; hi: number }
  q: string
  scale: string
  quantisation: { maxCosError: number }
  analogies: Record<string, string[]>
  report: AnalogyReport
  randomOffsets: { mean: number; sd: number; n: number }
  otherSeeds: (AnalogyReport & { seed: number; eastNearest: string })[]
}

export interface AnalogyReport {
  questions: number
  right: number
  rightKeepingInputs: number
  topKeepingInputs: Record<string, number>
  nearestOfThird: number
  /** Questions both the arithmetic and the plain nearest neighbour of 丙 get right. */
  bothRight: number
  /** The median place of the right answer among all characters (the three in the question left out). */
  medianRank: number
  byGroup: Record<string, { n: number; right: number }>
  offsetCosMean: number
}

/** A table of unit vectors: row i is character i's. */
export interface Table {
  dim: number
  chars: string
  index: Map<string, number>
  /** V × dim, row-major, every row of length 1. */
  u: Float64Array
}

function bytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function makeIndex(chars: string) {
  return new Map<string, number>(Array.from(chars).map((c, i) => [c, i]))
}

/** The trained vectors, as the page has them. */
export function trainedTable(doc: CharVecDoc): Table {
  const q = new Int8Array(bytes(doc.q).buffer)
  const sb = bytes(doc.scale)
  const scale = new Float32Array(sb.buffer.slice(sb.byteOffset, sb.byteOffset + sb.byteLength))
  const V = Array.from(doc.chars).length
  const u = new Float64Array(V * doc.dim)
  for (let i = 0; i < V; i++) {
    let s = 0
    for (let k = 0; k < doc.dim; k++) {
      const x = q[i * doc.dim + k] * scale[i]
      u[i * doc.dim + k] = x
      s += x * x
    }
    const n = Math.sqrt(s) || 1
    for (let k = 0; k < doc.dim; k++) u[i * doc.dim + k] /= n
  }
  return { dim: doc.dim, chars: doc.chars, index: makeIndex(doc.chars), u }
}

/** The vectors before any training: the same draws the script started from, cut to length 1. */
export function untrainedTable(doc: CharVecDoc): Table {
  const r = rng(doc.init.seed)
  const V = Array.from(doc.chars).length
  const u = new Float64Array(V * doc.dim)
  for (let i = 0; i < V; i++) {
    let s = 0
    for (let k = 0; k < doc.dim; k++) {
      const x = r.uniform(doc.init.lo, doc.init.hi)
      u[i * doc.dim + k] = x
      s += x * x
    }
    const n = Math.sqrt(s) || 1
    for (let k = 0; k < doc.dim; k++) u[i * doc.dim + k] /= n
  }
  return { dim: doc.dim, chars: doc.chars, index: makeIndex(doc.chars), u }
}

export const size = (t: Table) => t.u.length / t.dim

export function row(t: Table, i: number): number[] {
  return Array.from(t.u.subarray(i * t.dim, (i + 1) * t.dim))
}

/** Cosine similarity of two characters (every row has length 1, so it is the dot product). */
export function cosOf(t: Table, i: number, j: number): number {
  let s = 0
  for (let k = 0; k < t.dim; k++) s += t.u[i * t.dim + k] * t.u[j * t.dim + k]
  return s
}

export interface Hit {
  i: number
  ch: string
  cos: number
}

/** Cosine of every character with a vector x (not necessarily length 1). */
function scoresOf(t: Table, x: ArrayLike<number>): Float64Array {
  const V = size(t)
  const out = new Float64Array(V)
  let n = 0
  for (let k = 0; k < t.dim; k++) n += x[k] * x[k]
  n = Math.sqrt(n) || 1
  for (let i = 0; i < V; i++) {
    let s = 0
    for (let k = 0; k < t.dim; k++) s += t.u[i * t.dim + k] * x[k]
    out[i] = s / n
  }
  return out
}

function top(t: Table, s: Float64Array, k: number, skip: number[]): Hit[] {
  const order = Array.from(s.keys())
    .filter((i) => !skip.includes(i))
    .sort((a, b) => s[b] - s[a] || a - b)
    .slice(0, k)
  const chars = Array.from(t.chars)
  return order.map((i) => ({ i, ch: chars[i], cos: s[i] }))
}

/** The k characters closest to character i by cosine similarity (i itself left out). */
export function neighbours(t: Table, i: number, k: number): Hit[] {
  return top(t, scoresOf(t, row(t, i)), k, [i])
}

/** 乙 − 甲 + 丙 (the stored unit vectors). */
export function offsetVec(t: Table, a: number, b: number, c: number): number[] {
  const A = row(t, a)
  const B = row(t, b)
  const C = row(t, c)
  return B.map((x, k) => x - A[k] + C[k])
}

/**
 * The k characters closest (by cosine) to 乙 − 甲 + 丙. With `exclude` the question's own three characters are left
 * out of the candidates; without it they stay, and often win.
 */
export function analogy(t: Table, a: number, b: number, c: number, exclude: boolean, k: number): Hit[] {
  return top(t, scoresOf(t, offsetVec(t, a, b, c)), k, exclude ? [a, b, c] : [])
}

/** The k characters closest (by cosine) to any vector x, the characters in `skip` left out. */
export function closest(t: Table, x: ArrayLike<number>, k: number, skip: number[] = []): Hit[] {
  return top(t, scoresOf(t, x), k, skip)
}

/** Where character d ranks (1 = closest) by cosine to x among every character not in `skip`. */
export function rankIn(t: Table, x: ArrayLike<number>, d: number, skip: number[] = []): number {
  const s = scoresOf(t, x)
  let r = 1
  for (let i = 0; i < s.length; i++) if (i !== d && !skip.includes(i) && (s[i] > s[d] || (s[i] === s[d] && i < d))) r++
  return r
}

/** Where character d ranks among the answers to 甲 : 乙 :: 丙 : ?, counting every character. */
export function rankOf(t: Table, a: number, b: number, c: number, d: number, exclude: boolean): number {
  return rankIn(t, offsetVec(t, a, b, c), d, exclude ? [a, b, c] : [])
}

export interface Question {
  group: string
  a: string
  b: string
  c: string
  d: string
}

/** Every ordered pair of two different pairs in a group, unless they share a character (as the script wrote them). */
export function questions(doc: CharVecDoc): Question[] {
  const index = makeIndex(doc.chars)
  const out: Question[] = []
  for (const [group, pairs] of Object.entries(doc.analogies))
    for (const p of pairs)
      for (const q of pairs) {
        if (p === q || [...p].some((ch) => q.includes(ch))) continue
        if ([...(p + q)].every((ch) => index.has(ch))) out.push({ group, a: p[0], b: p[1], c: q[0], d: q[1] })
      }
  return out
}

/** The analogy numbers the lesson quotes, recomputed in the browser from the stored vectors (the tests do this). */
export function report(doc: CharVecDoc, t: Table): AnalogyReport {
  const qs = questions(doc)
  let right = 0
  let rightKeep = 0
  let nearestC = 0
  let both = 0
  let offs = 0
  const ranks: number[] = []
  const which: Record<string, number> = {}
  const byGroup: Record<string, { n: number; right: number }> = {}
  for (const q of qs) {
    const [a, b, c, d] = [q.a, q.b, q.c, q.d].map((ch) => t.index.get(ch)!)
    const g = (byGroup[q.group] ??= { n: 0, right: 0 })
    g.n++
    const ex = analogy(t, a, b, c, true, 1)[0].i === d
    if (ex) {
      right++
      g.right++
    }
    ranks.push(rankOf(t, a, b, c, d, true))
    const keep = analogy(t, a, b, c, false, 1)[0].i
    if (keep === d) rightKeep++
    const name = keep === d ? "丁" : keep === c ? "丙" : keep === b ? "乙" : keep === a ? "甲" : "别的字"
    which[name] = (which[name] ?? 0) + 1
    const near = top(t, scoresOf(t, row(t, c)), 1, [a, b, c])[0].i === d
    if (near) nearestC++
    if (near && ex) both++
    const A = row(t, a)
    const B = row(t, b)
    const C = row(t, c)
    const D = row(t, d)
    let xy = 0
    let xx = 0
    let yy = 0
    for (let k = 0; k < A.length; k++) {
      const x = B[k] - A[k]
      const y = D[k] - C[k]
      xy += x * y
      xx += x * x
      yy += y * y
    }
    offs += xy / Math.sqrt(xx) / Math.sqrt(yy)
  }
  ranks.sort((x, y) => x - y)
  const mid = ranks.length / 2
  const median = ranks.length % 2 ? ranks[Math.floor(mid)] : Math.floor((ranks[mid - 1] + ranks[mid]) / 2)
  return { questions: qs.length, right, rightKeepingInputs: rightKeep, topKeepingInputs: which, nearestOfThird: nearestC, bothRight: both, medianRank: median, byGroup, offsetCosMean: Math.round((offs / qs.length) * 1e4) / 1e4 }
}

// ── the map: the first two principal directions of the most common characters ──
export interface MapPoint {
  i: number
  ch: string
  x: number
  y: number
}

/** The `n` most common characters (the table is sorted by count) drawn on their two directions of widest spread. */
export function pcaMap(t: Table, n: number): { points: MapPoint[]; at: (i: number) => [number, number] } {
  const d = t.dim
  const m = Math.min(n, size(t))
  const mean = new Float64Array(d)
  for (let i = 0; i < m; i++) for (let k = 0; k < d; k++) mean[k] += t.u[i * d + k] / m
  const cov = Array.from({ length: d }, () => new Float64Array(d))
  for (let i = 0; i < m; i++)
    for (let a = 0; a < d; a++) {
      const xa = t.u[i * d + a] - mean[a]
      for (let b = a; b < d; b++) cov[a][b] += (xa * (t.u[i * d + b] - mean[b])) / m
    }
  for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) cov[a][b] = cov[b][a]
  const r = rng(7)
  const axes: Float64Array[] = []
  for (let e = 0; e < 2; e++) {
    let v = Float64Array.from({ length: d }, () => r.normal())
    for (let it = 0; it < 200; it++) {
      const w = new Float64Array(d)
      for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) w[a] += cov[a][b] * v[b]
      for (const p of axes) {
        let s = 0
        for (let k = 0; k < d; k++) s += w[k] * p[k]
        for (let k = 0; k < d; k++) w[k] -= s * p[k]
      }
      const n2 = Math.sqrt(w.reduce((s, x) => s + x * x, 0)) || 1
      v = w.map((x) => x / n2)
    }
    axes.push(v)
  }
  const chars = Array.from(t.chars)
  const at = (i: number): [number, number] => {
    let x = 0
    let y = 0
    for (let k = 0; k < d; k++) {
      x += (t.u[i * d + k] - mean[k]) * axes[0][k]
      y += (t.u[i * d + k] - mean[k]) * axes[1][k]
    }
    return [x, y]
  }
  const points: MapPoint[] = []
  for (let i = 0; i < m; i++) {
    const [x, y] = at(i)
    points.push({ i, ch: chars[i], x, y })
  }
  return { points, at }
}
