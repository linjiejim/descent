/*
 * The numbers behind 「损失」 (fit/loss): the same twelve points as 梯度下降 (descent.ts), a line ŷ = w·x + b, and
 * three ways to turn its errors (ŷᵢ − yᵢ) into one number: their plain mean, the mean of their absolute
 * values, the mean of their squares. The last is 均方误差 (mean squared error), the loss the next lesson descends.
 *
 * Everything is double-precision arithmetic on the data, done where it is shown; tests (loss.test.tsx) check the
 * mean squared error against the engine's `mse`, the best lines against brute-force searches, and every number the
 * text and the film quote. The rounds of the two experiments are made in loss-rounds.ts.
 */
import { BEST, LANDSCAPE, N, STARTS, XS, YS, lossAt } from "./descent"
import { MAP_FRAME } from "./plots"

// ---------- three ways to make one number of the errors ----------

export type Method = "signed" | "abs" | "square"

export const METHODS: Record<Method, { label: string; name: string }> = {
  signed: { label: "直接平均", name: "直接平均" },
  abs: { label: "绝对值平均", name: "平均绝对误差" },
  square: { label: "平方平均", name: "均方误差" },
}
export const METHOD_ORDER: Method[] = ["square", "abs", "signed"]

/** ŷᵢ − yᵢ for every point: positive where the line is above the point. */
export function errorsAt(w: number, b: number, ys: readonly number[] = YS, xs: readonly number[] = XS): number[] {
  return xs.map((x, i) => w * x + b - ys[i])
}

const mean = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length

export const meanError = (w: number, b: number, ys: readonly number[] = YS, xs: readonly number[] = XS) => mean(errorsAt(w, b, ys, xs))
export const meanAbsError = (w: number, b: number, ys: readonly number[] = YS, xs: readonly number[] = XS) => mean(errorsAt(w, b, ys, xs).map(Math.abs))
export const meanSqError = (w: number, b: number, ys: readonly number[] = YS, xs: readonly number[] = XS) => mean(errorsAt(w, b, ys, xs).map((e) => e * e))

export function lossOf(method: Method, w: number, b: number, ys: readonly number[] = YS, xs: readonly number[] = XS): number {
  return method === "signed" ? meanError(w, b, ys, xs) : method === "abs" ? meanAbsError(w, b, ys, xs) : meanSqError(w, b, ys, xs)
}

export const X_MEAN = mean(XS)
export const Y_MEAN = mean(YS)

// ---------- the best line under each ----------

export interface Line {
  w: number
  b: number
}

/** Least squares in closed form: w = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)², b = ȳ − w·x̄ (推导 in docs/facts/fit/loss.md). */
export function bestSquare(ys: readonly number[] = YS, xs: readonly number[] = XS): Line {
  const xBar = mean(xs)
  const yBar = mean(ys)
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - xBar) * (ys[i] - yBar)
    sxx += (xs[i] - xBar) ** 2
  }
  const w = sxy / sxx
  return { w, b: yBar - w * xBar }
}

export interface AbsFit extends Line {
  /** the two points (0-based) the line passes through */
  through: [number, number]
  loss: number
}

/**
 * The line with the smallest mean absolute error. Its loss is convex and piecewise linear in (w, b), so a lowest
 * point sits where two errors are zero at once: a line through two of the points. Trying all 66 pairs finds it
 * (推导 in the fact sheet; the tests check it against a fine grid). Ties keep the first pair found.
 */
export function bestAbs(ys: readonly number[] = YS): AbsFit {
  let best: AbsFit = { w: 0, b: 0, through: [0, 1], loss: Infinity }
  for (let i = 0; i < N; i++)
    for (let j = i + 1; j < N; j++) {
      const w = (ys[j] - ys[i]) / (XS[j] - XS[i])
      const b = ys[i] - w * XS[i]
      const loss = meanAbsError(w, b, ys)
      if (loss < best.loss - 1e-12) best = { w, b, through: [i, j], loss }
    }
  return best
}

export const BEST_ABS = bestAbs()
export const MIN_SQUARE = LANDSCAPE.minLoss
export const MIN_ABS = BEST_ABS.loss

/** The mean error of the best squared-error line: zero (its ∂L/∂b is zero), up to rounding. */
export const BEST_MEAN_ERROR = meanError(BEST.w, BEST.b)

// ---------- the knobs ----------

/** The knobs span the loss map (the same frame as 梯度下降's), two decimals a notch. */
export const W_RANGE = { min: MAP_FRAME.x[0], max: MAP_FRAME.x[1], step: 0.01 } as const
export const B_RANGE = { min: MAP_FRAME.y[0], max: MAP_FRAME.y[1], step: 0.01 } as const
/** Where the knobs start: 梯度下降's start A, the line that slopes the wrong way. */
export const START = { w: STARTS.A.w, b: STARTS.A.b } as const

/** A flat line at the points' mean height: obviously wrong, its errors average to zero. */
export const FLAT = { w: 0, b: Y_MEAN } as const

export const LOSS_GOALS = {
  /** the bottom: within 0.005 of the lowest mean squared error, to three significant figures (sgd.ts uses it) */
  bottom: Number((MIN_SQUARE + 0.005).toPrecision(3)),
} as const

// ---------- the film's outlier ----------

/**
 * The film's far point: point 6 moved up by 3. Its share: against the best line before it moved, the moved point's
 * squared error and the other eleven's together; the same for absolute errors.
 */
export const FILM_OUTLIER = { index: 5, rise: 3 } as const

export function filmOutlier() {
  const ys = YS.slice()
  ys[FILM_OUTLIER.index] += FILM_OUTLIER.rise
  const e = errorsAt(BEST.w, BEST.b, ys)
  const k = FILM_OUTLIER.index
  const othersSq = e.reduce((s, v, i) => (i === k ? s : s + v * v), 0)
  const othersAbs = e.reduce((s, v, i) => (i === k ? s : s + Math.abs(v)), 0)
  return {
    ys,
    errors: e,
    /** the moved point's square ÷ the other eleven squares together */
    squareShare: (e[k] * e[k]) / othersSq,
    /** the same with absolute values */
    absShare: Math.abs(e[k]) / othersAbs,
    /** the best squared-error line once it has moved */
    pulled: bestSquare(ys),
  }
}

export { BEST, lossAt }
