/*
 * 为什么要非线性: everything the experiments, the text and the film compute. Plain functions on plain arrays, so the
 * tests, the film and the two experiments share one source for every number.
 *
 * A linear layer is y = W x + b: a matrix times the input, plus a list of numbers (PyTorch's nn.Linear, written with
 * the vector standing up, as in the matrices lesson). Two in a row, y = W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂), are
 * one layer: `merge` does that product. A gate between them (ReLU, tanh) stops the merge, and that is the lesson.
 *
 * Two experiments:
 *   - 叠几层线性层 (LinearStackLab): one number in, one number out, three numbers wide in between. The reader picks
 *     how many layers, gates or no gates, and which weights (a few seeded draws). The network's curve against the
 *     one layer the matrices multiply into.
 *   - 圆环分得开吗 (RingGateLab): the engine's ring of points (a disc inside a ring), a network of 2 to 4 linear layers
 *     eight wide, no gate / ReLU / tanh between them, two scores out and softmax with cross-entropy, trained in the
 *     page with the engine's AdamW. With no gate, the trained layers multiply into one, whose straight boundary is
 *     drawn over the network's.
 */
import { AdamW, Linear, circles, crossEntropy, noGrad, relu, rng, tanh, tensor, type Points, type Tensor } from "@/engine"

// ---------- linear layers on plain arrays ----------

/** A matrix as its rows. */
export type Mat = number[][]

/** One linear layer: y = W x + b. W has one row per output. */
export interface Affine {
  W: Mat
  b: number[]
}

export type Gate = "none" | "relu" | "tanh"

/** How the page names each choice of gate. */
export const GATE_LABEL: Record<Gate, string> = { none: "不加", relu: "ReLU", tanh: "tanh" }

export const GATES: Record<Gate, (z: number) => number> = {
  none: (z) => z,
  relu: (z) => (z > 0 ? z : 0),
  tanh: (z) => Math.tanh(z),
}

export function matVec(W: Mat, x: readonly number[]): number[] {
  return W.map((row) => {
    if (row.length !== x.length) throw new Error(`matVec: a row of ${row.length} numbers against a vector of ${x.length}`)
    let s = 0
    for (let j = 0; j < row.length; j++) s += row[j] * x[j]
    return s
  })
}

/** A·B: row i of A against column j of B. */
export function matMul(A: Mat, B: Mat): Mat {
  const inner = B.length
  return A.map((row) => {
    if (row.length !== inner) throw new Error(`matMul: ${row.length} columns against ${inner} rows`)
    return B[0].map((_, j) => {
      let s = 0
      for (let k = 0; k < inner; k++) s += row[k] * B[k][j]
      return s
    })
  })
}

/** One layer: W x + b. */
export function apply(layer: Affine, x: readonly number[]): number[] {
  return matVec(layer.W, x).map((v, i) => v + layer.b[i])
}

/** The network: the layers in order, the gate after every layer but the last. */
export function forward(layers: readonly Affine[], x: readonly number[], gate: Gate): number[] {
  const g = GATES[gate]
  let h = [...x]
  layers.forEach((layer, i) => {
    h = apply(layer, h)
    if (i < layers.length - 1) h = h.map(g)
  })
  return h
}

/**
 * The one layer a stack of linear layers is, when nothing sits between them: W = W_L ⋯ W₂W₁ (the later layer on the
 * left), b = W_L(⋯(W₂b₁ + b₂)⋯) + b_L. forward(layers, x, "none") equals apply(merge(layers), x) for every x.
 */
export function merge(layers: readonly Affine[]): Affine {
  if (layers.length === 0) throw new Error("merge: no layers")
  let acc: Affine = { W: layers[0].W.map((r) => [...r]), b: [...layers[0].b] }
  for (const layer of layers.slice(1)) acc = { W: matMul(layer.W, acc.W), b: apply(layer, acc.b) }
  return acc
}

// ---------- the film's one-number example ----------

/** 第一层乘 2 加 1，第二层乘 3 减 4. */
export const TOY: [Affine, Affine] = [
  { W: [[2]], b: [1] },
  { W: [[3]], b: [-4] },
]
/** The two as one: 乘 6 减 1. */
export const TOY_MERGED = merge(TOY)
export const toyLinear = (x: number) => forward(TOY, [x], "none")[0]
/** With ReLU between them: 3·max(0, 2x + 1) − 4. */
export const toyRelu = (x: number) => forward(TOY, [x], "relu")[0]
/** Where the ReLU version bends: 2x + 1 = 0. */
export const TOY_KINK = -TOY[0].b[0] / TOY[0].W[0][0]
/** Left of the bend it is flat at this height: ReLU gave 0, and 3 · 0 − 4 = −4. */
export const TOY_FLAT = toyRelu(TOY_KINK - 1)

/** The film's two 2×2 layers, to show two matrices multiplying into one. Small whole numbers, picked to be read. */
export const FILM_PAIR: [Affine, Affine] = [
  { W: [[1, 2], [-1, 1]], b: [1, 0] },
  { W: [[2, 1], [0, -1]], b: [0, 2] },
]
export const FILM_PAIR_MERGED = merge(FILM_PAIR)

// ---------- experiment 1: one number in, one number out ----------

export const STACK = {
  /** numbers in each layer between input and output */
  width: 3,
  /** linear layers: 2 is 1→3→1, 5 is 1→3→3→3→3→1 */
  layers: { min: 2, max: 5, start: 3 },
  /** the x the picture spans */
  x: [-3, 3] as [number, number],
  /** weights and biases are drawn uniform in ±these */
  weightRange: 1.2,
  biasRange: 1,
  /**
   * The draws 「换一组权重」 steps through: seeds of rng, kept where every depth from 2 to 5 layers draws a curve
   * that reads (scripts in the review notes: no gate, a slope of at least 0.25 in size, up or down; with ReLU, at least one bend in −3…3
   * and a rise of at least 0.5). The weights themselves are whatever the seed draws.
   */
  seeds: [1, 4, 6, 10, 25, 26] as number[],
}

/**
 * The stack for one seed: input → width → … → width → output, `nLayers` linear layers. The hidden layers come first
 * from the seed's stream and the output layer after all of them, so adding a layer keeps the ones you had.
 */
export function stackNet(seed: number, nLayers: number): Affine[] {
  const r = rng(seed)
  const { width, weightRange: wr, biasRange: br } = STACK
  const draw = (rows: number, cols: number): Affine => ({
    W: Array.from({ length: rows }, () => Array.from({ length: cols }, () => r.uniform(-wr, wr))),
    b: Array.from({ length: rows }, () => r.uniform(-br, br)),
  })
  const hidden: Affine[] = []
  for (let i = 0; i < STACK.layers.max - 1; i++) hidden.push(draw(width, i === 0 ? 1 : width))
  const out = draw(1, width)
  return [...hidden.slice(0, nLayers - 1), out]
}

export interface StackView {
  /** the network's output at x */
  net: (x: number) => number
  /** the one layer the matrices multiply into: y = a x + c */
  a: number
  c: number
  /** the largest |network − merged| across the picture's x */
  maxGap: number
  /** where the samples were taken, and the network there */
  xs: number[]
  ys: number[]
  /** bends inside the picture (gate on), found from the slopes between samples */
  bends: number
}

const SAMPLES = 1201

export function stackView(seed: number, nLayers: number, gate: Gate): StackView {
  const layers = stackNet(seed, nLayers)
  const m = merge(layers)
  const a = m.W[0][0]
  const c = m.b[0]
  const net = (x: number) => forward(layers, [x], gate)[0]
  const [x0, x1] = STACK.x
  const xs = Array.from({ length: SAMPLES }, (_, i) => x0 + ((x1 - x0) * i) / (SAMPLES - 1))
  const ys = xs.map(net)
  let maxGap = 0
  xs.forEach((x, i) => (maxGap = Math.max(maxGap, Math.abs(ys[i] - (a * x + c)))))
  return { net, a, c, maxGap, xs, ys, bends: countBends(xs, ys) }
}

/**
 * Bends of a piecewise-straight curve from its samples: places where the slope between neighbouring samples changes.
 * A bend that falls inside a sample interval changes the slope twice (into the in-between piece and out of it): one bend.
 */
export function countBends(xs: number[], ys: number[]): number {
  const slopes = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
  let bends = 0
  let i = 1
  while (i < slopes.length) {
    const scale = 1 + Math.abs(slopes[i]) + Math.abs(slopes[i - 1])
    if (Math.abs(slopes[i] - slopes[i - 1]) > 1e-7 * scale) {
      bends++
      // the slope out of an in-between piece is the second change of the same bend
      const next = slopes[i + 1]
      if (next !== undefined && Math.abs(next - slopes[i]) > 1e-7 * (1 + Math.abs(next) + Math.abs(slopes[i]))) i++
    }
    i++
  }
  return bends
}

/** Whether a seed draws curves that read at every depth (the rule STACK.seeds was picked by). */
export function readableSeed(seed: number): boolean {
  for (let n = STACK.layers.min; n <= STACK.layers.max; n++) {
    const lin = stackView(seed, n, "none")
    if (Math.abs(lin.a) < 0.25) return false
    const r = stackView(seed, n, "relu")
    const rise = Math.max(...r.ys) - Math.min(...r.ys)
    if (r.bends < 1 || rise < 0.5) return false
  }
  return true
}

// ---------- experiment 2: the ring ----------

/** The engine's ring: label 1 is the disc in the middle (radius 0…0.5), label 0 the ring round it (0.8…1.1). */
export const RING = { n: 200, noise: 0.05, seed: 3 } as const

/** What the page calls the two classes, by label. */
export const RING_CLASSES = ["外环", "内圈"] as const

let ringCache: Points | null = null
export function ringData(): Points {
  return (ringCache ??= circles(RING.n, RING.noise, rng(RING.seed)))
}

/** How every ring network is trained: the same for every choice the reader makes. */
export const RING_TRAIN = {
  /** numbers in each layer between input and output */
  width: 8,
  layers: { min: 2, max: 4, start: 3 },
  steps: 600,
  lr: 0.03,
  initSeed: 1,
  /** steps per animation frame in the page */
  perFrame: 20,
} as const

export interface RingFit {
  /** mean cross-entropy over the 200 points */
  loss: number
  /** points put in their own class */
  right: number
  /** indices of the others */
  wrong: number[]
}

/**
 * One training run: the engine's Linear layers (PyTorch's default init, seeded), the gate between them, two scores
 * out, the engine's crossEntropy, AdamW with no weight decay, all 200 points every step.
 */
export class RingRun {
  readonly gate: Gate
  readonly nLayers: number
  readonly layers: Linear[]
  /** the loss before each step taken: losses[k] is the loss after k steps */
  readonly losses: number[] = []
  /** points in their own class after k steps, from the same forward pass as losses[k] */
  readonly rights: number[] = []
  step = 0
  private readonly opt: AdamW
  private readonly X: Tensor
  private readonly y: number[]

  constructor(gate: Gate, nLayers: number) {
    this.gate = gate
    this.nLayers = nLayers
    const r = rng(RING_TRAIN.initSeed)
    const sizes = [2, ...Array<number>(nLayers - 1).fill(RING_TRAIN.width), 2]
    this.layers = sizes.slice(0, -1).map((n, i) => new Linear(n, sizes[i + 1], r, { name: `layers.${i}` }))
    this.opt = new AdamW(
      this.layers.flatMap((l) => l.parameters()),
      { lr: RING_TRAIN.lr, weightDecay: 0 },
    )
    const d = ringData()
    this.X = tensor(d.points.flat(), [d.points.length, 2])
    this.y = d.labels
  }

  private scores(): Tensor {
    let h = this.X
    this.layers.forEach((layer, i) => {
      h = layer.forward(h)
      if (i < this.layers.length - 1 && this.gate !== "none") h = this.gate === "relu" ? relu(h) : tanh(h)
    })
    return h
  }

  /** Take up to n more steps (never past RING_TRAIN.steps). */
  train(n: number): void {
    const until = Math.min(RING_TRAIN.steps, this.step + n)
    while (this.step < until) {
      const s = this.scores()
      const loss = crossEntropy(s, this.y)
      this.losses.push(loss.data[0])
      this.rights.push(this.y.reduce((n, label, i) => n + ((s.data[i * 2 + 1] > s.data[i * 2] ? 1 : 0) === label ? 1 : 0), 0))
      loss.backward()
      this.opt.step()
      this.opt.zeroGrad()
      this.step++
    }
  }

  get done(): boolean {
    return this.step >= RING_TRAIN.steps
  }

  /** The weights now, as plain arrays (row i of W is output i, as in the engine). */
  affines(): Affine[] {
    return this.layers.map((l) => {
      const [rows, cols] = l.W.shape
      const W = Array.from({ length: rows }, (_, i) => Array.from(l.W.data.subarray(i * cols, (i + 1) * cols)))
      return { W, b: l.b ? Array.from(l.b.data) : Array<number>(rows).fill(0) }
    })
  }

  /** The two scores of every point by the engine's own forward pass, for the tests. */
  engineScores(): Float32Array {
    return noGrad(() => this.scores()).data
  }

  /** Loss and hits now, by the engine's forward pass. */
  evaluate(): RingFit {
    const s = noGrad(() => this.scores())
    const loss = noGrad(() => crossEntropy(s, this.y)).data[0]
    const wrong: number[] = []
    this.y.forEach((label, n) => {
      if ((s.data[n * 2 + 1] > s.data[n * 2] ? 1 : 0) !== label) wrong.push(n)
    })
    return { loss, right: this.y.length - wrong.length, wrong }
  }
}

/**
 * What the trained runs end at, written down so the page can print them without training three networks on load.
 * nonlinearity.test.tsx trains every one of them again and checks each number.
 *   none: 1 to 4 layers all stop at the same cross-entropy and the same 107 points, on the same line (to 4 decimals).
 *   relu, tanh (3 layers, the experiment's start): the step from which every point is right.
 */
export const RING_RESULTS = {
  /** flatFrom: the step from which the 3-layer run's cross-entropy reads 0.686 (three decimals) to the end */
  none: { loss: 0.6863, right: 107, w: [0.4975, 0.0778] as [number, number], c: 0.0042, flatFrom: 26 },
  relu: { first: 35, right: 200 },
  tanh: { first: 47, right: 200 },
} as const

/** A run trained to the end (cached: the tests, the numbers on the page and the film share them). */
const runs = new Map<string, RingRun>()
export function trainedRing(gate: Gate, nLayers: number): RingRun {
  const key = `${gate}/${nLayers}`
  let r = runs.get(key)
  if (!r) {
    r = new RingRun(gate, nLayers)
    r.train(RING_TRAIN.steps)
    runs.set(key, r)
  }
  return r
}

/** The weights of one run at the given steps (for the film's picture of a boundary bending into place). */
export function ringSnapshots(gate: Gate, nLayers: number, steps: readonly number[]): { step: number; layers: Affine[] }[] {
  const r = new RingRun(gate, nLayers)
  return [...steps]
    .sort((p, q) => p - q)
    .map((s) => {
      r.train(s - r.step)
      return { step: r.step, layers: r.affines() }
    })
}

/** The score of class 1 minus class 0 at (x₁, x₂): positive means 内圈. */
export function scoreDiff(layers: readonly Affine[], gate: Gate, x1: number, x2: number): number {
  const s = forward(layers, [x1, x2], gate)
  return s[1] - s[0]
}

/**
 * The same score difference as a fast function of (x₁, x₂): the weights copied once into flat arrays, no allocation
 * per call. The experiment's picture asks it a few thousand times a frame while the network trains.
 */
export function scoreDiffFn(layers: readonly Affine[], gate: Gate): (x1: number, x2: number) => number {
  const g = GATES[gate]
  const Ws = layers.map((l) => Float64Array.from(l.W.flat()))
  const bs = layers.map((l) => Float64Array.from(l.b))
  const widths = layers.map((l) => l.b.length)
  const bufs = widths.map((w) => new Float64Array(w))
  const last = layers.length - 1
  return (x1, x2) => {
    let h: Float64Array = Float64Array.of(x1, x2)
    for (let L = 0; L <= last; L++) {
      const W = Ws[L]
      const b = bs[L]
      const out = bufs[L]
      const nIn = h.length
      for (let i = 0; i < out.length; i++) {
        let s = b[i]
        for (let j = 0; j < nIn; j++) s += W[i * nIn + j] * h[j]
        out[i] = L < last ? g(s) : s
      }
      h = out
    }
    return h[1] - h[0]
  }
}

/** A merged layer's boundary: w·x + c = 0, from the score difference. */
export function mergedLine(layers: readonly Affine[]): { w: [number, number]; c: number } {
  const m = merge(layers)
  return { w: [m.W[1][0] - m.W[0][0], m.W[1][1] - m.W[0][1]], c: m.b[1] - m.b[0] }
}

/**
 * When a trained run first put every point in its own class (the step count, from the run's own forward passes), and
 * whether it stayed that way to the end; null if it never did.
 */
export function allRight(run: RingRun): { first: number; stayed: boolean } | null {
  const n = ringData().labels.length
  const all = [...run.rights, ...(run.done ? [run.evaluate().right] : [])]
  const first = all.findIndex((r) => r === n)
  if (first < 0) return null
  return { first, stayed: all.slice(first).every((r) => r === n) }
}

// ---------- how numbers are written ----------

const minus = (s: string) => s.replace("-", "−")
/** Fixed decimals with a real minus sign, and no "−0.00". */
export const fixed = (v: number, d: number) => {
  const s = v.toFixed(d)
  return Number(s) === 0 ? (0).toFixed(d) : minus(s)
}
export const f2 = (v: number) => fixed(v, 2)
export const f3 = (v: number) => fixed(v, 3)
export const f4 = (v: number) => fixed(v, 4)
/** A cross-entropy as the page writes it: three decimals, and "< 0.001" rather than a 0.000 that reads as exactly 0. */
export const lossText = (v: number) => (v < 0.0005 ? "< 0.001" : f3(v))
/** A count out of the 200: "107 / 200". */
export const outOf = (right: number, n = RING.n) => `${right} / ${n}`
/** "y = 1.23x − 0.45" with real minus signs. */
export function lineText(a: number, c: number, x = "x"): string {
  const sign = c < 0 && fixed(c, 2) !== "0.00" ? "−" : "+"
  return `${f2(a)}${x} ${sign} ${f2(Math.abs(c))}`
}
