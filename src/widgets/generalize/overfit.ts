/*
 * The numbers behind 「过拟合」 (generalize/overfitting): points drawn from a smooth curve plus noise, polynomials of
 * every degree from 0 to 11 fitted to them, and the loss of each fit on the points it was fitted to (训练损失) and
 * on a batch of new points drawn the same way (新数据上的损失).
 *
 * Two ways to make a fit more flexible, one per experiment:
 *   - the degree (OverfitLab): for each degree the coefficients that make the training loss smallest, solved
 *     directly (least squares, as fit/loss solves the straight line), on the first n training points;
 *   - training time (TrainLongerLab): an 11th-degree polynomial on the twelve points, trained by plain gradient
 *     descent from all-zero coefficients. Any step count is computed in closed form (gradient descent on a
 *     quadratic, docs/facts/generalize/overfitting.md 推导 E); the tests check it against stepping one by one.
 *
 * Nothing here is typed in by hand except the recipe for the data (seed, curve, noise, counts), the learning rate
 * and the step range: losses, best degrees, goal bars and the numbers the lesson quotes are computed from the data.
 * Everything is double precision.
 */
import { rng } from "@/engine"

// ---------- data ----------

/**
 * The recipe. The first twelve training points sit one per twelfth of 0…1 (jittered inside it, as fit/descent
 * does), so no two crowd together; the rest of the training points, and the new points, fall anywhere in 0…1.
 * x and y are kept to two decimals, so the data can be printed as a table.
 */
export const DATA_RECIPE = { seed: 22, nBase: 12, nMax: 96, nNew: 60, noise: 0.3 } as const

/** The rule the data comes from: one full wave of a sine over 0…1. */
export const truth = (x: number) => Math.sin(2 * Math.PI * x)

const round2 = (v: number) => Math.round(v * 100) / 100

function makeData() {
  const { seed, nBase, nMax, nNew, noise } = DATA_RECIPE
  const r = rng(seed)
  const tx: number[] = []
  const ty: number[] = []
  for (let i = 0; i < nBase; i++) {
    const x = round2((i + r.uniform(0.15, 0.85)) / nBase)
    tx.push(x)
    ty.push(round2(truth(x) + r.normal(0, noise)))
  }
  for (let i = nBase; i < nMax; i++) {
    const x = round2(r.uniform(0, 1))
    tx.push(x)
    ty.push(round2(truth(x) + r.normal(0, noise)))
  }
  const nx: number[] = []
  const ny: number[] = []
  for (let i = 0; i < nNew; i++) {
    const x = round2(r.uniform(0, 1))
    nx.push(x)
    ny.push(round2(truth(x) + r.normal(0, noise)))
  }
  return { tx, ty, nx, ny }
}

const DATA = makeData()
/** All 96 training points; a training set of n points is the first n of them (so 12 ⊂ 24 ⊂ … ⊂ 96). */
export const TRAIN_X: readonly number[] = DATA.tx
export const TRAIN_Y: readonly number[] = DATA.ty
/** The new points: drawn the same way, never used to fit anything. */
export const NEW_X: readonly number[] = DATA.nx
export const NEW_Y: readonly number[] = DATA.ny

export const BASE_N = DATA_RECIPE.nBase
export const MAX_DEGREE = BASE_N - 1
export const DEGREES = Array.from({ length: MAX_DEGREE + 1 }, (_, d) => d)
/** The training-set sizes the experiment offers: 12, 24, …, 96. */
export const N_OPTIONS = Array.from({ length: DATA_RECIPE.nMax / BASE_N }, (_, i) => BASE_N * (i + 1))

// ---------- polynomials ----------

/**
 * The basis: Legendre polynomials P₀ … P_d of t = 2x − 1. Together they make up exactly the polynomials of degree
 * at most d (same curves as 1, x, x², …, x^d), but they keep the arithmetic well conditioned, which the plain
 * powers of x do not.
 */
export function basisRow(x: number, degree: number): number[] {
  const t = 2 * x - 1
  const p = [1, t]
  for (let k = 1; k < degree; k++) p.push(((2 * k + 1) * t * p[k] - k * p[k - 1]) / (k + 1))
  return p.slice(0, degree + 1)
}

export function evalPoly(coef: readonly number[], x: number): number {
  const row = basisRow(x, coef.length - 1)
  let s = 0
  for (let k = 0; k < coef.length; k++) s += coef[k] * row[k]
  return s
}

/** Mean squared error of `coef` on points (xs, ys). */
export function mseOf(coef: readonly number[], xs: readonly number[], ys: readonly number[]): number {
  let s = 0
  for (let i = 0; i < xs.length; i++) s += (evalPoly(coef, xs[i]) - ys[i]) ** 2
  return s / xs.length
}

/** Least squares: the c that makes ‖Ac − y‖ smallest, by Householder QR (A has full column rank here). */
export function leastSquares(A: readonly (readonly number[])[], y: readonly number[]): number[] {
  const m = A.length
  const n = A[0].length
  const R = A.map((row) => row.slice())
  const b = y.slice()
  for (let k = 0; k < n; k++) {
    let norm = 0
    for (let i = k; i < m; i++) norm += R[i][k] ** 2
    norm = Math.sqrt(norm)
    const alpha = R[k][k] > 0 ? -norm : norm
    const v = new Array<number>(m).fill(0)
    for (let i = k; i < m; i++) v[i] = R[i][k]
    v[k] -= alpha
    let vv = 0
    for (let i = k; i < m; i++) vv += v[i] * v[i]
    if (vv === 0) continue
    for (let j = k; j < n; j++) {
      let s = 0
      for (let i = k; i < m; i++) s += v[i] * R[i][j]
      s = (2 * s) / vv
      for (let i = k; i < m; i++) R[i][j] -= s * v[i]
    }
    let s = 0
    for (let i = k; i < m; i++) s += v[i] * b[i]
    s = (2 * s) / vv
    for (let i = k; i < m; i++) b[i] -= s * v[i]
  }
  const c = new Array<number>(n).fill(0)
  for (let k = n - 1; k >= 0; k--) {
    let s = b[k]
    for (let j = k + 1; j < n; j++) s -= R[k][j] * c[j]
    c[k] = s / R[k][k]
  }
  return c
}

export interface Fit {
  degree: number
  /** how many training points it was fitted to */
  n: number
  coef: number[]
  /** mean squared error on those n points */
  train: number
  /** mean squared error on the new points */
  test: number
}

function fit(degree: number, n: number): Fit {
  const xs = TRAIN_X.slice(0, n)
  const ys = TRAIN_Y.slice(0, n)
  const coef = leastSquares(
    xs.map((x) => basisRow(x, degree)),
    ys,
  )
  return { degree, n, coef, train: mseOf(coef, xs, ys), test: mseOf(coef, NEW_X, NEW_Y) }
}

/** Every fit the experiment can show, computed once: FITS.get(n)[degree]. */
const FITS = new Map<number, Fit[]>(N_OPTIONS.map((n) => [n, DEGREES.map((d) => fit(d, n))]))

/** The least-squares fit of `degree` on the first `n` training points (n one of N_OPTIONS). */
export function fitOf(degree: number, n: number): Fit {
  const row = FITS.get(n)
  if (!row || !row[degree]) throw new Error(`no fit for degree ${degree} on ${n} points`)
  return row[degree]
}

/** Training loss at or under this counts as zero: the curve goes through every training point. */
export const ZERO = 1e-9

/** The curve itself, scored the same way: the part of the loss no fit can remove on these points (the noise). */
export const NOISE_FLOOR = {
  train12: TRAIN_X.slice(0, BASE_N).reduce((s, x, i) => s + (truth(x) - TRAIN_Y[i]) ** 2, 0) / BASE_N,
  test: NEW_X.reduce((s, x, i) => s + (truth(x) - NEW_Y[i]) ** 2, 0) / NEW_X.length,
}

// ---------- what the twelve points say ----------

const ON12 = FITS.get(BASE_N)!
const bestOn12 = ON12.reduce((a, f) => (f.test < a.test ? f : a))

/** Rounded up to two decimals (0.104 → 0.11): a bar a fit "gets under". */
const ceil2 = (v: number) => Math.ceil(v * 100 - 1e-9) / 100

/**
 * The lab's three goals, judged from these numbers in one place (OverfitLab's judge):
 *   memorize — twelve points, a curve through every one of them (training loss zero);
 *   good     — twelve points, new-data loss under the bar: the best degree's loss plus a fifth, rounded up;
 *   more     — the 11th degree, kept, with new-data loss under the same bar: only more training points do it.
 */
export const GOALS = {
  memorize: { n: BASE_N, degree: MAX_DEGREE },
  good: { n: BASE_N, bar: ceil2(bestOn12.test * 1.2) },
  more: { degree: MAX_DEGREE, bar: ceil2(bestOn12.test * 1.2) },
} as const

/** The fewest training points (of N_OPTIONS) with which the 11th degree gets under the bar. */
export const MORE_NEEDS = N_OPTIONS.find((n) => fitOf(MAX_DEGREE, n).test < GOALS.more.bar) ?? null

export const SWEEP = {
  /** the fit with the lowest new-data loss on twelve points */
  best: bestOn12,
  /** the degrees that pass the second goal */
  passing: ON12.filter((f) => f.test < GOALS.good.bar).map((f) => f.degree),
  /** degree 1, the straight line: the stiffest fit that still slopes */
  line: ON12[1],
  /** the 11th degree on twelve points: through every point */
  memorized: ON12[MAX_DEGREE],
  /** the 11th degree on all 96 points */
  memorizedMore: fitOf(MAX_DEGREE, DATA_RECIPE.nMax),
}

/** Whether a sequence never goes up (a little slack for rounding). */
export const nonIncreasing = (v: readonly number[]) => v.every((x, i) => i === 0 || x <= v[i - 1] * (1 + 1e-9) + 1e-12)

// ---------- training time: gradient descent on the 11th degree ----------

/**
 * Gradient descent on the twelve points, all twelve coefficients of the 11th degree starting at 0, the same
 * learning rate every step: c ← c − η ∇L, L = mean squared error (the step of 梯度下降).
 */
export const GD = { degree: MAX_DEGREE, n: BASE_N, lr: 0.5, maxSteps: 1_000_000 } as const

const GD_X = TRAIN_X.slice(0, GD.n)
const GD_Y = TRAIN_Y.slice(0, GD.n)
const GD_A = GD_X.map((x) => basisRow(x, GD.degree))
const P = GD.degree + 1

/** H = (2/n) AᵀA and g₀ = (2/n) Aᵀy: the loss is ½cᵀHc − g₀ᵀc + const, its gradient Hc − g₀. */
const GD_H: number[][] = Array.from({ length: P }, (_, i) =>
  Array.from({ length: P }, (_, j) => (2 / GD.n) * GD_A.reduce((s, row) => s + row[i] * row[j], 0)),
)
const GD_G0: number[] = Array.from({ length: P }, (_, i) => (2 / GD.n) * GD_A.reduce((s, row, k) => s + row[i] * GD_Y[k], 0))

/** Eigenvalues and eigenvectors (columns of V) of a symmetric matrix, cyclic Jacobi. */
export function symmetricEigen(M: readonly (readonly number[])[]): { values: number[]; vectors: number[][] } {
  const n = M.length
  const A = M.map((r) => r.slice())
  const V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2
    if (off < 1e-30) break
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q])
        const tt = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(tt * tt + 1)
        const s = tt * c
        for (let k = 0; k < n; k++) {
          const akp = A[k][p]
          const akq = A[k][q]
          A[k][p] = c * akp - s * akq
          A[k][q] = s * akp + c * akq
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k]
          const aqk = A[q][k]
          A[p][k] = c * apk - s * aqk
          A[q][k] = s * apk + c * aqk
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p]
          const vkq = V[k][q]
          V[k][p] = c * vkp - s * vkq
          V[k][q] = s * vkp + c * vkq
        }
      }
  }
  return { values: A.map((r, i) => r[i]), vectors: V }
}

const GD_EIG = symmetricEigen(GD_H)
/** The bottom of the loss (H is invertible: twelve distinct x), per eigen-direction: (uᵢᵀg₀)/λᵢ. */
const GD_STAR = GD_EIG.values.map((l, i) => GD_G0.reduce((s, g, k) => s + g * GD_EIG.vectors[k][i], 0) / l)

/** The curvatures of the loss along its eigen-directions, largest first, and the rate's limit 2/λmax. */
export const GD_CURVATURE = (() => {
  const v = GD_EIG.values.slice().sort((a, b) => b - a)
  return { max: v[0], min: v[v.length - 1], threshold: 2 / v[0] }
})()

/**
 * The coefficients after `steps` steps from zero, in closed form: along eigen-direction i the distance to the
 * bottom is multiplied by (1 − ηλᵢ) every step, so cᵢ(t) = (1 − (1 − ηλᵢ)^t)·cᵢ*.
 */
export function gdCoef(steps: number): number[] {
  const c = new Array<number>(P).fill(0)
  GD_EIG.values.forEach((l, i) => {
    const amount = (1 - Math.pow(1 - GD.lr * l, steps)) * GD_STAR[i]
    for (let k = 0; k < P; k++) c[k] += amount * GD_EIG.vectors[k][i]
  })
  return c
}

/** The same thing one step at a time, the way 梯度下降 takes them (for the tests). */
export function gdIterate(steps: number): number[] {
  const c = new Array<number>(P).fill(0)
  for (let t = 0; t < steps; t++) {
    const g = GD_H.map((row, i) => row.reduce((s, h, j) => s + h * c[j], 0) - GD_G0[i])
    for (let k = 0; k < P; k++) c[k] -= GD.lr * g[k]
  }
  return c
}

export interface GdPoint {
  steps: number
  train: number
  test: number
}

export function gdAt(steps: number): GdPoint {
  const c = gdCoef(steps)
  return { steps, train: mseOf(c, GD_X, GD_Y), test: mseOf(c, NEW_X, NEW_Y) }
}

/** Step counts the training-time picture samples: 0, then evenly on a log scale up to the last step. */
export const GD_STEPS: number[] = (() => {
  const out = new Set<number>([0])
  const per = 40 // samples per factor of ten
  const top = Math.log10(GD.maxSteps)
  for (let i = 0; i <= top * per; i++) out.add(Math.round(10 ** (i / per)))
  return [...out].sort((a, b) => a - b)
})()

export const GD_CURVE: GdPoint[] = GD_STEPS.map(gdAt)

/** The step with the lowest new-data loss (searched step by step: it comes early), and where it all ends. */
export const GD_MARKS = (() => {
  let best = gdAt(0)
  for (let t = 1; t <= 2000; t++) {
    const p = gdAt(t)
    if (p.test < best.test) best = p
  }
  return { best, end: gdAt(GD.maxSteps), start: gdAt(0) }
})()
