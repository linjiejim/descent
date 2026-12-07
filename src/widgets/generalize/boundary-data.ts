/*
 * 决策边界与特征: the lesson's data, its feature sets, and how its classifiers are trained. Plain TypeScript with
 * relative imports, so the training script (scripts/data/generalize/train-boundary.ts, run by node) and the tests use
 * the very same code as the page.
 *
 * The classifier is the one the lesson before this one ends with: each class gets a score, a weighted sum of the
 * features plus a constant (the engine's Linear(d, 2)), softmax turns the two scores into probabilities, and training
 * lowers the mean cross-entropy (the engine's crossEntropy) with AdamW, full batch, from a seeded start. What changes
 * from one experiment to the next is only which numbers the model gets: its features.
 */
import { AdamW, Linear, circles, crossEntropy, moons, rng, spirals, tensor, type Points } from "../../engine/index.ts"

// ---------- the data ----------

export type DatasetId = "circles" | "moons" | "spirals"

/** How the three point sets are drawn: the engine's generators, one seed, 200 points each (100 of each class). */
export const DATA_RECIPE = {
  n: 200,
  seed: 3,
  noise: { circles: 0.05, moons: 0.1, spirals: 0.03 } as Record<DatasetId, number>,
} as const

export const DATASET_ORDER: DatasetId[] = ["circles", "moons", "spirals"]

/** What the page calls each set, and its two classes (label 0, label 1). */
export const DATASETS: Record<DatasetId, { name: string; classes: [string, string] }> = {
  // the engine's circles: label 1 is the disc (radius 0…0.5), label 0 the ring (0.8…1.1)
  circles: { name: "圆环", classes: ["外环", "内圈"] },
  // the engine's moons: label 0 the upper half circle, label 1 the lower one, shifted right and down
  moons: { name: "月牙", classes: ["上面的月牙", "下面的月牙"] },
  spirals: { name: "螺旋", classes: ["一条螺旋", "另一条螺旋"] },
}

const GENERATE: Record<DatasetId, (n: number, noise: number, r: ReturnType<typeof rng>) => Points> = { circles, moons, spirals }

const dataCache = new Map<DatasetId, Points>()
/** The lesson's points for one set: always the same 200 (seeded). */
export function dataset(id: DatasetId): Points {
  let d = dataCache.get(id)
  if (!d) dataCache.set(id, (d = GENERATE[id](DATA_RECIPE.n, DATA_RECIPE.noise[id], rng(DATA_RECIPE.seed))))
  return d
}

/** The engine's spirals turn 3π radians per unit of distance from the centre (angle = 3π·t, radius = t). */
export const SPIRAL_TURN = 3 * Math.PI

// ---------- the features ----------

export type FeatureSetId = "linear" | "quad" | "cubic" | "radius" | "spiral"

export interface FeatureSet {
  /** How the page names the choice. */
  label: string
  /** Each feature, as the page writes it. */
  names: string[]
  /** The features of the point (x₁, x₂). */
  f: (x1: number, x2: number) => number[]
}

/** The phase of a point along the engine's spirals: its angle minus 3π × its distance from the centre. */
export function spiralPhase(x1: number, x2: number): number {
  return Math.atan2(x2, x1) - SPIRAL_TURN * Math.hypot(x1, x2)
}

export const FEATURE_SETS: Record<FeatureSetId, FeatureSet> = {
  /** The two inputs as they are: the boundary is a straight line. */
  linear: { label: "只有 x₁、x₂", names: ["x₁", "x₂"], f: (a, b) => [a, b] },
  /** Plus the three second-degree terms (二次项): x₁², x₁x₂, x₂². */
  quad: { label: "加二次项", names: ["x₁", "x₂", "x₁²", "x₁x₂", "x₂²"], f: (a, b) => [a, b, a * a, a * b, b * b] },
  /** Plus the four third-degree terms as well. */
  cubic: {
    label: "再加三次项",
    names: ["x₁", "x₂", "x₁²", "x₁x₂", "x₂²", "x₁³", "x₁²x₂", "x₁x₂²", "x₂³"],
    f: (a, b) => [a, b, a * a, a * b, b * b, a * a * a, a * a * b, a * b * b, b * b * b],
  },
  /** The film's third number: the squared distance from the centre. */
  radius: { label: "加 x₁² + x₂²", names: ["x₁", "x₂", "x₁² + x₂²"], f: (a, b) => [a, b, a * a + b * b] },
  /** Made from how the spirals were drawn: where a point sits along the turn. Two numbers, nothing else. */
  spiral: {
    label: "螺旋专用",
    names: ["cos(θ − 3πr)", "sin(θ − 3πr)"],
    f: (a, b) => {
      const p = spiralPhase(a, b)
      return [Math.cos(p), Math.sin(p)]
    },
  },
}

/** The feature sets of the second experiment, in its order. */
export const LAB_FEATURES: FeatureSetId[] = ["linear", "quad", "cubic"]

/** Every model the lesson shows: the experiment's nine, plus the two only the film uses. */
export const MODEL_KEYS: [DatasetId, FeatureSetId][] = [
  ...DATASET_ORDER.flatMap((d) => LAB_FEATURES.map((f) => [d, f] as [DatasetId, FeatureSetId])),
  ["circles", "radius"],
  ["spirals", "spiral"],
]

export const modelKey = (d: DatasetId, f: FeatureSetId) => `${d}/${f}`

// ---------- training ----------

/** One setting for every model: start from the seeded init, full batch, AdamW without weight decay. */
export const TRAIN = { initSeed: 1, steps: 600, lr: 0.1, weightDecay: 0 } as const

export interface Trained {
  /** Linear(d, 2): row k holds class k's weights, d numbers each. */
  W: number[][]
  b: number[]
  /** Mean cross-entropy on the 200 points after the last step. */
  loss: number
  /** Share of the 200 points the model puts in their own class. */
  accuracy: number
}

/** The features of every point, as one [n, d] tensor's data. */
export function featureRows(id: DatasetId, fs: FeatureSetId): { X: Float32Array; d: number; n: number } {
  const { points } = dataset(id)
  const f = FEATURE_SETS[fs].f
  const rows = points.map(([a, b]) => f(a, b))
  const d = rows[0].length
  return { X: Float32Array.from(rows.flat()), d, n: rows.length }
}

/** Score the 200 points with the engine's own forward pass: the loss and the share classified right. */
function evaluate(model: Linear, X: Float32Array, n: number, d: number, labels: number[]) {
  const logits = model.forward(tensor(X, [n, d]))
  const loss = crossEntropy(logits, labels).data[0]
  let right = 0
  for (let i = 0; i < n; i++) if ((logits.data[2 * i + 1] > logits.data[2 * i] ? 1 : 0) === labels[i]) right++
  return { loss, accuracy: right / n }
}

/**
 * Train one classifier with the course's engine. `snapshots` lists steps at which to keep a copy of the weights
 * (step 0 is the start). Deterministic: the same call gives the same numbers, bit for bit.
 */
export function trainModel(id: DatasetId, fs: FeatureSetId, opts: { steps?: number; snapshots?: number[] } = {}): Trained & { snaps: { step: number; W: number[][]; b: number[] }[] } {
  const steps = opts.steps ?? TRAIN.steps
  const { X, d, n } = featureRows(id, fs)
  const { labels } = dataset(id)
  const model = new Linear(d, 2, rng(TRAIN.initSeed))
  const opt = new AdamW(model.parameters(), { lr: TRAIN.lr, weightDecay: TRAIN.weightDecay })
  const x = tensor(X, [n, d])
  const snaps: { step: number; W: number[][]; b: number[] }[] = []
  const keep = (step: number) => {
    if (opts.snapshots?.includes(step)) snaps.push({ step, ...weightsOf(model, d) })
  }
  keep(0)
  for (let s = 1; s <= steps; s++) {
    opt.zeroGrad()
    crossEntropy(model.forward(x), labels).backward()
    opt.step()
    keep(s)
  }
  return { ...weightsOf(model, d), ...evaluate(model, X, n, d, labels), snaps }
}

function weightsOf(model: Linear, d: number) {
  const w = Array.from(model.W.data)
  return { W: [w.slice(0, d), w.slice(d, 2 * d)], b: Array.from(model.b!.data) }
}

// ---------- the best any straight line can do ----------

/**
 * The most points any straight line puts on their own side (either side may be either class), exactly: the order of
 * the points along a direction only changes at directions square to the segment between two points, so trying one
 * direction between each pair of neighbouring critical directions, and every cut along it, tries every line. About
 * 20 000 directions × 200 points: well under a second in node, so the result is stored by the training script.
 */
export function bestLineRight(id: DatasetId): number {
  const { points, labels } = dataset(id)
  const n = points.length
  const crit: number[] = []
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = Math.atan2(points[j][1] - points[i][1], points[j][0] - points[i][0]) + Math.PI / 2
      crit.push(((a % Math.PI) + Math.PI) % Math.PI)
    }
  crit.sort((u, v) => u - v)
  crit.push(crit[0] + Math.PI)
  const ones = labels.filter((l) => l === 1).length
  const zeros = n - ones
  let best = 0
  for (let k = 0; k + 1 < crit.length; k++) {
    if (crit[k + 1] - crit[k] < 1e-12) continue
    const a = (crit[k] + crit[k + 1]) / 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const order = points.map(([x, y], i) => [x * c + y * s, labels[i]] as [number, number]).sort((u, v) => u[0] - v[0])
    let l1 = 0
    let l0 = 0
    for (let m = 0; m <= n; m++) {
      best = Math.max(best, l1 + zeros - l0, l0 + ones - l1)
      if (m < n) {
        if (order[m][1] === 1) l1++
        else l0++
      }
    }
  }
  return best
}
