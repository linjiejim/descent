import { dot } from "@/engine"

/*
 * The arithmetic of math/vectors, in one place: the two experiments, the numbers the lesson text quotes and the film
 * all call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * Two ways to get the dot product, kept apart on purpose so the lesson can show they agree:
 *   - by components: `dot` (the engine's, the same function its explanatory single-head attention uses): multiply
 *     position by position, add;
 *   - by geometry: `geometricDot` = length of a × the signed length of b's projection on a's direction, where the
 *     projection comes from the two arrows' directions (atan2) and b's length, never from the dot product itself.
 * They are equal by the law of cosines (docs/facts/math/vectors.md, 推导 A); the tests check it numerically.
 */

export type Vec = number[]

export { dot }

/** Each position's product: (3, 1) and (1, 2) → (3, 2). */
export const products = (a: Vec, b: Vec): Vec => a.map((x, i) => x * b[i])

/** Length: the square root of the vector's dot product with itself (Pythagoras in two dimensions). */
export const length = (v: Vec): number => Math.sqrt(dot(v, v))

export const scale = (v: Vec, c: number): Vec => v.map((x) => x * c)

/** A 2D vector from its length and its direction in degrees (counter-clockwise from the x axis). */
export const polar = (len: number, deg: number): Vec => [len * Math.cos((deg * Math.PI) / 180), len * Math.sin((deg * Math.PI) / 180)]

/** Direction of a 2D vector in radians, (−π, π]. */
const direction = (v: Vec) => Math.atan2(v[1], v[0])

/** The angle between two 2D arrows in degrees, 0…180, from their directions; null when either has no length. */
export function angleBetween(a: Vec, b: Vec): number | null {
  if (length(a) === 0 || length(b) === 0) return null
  let d = Math.abs(direction(b) - direction(a))
  if (d > Math.PI) d = 2 * Math.PI - d
  return (d * 180) / Math.PI
}

/**
 * The signed length of b's projection on a's direction: b's length × the cosine of the angle between them, the angle
 * read off the two arrows' directions. Positive when it falls on a's side, negative on the other. 0 when b is zero;
 * null when a is zero (no direction to project on).
 */
export function projection(a: Vec, b: Vec): number | null {
  if (length(a) === 0) return null
  if (length(b) === 0) return 0
  return length(b) * Math.cos(direction(b) - direction(a))
}

/** The point on a's line where b's projection ends (2D). */
export function projectionPoint(a: Vec, b: Vec): Vec {
  const p = projection(a, b) ?? 0
  const la = length(a)
  return la === 0 ? [0, 0] : scale(a, p / la)
}

/** Length of a × b's projection on a: the dot product by geometry. */
export function geometricDot(a: Vec, b: Vec): number {
  return length(a) * (projection(a, b) ?? 0)
}

/** Cosine similarity: the dot product divided by both lengths. null when either vector has no length. */
export function cosine(a: Vec, b: Vec): number | null {
  const n = length(a) * length(b)
  return n === 0 ? null : dot(a, b) / n
}

// ── 实验一「拖动乙，看点积」 ────────────────────────────────────────────────────
/** 甲 is fixed; 乙 starts at (1, 2): 3 × 1 + 1 × 2 = 5, and the angle between them is 45°. */
export const JIA: Vec = [3, 1]
export const YI_START: Vec = [1, 2]
/** 乙's components run from −YI_RANGE to YI_RANGE in steps of YI_STEP, on the sliders and when its tip is dragged. */
export const YI_RANGE = 4
export const YI_STEP = 0.5

/** Snap a dragged coordinate to the grid the sliders move on. */
export const snap = (v: number) => Math.max(-YI_RANGE, Math.min(YI_RANGE, Math.round(v / YI_STEP) * YI_STEP))

export type Sign = "positive" | "zero" | "negative"
/** On the experiment's grid every product is a multiple of 0.5, so the sum is exact and zero is zero. */
export const signOf = (v: number): Sign => (v > 0 ? "positive" : v < 0 ? "negative" : "zero")

// ── 实验二「谁和目标最像」 ──────────────────────────────────────────────────────
/** The vector the candidates are compared with: length 2, pointing 20° above the x axis. */
export const TARGET = { len: 2, deg: 20 }
export const TARGET_VEC = polar(TARGET.len, TARGET.deg)

export interface Candidate {
  id: 1 | 2 | 3 | 4
  /** Length. */
  len: number
  /** Angle from the target, degrees; positive is counter-clockwise. */
  off: number
}

/** No. 2 is the one the reader stretches and turns; these are where it starts. */
export const CANDIDATES: readonly Candidate[] = [
  { id: 1, len: 1, off: 0 },
  { id: 2, len: 3, off: 60 },
  { id: 3, len: 1.6, off: -40 },
  { id: 4, len: 2, off: 120 },
]
export const TWO_LEN = { min: 0.5, max: 3.5, step: 0.1 }
export const TWO_OFF = { min: 0, max: 180, step: 5 }

export const candidateVec = (c: Candidate): Vec => polar(c.len, TARGET.deg + c.off)

export type Measure = "dot" | "cos"

export interface Scored {
  c: Candidate
  v: Vec
  dot: number
  cos: number
  /** Projection on the target's direction (dot ÷ the target's length). */
  proj: number
  angle: number
}

/** Two scores closer than this are a tie (2 号 at length 2.0 and 60° ties 1 号 on the dot product exactly). */
export const TIE = 1e-9

/** The candidates with their scores, best first by `by`; ties keep the candidates' order. */
export function ranking(cands: readonly Candidate[], by: Measure): Scored[] {
  const scored = cands.map((c) => {
    const v = candidateVec(c)
    return { c, v, dot: dot(TARGET_VEC, v), cos: cosine(TARGET_VEC, v) ?? 0, proj: projection(TARGET_VEC, v) ?? 0, angle: angleBetween(TARGET_VEC, v) ?? 0 }
  })
  return scored
    .map((s, i) => ({ s, i }))
    .sort((x, y) => {
      const d = y.s[by] - x.s[by]
      return Math.abs(d) <= TIE ? x.i - y.i : d
    })
    .map(({ s }) => s)
}

/** The candidates with No. 2 moved to (len, off). */
export const withTwo = (len: number, off: number): Candidate[] => CANDIDATES.map((c) => (c.id === 2 ? { ...c, len, off } : c))

// ── the film's moments, from the same vectors ────────────────────────────────
/** 乙 turned until it is square to 甲 (same length): the projection shrinks to a point. */
export const YI_SQUARE: Vec = polar(length(YI_START), (Math.atan2(JIA[1], JIA[0]) * 180) / Math.PI + 90)
/** 乙 turned a further 45°, to 135° from 甲: (−2, 1), and the dot product is −5. */
export const YI_PAST: Vec = polar(length(YI_START), (Math.atan2(JIA[1], JIA[0]) * 180) / Math.PI + 135)
/** 乙 stretched to twice its length: (2, 4). */
export const YI_DOUBLE: Vec = scale(YI_START, 2)
/** 乙 pointing exactly the other way from 甲, on the experiment's grid: (−3, −1), and the dot product is −10. */
export const YI_OPPOSITE: Vec = scale(JIA, -1)

// ── the guess before the second experiment ───────────────────────────────────
/**
 * How long No. 2, at its starting angle, has to be for its dot product with the target to catch up with No. 1's:
 * same target, so compare projections; No. 1 points the target's way, so its projection is its length; No. 2's is its
 * length × cos(angle) (half its length at 60°). 1 ÷ cos 60° = 2 (rounded off the last bit of floating point).
 */
export const TWO_TIE_LEN = (() => {
  const one = CANDIDATES.find((c) => c.id === 1)!
  const two = CANDIDATES.find((c) => c.id === 2)!
  return Math.round((one.len / Math.cos((two.off * Math.PI) / 180)) * 1e9) / 1e9
})()
/** The share of its length No. 2 projects onto the target at its starting angle: cos 60° = 0.5. */
export const TWO_PROJ_SHARE = (() => {
  const two = CANDIDATES.find((c) => c.id === 2)!
  return Math.round(Math.cos((two.off * Math.PI) / 180) * 1e9) / 1e9
})()
