import { rng } from "@/engine"

/*
 * The model behind 「正则化与容量」: a curve fitted to noisy points with a growing set of fixed waves.
 *
 * - A hidden curve on [−1, 1] (TARGET_TERMS), 20 or 40 points taken from it with Gaussian noise (NOISE).
 * - Feature j: j = 0 the constant 1; then sin(kπx)/k, cos(kπx)/k for k = 1, 2, 3 … (faster waves, lower ones).
 *   The model with p features is ŷ = Σ_{j<p} c_j φ_j(x): p knobs, the weights c_j.
 * - Fit: minimise (1/n)Σ(ŷ − y)² + λ Σ c_j². λ = 0 is plain least squares; when several weight vectors fit
 *   equally well (p ≥ n, every one passes through every point) it takes the one with the smallest Σ c_j², which
 *   is also where gradient descent started from zero ends up.
 * - Test error: the mean squared error on new points (x uniform on [−1, 1], same noise), as an expectation, so no
 *   test sample is drawn: NOISE² + E_x[(ŷ − y_true)²]. The waves are orthogonal on [−1, 1], so this is exact from
 *   the weights.
 * - Bias and variance: the training x stay where they are, only the noise is drawn again. Both are exact
 *   expectations over infinitely many draws (the fit is linear in y); the experiments also draw 20 of them.
 *
 * Everything is computed through one eigendecomposition of K = ΦΦᵀ (n × n) per feature count, done once per
 * design and kept: after that a fit for any λ and any y costs O(n²). Facts and derivations:
 * docs/facts/generalize/regularization.md.
 */

// ── the data ────────────────────────────────────────────────────────────────────────────────────────────────

/** Standard deviation of the noise on every y. */
export const NOISE = 0.3
export const NOISE_VAR = NOISE * NOISE

/** The hidden curve: a few waves of the same family the model uses (so the model can reach it exactly). */
export const TARGET_TERMS = [
  { k: 1, kind: "sin", a: 0.9 },
  { k: 1, kind: "cos", a: 0.3 },
  { k: 2, kind: "sin", a: 0.45 },
  { k: 3, kind: "cos", a: 0.2 },
  { k: 4, kind: "sin", a: 0.12 },
  { k: 6, kind: "cos", a: 0.06 },
] as const

export function trueCurve(x: number): number {
  let s = 0
  for (const t of TARGET_TERMS) s += t.a * (t.kind === "sin" ? Math.sin(t.k * Math.PI * x) : Math.cos(t.k * Math.PI * x))
  return s
}

/** The training sizes the experiments offer. */
export const SIZES = [20, 40] as const
export type Size = (typeof SIZES)[number]

/**
 * Where the training x sit: the interval cut into n equal cells, point i in cell i's middle, moved left or right
 * by up to one cell (uniform), kept inside [−1, 1], sorted. The seed for each n is, of seeds n·100 … n·100 + 59,
 * the one whose expected test-error peak is closest to the median of the 60 (scripts/data/generalize/
 * regularization_reference.py prints the scan); the peak's height depends a lot on where the points fall.
 */
export const DESIGN_SEEDS: Record<Size, number> = { 20: 2056, 40: 4010 }

/** The 20 noise draws the bias–variance experiment shows; the first is "your data" in the second experiment. */
export const DATA_SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i)
export const YOUR_DATA_SEED = DATA_SEEDS[0]

export function designX(n: number, seed: number): number[] {
  const r = rng(seed)
  const h = 2 / n
  const xs: number[] = []
  for (let i = 0; i < n; i++) xs.push(Math.min(1, Math.max(-1, -1 + (i + 0.5 + r.uniform(-1, 1)) * h)))
  return xs.sort((a, b) => a - b)
}

export function drawY(x: readonly number[], seed: number): number[] {
  const r = rng(seed)
  return x.map((xi) => trueCurve(xi) + r.normal(0, NOISE))
}

// ── the features ────────────────────────────────────────────────────────────────────────────────────────────

/** The most features the experiments go to. */
export const P_MAX = 400

/** Which wave feature j is: k = 0 for the constant, then sin and cos of each k in turn. */
export function waveOf(j: number): { k: number; kind: "const" | "sin" | "cos" } {
  if (j === 0) return { k: 0, kind: "const" }
  return { k: Math.ceil(j / 2), kind: j % 2 === 1 ? "sin" : "cos" }
}

export function feature(j: number, x: number): number {
  const { k, kind } = waveOf(j)
  if (kind === "const") return 1
  return (kind === "sin" ? Math.sin(k * Math.PI * x) : Math.cos(k * Math.PI * x)) / k
}

/** E[φ_j(x)²] for x uniform on [−1, 1]: 1 for the constant, 1/(2k²) for a wave. Different j are orthogonal. */
export function featureEnergy(j: number): number {
  const { k } = waveOf(j)
  return k === 0 ? 1 : 1 / (2 * k * k)
}

/** The hidden curve's weights in the model's own features (a·k, since each wave is divided by k). */
export const TARGET_COEF: Float64Array = (() => {
  const c = new Float64Array(P_MAX)
  for (const t of TARGET_TERMS) c[t.kind === "sin" ? 2 * t.k - 1 : 2 * t.k] = t.a * t.k
  return c
})()

/** The fewest features that can draw the hidden curve exactly: up to the last wave it uses. */
export const TARGET_FEATURES = (() => {
  let last = 0
  for (let j = 0; j < P_MAX; j++) if (TARGET_COEF[j] !== 0) last = j
  return last + 1
})()

/** E[y_true²]: what a model that predicts 0 everywhere misses by, on top of the noise. */
export const TARGET_ENERGY = (() => {
  let s = 0
  for (let j = 0; j < P_MAX; j++) s += featureEnergy(j) * TARGET_COEF[j] * TARGET_COEF[j]
  return s
})()

// ── the knobs the experiments offer ────────────────────────────────────────────────────────────────────────

/** Feature counts on the slider: every one up to 25, round both thresholds, then roughly log-spaced to 400. */
export const P_STOPS: readonly number[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 30, 33, 36, 38, 39, 40, 41, 42, 44, 47, 50, 55,
  60, 70, 80, 100, 120, 150, 200, 250, 300, 400,
]

/** Regularisation strengths on the slider: off, then one per decade. */
export const LAMBDAS: readonly number[] = [0, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1, 10]

/** Below this fraction of the largest eigenvalue of ΦΦᵀ an eigenvalue counts as zero. */
export const ZERO_EIG = 1e-11

// ── a symmetric eigendecomposition (Householder to tridiagonal, then implicit QL; JAMA's tred2/tql2) ─────────

/**
 * Eigenvalues (ascending) and eigenvectors of the symmetric n × n matrix `a` (row-major, not modified).
 * vectors[r * n + i] is component r of eigenvector i.
 */
export function symEig(a: Float64Array, n: number): { values: Float64Array; vectors: Float64Array } {
  const V = new Float64Array(a)
  const d = new Float64Array(n)
  const e = new Float64Array(n)
  const at = (i: number, j: number) => i * n + j

  // tred2
  for (let j = 0; j < n; j++) d[j] = V[at(n - 1, j)]
  for (let i = n - 1; i > 0; i--) {
    let scale = 0
    let h = 0
    for (let k = 0; k < i; k++) scale += Math.abs(d[k])
    if (scale === 0) {
      e[i] = d[i - 1]
      for (let j = 0; j < i; j++) {
        d[j] = V[at(i - 1, j)]
        V[at(i, j)] = 0
        V[at(j, i)] = 0
      }
    } else {
      for (let k = 0; k < i; k++) {
        d[k] /= scale
        h += d[k] * d[k]
      }
      let f = d[i - 1]
      let g = Math.sqrt(h)
      if (f > 0) g = -g
      e[i] = scale * g
      h -= f * g
      d[i - 1] = f - g
      for (let j = 0; j < i; j++) e[j] = 0
      for (let j = 0; j < i; j++) {
        f = d[j]
        V[at(j, i)] = f
        g = e[j] + V[at(j, j)] * f
        for (let k = j + 1; k <= i - 1; k++) {
          g += V[at(k, j)] * d[k]
          e[k] += V[at(k, j)] * f
        }
        e[j] = g
      }
      f = 0
      for (let j = 0; j < i; j++) {
        e[j] /= h
        f += e[j] * d[j]
      }
      const hh = f / (h + h)
      for (let j = 0; j < i; j++) e[j] -= hh * d[j]
      for (let j = 0; j < i; j++) {
        f = d[j]
        g = e[j]
        for (let k = j; k <= i - 1; k++) V[at(k, j)] -= f * e[k] + g * d[k]
        d[j] = V[at(i - 1, j)]
        V[at(i, j)] = 0
      }
    }
    d[i] = h
  }
  for (let i = 0; i < n - 1; i++) {
    V[at(n - 1, i)] = V[at(i, i)]
    V[at(i, i)] = 1
    const h = d[i + 1]
    if (h !== 0) {
      for (let k = 0; k <= i; k++) d[k] = V[at(k, i + 1)] / h
      for (let j = 0; j <= i; j++) {
        let g = 0
        for (let k = 0; k <= i; k++) g += V[at(k, i + 1)] * V[at(k, j)]
        for (let k = 0; k <= i; k++) V[at(k, j)] -= g * d[k]
      }
    }
    for (let k = 0; k <= i; k++) V[at(k, i + 1)] = 0
  }
  for (let j = 0; j < n; j++) {
    d[j] = V[at(n - 1, j)]
    V[at(n - 1, j)] = 0
  }
  V[at(n - 1, n - 1)] = 1
  e[0] = 0

  // tql2
  for (let i = 1; i < n; i++) e[i - 1] = e[i]
  e[n - 1] = 0
  let f = 0
  let tst1 = 0
  const eps = 2 ** -52
  for (let l = 0; l < n; l++) {
    tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l]))
    let m = l
    while (m < n) {
      if (Math.abs(e[m]) <= eps * tst1) break
      m++
    }
    if (m > l) {
      let iter = 0
      do {
        if (++iter > 200) throw new Error("symEig: no convergence")
        let g = d[l]
        let p = (d[l + 1] - g) / (2 * e[l])
        let r = Math.hypot(p, 1)
        if (p < 0) r = -r
        d[l] = e[l] / (p + r)
        d[l + 1] = e[l] * (p + r)
        const dl1 = d[l + 1]
        let h = g - d[l]
        for (let i = l + 2; i < n; i++) d[i] -= h
        f += h
        p = d[m]
        let c = 1
        let c2 = c
        let c3 = c
        const el1 = e[l + 1]
        let s = 0
        let s2 = 0
        for (let i = m - 1; i >= l; i--) {
          c3 = c2
          c2 = c
          s2 = s
          g = c * e[i]
          h = c * p
          r = Math.hypot(p, e[i])
          e[i + 1] = s * r
          s = e[i] / r
          c = p / r
          p = c * d[i] - s * g
          d[i + 1] = h + s * (c * g + s * d[i])
          for (let k = 0; k < n; k++) {
            h = V[at(k, i + 1)]
            V[at(k, i + 1)] = s * V[at(k, i)] + c * h
            V[at(k, i)] = c * V[at(k, i)] - s * h
          }
        }
        p = (-s * s2 * c3 * el1 * e[l]) / dl1
        e[l] = s * p
        d[l] = c * p
      } while (Math.abs(e[l]) > eps * tst1)
    }
    d[l] += f
    e[l] = 0
  }
  // ascending, vectors with them
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y])
  const values = new Float64Array(n)
  const vectors = new Float64Array(n * n)
  order.forEach((src, dst) => {
    values[dst] = d[src]
    for (let k = 0; k < n; k++) vectors[at(k, dst)] = V[at(k, src)]
  })
  return { values, vectors }
}

// ── one design: its features at the training x, and per feature count what every fit needs ─────────────────

export interface Level {
  p: number
  /** eigenvalues of K = ΦΦᵀ, ascending */
  s: Float64Array
  /** eigenvectors, U[r * n + i] */
  U: Float64Array
  /** Uᵀ Φ E Φᵀ U, E = diag(E[φ_j²]): the test error's quadratic part in the eigenbasis */
  M: Float64Array
  /** Uᵀ Φ E c*: its cross term with the hidden curve */
  h: Float64Array
  /** Uᵀ y_true(x): the noiseless data, for the expected fit */
  uf: Float64Array
}

export interface Design {
  n: number
  seed: number
  x: number[]
  /** φ_j(x_i) at [i * P_MAX + j] */
  phi: Float64Array
  levels: Map<number, Level>
}

function buildDesign(n: number, seed: number, stops: readonly number[] = P_STOPS): Design {
  const x = designX(n, seed)
  const phi = new Float64Array(n * P_MAX)
  for (let i = 0; i < n; i++) for (let j = 0; j < P_MAX; j++) phi[i * P_MAX + j] = feature(j, x[i])
  const fx = x.map(trueCurve)
  const K = new Float64Array(n * n)
  const G = new Float64Array(n * n)
  const r = new Float64Array(n)
  const levels = new Map<number, Level>()
  const want = new Set(stops)
  for (let j = 0; j < P_MAX; j++) {
    const ej = featureEnergy(j)
    const cj = TARGET_COEF[j]
    for (let a = 0; a < n; a++) {
      const pa = phi[a * P_MAX + j]
      r[a] += ej * cj * pa
      for (let b = 0; b < n; b++) {
        const pp = pa * phi[b * P_MAX + j]
        K[a * n + b] += pp
        G[a * n + b] += ej * pp
      }
    }
    const p = j + 1
    if (!want.has(p)) continue
    const { values: s, vectors: U } = symEig(K, n)
    // GU, then Uᵀ(GU)
    const GU = new Float64Array(n * n)
    for (let a = 0; a < n; a++)
      for (let i = 0; i < n; i++) {
        let t = 0
        for (let b = 0; b < n; b++) t += G[a * n + b] * U[b * n + i]
        GU[a * n + i] = t
      }
    const M = new Float64Array(n * n)
    const h = new Float64Array(n)
    const uf = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      let th = 0
      let tf = 0
      for (let a = 0; a < n; a++) {
        th += U[a * n + i] * r[a]
        tf += U[a * n + i] * fx[a]
      }
      h[i] = th
      uf[i] = tf
      for (let k = 0; k < n; k++) {
        let t = 0
        for (let a = 0; a < n; a++) t += U[a * n + i] * GU[a * n + k]
        M[i * n + k] = t
      }
    }
    levels.set(p, { p, s, U, M, h, uf })
  }
  return { n, seed, x, phi, levels }
}

const designs = new Map<string, Design>()

/** The design for n training points (built on first use, then kept). */
export function getDesign(n: Size, seed = DESIGN_SEEDS[n]): Design {
  const key = `${n}:${seed}`
  let d = designs.get(key)
  if (!d) {
    d = buildDesign(n, seed)
    designs.set(key, d)
  }
  return d
}

/** A design at any seed (for the seed scan the tests repeat); not cached. */
export const buildDesignAt = (n: number, seed: number, stops: readonly number[] = P_STOPS) => buildDesign(n, seed, stops)

function level(d: Design, p: number): Level {
  const l = d.levels.get(p)
  if (!l) throw new Error(`no level for p = ${p} (n = ${d.n})`)
  return l
}

/** The spectral filter: how much of each eigen-direction of the data a fit with this λ keeps. */
function gain(l: Level, n: number, lambda: number): Float64Array {
  const g = new Float64Array(n)
  const top = l.s[n - 1]
  // directions the data can't see (p < n leaves n − p of them, eigenvalue 0 up to rounding) get nothing, at any λ:
  // Φᵀu = 0 there, so they add nothing to the weights, only rounding noise
  for (let i = 0; i < n; i++) g[i] = l.s[i] > ZERO_EIG * top ? 1 / (l.s[i] + n * lambda) : 0
  return g
}

function quadTest(l: Level, n: number, v: Float64Array): number {
  let q = 0
  let c = 0
  for (let i = 0; i < n; i++) {
    let t = 0
    for (let k = 0; k < n; k++) t += l.M[i * n + k] * v[k]
    q += v[i] * t
    c += v[i] * l.h[i]
  }
  // E_x[(ŷ − y_true)²]; tiny negatives from rounding are zero
  return Math.max(0, q - 2 * c + TARGET_ENERGY)
}

export interface Fit {
  p: number
  lambda: number
  /** mean squared error on the training points */
  train: number
  /** expected mean squared error on new points: NOISE² + E_x[(ŷ − y_true)²] */
  test: number
  /** Σ c_j² */
  norm2: number
  /** the fit in the eigenbasis: c = Φᵀ U v */
  v: Float64Array
}

/** Fit y with the first p features at strength λ. */
export function fitAt(d: Design, p: number, y: readonly number[], lambda: number): Fit {
  const n = d.n
  const l = level(d, p)
  const g = gain(l, n, lambda)
  const v = new Float64Array(n)
  let train = 0
  let norm2 = 0
  for (let i = 0; i < n; i++) {
    let z = 0
    for (let a = 0; a < n; a++) z += l.U[a * n + i] * y[a]
    v[i] = g[i] * z
    train += (l.s[i] * v[i] - z) ** 2
    norm2 += l.s[i] * v[i] * v[i]
  }
  return { p, lambda, train: train / n, test: NOISE_VAR + quadTest(l, n, v), norm2, v }
}

/** The fit's weights c_0 … c_{p−1}. */
export function weightsOf(d: Design, fit: Fit): Float64Array {
  const n = d.n
  const l = level(d, fit.p)
  const alpha = new Float64Array(n)
  for (let a = 0; a < n; a++) {
    let t = 0
    for (let i = 0; i < n; i++) t += l.U[a * n + i] * fit.v[i]
    alpha[a] = t
  }
  const c = new Float64Array(fit.p)
  for (let j = 0; j < fit.p; j++) {
    let t = 0
    for (let a = 0; a < n; a++) t += d.phi[a * P_MAX + j] * alpha[a]
    c[j] = t
  }
  return c
}

export interface Expected {
  p: number
  lambda: number
  /** E_x[(mean fit − y_true)²], the mean fit over infinitely many noise draws */
  bias2: number
  /** E_x of the variance of the fit over noise draws */
  variance: number
  /** NOISE² + bias2 + variance: the test error averaged over noise draws */
  test: number
  /** the mean fit in the eigenbasis (the fit to the noiseless points) */
  vMean: Float64Array
}

/** Bias², variance and the averaged test error at p and λ, exactly (the fit is linear in y, the x stay put). */
export function expectedAt(d: Design, p: number, lambda: number): Expected {
  const n = d.n
  const l = level(d, p)
  const g = gain(l, n, lambda)
  const vMean = new Float64Array(n)
  let variance = 0
  for (let i = 0; i < n; i++) {
    vMean[i] = g[i] * l.uf[i]
    variance += g[i] * g[i] * l.M[i * n + i]
  }
  variance *= NOISE_VAR
  const bias2 = quadTest(l, n, vMean)
  return { p, lambda, bias2, variance, test: NOISE_VAR + bias2 + variance, vMean }
}

/** The fit to the noiseless points: the average of the fits over noise draws. */
export function meanFit(d: Design, p: number, lambda: number): Fit {
  return fitAt(d, p, d.x.map(trueCurve), lambda)
}

// ── curves over the feature count, for the charts ─────────────────────────────────────────────────────────

export interface CurvePoint {
  p: number
  train: number
  test: number
  norm2: number
}

export function errorCurve(d: Design, y: readonly number[], lambda: number): CurvePoint[] {
  return P_STOPS.map((p) => {
    const f = fitAt(d, p, y, lambda)
    return { p, train: f.train, test: f.test, norm2: f.norm2 }
  })
}

export function expectedCurve(d: Design, lambda: number): Expected[] {
  return P_STOPS.map((p) => expectedAt(d, p, lambda))
}

// ── drawing a fit ───────────────────────────────────────────────────────────────────────────────────────────

/**
 * Where curves are drawn: 1001 evenly spaced points across [−1, 1] (step 0.002, five samples a period for the
 * fastest wave, 200 half-periods; a 401-point grid with step 0.005 sat on its zeros) plus the x of both
 * designs' training points, so a curve is sampled exactly at every training point it should pass through.
 * Sorted, so the spacing is not even: look values up with a search, not by index arithmetic.
 */
export const GRID_X = [
  ...new Set([
    ...Array.from({ length: 1001 }, (_, i) => -1 + i / 500),
    ...designX(20, DESIGN_SEEDS[20]),
    ...designX(40, DESIGN_SEEDS[40]),
  ]),
].sort((a, b) => a - b)

let gridPhi: Float64Array | null = null
function gridFeatures(): Float64Array {
  if (!gridPhi) {
    gridPhi = new Float64Array(GRID_X.length * P_MAX)
    GRID_X.forEach((x, i) => {
      for (let j = 0; j < P_MAX; j++) gridPhi![i * P_MAX + j] = feature(j, x)
    })
  }
  return gridPhi
}

/** ŷ on GRID_X for these weights. */
export function curveOf(c: Float64Array): Float64Array {
  const G = gridFeatures()
  const out = new Float64Array(GRID_X.length)
  for (let i = 0; i < GRID_X.length; i++) {
    let t = 0
    for (let j = 0; j < c.length; j++) t += G[i * P_MAX + j] * c[j]
    out[i] = t
  }
  return out
}

export const TRUE_CURVE = GRID_X.map(trueCurve)

/** ŷ at one x. */
export function predict(c: Float64Array, x: number): number {
  let t = 0
  for (let j = 0; j < c.length; j++) t += feature(j, x) * c[j]
  return t
}

// ── the data the experiments use ──────────────────────────────────────────────────────────────────────────

/** Your data: noise draw YOUR_DATA_SEED on the design for n points. */
export function yourData(n: Size): number[] {
  return drawY(getDesign(n).x, YOUR_DATA_SEED)
}

/** The 20 noise draws on the 20-point design. */
export function twentyDraws(): number[][] {
  const d = getDesign(20)
  return DATA_SEEDS.map((s) => drawY(d.x, s))
}
