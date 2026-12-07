/*
 * The numbers behind 「损失」 (fit/loss): the same twelve points as 梯度下降 (descent.ts), a line ŷ = w·x + b, and
 * three ways to turn its twelve errors (ŷᵢ − yᵢ) into one number: their plain mean, the mean of their absolute
 * values, the mean of their squares. The last is 均方误差 (mean squared error), the loss the next lesson descends.
 *
 * Everything is double-precision arithmetic on the data, done where it is shown; tests (loss.test.tsx) check the
 * mean squared error against the engine's `mse`, the best lines against brute-force searches, and every number the
 * text and the film quote. Nothing is typed in by hand except the setup: the slider ranges, the goals' margins,
 * which point the second experiment moves and by how much.
 */
import { BEST, LANDSCAPE, N, STARTS, XS, YS, lossAt } from "./descent"
import { MAP_FRAME } from "./plots"

// ---------- three ways to make one number of twelve errors ----------

export type Method = "signed" | "abs" | "square"

export const METHODS: Record<Method, { label: string; name: string }> = {
  signed: { label: "直接平均", name: "误差直接平均" },
  abs: { label: "绝对值平均", name: "平均绝对误差" },
  square: { label: "平方平均", name: "均方误差" },
}
export const METHOD_ORDER: Method[] = ["signed", "abs", "square"]

/** ŷᵢ − yᵢ for every point: positive where the line is above the point. */
export function errorsAt(w: number, b: number, ys: readonly number[] = YS): number[] {
  return XS.map((x, i) => w * x + b - ys[i])
}

const mean = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length

export const meanError = (w: number, b: number, ys: readonly number[] = YS) => mean(errorsAt(w, b, ys))
export const meanAbsError = (w: number, b: number, ys: readonly number[] = YS) => mean(errorsAt(w, b, ys).map(Math.abs))
export const meanSqError = (w: number, b: number, ys: readonly number[] = YS) => mean(errorsAt(w, b, ys).map((e) => e * e))

export function lossOf(method: Method, w: number, b: number, ys: readonly number[] = YS): number {
  return method === "signed" ? meanError(w, b, ys) : method === "abs" ? meanAbsError(w, b, ys) : meanSqError(w, b, ys)
}

export const X_MEAN = mean(XS)
export const Y_MEAN = mean(YS)

// ---------- the best line under each ----------

export interface Line {
  w: number
  b: number
}

/** Least squares in closed form: w = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)², b = ȳ − w·x̄ (推导 in docs/facts/fit/loss.md). */
export function bestSquare(ys: readonly number[] = YS): Line {
  const yBar = mean(ys)
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < N; i++) {
    sxy += (XS[i] - X_MEAN) * (ys[i] - yBar)
    sxx += (XS[i] - X_MEAN) ** 2
  }
  const w = sxy / sxx
  return { w, b: yBar - w * X_MEAN }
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

/** How close the best squared-error line comes to any point: it passes through none of them. */
export const NEAREST = Math.min(...errorsAt(BEST.w, BEST.b).map(Math.abs))

/** The best a line through two of the points can do on mean squared error: worse than the bottom. */
export const THROUGH_TWO = (() => {
  let best = { loss: Infinity, through: [0, 1] as [number, number] }
  for (let i = 0; i < N; i++)
    for (let j = i + 1; j < N; j++) {
      const w = (YS[j] - YS[i]) / (XS[j] - XS[i])
      const loss = meanSqError(w, YS[i] - w * XS[i])
      if (loss < best.loss) best = { loss, through: [i, j] }
    }
  return best
})()

// ---------- the first experiment: two knobs ----------

/** The knobs span the loss map (the same frame as 梯度下降's), two decimals a notch. */
export const W_RANGE = { min: MAP_FRAME.x[0], max: MAP_FRAME.x[1], step: 0.01 } as const
export const B_RANGE = { min: MAP_FRAME.y[0], max: MAP_FRAME.y[1], step: 0.01 } as const
/** Where the knobs start: 梯度下降's start A, the line that slopes the wrong way. */
export const START = { w: STARTS.A.w, b: STARTS.A.b } as const

/** A flat line at the points' mean height: obviously wrong, its errors average to zero. */
export const FLAT = { w: 0, b: Y_MEAN } as const

export const LOSS_GOALS = {
  /** a first bar on the mean squared error */
  rough: 0.5,
  /** the bottom: within 0.005 of the lowest mean squared error, to three significant figures */
  bottom: Number((MIN_SQUARE + 0.005).toPrecision(3)),
  /** a line sloping down (w < 0) whose errors still average to within ±zero */
  zero: 0.01,
} as const

/** The goals, judged in one place from (w, b). */
export function judgeKnobs(w: number, b: number) {
  const sq = meanSqError(w, b)
  const signed = meanError(w, b)
  return {
    rough: sq < LOSS_GOALS.rough,
    bottom: sq < LOSS_GOALS.bottom,
    zero: w < 0 && Math.abs(signed) < LOSS_GOALS.zero,
    sq,
    signed,
  }
}

/** The values a knob takes: min + k·step, rounded to the step's two decimals (as the slider produces them). */
export function knobValues(r: { min: number; max: number; step: number }): number[] {
  const out: number[] = []
  const n = Math.round((r.max - r.min) / r.step)
  for (let k = 0; k <= n; k++) out.push(Math.round((r.min + k * r.step) * 100) / 100)
  return out
}

// ---------- the second experiment: one point moved far ----------

/** The rightmost point, dragged down by up to 5 (y from 4.93 to −0.07): far outside the noise (0.35). */
export const OUTLIER = { index: N - 1, max: 5, step: 0.1 } as const

export function droppedYs(drop: number): number[] {
  const ys = YS.slice()
  ys[OUTLIER.index] -= drop
  return ys
}

export function outlierFits(drop: number): { square: Line; abs: AbsFit } {
  const ys = droppedYs(drop)
  return { square: bestSquare(ys), abs: bestAbs(ys) }
}

/** The drops the slider produces: 0, 0.1 … 5. */
export const DROPS = Array.from({ length: Math.round(OUTLIER.max / OUTLIER.step) + 1 }, (_, k) => Math.round(k * OUTLIER.step * 10) / 10)

/**
 * Where the absolute-error line stops moving: once the point is below the line it ends up on, the point's term in
 * the loss is (line − y), whose dependence on y is a constant, so the best (w, b) no longer depends on how far down
 * it is. That line is the one at the slider's far end; the point crosses it at this drop.
 */
export const ABS_FINAL = outlierFits(OUTLIER.max).abs
export const ABS_SETTLES = YS[OUTLIER.index] - (ABS_FINAL.w * XS[OUTLIER.index] + ABS_FINAL.b)
export const SQUARE_FINAL = outlierFits(OUTLIER.max).square

/**
 * Before it stops, the absolute-error line turns faster than the squared-error one. At the start it passes through
 * the moved point and one other (the pivot); until the drop reaches ABS_SETTLES it keeps passing through both, so
 * it turns about the pivot: its slope falls by 1 / (x_moved − x_pivot) per unit of drop. The squared-error slope
 * falls by (x_moved − x̄) / Σ(x − x̄)² per unit (推导 G). The tests check both against every slider value.
 */
export const ABS_PIVOT = BEST_ABS.through[0] === OUTLIER.index ? BEST_ABS.through[1] : BEST_ABS.through[0]
export const ABS_RATE = 1 / (XS[OUTLIER.index] - XS[ABS_PIVOT])
export const SQUARE_RATE = (XS[OUTLIER.index] - X_MEAN) / XS.reduce((s, x) => s + (x - X_MEAN) ** 2, 0)
/** The point the turning line reaches at ABS_SETTLES, the other one the final line passes through. */
export const ABS_MEETS = ABS_FINAL.through[0] === ABS_PIVOT ? ABS_FINAL.through[1] : ABS_FINAL.through[0]

// ---------- the film's outlier: a different point, moved up ----------

/**
 * The film shows a far point with another point and direction than the experiment (point 6 up by 3), so it shows
 * the rule without answering the prediction. Its share: against the best line before it moved, the moved point's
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
