/*
 * The numbers behind 「从数字到类别」 (generalize/classification): sixty seeded points in three classes on a plane,
 * a linear classifier with one score per class (softmax regression), trained by plain gradient descent on the mean
 * cross-entropy.
 *
 * The training is the engine's (Linear → crossEntropy → backward → SGD, in `train`). Everything the lesson shows
 * afterwards (a point's three scores, its probabilities, its loss, the loss of the whole set when every score is
 * multiplied by a factor) is double-precision arithmetic on the trained weights, with the engine's softmaxRow for the
 * probabilities. Tests check the two agree (classification.test.tsx).
 *
 * Nothing is typed in by hand except the recipe for the data (seed, centres, spread) and the training settings; the
 * example points, the far corner, the losses and the step counts quoted in the text are all computed from them.
 */
import { Linear, SGD, crossEntropy, rng, softmaxRow, tensor } from "@/engine"

// ---------- the data ----------

/** Class names, in label order. */
export const CLASSES = ["A", "B", "C"] as const
export const K = CLASSES.length

/**
 * The recipe: three round clouds of 20 points, centres on a circle of radius 1.6 (A lower left, B lower right, C at
 * the top), each coordinate the centre plus a normal draw with standard deviation 1, rounded to two decimals. The
 * clouds overlap, so no set of straight lines gets every point right.
 */
export const DATA_RECIPE = { seed: 5, perClass: 20, radius: 1.6, spread: 1 } as const

const { radius: R } = DATA_RECIPE
export const CENTRES: readonly [number, number][] = [
  [-R * Math.cos(Math.PI / 6), -R / 2],
  [R * Math.cos(Math.PI / 6), -R / 2],
  [0, R],
]

export interface Point {
  x: number
  y: number
  /** 0 = A, 1 = B, 2 = C */
  label: number
}

const round2 = (v: number) => Math.round(v * 100) / 100

function makeData(): Point[] {
  const { seed, perClass, spread } = DATA_RECIPE
  const r = rng(seed)
  const pts: Point[] = []
  for (let i = 0; i < perClass * K; i++) {
    const label = i % K
    const [cx, cy] = CENTRES[label]
    // x first, then y, both from the same stream
    const x = round2(cx + r.normal(0, spread))
    const y = round2(cy + r.normal(0, spread))
    pts.push({ x, y, label })
  }
  return pts
}

export const POINTS: readonly Point[] = makeData()
export const N = POINTS.length

// ---------- the model and its training ----------

/** One score per class: score_k = W[k][0]·x + W[k][1]·y + b[k]. Nine knobs in all. */
export interface Model {
  /** row k is class k's two weights */
  W: [number, number][]
  b: number[]
}

/**
 * Full-batch gradient descent on the mean cross-entropy over all 60 points, from PyTorch's default initialisation
 * of a Linear(2, 3) (seeded). 600 steps at learning rate 2 bring the gradient under 1e−5: the loss has stopped moving.
 */
export const TRAIN = { initSeed: 105, lr: 2, steps: 600 } as const

export interface TrainRun {
  model: Model
  /** step 0 … steps: the mean cross-entropy before that step's update */
  loss: number[]
  /** step 0 … steps: how many of the 60 points the model got right before that step's update */
  correct: number[]
  /** the length of the gradient after the last step */
  gradNorm: number
}

const toModel = (lin: Linear): Model => ({
  W: Array.from({ length: K }, (_, k) => [lin.W.data[k * 2], lin.W.data[k * 2 + 1]] as [number, number]),
  b: Array.from(lin.b!.data),
})

let run: TrainRun | null = null

/** The lesson's one training run, done once (about 15 ms) and kept. */
export function train(): TrainRun {
  if (run) return run
  const lin = new Linear(2, K, rng(TRAIN.initSeed))
  const opt = new SGD(lin.parameters(), { lr: TRAIN.lr })
  const x = tensor(POINTS.flatMap((p) => [p.x, p.y]), [N, 2])
  const labels = POINTS.map((p) => p.label)
  const loss: number[] = []
  const correct: number[] = []
  for (let s = 0; ; s++) {
    const out = lin.forward(x)
    const l = crossEntropy(out, labels)
    loss.push(l.item())
    let c = 0
    for (let n = 0; n < N; n++) if (argmax([out.data[n * K], out.data[n * K + 1], out.data[n * K + 2]]) === labels[n]) c++
    correct.push(c)
    opt.zeroGrad()
    l.backward()
    if (s === TRAIN.steps) {
      const g = [...lin.W.grad!, ...lin.b!.grad!]
      run = { model: toModel(lin), loss, correct, gradNorm: Math.hypot(...g) }
      return run
    }
    opt.step()
  }
}

/** The trained classifier. */
export const model = () => train().model

// ---------- one point: scores → probabilities → loss ----------

/** The three scores at (x, y), every one multiplied by `scale`. */
export function scoresAt(m: Model, x: number, y: number, scale = 1): number[] {
  return m.W.map(([wx, wy], k) => scale * (wx * x + wy * y + m.b[k]))
}

/** softmax, by the engine's own row function (it subtracts the largest score first, so e^s never overflows). */
export function softmax(s: readonly number[]): number[] {
  const p = new Array<number>(s.length).fill(0)
  softmaxRow(s, p)
  return p
}

/** −ln(probability of `label`), written as log(Σ e^s) − s[label] so it stays finite when that probability underflows. */
export function lossOf(s: readonly number[], label: number): number {
  const max = Math.max(...s)
  let sum = 0
  for (const v of s) sum += Math.exp(v - max)
  return max + Math.log(sum) - s[label]
}

/** The class with the highest score (the first, on a tie). */
export function argmax(s: readonly number[]): number {
  let a = 0
  for (let k = 1; k < s.length; k++) if (s[k] > s[a]) a = k
  return a
}

export interface PointReading {
  scores: number[]
  probs: number[]
  /** the class the model picks */
  pick: number
}

export function readPoint(m: Model, x: number, y: number, scale = 1): PointReading {
  const scores = scoresAt(m, x, y, scale)
  return { scores, probs: softmax(scores), pick: argmax(scores) }
}

// ---------- the whole set ----------

export interface SetReading {
  /** mean cross-entropy over the 60 points */
  loss: number
  correct: number
  /** per point: its own −ln p(its class) */
  losses: number[]
  /** which points the model gets wrong */
  wrong: boolean[]
  /** the part of the summed loss that comes from the points it gets wrong, 0–1 */
  wrongShare: number
}

export function readSet(m: Model, scale = 1, pts: readonly Point[] = POINTS): SetReading {
  const losses: number[] = []
  const wrong: boolean[] = []
  for (const p of pts) {
    const s = scoresAt(m, p.x, p.y, scale)
    losses.push(lossOf(s, p.label))
    wrong.push(argmax(s) !== p.label)
  }
  const total = losses.reduce((a, b) => a + b, 0)
  const fromWrong = losses.reduce((a, l, i) => a + (wrong[i] ? l : 0), 0)
  return { loss: total / pts.length, correct: wrong.filter((w) => !w).length, losses, wrong, wrongShare: total > 0 ? fromWrong / total : 0 }
}

/** ln 3: the loss when every class gets a third. */
export const LN3 = Math.log(3)

// ---------- the examples the text and the film point at ----------

/**
 * The film's and the first experiment's example: of the points the model gets right, the one whose smallest
 * probability is the largest, so all three probabilities are worth looking at.
 */
export function demoIndex(m: Model = model()): number {
  let best = -1
  let bestMin = -1
  POINTS.forEach((p, i) => {
    const r = readPoint(m, p.x, p.y)
    if (r.pick !== p.label) return
    const lo = Math.min(...r.probs)
    if (lo > bestMin) {
      bestMin = lo
      best = i
    }
  })
  return best
}

/** The point the model gets most confidently wrong: the largest loss in the set. */
export function worstIndex(m: Model = model()): number {
  const { losses } = readSet(m)
  return losses.indexOf(Math.max(...losses))
}

// ---------- the first experiment's plane ----------

/** The plane the experiments draw: wide enough to drag well away from every point. */
export const FRAME = { x: [-4.5, 4.5] as [number, number], y: [-4.5, 4.5] as [number, number], step: 0.1 }

/** The corner the prediction asks about: bottom right, far from every point. */
export const FAR = { x: 4.5, y: -4.5 } as const

/** The distance from (x, y) to the nearest of the 60 points. */
export function nearestDistance(x: number, y: number): number {
  return Math.min(...POINTS.map((p) => Math.hypot(p.x - x, p.y - y)))
}

/** The probe's position, snapped to the slider grid (one decimal) and kept on the plane. */
export function snapProbe(v: number): number {
  const c = Math.min(FRAME.x[1], Math.max(FRAME.x[0], v))
  return Math.round(c * 10) / 10
}

// ---------- the second experiment: every score times a factor ----------

/** The factors the second experiment's slider stops at. 1 is the trained model. */
export const SCALES = [0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2, 3, 5, 7, 10] as const
export const SCALE_DEFAULT = SCALES.indexOf(1)
/** The factor the prediction asks about. */
export const PREDICT_SCALE = 3

/** The factor (searched on a fine grid, 0.5–2) at which the set's loss is lowest. */
export function bestScale(m: Model = model()): number {
  let best = 1
  let low = Infinity
  for (let i = 0; i <= 3000; i++) {
    const c = 0.5 + i * 0.0005
    const l = readSet(m, c).loss
    if (l < low) {
      low = l
      best = c
    }
  }
  return best
}

// ---------- the film's knob: class C's bias ----------

/**
 * Accuracy and loss as one knob moves (class C's bias, from the trained value − 4 to + 4), all else as trained:
 * accuracy moves in whole points, the loss smoothly.
 */
export function biasSweep(m: Model = model(), n = 161, span = 4) {
  return Array.from({ length: n }, (_, i) => {
    const d = -span + (2 * span * i) / (n - 1)
    const shifted: Model = { W: m.W, b: m.b.map((v, k) => (k === 2 ? v + d : v)) }
    const r = readSet(shifted)
    return { d, loss: r.loss, correct: r.correct }
  })
}
