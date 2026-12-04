/*
 * The numbers behind 「梯度下降」 (fit/gradient-descent): a dozen seeded points, a line ŷ = w·x + b, mean squared
 * error, and plain gradient descent on (w, b).
 *
 * Every step the lesson shows is taken by the engine (Linear → mse → backward → sgdStep, see `engineStep`); the
 * closed forms below (loss surface, Hessian, thresholds) are double-precision arithmetic on the same data, used to
 * draw the contours and to say what the steps will do. Tests check the two agree (src/tests/fit-descent.test.ts).
 *
 * Nothing here is typed in by hand except the recipe for the data (seed, range, true line, noise) and the starting
 * points: thresholds, step counts and goal bars are all computed from the data.
 */
import { Linear, mse, rng, sgdStep, tensor } from "@/engine"

// ---------- data ----------

/** The recipe. x spans 0…3, not centred on 0, which is what makes the loss valley long and narrow. */
export const DATA_RECIPE = { seed: 7, n: 12, xFrom: 0, xTo: 3, trueW: 1.5, trueB: 0.5, noise: 0.35 } as const

function makeData() {
  const { seed, n, xFrom, xTo, trueW, trueB, noise } = DATA_RECIPE
  const r = rng(seed)
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i < n; i++) {
    // one point per slice of the range, jittered inside it; two decimals so the table reads cleanly
    const x = xFrom + ((xTo - xFrom) * (i + r.uniform(0.15, 0.85))) / n
    xs.push(round2(x))
    ys.push(round2(trueW * x + trueB + r.normal(0, noise)))
  }
  return { xs, ys }
}

const round2 = (v: number) => Math.round(v * 100) / 100

export const { xs: XS, ys: YS } = makeData()
export const N = XS.length

// ---------- the loss surface, in closed form (double precision) ----------

const mean = (f: (i: number) => number) => {
  let s = 0
  for (let i = 0; i < N; i++) s += f(i)
  return s / N
}
const Sx = mean((i) => XS[i])
const Sxx = mean((i) => XS[i] * XS[i])
const Sy = mean((i) => YS[i])
const Sxy = mean((i) => XS[i] * YS[i])
const Syy = mean((i) => YS[i] * YS[i])

/** L(w, b) = (1/n) Σ (w xᵢ + b − yᵢ)², expanded so a contour grid costs nothing. */
export function lossAt(w: number, b: number): number {
  return w * w * Sxx + 2 * w * b * Sx + b * b - 2 * w * Sxy - 2 * b * Sy + Syy
}

/** ∂L/∂w and ∂L/∂b, the formulas of 推导 B in docs/facts/fit.md. */
export function gradAt(w: number, b: number): { gw: number; gb: number } {
  return { gw: 2 * (w * Sxx + b * Sx - Sxy), gb: 2 * (w * Sx + b - Sy) }
}

/** The Hessian H = (2/n)[[Σx², Σx], [Σx, n]], constant for a line with MSE. */
export const HESSIAN = { ww: 2 * Sxx, wb: 2 * Sx, bb: 2 } as const

function eigen() {
  const { ww: a, wb: c, bb: d } = HESSIAN
  const mid = (a + d) / 2
  const rad = Math.sqrt(((a - d) / 2) ** 2 + c * c)
  const unit = (l: number): [number, number] => {
    const v: [number, number] = [c, l - a]
    const len = Math.hypot(v[0], v[1])
    return [v[0] / len, v[1] / len]
  }
  const max = mid + rad
  const min = mid - rad
  return { max, min, steepDir: unit(max), flatDir: unit(min) }
}

const EIG = eigen()

const det = Sxx - Sx * Sx
/** The lowest point: least squares. */
export const BEST = { w: (Sxy - Sx * Sy) / det, b: Sy - ((Sxy - Sx * Sy) / det) * Sx }

/**
 * What the data says about gradient descent on it (docs/facts/fit.md, rows 4–7):
 * curvature along the steepest and the flattest direction, the learning rate past which it diverges (2/λmax),
 * the best fixed learning rate 2/(λmin + λmax) and the factor it shrinks the distance by each step.
 */
export const LANDSCAPE = {
  steep: EIG.max,
  flat: EIG.min,
  steepDir: EIG.steepDir,
  flatDir: EIG.flatDir,
  /** λmax / λmin: how long and narrow the valley is. */
  ratio: EIG.max / EIG.min,
  /** Above 1/λmax every step overshoots the valley floor along the steepest direction. */
  overshoot: 1 / EIG.max,
  /** Above 2/λmax: diverges. */
  threshold: 2 / EIG.max,
  bestLr: 2 / (EIG.min + EIG.max),
  /** (κ − 1)/(κ + 1): at the best fixed rate, the distance to the bottom shrinks by this each step. */
  bestRate: (EIG.max / EIG.min - 1) / (EIG.max / EIG.min + 1),
  minLoss: lossAt(BEST.w, BEST.b),
} as const

// ---------- one step, taken by the engine ----------

const model = new Linear(1, 1, rng(0), { name: "line" })
const X = tensor(XS, [N, 1])

export interface StepTrace {
  w: number
  b: number
  lr: number
  /** ŷᵢ = w·xᵢ + b */
  pred: number[]
  /** ŷᵢ − yᵢ */
  err: number[]
  loss: number
  gw: number
  gb: number
  /** after the step */
  nextW: number
  nextB: number
}

/**
 * One step of gradient descent on (w, b), every number from the engine. The step-through shows the region below
 * as its code pane, so this is the code the learner reads.
 */
export function engineStep(w: number, b: number, lr: number): StepTrace {
  model.W.data[0] = w
  model.b!.data[0] = b
  // #region fit-step
  model.W.zeroGrad()
  model.b!.zeroGrad()
  const pred = model.forward(X) // ŷ = w·x + b, all points at once
  const loss = mse(pred, YS) // L = mean of (ŷ − y)²
  loss.backward() // fills W.grad (∂L/∂w) and b.grad (∂L/∂b)
  const gw = model.W.grad![0]
  const gb = model.b!.grad![0]
  for (const p of model.parameters()) sgdStep(p.data, p.grad!, lr) // w ← w − η·∂L/∂w, same for b
  // #endregion
  const predArr = Array.from(pred.data)
  return {
    w: Math.fround(w),
    b: Math.fround(b),
    lr,
    pred: predArr,
    err: predArr.map((p, i) => p - YS[i]), // as mse computes it: float32 prediction minus the data's y
    loss: loss.item(),
    gw,
    gb,
    nextW: model.W.data[0],
    nextB: model.b!.data[0],
  }
}

/** The loss at (w, b) as the engine computes it (float32), without stepping. */
export function engineLoss(w: number, b: number): number {
  model.W.data[0] = w
  model.b!.data[0] = b
  return mse(model.forward(X), YS).item()
}

// ---------- runs ----------

/** Past this the run is called diverged and stops: the numbers would only grow until they overflow. */
export const DIVERGED_LOSS = 1e4

export interface Point {
  w: number
  b: number
  loss: number
  gw: number
  gb: number
  /** the learning rate of the step that led here (null at the start) */
  lr: number | null
}

export interface Run {
  points: Point[]
  /** every step so far used the same learning rate */
  sameLr: boolean
  diverged: boolean
}

export function startRun(w: number, b: number): Run {
  const s = engineStep(w, b, 0)
  return { points: [{ w: s.w, b: s.b, loss: s.loss, gw: s.gw, gb: s.gb, lr: null }], sameLr: true, diverged: !(s.loss < DIVERGED_LOSS) }
}

/** `count` more steps at `lr`. Stops at divergence; never produces NaN or Infinity in the points. */
export function advance(run: Run, lr: number, count: number): Run {
  if (run.diverged) return run
  const points = run.points.slice()
  const firstLr = points.find((p) => p.lr !== null)?.lr ?? lr
  let diverged = false
  for (let k = 0; k < count; k++) {
    const last = points[points.length - 1]
    const s = engineStep(last.w, last.b, lr)
    const next = engineStep(s.nextW, s.nextB, 0) // the loss and gradient where the step landed
    if (!(next.loss < DIVERGED_LOSS) || !Number.isFinite(next.w) || !Number.isFinite(next.b) || !Number.isFinite(next.gw) || !Number.isFinite(next.gb)) {
      diverged = true
      break
    }
    points.push({ w: next.w, b: next.b, loss: next.loss, gw: next.gw, gb: next.gb, lr })
  }
  return { points, sameLr: run.sameLr && firstLr === lr, diverged }
}

export function stepsOf(run: Run): number {
  return run.points.length - 1
}

/**
 * Whether the loss went up from `before` to `after` by more than float32 rounding: at the bottom of the valley the
 * engine's loss wobbles in its last bits, which is not the loss going up.
 */
export function rose(before: number, after: number): boolean {
  return after > before + 1e-6 * before
}

/** Steps in a row, at the end of the run, on which the loss went up. */
export function risingSteps(run: Run): number {
  let n = 0
  for (let i = run.points.length - 1; i > 0 && rose(run.points[i - 1].loss, run.points[i].loss); i--) n++
  return n
}

/** Whether the last two steps went in roughly opposite directions (a zigzag). */
export function zigzagging(run: Run): boolean {
  const p = run.points
  if (p.length < 3) return false
  const [a, b, c] = p.slice(-3)
  return (b.w - a.w) * (c.w - b.w) + (b.b - a.b) * (c.b - b.b) < 0
}

// ---------- the setup the lesson uses ----------

/** Starting points. A is the default and the one the goals count from. */
export const STARTS = {
  A: { w: -1, b: 3.5, label: "A", what: "山坡上" },
  B: { w: 3.5, b: 2.5, label: "B", what: "陡的一侧" },
  C: { w: 3.5, b: -2.5, label: "C", what: "谷底远端" },
} as const
export type StartId = keyof typeof STARTS

/** The challenge's default learning rate: small, so the first run crawls. */
export const DEFAULT_LR = 0.03
/** The step-through takes one step from A at this rate (big enough to see the arrow). */
export const DEMO_LR = 0.1
/** The prediction: what happens at this many times the default rate. */
export const PREDICT_FACTOR = 10
export const LR_RANGE = { min: 0.003, max: 1 } as const

/** Steps until the loss first drops below `target`, from (w, b) at a fixed `lr`; Infinity if it never does in `max`. */
export function stepsToReach(w: number, b: number, lr: number, target: number, max: number): number {
  let run = startRun(w, b)
  for (let t = 0; t <= max; t++) {
    const last = run.points[run.points.length - 1]
    if (last.loss < target) return t
    if (run.diverged) return Infinity
    run = advance(run, lr, 1)
  }
  return Infinity
}

/**
 * The three goals' bars, from the data. Goal 3 is as fast as theory allows a fixed learning rate: at the best rate
 * every direction shrinks by `bestRate` per step, so the gap to the lowest loss shrinks by its square, and from A the
 * steps to close it from L(A) − Lmin to `FAST.gap` are ln(ratio) / (2 ln(1/bestRate)), rounded up.
 */
const startLoss = lossAt(STARTS.A.w, STARTS.A.b)
/** Goal 3's bar: within about 0.001 of the lowest loss, rounded to the four decimals the readout shows. */
const fastLoss = Math.floor((LANDSCAPE.minLoss + 0.001) * 1e4) / 1e4
export const GOALS = {
  quick: { steps: 50, loss: 0.1 },
  diverge: { rising: 3 },
  fast: {
    loss: fastLoss,
    steps: Math.ceil(Math.log((startLoss - LANDSCAPE.minLoss) / (fastLoss - LANDSCAPE.minLoss)) / (2 * Math.log(1 / LANDSCAPE.bestRate))),
  },
} as const

/** The values of the slider's 1000 positions (the kit's SliderField with `log`: three significant figures). */
export function sliderValues(min = LR_RANGE.min, max = LR_RANGE.max): number[] {
  const out: number[] = []
  for (let p = 0; p <= 1000; p++) out.push(Math.min(max, Math.max(min, Number((min * (max / min) ** (p / 1000)).toPrecision(3)))))
  return [...new Set(out)]
}
