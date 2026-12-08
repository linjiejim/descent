/*
 * The numbers behind 「小批量与随机性」 (fit/sgd): the same twelve points, line ŷ = w·x + b and mean squared error as
 * 梯度下降 (descent.ts), but each step looks at a few of the points only.
 *
 * Two things are computed here.
 *   1. The spread of a mini-batch's gradient (the first experiment): at a spot (w, b), the gradient of the loss on
 *      every possible batch of B points, all C(12, B) of them. Each point's gradient is taken by the engine; a
 *      batch's gradient is their mean (the loss on a batch is the mean over its points, and the gradient is linear),
 *      which the tests check against the engine run on the batch itself.
 *   2. A training run (the second experiment and the film): every epoch the twelve points are shuffled with the
 *      run's seeded rng and cut into batches of B; each batch is one step, taken by the engine (Linear → mse →
 *      backward → sgdStep). After every step the loss on all twelve points is recorded, which is what is plotted and
 *      judged. The learning rate is either fixed or decays linearly to 1% of where it started.
 *
 * `trainFast` is the same run in double-precision closed form, for sweeps over hundreds of settings in the tests
 * and the Deeper's statements; the tests check it agrees with the engine's run.
 *
 * Nothing is typed in by hand except the setup: the batch sizes (the divisors of 12), the budget of 20 epochs, the
 * record's settings and seed, the slider's range, the decay's end (1%, as Goodfellow et al. §8.3.1 suggest).
 */
import { Linear, mse, rng, sgdStep, tensor } from "@/engine"
import { BEST, DEMO_LR, DIVERGED_LOSS, LANDSCAPE, N, STARTS, XS, YS, advance, engineStep, startRun } from "./descent"
import { LOSS_GOALS } from "./loss"

// ---------- the setup ----------

/** Batch sizes the experiments offer: the divisors of 12, so every epoch is whole batches. 12 is full batch. */
export const BATCH_SIZES = [1, 2, 3, 4, 6, 12] as const
export type BatchSize = (typeof BATCH_SIZES)[number]

/** The training budget: every point is looked at this many times (an epoch is one pass over all twelve). */
export const EPOCHS = 20

/** With decay on, the rate falls linearly from where it starts to this fraction of it at the last step. */
export const DECAY_TO = 0.01

/** The learning-rate slider. */
export const LR_RANGE = { min: 0.01, max: 0.5 } as const

/** The values of the slider's 1001 positions (the kit's SliderField with `log`: three significant figures), each once. */
export function rateValues(min: number = LR_RANGE.min, max: number = LR_RANGE.max): number[] {
  const out: number[] = []
  for (let p = 0; p <= 1000; p++) out.push(Math.min(max, Math.max(min, Number((min * (max / min) ** (p / 1000)).toPrecision(3)))))
  return [...new Set(out)]
}

export interface Settings {
  batch: BatchSize
  lr: number
  decay: boolean
  seed: number
}

/** The training run that went wrong: one point per step, a fixed rate the full batch would be happy with. */
export const RECORD: Settings = { batch: 1, lr: 0.1, decay: false, seed: 3 }

/** The bar: the same 「谷底」 as 损失 (fit/loss), within 0.005 of the lowest mean squared error. */
export const BAR = LOSS_GOALS.bottom
export const MIN_LOSS = LANDSCAPE.minLoss

export const START = STARTS.A

// ---------- one point's gradient, one batch's gradient ----------

const model = new Linear(1, 1, rng(0), { name: "line" })

export interface BatchStep {
  /** the batch's loss and gradient at (w, b) */
  loss: number
  gw: number
  gb: number
  /** after the step */
  nextW: number
  nextB: number
}

/**
 * One step of gradient descent that looks only at the points `idx`: the engine's forward, mean squared error,
 * backward and update, on those points' rows.
 */
export function engineBatchStep(w: number, b: number, idx: readonly number[], lr: number): BatchStep {
  model.W.data[0] = w
  model.b!.data[0] = b
  const X = tensor(
    idx.map((i) => XS[i]),
    [idx.length, 1],
  )
  const Y = idx.map((i) => YS[i])
  // #region fit-batch-step
  model.W.zeroGrad()
  model.b!.zeroGrad()
  const pred = model.forward(X) // ŷ = w·x + b, only the batch's points
  const loss = mse(pred, Y) // the mean of (ŷ − y)² over the batch
  loss.backward() // its gradient: an estimate of the gradient on all the points
  const gw = model.W.grad![0]
  const gb = model.b!.grad![0]
  for (const p of model.parameters()) sgdStep(p.data, p.grad!, lr) // w ← w − η·∂L/∂w, same for b
  // #endregion
  return { loss: loss.item(), gw, gb, nextW: model.W.data[0], nextB: model.b!.data[0] }
}

export interface Grad {
  gw: number
  gb: number
}

/** The gradient of the loss on point i alone, by the engine: 2(ŷᵢ − yᵢ)·(xᵢ, 1). */
export function pointGrad(w: number, b: number, i: number): Grad {
  const s = engineBatchStep(w, b, [i], 0)
  return { gw: s.gw, gb: s.gb }
}

/** Every k-subset of 0…n−1, in lexicographic order. */
export function combinations(n: number, k: number): number[][] {
  const out: number[][] = []
  const pick: number[] = []
  const rec = (from: number) => {
    if (pick.length === k) {
      out.push(pick.slice())
      return
    }
    for (let i = from; i <= n - (k - pick.length); i++) {
      pick.push(i)
      rec(i + 1)
      pick.pop()
    }
  }
  rec(0)
  return out
}

export interface Spread {
  /** the gradient on all twelve points (the engine's) */
  full: Grad
  /** the gradient on each possible batch of B points */
  batches: Grad[]
  /** root mean square distance of the batches' gradients from the full one: how far a batch is off, typically */
  rms: number
  /** the mean of all the batches' gradients (equals `full`: the estimate is unbiased) */
  mean: Grad
  /** how many batches point downhill for all twelve points (their gradient has a positive dot product with the full one); null where the full gradient is zero */
  downhill: number | null
}

const spreadCache = new Map<string, Spread>()

/** The gradient of every batch of `B` points at (w, b), and how much they scatter round the full gradient. */
export function spread(w: number, b: number, B: BatchSize): Spread {
  const key = `${w},${b},${B}`
  const hit = spreadCache.get(key)
  if (hit) return hit
  const points = Array.from({ length: N }, (_, i) => pointGrad(w, b, i))
  const full = engineStep(w, b, 0)
  const batches = combinations(N, B).map((c) => {
    let gw = 0
    let gb = 0
    for (const i of c) {
      gw += points[i].gw
      gb += points[i].gb
    }
    return { gw: gw / B, gb: gb / B }
  })
  let sw = 0
  let sb = 0
  let ss = 0
  for (const g of batches) {
    sw += g.gw
    sb += g.gb
    ss += (g.gw - full.gw) ** 2 + (g.gb - full.gb) ** 2
  }
  const zero = Math.hypot(full.gw, full.gb) < 1e-4
  const out: Spread = {
    full: { gw: full.gw, gb: full.gb },
    batches,
    rms: Math.sqrt(ss / batches.length),
    mean: { gw: sw / batches.length, gb: sb / batches.length },
    downhill: zero ? null : batches.filter((g) => g.gw * full.gw + g.gb * full.gb > 0).length,
  }
  spreadCache.set(key, out)
  return out
}

/**
 * Where the first experiment looks: the start A, a spot half way down (where full-batch gradient descent from A
 * at the step-through's rate first brings the loss under 0.5), and the bottom.
 */
export const SPOTS = (() => {
  const run = advance(startRun(STARTS.A.w, STARTS.A.b), DEMO_LR, 200)
  const k = run.points.findIndex((p) => p.loss < 0.5)
  const mid = run.points[k]
  return {
    A: { w: STARTS.A.w, b: STARTS.A.b, label: "起点 A", steps: 0 },
    mid: { w: mid.w, b: mid.b, label: "半路上", steps: k },
    bottom: { w: BEST.w, b: BEST.b, label: "谷底", steps: Infinity },
  } as const
})()
export type SpotId = keyof typeof SPOTS
export const SPOT_ORDER: SpotId[] = ["A", "mid", "bottom"]

/** The spread of a batch of B, relative to a batch of 1, when B points are drawn without repeats from n: √((n − B) / ((n − 1)·B)). */
export const spreadRatio = (B: number, n = N) => Math.sqrt((n - B) / ((n - 1) * B))

// ---------- a training run ----------

/** The learning rate of step k (from 0) of a run of K steps. */
export function rateAt(s: Pick<Settings, "lr" | "decay">, k: number, K: number): number {
  if (!s.decay || K <= 1) return s.lr
  return s.lr * (1 - (1 - DECAY_TO) * (k / (K - 1)))
}

export const stepsPerEpoch = (B: number) => N / B

export interface RunPoint {
  w: number
  b: number
  /** the loss on all twelve points */
  loss: number
}

export interface SgdRun {
  settings: Settings
  epochs: number
  /** the start, then where each step landed */
  points: RunPoint[]
  /** the points each step looked at */
  batches: number[][]
  /** the rate each step used */
  rates: number[]
  stepsPerEpoch: number
  /** the run stopped early: the loss passed DIVERGED_LOSS or a number stopped being finite */
  diverged: boolean
}

/** The batches of one run: each epoch, the twelve points shuffled by the run's rng and cut into runs of B. */
export function batchOrder(batch: number, seed: number, epochs: number): number[][] {
  const r = rng(seed)
  const out: number[][] = []
  for (let e = 0; e < epochs; e++) {
    const order = r.shuffle(Array.from({ length: N }, (_, i) => i))
    for (let s = 0; s < N; s += batch) out.push(order.slice(s, s + batch))
  }
  return out
}

const runCache = new Map<string, SgdRun>()

/** A training run from A, every step by the engine. Stops at divergence; never puts NaN or Infinity in the points. */
export function train(s: Settings, epochs = EPOCHS): SgdRun {
  const key = `${s.batch},${s.lr},${s.decay},${s.seed},${epochs}`
  const hit = runCache.get(key)
  if (hit) return hit
  const batches = batchOrder(s.batch, s.seed, epochs)
  const K = batches.length
  const first = engineStep(START.w, START.b, 0)
  const points: RunPoint[] = [{ w: first.w, b: first.b, loss: first.loss }]
  const rates: number[] = []
  let diverged = false
  for (let k = 0; k < K; k++) {
    const last = points[points.length - 1]
    const lr = rateAt(s, k, K)
    const step = engineBatchStep(last.w, last.b, batches[k], lr)
    const after = engineStep(step.nextW, step.nextB, 0).loss
    if (!(after < DIVERGED_LOSS) || !Number.isFinite(step.nextW) || !Number.isFinite(step.nextB)) {
      diverged = true
      break
    }
    points.push({ w: step.nextW, b: step.nextB, loss: after })
    rates.push(lr)
  }
  const run: SgdRun = { settings: s, epochs, points, batches: batches.slice(0, rates.length), rates, stepsPerEpoch: stepsPerEpoch(s.batch), diverged }
  if (runCache.size > 400) runCache.clear()
  runCache.set(key, run)
  return run
}

/** The same run in double precision, closed form, no engine: for sweeps. Returns the losses after each step. */
export function trainFast(s: Settings, epochs = EPOCHS): { losses: number[]; w: number; b: number; diverged: boolean } {
  const batches = batchOrder(s.batch, s.seed, epochs)
  const K = batches.length
  let w: number = START.w
  let b: number = START.b
  const losses = [lossAtFast(w, b)]
  for (let k = 0; k < K; k++) {
    let gw = 0
    let gb = 0
    for (const i of batches[k]) {
      const e = w * XS[i] + b - YS[i]
      gw += 2 * e * XS[i]
      gb += 2 * e
    }
    const lr = rateAt(s, k, K)
    w -= (lr * gw) / batches[k].length
    b -= (lr * gb) / batches[k].length
    const L = lossAtFast(w, b)
    if (!(L < DIVERGED_LOSS)) return { losses, w, b, diverged: true }
    losses.push(L)
  }
  return { losses, w, b, diverged: false }
}

function lossAtFast(w: number, b: number) {
  let s = 0
  for (let i = 0; i < N; i++) s += (w * XS[i] + b - YS[i]) ** 2
  return s / N
}

// ---------- judging a run ----------

export interface Verdict {
  steps: number
  final: RunPoint
  /** the lowest and the highest loss after the steps of the last epoch */
  lastEpoch: { min: number; max: number } | null
  /** every step of the last epoch ended under the bar */
  pass: boolean
  /**
   * what the whole curve did, by its readings alone (not why): stopped at divergence; under the bar all last epoch;
   * going up on the whole; still coming down; or neither, going up and down
   */
  state: "diverged" | "settled" | "climbing" | "short" | "bouncing"
}

/** One place that says what a run did: the goal and the note both read it. */
export function judge(run: SgdRun): Verdict {
  const steps = run.points.length - 1
  const final = run.points[run.points.length - 1]
  if (run.diverged) return { steps, final, lastEpoch: null, pass: false, state: "diverged" }
  const losses = run.points.slice(1).map((p) => p.loss)
  const last = losses.slice(-run.stepsPerEpoch)
  const lastEpoch = { min: Math.min(...last), max: Math.max(...last) }
  const pass = lastEpoch.max < BAR
  // the gap above the lowest loss, averaged over the last two epochs against three epochs a few epochs back (averages,
  // so one lucky step decides nothing)
  const spe = run.stepsPerEpoch
  const E = run.epochs
  const gapMean = (from: number, to: number) => {
    const g = losses.slice(from * spe, to * spe).map((x) => x - MIN_LOSS)
    return g.reduce((x, y) => x + y, 0) / g.length
  }
  const [early, late] = [gapMean(E - 7, E - 4), gapMean(E - 2, E)]
  // the end of the curve decides first, step by step over the last two epochs (at least six steps): every step up is
  // still climbing, not one step up is still a descent. Only a mixed tail falls back on the averages above.
  const tail = losses.slice(-Math.max(2 * spe, 6))
  const noRise = tail.every((x, k) => k === 0 || x <= tail[k - 1])
  const noDrop = tail.every((x, k) => k === 0 || x >= tail[k - 1])
  const half = Math.floor(tail.length / 2)
  const tailMean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  const tailUp = tailMean(tail.slice(half)) > tailMean(tail.slice(0, half))
  const state = pass
    ? "settled"
    : noDrop
      ? "climbing"
      : noRise
        ? "short"
        : late > 1.5 * early && late > 2 * (BAR - MIN_LOSS)
          ? "climbing"
          : late < 0.75 * early && !tailUp
            ? "short"
            : "bouncing"
  return { steps, final, lastEpoch, pass, state }
}

/** The run the reader is shown first: the record, as trained. */
export const RECORD_RUN = () => train(RECORD)
