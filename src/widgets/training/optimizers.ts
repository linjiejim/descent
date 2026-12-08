/*
 * The numbers behind 「优化器」 (training/optimizers).
 *
 * Experiment 1 walks the narrow valley of 梯度下降 (src/widgets/fit/descent.ts: the same twelve points, the same
 * line, the same mean squared error, the same start A) with three optimizers, every step taken by the engine:
 * Linear → mse → backward → SGD (plain, or with momentum) or AdamW with no weight decay (that is Adam).
 *
 * Experiment 2 is one weight and the engine's AdamW, with weight decay put in two places: added into the gradient
 * (L2) or applied on its own (AdamW). The weight's gradient from the loss is constructed: σ, −σ, σ, −σ…, zero on
 * average, so the decay is the only thing pulling it anywhere.
 *
 * Nothing here is typed in by hand except the settings the lesson chooses to show (a learning rate, a coefficient);
 * step counts, goal bars and limits are computed from the runs and the landscape. Facts: docs/facts/training/
 * optimizers.md. Tests: src/widgets/training/optimizers.test.tsx.
 */
import { AdamW, Linear, SGD, mse, param, rng, tensor, type Optimizer } from "@/engine"
import { f3 } from "@/widgets/fit/format"
import { DIVERGED_LOSS, GOALS, LANDSCAPE, LR_RANGE, N, STARTS, XS, YS, sliderValues } from "@/widgets/fit/descent"

// ---------- experiment 1: three ways down the same valley ----------

export type Method = "gd" | "momentum" | "adam"
export const METHODS: Method[] = ["gd", "momentum", "adam"]
export const METHOD_NAMES: Record<Method, string> = { gd: "梯度下降", momentum: "动量", adam: "Adam" }

export interface Settings {
  method: Method
  /** learning rate */
  lr: number
  /** momentum coefficient (SGD's momentum, Adam's β1); ignored by plain gradient descent */
  beta: number
}

/** The target: 梯度下降's goal 3, the loss within about 0.001 of its lowest value. */
export const BAR = GOALS.fast.loss
/** Every run is computed this many steps. 「稳定在目标线以下」 means below the bar from some step through this one. */
export const HORIZON = 400
/** Adam's second coefficient, fixed at the paper's default (and PyTorch's). */
export const BETA2 = 0.999
export const BETA_RANGE = { min: 0, max: 0.99, step: 0.01 } as const
export { LR_RANGE }

export interface OptPoint {
  w: number
  b: number
  /** the loss here, as the engine computes it (float32) */
  loss: number
  /** the gradient here */
  gw: number
  gb: number
}

export interface OptRun {
  settings: Settings
  /** points[0] is the start; points[k] is where step k landed */
  points: OptPoint[]
  diverged: boolean
  /** the step from which the loss stays below BAR through HORIZON (or through `steps`), or null */
  settled: number | null
}

const X = tensor(XS, [N, 1])

function optimizerFor(params: ReturnType<Linear["parameters"]>, s: Settings): Optimizer {
  if (s.method === "adam") return new AdamW(params, { lr: s.lr, beta1: s.beta, beta2: BETA2, weightDecay: 0 })
  return new SGD(params, { lr: s.lr, momentum: s.method === "momentum" ? s.beta : 0 })
}

/**
 * `steps` steps from `start` with these settings, every one by the engine. Stops early when the loss passes
 * DIVERGED_LOSS or a number stops being finite, so the points never hold NaN or Infinity.
 */
export function optimize(s: Settings, start: { w: number; b: number } = STARTS.A, steps = HORIZON): OptRun {
  const model = new Linear(1, 1, rng(0), { name: "line" })
  model.W.data[0] = start.w
  model.b!.data[0] = start.b
  const params = model.parameters()
  const opt = optimizerFor(params, s)
  const points: OptPoint[] = []
  let diverged = false
  for (let k = 0; k <= steps; k++) {
    opt.zeroGrad()
    const loss = mse(model.forward(X), YS) // the loss where the parameters are now
    loss.backward() // the gradient: ∂L/∂w, ∂L/∂b
    const L = loss.item()
    const w = model.W.data[0]
    const b = model.b!.data[0]
    const gw = model.W.grad![0]
    const gb = model.b!.grad![0]
    if (!(L < DIVERGED_LOSS) || ![w, b, gw, gb].every(Number.isFinite)) {
      diverged = true
      break
    }
    points.push({ w, b, loss: L, gw, gb })
    if (k < steps) opt.step() // the optimizer turns the gradient into a step
  }
  return { settings: s, points, diverged, settled: diverged ? null : settledAt(points) }
}

/** The first index from which every loss to the end is below BAR, or null if the last one isn't. */
export function settledAt(points: OptPoint[]): number | null {
  let s: number | null = null
  for (let i = points.length - 1; i >= 0 && points[i].loss < BAR; i--) s = i
  return s
}

/** How far the first step moved each parameter (null if the run never took one). */
export function firstStep(run: OptRun): { dw: number; db: number } | null {
  const [a, c] = run.points
  if (!a || !c) return null
  return { dw: Math.abs(c.w - a.w), db: Math.abs(c.b - a.b) }
}

/** The run's velocity at each step, read off the engine's own steps: SGD moves p ← p − lr·v, so v = −Δp / lr. */
export function velocities(run: OptRun): { vw: number; vb: number }[] {
  const lr = run.settings.lr
  return run.points.slice(1).map((p, i) => ({ vw: -(p.w - run.points[i].w) / lr, vb: -(p.b - run.points[i].b) / lr }))
}

/** A vector's parts across the valley (the sharply curved direction) and along it (the gently curved one). */
export function acrossAlong(vw: number, vb: number): { across: number; along: number } {
  const [sw, sb] = LANDSCAPE.steepDir
  const [fw, fb] = LANDSCAPE.flatDir
  return { across: vw * sw + vb * sb, along: vw * fw + vb * fb }
}

/**
 * Momentum's own divergence line: with coefficient β the iteration stays bounded while lr·λ < 2(1 + β) in every
 * direction (Goh 2017), so the line is 2(1 + β)/λmax. At β = 0 it is gradient descent's 2/λmax.
 */
export function momentumLimit(beta: number): number {
  return (2 * (1 + beta)) / LANDSCAPE.steep
}

/**
 * The theory's best fixed setting for momentum on a quadratic (Goh 2017):
 * lr = (2 / (√λmin + √λmax))², β = ((√κ − 1)/(√κ + 1))², each direction shrinking by (√κ − 1)/(√κ + 1) a step.
 */
export const MOMENTUM_THEORY = (() => {
  const k = Math.sqrt(LANDSCAPE.ratio)
  return {
    lr: (2 / (Math.sqrt(LANDSCAPE.flat) + Math.sqrt(LANDSCAPE.steep))) ** 2,
    beta: ((k - 1) / (k + 1)) ** 2,
    rate: (k - 1) / (k + 1),
  }
})()

/** Steps to settle under BAR from A with these settings (Infinity if not within HORIZON). */
export function stepsToSettle(s: Settings): number {
  return optimize(s).settled ?? Infinity
}

/** A value computed once, the first time it is asked for (a few dozen runs: not at import, not on every render). */
function once<T>(make: () => T): () => T {
  let v: T | undefined
  return () => (v ??= make())
}

/**
 * The fastest fixed learning rate for plain gradient descent from A, among the slider's values. Below the
 * divergence line the loss only goes down, so settling is crossing; only the band 梯度下降's own search uses is
 * tried (fit/GdNumbers fastestFromA, about 25 runs): the tests check the whole slider.
 */
export const gdFastest = once(() => {
  let best = { lr: LANDSCAPE.bestLr, steps: Infinity }
  for (const lr of sliderValues().filter((v) => v >= 0.85 * LANDSCAPE.bestLr && v < LANDSCAPE.threshold)) {
    const steps = stepsToSettle({ method: "gd", lr, beta: 0 })
    if (steps < best.steps) best = { lr, steps }
  }
  return best
})

/** The first goal's bar: half of gradient descent's best, rounded down. */
export const momentumGoal = () => Math.floor(gdFastest().steps / 2)

/** What the lab opens on, and the prediction asks about: 梯度下降's slow default rate, with momentum 0.9. */
export const DEFAULTS: Settings = { method: "momentum", lr: 0.03, beta: 0.9 }

/** Learning rate / (1 − β): how far momentum can multiply a gradient that never changes. */
export const terminalFactor = (beta: number) => 1 / (1 - beta)

// ---------- the settings the film and the text show ----------

/** The film's examples. Chosen, not computed; every number said about them is. */
export const FILM_SETTINGS = {
  /** 「大了，横着来回跳」: just inside the divergence line */
  zig: { method: "gd", lr: 0.26, beta: 0 },
  /** 「小了，顺着慢慢挪」: 梯度下降's default rate */
  crawl: { method: "gd", lr: 0.03, beta: 0 },
  /** gradient descent at 0.1, and the same rate with momentum 0.6 */
  gd01: { method: "gd", lr: 0.1, beta: 0 },
  mom: { method: "momentum", lr: 0.1, beta: 0.6 },
  /** 「动量系数太大」: still inside lr/(1 − β) < the line, so the film never shows momentum surviving past it */
  wobble: { method: "momentum", lr: 0.012, beta: 0.95 },
  /** Adam's first step against gradient descent's, both at 0.1 (梯度下降's step-through rate) */
  adam01: { method: "adam", lr: 0.1, beta: 0.9 },
} as const satisfies Record<string, Settings>

/**
 * Adam with the paper's default coefficients (β1 0.9, β2 0.999) at its fastest learning rate on the slider. Only a
 * band is searched (about 30 runs); the tests check the whole slider.
 */
export const adamDefaultFastest = once(() => {
  let best = { lr: 0.2, steps: Infinity }
  for (const lr of sliderValues().filter((v) => v >= 0.18 && v <= 0.26)) {
    const steps = stepsToSettle({ method: "adam", lr, beta: 0.9 })
    if (steps < best.steps) best = { lr, steps }
  }
  return best
})

// ---------- experiment 2: where the weight decay goes ----------

export type DecayMode = "l2" | "decoupled"
export const DECAY_NAMES: Record<DecayMode, string> = { l2: "加进梯度（L2）", decoupled: "单独做（AdamW）" }

/** One weight, the engine's AdamW at its default coefficients, decay 0.1 like the course's GPT trainer. */
export const DECAY = { lr: 0.01, wd: 0.1, steps: 2000, w0: 1, sigma: { min: 0.01, max: 100, initial: 10 } } as const

/** The gradient the loss gives the weight at step t (from 0): σ, −σ, σ, −σ… */
export const lossGradient = (sigma: number, t: number) => (t % 2 === 0 ? sigma : -sigma)

/**
 * The weight after every step, from DECAY.w0. L2: the decay term wd·w is added to the gradient and AdamW's own decay
 * is off (this is Adam with L2, PyTorch's Adam(weight_decay=…)). Decoupled: the engine's AdamW with decay wd.
 */
export function decayRun(sigma: number, mode: DecayMode, steps: number = DECAY.steps): number[] {
  const w = param(new Float32Array([DECAY.w0]), [1], "w")
  const opt = new AdamW([w], { lr: DECAY.lr, weightDecay: mode === "decoupled" ? DECAY.wd : 0 })
  const out = [w.data[0]]
  for (let t = 0; t < steps; t++) {
    const g = w.g()
    g[0] = lossGradient(sigma, t) + (mode === "l2" ? DECAY.wd * w.data[0] : 0)
    opt.step()
    out.push(w.data[0])
  }
  return out
}

/** A weight at the end of a decay run: a small non-zero value is said so, not shown as 0.000. */
export const fEnd = (v: number) => (v > 0 && v < 0.001 ? "小于 0.001" : f3(v))

/** AdamW's decay alone, step by step: w·(1 − lr·wd)ᵗ. What the decoupled curve follows, whatever σ is. */
export const decoupledShrink = (t: number) => DECAY.w0 * (1 - DECAY.lr * DECAY.wd) ** t
