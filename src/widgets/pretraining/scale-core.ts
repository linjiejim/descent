/*
 * pretraining/scale: the trained points (public/data/pretraining/scale/runs.json, scripts/data/pretraining/scale-run.py)
 * and everything the page, the film and the tests read from them. A budget here is X = parameters × tokens read;
 * the usual estimate of training compute is C = 6 · X (Kaplan et al. 2020).
 */
import raw from "../../../public/data/pretraining/scale/runs.json"

export interface Point {
  budget: number
  width: number
  params: number
  steps: number
  tokens: number
  losses: number[]
}

export const DATA = raw as unknown as Omit<typeof raw, "points"> & { points: Point[] }
export const BUDGETS = DATA.budgets
export const BUDGET_NAMES = ["小预算", "中预算", "大预算"]
export const WIDTHS = [...new Set(DATA.points.map((p) => p.width))]

export const pointOf = (budget: number, width: number) => DATA.points.find((p) => p.budget === BUDGETS[budget] && p.width === width)!
export const loss = (p: Point) => p.losses.reduce((a, b) => a + b, 0) / p.losses.length
export const best = (budget: number) => WIDTHS.map((w) => pointOf(budget, w)).reduce((a, b) => (loss(b) < loss(a) ? b : a))

export const flops = (p: Point) => 6 * p.params * p.tokens

export interface Fit {
  e: number
  a: number
  alpha: number
  b: number
  beta: number
  /** root mean square distance between the curve and the trained points */
  rmse: number
}

/**
 * L = E + A / N^α + B / D^β (the form Hoffmann et al. 2022 fit), least squares over all trained points: α, β and E
 * tried on a grid, A and B solved exactly for each.
 */
export function fit(points: readonly Point[] = DATA.points): Fit {
  const y = points.map(loss)
  const low = Math.min(...y)
  let out: Fit = { e: 0, a: 0, alpha: 0, b: 0, beta: 0, rmse: Infinity }
  for (let alpha = 0.04; alpha <= 1.2; alpha += 0.02) {
    const u = points.map((p) => (p.params / 1e4) ** -alpha)
    for (let beta = 0.04; beta <= 1.2; beta += 0.02) {
      const v = points.map((p) => (p.tokens / 1e4) ** -beta)
      let uu = 0
      let vv = 0
      let uv = 0
      for (let i = 0; i < y.length; i++) {
        uu += u[i] * u[i]
        vv += v[i] * v[i]
        uv += u[i] * v[i]
      }
      const det = uu * vv - uv * uv
      for (let e = 0; e < low; e += 0.2) {
        let uy = 0
        let vy = 0
        for (let i = 0; i < y.length; i++) {
          uy += u[i] * (y[i] - e)
          vy += v[i] * (y[i] - e)
        }
        const a = (uy * vv - vy * uv) / det
        const b = (vy * uu - uy * uv) / det
        if (!(a > 0 && b > 0)) continue
        let s = 0
        for (let i = 0; i < y.length; i++) s += (y[i] - e - a * u[i] - b * v[i]) ** 2
        const rmse = Math.sqrt(s / y.length)
        if (rmse < out.rmse) out = { e, a, alpha, b, beta, rmse }
      }
    }
  }
  return out
}

/** The fitted curve at N parameters and D tokens. */
export const predict = (f: Fit, params: number, tokens: number) => f.e + f.a * (params / 1e4) ** -f.alpha + f.b * (tokens / 1e4) ** -f.beta

export const wan = (x: number) => (x >= 1e8 ? `${(x / 1e8).toFixed(1)} 亿` : `${(x / 1e4).toFixed(x >= 1e6 ? 0 : 1)} 万`)
export const two = (x: number) => x.toFixed(2)
