/*
 * The lesson's model: a ReLU network from the course engine (MLP, tensor version), trained to split two kinds of
 * points. Everything the experiment, the text and the film show comes from here: the data, the training, the
 * pieces and creases (regions.ts), the goals.
 *
 * Training is full-batch Adam (the engine's AdamW with no weight decay) on the mean binary cross-entropy of the
 * one output, for TRAIN.steps steps from a seeded start. Same dataset, shape and start → the same network, on
 * every machine.
 */
import { AdamW, MLP, bceWithLogits, circles, moons, noGrad, rng, spirals, tensor, type Tensor } from "../../engine/index.ts"
import { partition, type Box, type Layer, type Partition } from "./regions.ts"

export type DatasetId = "circles" | "moons" | "spirals"

export interface Dataset {
  id: DatasetId
  /** What the page calls it. */
  name: string
  points: [number, number][]
  labels: number[]
  /** The square the picture shows. */
  box: Box
}

/** Points per dataset, the noise each is drawn with, and the seed of the draw. */
export const DATA = { n: 200, seed: 7, noise: { circles: 0.05, moons: 0.08, spirals: 0.03 } } as const

const NAMES: Record<DatasetId, string> = { circles: "圆环", moons: "月牙", spirals: "螺旋" }

/** Squares round each dataset (the same scale on both axes, so a straight line looks straight). */
const BOXES: Record<DatasetId, Box> = {
  circles: { x0: -1.4, x1: 1.4, y0: -1.4, y1: 1.4 },
  moons: { x0: -1.6, x1: 2.6, y0: -1.85, y1: 2.35 },
  spirals: { x0: -1.3, x1: 1.3, y0: -1.3, y1: 1.3 },
}

const cache = new Map<DatasetId, Dataset>()
export function dataset(id: DatasetId): Dataset {
  let d = cache.get(id)
  if (!d) {
    const r = rng(DATA.seed)
    const draw = id === "circles" ? circles : id === "moons" ? moons : spirals
    const { points, labels } = draw(DATA.n, DATA.noise[id], r)
    d = { id, name: NAMES[id], points, labels, box: BOXES[id] }
    cache.set(id, d)
  }
  return d
}

export const DATASET_IDS: DatasetId[] = ["circles", "moons", "spirals"]

/** Training: full batch, Adam, this many steps at this learning rate. */
export const TRAIN = { steps: 1000, lr: 0.03 } as const

/** The experiment's sliders. */
export const RANGE = { depth: { min: 1, max: 4 }, width: { min: 1, max: 16 } } as const

/** Hidden layers `depth`, each `width` ReLUs wide, then one output. */
export const sizesOf = (width: number, depth: number) => [2, ...Array.from({ length: depth }, () => width), 1]

/** Number of weights and biases. */
export function paramCount(width: number, depth: number): number {
  const s = sizesOf(width, depth)
  let n = 0
  for (let i = 0; i + 1 < s.length; i++) n += s[i] * s[i + 1] + s[i + 1]
  return n
}

export interface Run {
  data: Dataset
  width: number
  depth: number
  /** The start: the seed the weights are drawn from. */
  seed: number
  net: MLP
  opt: AdamW
  x: Tensor
  step: number
  loss: number
}

export function startRun(id: DatasetId, width: number, depth: number, seed: number): Run {
  const data = dataset(id)
  const net = new MLP(sizesOf(width, depth), rng(seed), "relu")
  const x = tensor(Float32Array.from(data.points.flat()), [data.points.length, 2])
  const opt = new AdamW(net.parameters(), { lr: TRAIN.lr, weightDecay: 0 })
  const run: Run = { data, width, depth, seed, net, opt, x, step: 0, loss: NaN }
  run.loss = lossOf(run)
  return run
}

function lossOf(run: Run): number {
  return noGrad(() => bceWithLogits(run.net.forward(run.x), run.data.labels).data[0])
}

/** Train `n` more steps (stops at TRAIN.steps). Mutates the run; returns it. */
export function trainSteps(run: Run, n: number): Run {
  const end = Math.min(TRAIN.steps, run.step + n)
  while (run.step < end) {
    run.opt.zeroGrad()
    const L = bceWithLogits(run.net.forward(run.x), run.data.labels)
    L.backward()
    run.opt.step()
    run.step++
  }
  run.loss = lossOf(run)
  return run
}

export const done = (run: Run) => run.step >= TRAIN.steps

/** The network's output (a logit: above 0 means class 1) on every point. */
export function outputs(run: Run): Float32Array {
  return noGrad(() => run.net.forward(run.x)).data
}

/** Fraction of the points put in the right class. */
export function accuracy(run: Run): number {
  const z = outputs(run)
  let ok = 0
  for (let i = 0; i < z.length; i++) if ((z[i] > 0 ? 1 : 0) === run.data.labels[i]) ok++
  return ok / z.length
}

/** How many points are put in the wrong class. */
export function mistakes(run: Run): number {
  return Math.round((1 - accuracy(run)) * run.data.points.length)
}

/** The weights as plain layers, for regions.ts. */
export function layersOf(net: MLP): Layer[] {
  return net.layers.map((l) => ({ W: l.W.data, b: l.b!.data, nIn: l.W.shape[1], nOut: l.W.shape[0] }))
}

/** Pieces and creases inside the picture. */
export function picture(run: Run): Partition {
  return partition(layersOf(run.net), run.data.box)
}

/** Hidden neurons that are off on every point: they pass nothing on, whatever the data. */
export function silentNeurons(run: Run): number {
  let h = run.x
  let silent = 0
  noGrad(() => {
    run.net.layers.forEach((layer, i) => {
      if (i === run.net.layers.length - 1) return
      const z = layer.forward(h)
      const [N, O] = [z.shape[0], z.shape[1]]
      for (let o = 0; o < O; o++) {
        let any = false
        for (let n = 0; n < N && !any; n++) if (z.data[n * O + o] > 0) any = true
        if (!any) silent++
      }
      const a = new Float32Array(z.size)
      for (let k = 0; k < a.length; k++) a[k] = Math.max(0, z.data[k])
      h = tensor(a, z.shape)
    })
  })
  return silent
}

/** Train from start to end in one go (tests, the film, the seed sweeps). */
export function trainFull(id: DatasetId, width: number, depth: number, seed: number): Run {
  return trainSteps(startRun(id, width, depth, seed), TRAIN.steps)
}

// ── the goals ──────────────────────────────────────────────────────────────────

/** The challenge, written once. */
export const GOALS = {
  /** 圆环: one hidden layer, at most this many neurons, every point right. */
  ring: { data: "circles" as DatasetId, depth: 1, maxWidth: 3 },
  /** 螺旋: at most this many hidden neurons in all, every point right. */
  spiral: { data: "spirals" as DatasetId, maxNeurons: 12 },
} as const

/** Whether each goal is met by this run (it has to be trained to the end). */
export function judge(run: Run) {
  const trained = done(run)
  const allRight = trained && mistakes(run) === 0
  const neurons = run.width * run.depth
  return {
    ring: allRight && run.data.id === GOALS.ring.data && run.depth === GOALS.ring.depth && run.width <= GOALS.ring.maxWidth,
    spiral: allRight && run.data.id === GOALS.spiral.data && neurons <= GOALS.spiral.maxNeurons,
  }
}

// ── maxima, for the text and the film ─────────────────────────────────────────

const choose = (n: number, k: number) => {
  if (k < 0 || k > n) return 0
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return Math.round(r)
}

/** One hidden layer of n ReLUs on a plane: n straight creases, at most 1 + n + n(n−1)/2 pieces (lines in general position). */
export const maxPiecesOneLayer = (n: number) => choose(n, 0) + choose(n, 1) + choose(n, 2)

/**
 * Montúfar et al. 2014, Theorem 4, for two inputs: L hidden layers of widths n₁…n_L (each ≥ 2) can make at least
 * (∏_{i<L} ⌊nᵢ/2⌋²) · (1 + n_L + n_L(n_L−1)/2) pieces. A lower bound on the most there can be.
 */
export function montufarPieces(widths: number[]): number {
  let p = 1
  for (let i = 0; i < widths.length - 1; i++) p *= Math.floor(widths[i] / 2) ** 2
  return p * maxPiecesOneLayer(widths[widths.length - 1])
}
