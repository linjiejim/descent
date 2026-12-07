import { moons, rng } from "@/engine"

/*
 * classic/unsupervised, the clustering half: the points, and k-means (Lloyd's algorithm) step by step. The
 * experiment, the numbers in the text and the film all come from here.
 *
 * Two data sets on one square (−4…4 both ways), every point from a seeded generator:
 *   三团       three round blobs of 30 points (normal, std BLOB_STD round three centres)
 *   两条月牙   the engine's moons (the same generator as scikit-learn's make_moons), stretched to fit
 *
 * k-means as the lesson teaches it: the starting centres are k data points drawn at random (seeded by 「起点」, the
 * most basic way scikit-learn's guide names: "choose k samples from the dataset"); then two steps in turn,
 *   分组   every point joins its nearest centre (it stays put on a tie: a point only moves to a strictly nearer one),
 *   挪中心 every centre moves to the average of its group (a centre nobody joined stays where it is),
 * until a 分组 step moves no point. The loss is the sum, over the points, of the squared distance to the centre of
 * its group (scikit-learn: inertia, the within-cluster sum of squares; CS229: the distortion J).
 */

export type Pt = readonly [number, number]
export type DataKey = "blobs" | "moons"

export interface DataSet {
  key: DataKey
  label: string
  points: Pt[]
  /** Which blob or moon each point was drawn from: kept only to draw the film's first picture, never used by k-means. */
  truth: number[]
}

/** The square every picture draws. */
export const FRAME = { min: -4, max: 4 } as const

export const BLOB_CENTRES: Pt[] = [
  [-2.2, 2.1],
  [2.1, 2.3],
  [0.1, -1.5],
]
export const BLOB_STD = 0.55
export const BLOB_N = 30
export const BLOB_SEED = 20261208
export const MOON_N = 120
export const MOON_NOISE = 0.07
export const MOON_SEED = 7

const round3 = (v: number) => Math.round(v * 1000) / 1000

function blobs(): DataSet {
  const r = rng(BLOB_SEED)
  const points: Pt[] = []
  const truth: number[] = []
  for (let i = 0; i < BLOB_N; i++)
    for (let c = 0; c < BLOB_CENTRES.length; c++) {
      points.push([round3(r.normal(BLOB_CENTRES[c][0], BLOB_STD)), round3(r.normal(BLOB_CENTRES[c][1], BLOB_STD))])
      truth.push(c)
    }
  return { key: "blobs", label: "三团", points, truth }
}

function twoMoons(): DataSet {
  const m = moons(MOON_N, MOON_NOISE, rng(MOON_SEED))
  // the engine's moons span x −1…2, y −0.5…1: centre them and stretch onto the square
  const points: Pt[] = m.points.map(([x, y]) => [round3((x - 0.5) * 2.3), round3((y - 0.25) * 2.3)])
  return { key: "moons", label: "两条月牙", points, truth: m.labels }
}

export const DATA: Record<DataKey, DataSet> = { blobs: blobs(), moons: twoMoons() }
export const DATA_KEYS: DataKey[] = ["blobs", "moons"]

/** The experiment's controls. */
export const K_RANGE = { min: 1, max: 6 } as const
export const START_RANGE = { min: 1, max: 10 } as const
/** How many starts 「十个起点里最低」 tries: every value of the 起点 slider. */
export const STARTS = START_RANGE.max - START_RANGE.min + 1
export const MAX_ROUNDS = 60

export const dist2 = (a: Pt, b: Pt) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2

/** The starting centres: k different data points, drawn with seed `start`. */
export function startCentres(points: Pt[], k: number, start: number): Pt[] {
  return rng(start)
    .sample(points.length, k)
    .map((i) => points[i])
}

/**
 * 分组: the index of the nearest centre for every point. A point stays in its group `prev` unless another centre is
 * strictly nearer (so every change of group makes the loss strictly smaller); with no group yet, a tie goes to the
 * lower index.
 */
export function assign(points: Pt[], centres: Pt[], prev: number[] | null = null): number[] {
  return points.map((p, i) => {
    let best = prev ? prev[i] : 0
    let bd = dist2(p, centres[best])
    centres.forEach((c, j) => {
      const d = dist2(p, c)
      if (d < bd) {
        bd = d
        best = j
      }
    })
    return best
  })
}

/** 挪中心: every centre to the average of its group; a centre nobody joined stays put. */
export function update(points: Pt[], groups: number[], centres: Pt[]): Pt[] {
  return centres.map((c, j) => {
    let sx = 0
    let sy = 0
    let n = 0
    groups.forEach((g, i) => {
      if (g !== j) return
      sx += points[i][0]
      sy += points[i][1]
      n++
    })
    return n === 0 ? c : ([sx / n, sy / n] as Pt)
  })
}

/** The loss: the sum over the points of the squared distance to the centre of their group. */
export function loss(points: Pt[], groups: number[], centres: Pt[]): number {
  let s = 0
  points.forEach((p, i) => (s += dist2(p, centres[groups[i]])))
  return s
}

export type Phase = "start" | "assign" | "move"

export interface KState {
  phase: Phase
  /** 0 at the start; the n-th 分组 and the n-th 挪中心 both belong to round n. */
  round: number
  centres: Pt[]
  /** null at the start, before any point has joined a group. */
  groups: number[] | null
  loss: number | null
  /** Points that changed group in this 分组 step (all of them on the first). */
  moved: number
}

export interface KRun {
  k: number
  start: number
  states: KState[]
  /** The loss it stopped at. */
  final: number
  /** How many 分组 steps it took, the last one (which moved nobody) included. */
  rounds: number
  converged: boolean
}

/** One run of k-means from start `start`: every half-step, up to the 分组 step that moves nobody. */
export function runKMeans(points: Pt[], k: number, start: number, maxRounds = MAX_ROUNDS): KRun {
  let centres = startCentres(points, k, start)
  const states: KState[] = [{ phase: "start", round: 0, centres, groups: null, loss: null, moved: 0 }]
  let groups: number[] | null = null
  let converged = false
  let round = 0
  while (round < maxRounds) {
    round++
    const next = assign(points, centres, groups)
    const moved = groups ? next.reduce((n, g, i) => n + (g !== groups![i] ? 1 : 0), 0) : points.length
    groups = next
    states.push({ phase: "assign", round, centres, groups, loss: loss(points, groups, centres), moved })
    if (moved === 0) {
      converged = true
      break
    }
    centres = update(points, groups, centres)
    states.push({ phase: "move", round, centres, groups, loss: loss(points, groups, centres), moved: 0 })
  }
  const last = states[states.length - 1]
  return { k, start, states, final: last.loss ?? NaN, rounds: round, converged }
}

const cache = new Map<string, KRun>()
/** runKMeans on one of the lesson's data sets, remembered. */
export function run(data: DataKey, k: number, start: number): KRun {
  const key = `${data}:${k}:${start}`
  let r = cache.get(key)
  if (!r) {
    r = runKMeans(DATA[data].points, k, start)
    cache.set(key, r)
  }
  return r
}

/** Every start of the 起点 slider for this k, and the one that stopped lowest (the first of equals). */
export function bestOfStarts(data: DataKey, k: number) {
  const runs = Array.from({ length: STARTS }, (_, i) => run(data, k, START_RANGE.min + i))
  let best = runs[0]
  for (const r of runs) if (r.final < best.final - 1e-9) best = r
  return { runs, best }
}

/** Two groupings are the same up to the centres' numbering. */
export function samePartition(a: number[], b: number[]): boolean {
  const map = new Map<number, number>()
  const back = new Map<number, number>()
  for (let i = 0; i < a.length; i++) {
    const x = map.get(a[i])
    const y = back.get(b[i])
    if (x === undefined && y === undefined) {
      map.set(a[i], b[i])
      back.set(b[i], a[i])
    } else if (x !== b[i] || y !== a[i]) return false
  }
  return true
}

/** For each group, how many of its points came from each blob or moon (the film's and the tests' check). */
export function makeup(data: DataKey, groups: number[], k: number): number[][] {
  const t = DATA[data].truth
  const kinds = Math.max(...t) + 1
  const out = Array.from({ length: k }, () => new Array<number>(kinds).fill(0))
  groups.forEach((g, i) => out[g][t[i]]++)
  return out
}

/**
 * The straight boundary between centres a and b (the perpendicular bisector of the segment joining them), cut to
 * the part where a and b are both nearer than every other centre and to the square: the edges of the picture's
 * regions. null when that part is empty.
 */
export function boundary(centres: Pt[], a: number, b: number, lo: number = FRAME.min, hi: number = FRAME.max): [Pt, Pt] | null {
  const A = centres[a]
  const B = centres[b]
  if (dist2(A, B) < 1e-12) return null
  // points x with |x − A|² = |x − B|²: the line through the midpoint m, square to n = B − A
  const n: Pt = [B[0] - A[0], B[1] - A[1]]
  const m: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
  const d: Pt = [-n[1], n[0]]
  // the line m + s·d; keep s where the point is inside the square and no other centre is strictly nearer
  let s0 = -Infinity
  let s1 = Infinity
  const clip = (p: number, q: number) => {
    // keep s with p + q·s ≥ 0
    if (Math.abs(q) < 1e-12) {
      if (p < 0) s0 = Infinity
      return
    }
    const s = -p / q
    if (q > 0) s0 = Math.max(s0, s)
    else s1 = Math.min(s1, s)
  }
  clip(m[0] - lo, d[0])
  clip(hi - m[0], -d[0])
  clip(m[1] - lo, d[1])
  clip(hi - m[1], -d[1])
  centres.forEach((C, j) => {
    if (j === a || j === b) return
    // |x − A|² ≤ |x − C|²  ⇔  2x·(C − A) ≤ |C|² − |A|²
    const w: Pt = [C[0] - A[0], C[1] - A[1]]
    const r = (C[0] ** 2 + C[1] ** 2 - A[0] ** 2 - A[1] ** 2) / 2
    clip(r - (m[0] * w[0] + m[1] * w[1]), -(d[0] * w[0] + d[1] * w[1]))
  })
  if (!(s1 > s0 + 1e-9)) return null
  return [
    [m[0] + s0 * d[0], m[1] + s0 * d[1]],
    [m[0] + s1 * d[0], m[1] + s1 * d[1]],
  ]
}

/** Every boundary edge between the centres' regions. */
export function boundaries(centres: Pt[]): { a: number; b: number; seg: [Pt, Pt] }[] {
  const out: { a: number; b: number; seg: [Pt, Pt] }[] = []
  for (let a = 0; a < centres.length; a++)
    for (let b = a + 1; b < centres.length; b++) {
      const seg = boundary(centres, a, b)
      if (seg) out.push({ a, b, seg })
    }
  return out
}
