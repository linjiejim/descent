/*
 * The arithmetic of math/derivatives, in one place: the two experiments, the numbers the lesson text quotes and the
 * film all call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * Three curves, each with its derivative written out by hand (docs/facts/math/derivatives.md, 推导 A, E):
 *   - 平方曲线 y = x², derivative 2x;
 *   - 起伏的曲线, a quartic whose derivative is (x + 1.25)(x − 0.25)(x − 1.25): two valleys (the left one lower)
 *     and a hilltop between them, all three on the experiments' 0.05 grid, so a slider lands on a derivative of
 *     exactly 0;
 *   - 折线 y = |x|, which has no derivative at its corner.
 * The slopes of the two secants (to the right, from the left) are always computed from the curve itself, never from
 * the derivative, so the experiment can show the first squeezing the second.
 */

export type Fn = (x: number) => number

export type CurveId = "square" | "hills" | "corner"

export interface Curve {
  id: CurveId
  /** As the page names it. */
  name: string
  /** As the page writes it. */
  formula: string
  f: Fn
  /** The derivative from its formula; null where there is none (the corner). */
  d: (x: number) => number | null
}

// ── the curves ───────────────────────────────────────────────────────────────
export const SQUARE: Curve = {
  id: "square",
  name: "平方曲线",
  formula: "y = x²",
  f: (x) => x * x,
  d: (x) => 2 * x,
}

/** Where the hills curve is flat: its derivative's three roots. */
export const HILL_ROOTS = [-1.25, 0.25, 1.25] as const
/** The constant that lifts the hills curve so every value on the experiments' range is positive. */
const HILL_LIFT = 1.5

/**
 * The hills curve: x⁴/4 − x³/12 − 25x²/32 + 25x/64 + 1.5. Its derivative, x³ − x²/4 − 25x/16 + 25/64, factors as
 * (x + 1.25)(x − 0.25)(x − 1.25), and is computed in that form: on the 0.05 grid (k / 20) one factor is exactly 0 at
 * each root.
 */
export const HILLS: Curve = {
  id: "hills",
  name: "起伏的曲线",
  formula: "导数是 (x + 1.25)(x − 0.25)(x − 1.25)",
  f: (x) => (((x / 4 - 1 / 12) * x - 25 / 32) * x + 25 / 64) * x + HILL_LIFT,
  // + 0 turns the −0 a root can give into 0
  d: (x) => (x - HILL_ROOTS[0]) * (x - HILL_ROOTS[1]) * (x - HILL_ROOTS[2]) + 0,
}

/** The hills curve's second derivative: how fast its slope changes (3x² − x/2 − 25/16). */
export const hillsBend = (x: number) => 3 * x * x - x / 2 - 25 / 16

export const CORNER: Curve = {
  id: "corner",
  name: "折线",
  formula: "y = |x|",
  f: (x) => Math.abs(x),
  d: (x) => (x === 0 ? null : Math.sign(x)),
}

export const CURVES: readonly Curve[] = [SQUARE, HILLS, CORNER]
export const curveOf = (id: CurveId) => CURVES.find((c) => c.id === id)!

// ── secants ──────────────────────────────────────────────────────────────────
/** The slope of the line from (x, f(x)) to (x + h, f(x + h)): how much the curve rises over how far you moved. */
export const rightSlope = (f: Fn, x: number, h: number) => (f(x + h) - f(x)) / h
/** The same from x − h up to x: the secant from the left. */
export const leftSlope = (f: Fn, x: number, h: number) => (f(x) - f(x - h)) / h

/** How far the first experiment moves: a 1-2-5 ladder from 1 down to 0.001, smallest first (the slider's order). */
export const H_STEPS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1] as const

/** Where you stand, in both experiments: −2 … 2 in steps of 0.05. */
export const X_RANGE = { min: -2, max: 2, step: 0.05 }
/** Snap to the 0.05 grid exactly (k / 20, not k × 0.05, so 1.25 is 1.25). */
export const snapX = (v: number) => Math.max(X_RANGE.min, Math.min(X_RANGE.max, Math.round(v * 20) / 20))

/** The first experiment opens where the film's example starts: the square curve, at 1, moving 1. */
export const SLOPE_START = { curve: "square" as CurveId, x: 1, h: 1 }

// ── one step: estimate against the curve ─────────────────────────────────────
/** A derivative this close to 0 is 0 (the grid's flat points come out exactly 0; this only guards rounding). */
export const FLAT = 1e-12

export interface Move {
  from: number
  to: number
  /** f(from) */
  y0: number
  slope: number
  /** slope × (to − from): what the tangent line says the change will be. */
  estimate: number
  /** f(to) − f(from): what the curve does. */
  actual: number
}

/** Move `s` (signed: negative is to the left) from x on a curve, and compare the tangent's estimate with the curve. */
export function moveBy(c: Pick<Curve, "f" | "d">, x: number, s: number): Move {
  const slope = c.d(x) ?? Number.NaN
  const y0 = c.f(x)
  return { from: x, to: x + s, y0, slope, estimate: slope * s, actual: c.f(x + s) - y0 }
}

/** Which way is down from x, by the derivative's sign: +1 right, −1 left, 0 when it is flat (or has no derivative). */
export function downhill(c: Curve, x: number): -1 | 0 | 1 {
  const d = c.d(x)
  if (d === null || Math.abs(d) <= FLAT) return 0
  return d < 0 ? 1 : -1
}

/** The second experiment: move `dist` (≥ 0) the way the derivative says is down. No move where it is flat. */
export function downhillMove(c: Curve, x: number, dist: number): Move & { dir: -1 | 0 | 1 } {
  const dir = downhill(c, x)
  return { ...moveBy(c, x, dir * dist), dir }
}

/**
 * The second experiment's controls: where you stand (X_RANGE) and how far downhill (0 … 0.75). Downhill from the
 * walls is inwards, and from inside a valley's basin a step of at most 0.75 ends by 2.0 at the farthest (1.25 + 0.75),
 * so every landing stays on the picture's −2 … 2 (the tests walk the whole grid).
 */
export const DIST_RANGE = { min: 0, max: 0.75, step: 0.05 }
/**
 * It opens on the prediction before it: at −1, where the derivative is 0.703 (down is to the left), moving 0.75.
 * The tangent says the curve drops 0.527; it crosses the lower valley and ends 0.554 higher.
 */
export const DOWNHILL_START = { x: -1, dist: 0.75 }

/** What the pictures of the hills curve span: low enough that the prediction's estimate (0.134) is on it. */
export const HILLS_VIEW = { x: [-2, 2] as [number, number], y: [0, 2.7] as [number, number], dy: [-5.75, 4.5] as [number, number] }
/** The first experiment's whole-curve picture: one x range, a y range per curve. */
export const FULL_VIEW: Record<CurveId, { x: [number, number]; y: [number, number] }> = {
  square: { x: [-2.25, 2.25], y: [-0.5, 4.5] },
  hills: { x: [-2.25, 2.25], y: [0.3, 2.7] },
  corner: { x: [-2.25, 2.25], y: [-0.3, 2.4] },
}

// ── the flat points of the hills curve ───────────────────────────────────────
export type FlatKind = "valley" | "hill" | "level"

export interface FlatPoint {
  x: number
  y: number
  kind: FlatKind
  /** The lowest point of the curve over the picture's range. */
  lowest: boolean
}

/** What a flat point is, from the derivative's sign just either side of it (the first derivative test). */
export function flatKind(c: Curve, x: number, eps = 1e-3): FlatKind {
  const l = c.d(x - eps) ?? 0
  const r = c.d(x + eps) ?? 0
  if (l < 0 && r > 0) return "valley"
  if (l > 0 && r < 0) return "hill"
  return "level"
}

export const FLATS: readonly FlatPoint[] = (() => {
  const ys = HILL_ROOTS.map((x) => HILLS.f(x))
  const low = Math.min(...ys)
  return HILL_ROOTS.map((x, i) => ({ x, y: ys[i], kind: flatKind(HILLS, x), lowest: ys[i] === low }))
})()

/** The hills curve's lowest value over a range, by sampling (to check that the left valley is the lowest shown). */
export function lowestOn(c: Curve, [a, b]: [number, number], n = 2000) {
  let best = { x: a, y: c.f(a) }
  for (let i = 1; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = c.f(x)
    if (y < best.y) best = { x, y }
  }
  return best
}

/**
 * Small steps against the derivative, each `rate` × the derivative long (the gradient-descent rule the course meets
 * next, here only to show where walking downhill ends): the positions, start first.
 */
export function walkDownhill(c: Curve, x0: number, rate: number, steps: number): number[] {
  const xs = [x0]
  let x = x0
  for (let i = 0; i < steps; i++) {
    x -= rate * (c.d(x) ?? 0)
    xs.push(x)
  }
  return xs
}

// ── the film's moments, from the same curves ─────────────────────────────────
/** Chapter 2: on y = x², standing at 1, moving 1, 0.1, 0.01 to the right and the left. */
export const FILM_X = 1
export const FILM_HS = [1, 0.1, 0.01] as const
/** Chapter 3: standing at −1, where the derivative is −2. */
export const FILM_NEG_X = -1
/** Chapters 3 and 4: from 1, moving 0.1 and then 0.5 to the left (towards lower). */
export const FILM_NEAR = -0.1
export const FILM_FAR = -0.5
/**
 * Chapter 4: a second curve through the same point with the same derivative, its valley somewhere else:
 * ½(x + 1)² − 1 at x = 1 is 1, with derivative x + 1 = 2.
 */
export const OTHER: Pick<Curve, "formula" | "f" | "d"> = {
  formula: "y = ½(x + 1)² − 1",
  f: (x) => 0.5 * (x + 1) * (x + 1) - 1,
  d: (x) => x + 1,
}
/** Chapter 5: walking downhill from the right wall, small steps, ends in the right valley. */
export const FILM_WALK = { from: 2, rate: 0.1, steps: 40 }

/** The last quiz: from 0.2, just left of the hilltop, small steps go left, to the lower valley (from 0.3, right). */
export const QUIZ_WALK = { from: 0.2, other: 0.3, rate: 0.1, steps: 200 }

// ── one number for a whole set: the mean (the lesson's last Deeper) ──────────
/** The mean-squared error of standing in for the numbers `ys` with one number c. */
export const meanSquared = (ys: readonly number[], c: number) => ys.reduce((s, y) => s + (c - y) ** 2, 0) / ys.length
/** Its derivative in c: 2(c − mean). */
export const meanSquaredSlope = (ys: readonly number[], c: number) => 2 * (c - ys.reduce((s, y) => s + y, 0) / ys.length)
