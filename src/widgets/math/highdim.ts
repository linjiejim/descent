import { rng } from "@/engine"

/*
 * The arithmetic of math/high-dimensions, in one place: the two experiments, the numbers the lesson text quotes and
 * the film all call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * "Random" here always means: every number drawn on its own from the standard normal distribution (mean 0,
 * variance 1), with the engine's seeded rng. A vector drawn that way points in a uniformly random direction (its
 * density depends only on its length), so the angle between two of them is the angle between two random directions.
 * docs/facts/math/high-dimensions.md has the derivations; the tests check the numbers.
 *
 *   - 实验一「随机方向的夹角」: DIRECTIONS random directions in d dimensions, the angle of every pair among them.
 *     Beside the sample, the exact share from the angle's density, which is proportional to sin^(d−2) θ.
 *   - 实验二「最近和最远」: POINTS random points and a query point; their distances to it. Or the same number of
 *     points in CLUSTERS clumps, the query inside one of them.
 *   - the film's chapter 2: one pair of 300-number vectors, added up as it goes (the dot product wanders round 0,
 *     the squares climb to about 300), and more pairs beside it.
 */

export type Vec = Float64Array

/** n vectors of d numbers, each number standard normal, from one seed. */
export function randomVectors(d: number, n: number, seed: number): Vec[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    const v = new Float64Array(d)
    for (let i = 0; i < d; i++) v[i] = r.normal()
    return v
  })
}

export function dotOf(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

export const lengthOf = (a: ArrayLike<number>) => Math.sqrt(dotOf(a, a))

export const toDeg = (rad: number) => (rad * 180) / Math.PI
export const toRad = (deg: number) => (deg * Math.PI) / 180

/** cos → angle in degrees, 0…180, safe against cosines a hair past ±1. */
export const angleOf = (cos: number) => toDeg(Math.acos(Math.max(-1, Math.min(1, cos))))

// ── 实验一「随机方向的夹角」 ────────────────────────────────────────────────────
/** How many random directions the experiment draws; every pair among them is compared. */
export const DIRECTIONS = 80
export const PAIRS = (DIRECTIONS * (DIRECTIONS - 1)) / 2
/** The dimensions the slider steps through. */
export const DIMS = [2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000] as const
export const ANGLE_SEED = 20261208
/** The band the experiment counts: within 10° of square. */
export const BAND: readonly [number, number] = [80, 100]
/** The cosine the guess before the experiment asks about. */
export const COS_MARK = 0.2
/** The histogram's bins: 5° each, 0…180°. */
export const BIN_DEG = 5
export const BINS = 180 / BIN_DEG

export interface AngleSample {
  d: number
  seed: number
  /** Cosine of every pair, PAIRS of them. */
  cos: Float64Array
  /** Pairs per BIN_DEG-wide bin of the angle, 0…180°. */
  bins: number[]
  /** Share of pairs whose angle is inside BAND. */
  inBand: number
  /** The typical size of the cosine: its root mean square (the standard deviation, the mean being 0). */
  typical: number
  /** How many pairs have a cosine above COS_MARK. */
  above: number
  /** The largest |cos| among the pairs, and the angle closest to 0° or 180° it means. */
  maxAbs: number
}

const angleCache = new Map<string, AngleSample>()

/** DIRECTIONS random directions in d dimensions and the angles between every pair. Cached by (d, seed). */
export function angleSample(d: number, seed = ANGLE_SEED): AngleSample {
  const key = `${d}:${seed}`
  const hit = angleCache.get(key)
  if (hit) return hit
  const vs = randomVectors(d, DIRECTIONS, seed)
  const lens = vs.map(lengthOf)
  const cos = new Float64Array(PAIRS)
  const bins = new Array<number>(BINS).fill(0)
  let k = 0
  let band = 0
  let sq = 0
  let above = 0
  let maxAbs = 0
  for (let i = 0; i < DIRECTIONS; i++)
    for (let j = i + 1; j < DIRECTIONS; j++) {
      const c = Math.max(-1, Math.min(1, dotOf(vs[i], vs[j]) / (lens[i] * lens[j])))
      cos[k++] = c
      const a = angleOf(c)
      bins[Math.min(BINS - 1, Math.floor(a / BIN_DEG))]++
      if (a >= BAND[0] && a <= BAND[1]) band++
      sq += c * c
      if (c > COS_MARK) above++
      maxAbs = Math.max(maxAbs, Math.abs(c))
    }
  const s: AngleSample = { d, seed, cos, bins, inBand: band / PAIRS, typical: Math.sqrt(sq / PAIRS), above, maxAbs }
  angleCache.set(key, s)
  return s
}

/** 1/√d: the typical size of the cosine between two random directions (exactly the root mean square). */
export const typicalCos = (d: number) => 1 / Math.sqrt(d)

// ── the exact distribution of the angle ──────────────────────────────────────
/*
 * The angle θ between two random directions in d dimensions has density proportional to sin^(d−2) θ on [0, π]
 * (the directions at angle θ from a fixed one form a sphere of one dimension less, of radius sin θ). For d = 2 it is
 * flat. Integrated with the trapezoid rule on a fine grid (12 000 steps: at d = 1000 a standard deviation of the angle is about 120 steps
 * across), the power taken through logs.
 */
const GRID = 12000
const cdfCache = new Map<number, Float64Array>()

/** P(angle ≤ θ) on GRID + 1 evenly spaced θ from 0 to π. */
function angleCdf(d: number): Float64Array {
  const hit = cdfCache.get(d)
  if (hit) return hit
  const h = Math.PI / GRID
  const f = new Float64Array(GRID + 1)
  for (let i = 0; i <= GRID; i++) {
    const s = Math.sin(i * h)
    f[i] = d === 2 ? 1 : s <= 0 ? 0 : Math.exp((d - 2) * Math.log(s))
  }
  const c = new Float64Array(GRID + 1)
  for (let i = 1; i <= GRID; i++) c[i] = c[i - 1] + (h / 2) * (f[i - 1] + f[i])
  const total = c[GRID]
  for (let i = 0; i <= GRID; i++) c[i] /= total
  cdfCache.set(d, c)
  return c
}

/** P(angle ≤ deg) for two random directions in d dimensions, exactly (to the integration's accuracy). */
export function angleBelow(d: number, deg: number): number {
  const c = angleCdf(d)
  const x = (Math.max(0, Math.min(180, deg)) / 180) * GRID
  const i = Math.min(GRID - 1, Math.floor(x))
  return c[i] + (c[i + 1] - c[i]) * (x - i)
}

/** Share of random pairs in d dimensions whose angle is between lo° and hi°. */
export const angleShare = (d: number, lo: number, hi: number) => angleBelow(d, hi) - angleBelow(d, lo)

/** Share of random pairs in d dimensions whose cosine is above c (angle below arccos c). */
export const cosAbove = (d: number, c: number) => angleBelow(d, angleOf(c))

// ── room for directions: exactly square, almost square ───────────────────────
/**
 * How many directions in d dimensions can be found with every pair's |cos| below eps, by the counting argument in
 * the lesson's <Deeper>: a random pair has |cos| ≥ eps with probability at most 2·e^(−d·eps²/2) (Ball, Lemma 2.2,
 * both caps); with N directions there are N(N − 1)/2 pairs, so if N² · e^(−d·eps²/2) ≤ 1 the chance that some pair
 * is off is below 1, and some draw has none: N = ⌊e^(d·eps²/4)⌋. A guarantee, not the most there is.
 */
export function almostSquareCount(d: number, eps: number): number {
  return Math.floor(Math.exp((d * eps * eps) / 4))
}

// ── 实验二「最近和最远」 ────────────────────────────────────────────────────────
export const POINTS = 400
export const CLUSTERS = 8
/** Each clump's own spread, per number (the clump centres are standard normal). */
export const CLUSTER_SPREAD = 0.3
export const DIST_SEED = 20261209
export type Layout = "random" | "clusters"

export interface DistanceSample {
  d: number
  layout: Layout
  seed: number
  /** Distance from the query to each point. */
  dist: Float64Array
  /** Whether each point is in the query's clump (always false for "random"). */
  same: boolean[]
  nearest: number
  farthest: number
  /** farthest ÷ nearest. */
  ratio: number
  /** Index of the nearest point. */
  nearestAt: number
}

const distCache = new Map<string, DistanceSample>()

/**
 * POINTS points in d dimensions and a query point; the distance from the query to each.
 * "random": every number standard normal, the query too.
 * "clusters": CLUSTERS centres, every number standard normal; point i sits in clump i mod CLUSTERS, at its centre plus
 * CLUSTER_SPREAD × a standard normal per number; the query is one more point of clump 0.
 */
export function distanceSample(d: number, layout: Layout, seed = DIST_SEED): DistanceSample {
  const key = `${d}:${layout}:${seed}`
  const hit = distCache.get(key)
  if (hit) return hit
  const dist = new Float64Array(POINTS)
  const same: boolean[] = []
  let nearest = Infinity
  let farthest = 0
  let nearestAt = 0
  let query: Vec = new Float64Array(d)
  cloud(d, layout, seed, (k, p) => {
    if (k < 0) {
      query = p
      return
    }
    let s = 0
    for (let i = 0; i < d; i++) s += (p[i] - query[i]) ** 2
    const x = Math.sqrt(s)
    dist[k] = x
    same.push(layout === "clusters" && k % CLUSTERS === 0)
    if (x < nearest) {
      nearest = x
      nearestAt = k
    }
    farthest = Math.max(farthest, x)
  })
  const out: DistanceSample = { d, layout, seed, dist, same, nearest, farthest, ratio: farthest / nearest, nearestAt }
  distCache.set(key, out)
  return out
}

/** The points of distanceSample, drawn in order: the query first (k = −1), then point 0, 1, …. One place, so the film's
 * two-dimensional scatter is the experiment's own. */
function cloud(d: number, layout: Layout, seed: number, visit: (k: number, p: Vec) => void) {
  const r = rng(seed)
  const centres = randomVectors(d, CLUSTERS, Math.floor(r.next() * 4294967296))
  const noise = r.fork()
  const point = (clump: number) => {
    const v = new Float64Array(d)
    for (let i = 0; i < d; i++) v[i] = layout === "random" ? noise.normal() : centres[clump][i] + CLUSTER_SPREAD * noise.normal()
    return v
  }
  visit(-1, point(0))
  for (let k = 0; k < POINTS; k++) visit(k, point(k % CLUSTERS))
}

/** The experiment's two-dimensional random scatter itself: the query and the POINTS points (for the film). */
export function planeCloud(seed = DIST_SEED): { query: Vec; points: Vec[] } {
  let query: Vec = new Float64Array(2)
  const points: Vec[] = []
  cloud(2, "random", seed, (k, p) => {
    if (k < 0) query = p
    else points.push(p)
  })
  return { query, points }
}

// ── the film's chapter 2: one pair, added up as it goes ──────────────────────
export const WALK_DIM = 300
export const WALK_SEED = 20261210
/** How many more pairs the film fans out beside the first. */
export const WALK_PAIRS = 60

export interface Walk {
  /** Running dot product after 1, 2, … WALK_DIM numbers (index 0 is after the first). */
  dot: Float64Array
  /** Running sum of the first vector's squares. */
  squares: Float64Array
  a: Vec
  b: Vec
}

function walkOf(a: Vec, b: Vec): Walk {
  const dot = new Float64Array(a.length)
  const squares = new Float64Array(a.length)
  let s = 0
  let q = 0
  for (let i = 0; i < a.length; i++) {
    s += a[i] * b[i]
    q += a[i] * a[i]
    dot[i] = s
    squares[i] = q
  }
  return { dot, squares, a, b }
}

let walksCache: Walk[] | null = null
/** WALK_PAIRS + 1 pairs of WALK_DIM-number vectors; the first is the one the film follows. */
export function walks(): Walk[] {
  if (walksCache) return walksCache
  const vs = randomVectors(WALK_DIM, 2 * (WALK_PAIRS + 1), WALK_SEED)
  walksCache = Array.from({ length: WALK_PAIRS + 1 }, (_, i) => walkOf(vs[2 * i], vs[2 * i + 1]))
  return walksCache
}

/** Root mean square of the pairs' final dot products: the dot product's typical size, measured. */
export function walkTypical(ws: Walk[]): number {
  return Math.sqrt(ws.reduce((s, w) => s + w.dot[w.dot.length - 1] ** 2, 0) / ws.length)
}

// ── how the numbers read: one set for the experiments, the text and the film ─
/**
 * A share as a percent: one decimal from 1% up (never rounding a share below 1 up to 100%), two significant digits
 * below 1%, and below a millionth just "<0.0001%".
 */
export function pct(x: number): string {
  if (x <= 0) return "0%"
  if (x >= 1) return "100%"
  const v = x * 100
  if (v >= 1) {
    const s = v.toFixed(1)
    return s === "100.0" ? ">99.9%" : `${s}%`
  }
  if (v < 1e-4) return "<0.0001%"
  return `${Number(v.toPrecision(2))}%`
}

/** Three decimals with a real minus. */
export const f3 = (v: number) => v.toFixed(3).replace("-", "−")

/** Two decimals with a real minus. */
export const f2 = (v: number) => v.toFixed(2).replace("-", "−")

/** A ratio, one decimal: 26.2, 1.1. */
export const f1 = (v: number) => v.toFixed(1)
