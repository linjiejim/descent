/*
 * 「怎么算学会了」(generalize/train-val-test): the lesson's data, splits, classifier and numbers. The experiments,
 * the numbers quoted in the text (TvtNumbers.tsx) and the film all read this one file, so they cannot drift apart.
 *
 * The data: 150 samples of two kinds on a plane. Each sample was measured three times, so the table has 450 rows,
 * three per sample, a few thousandths apart. Which kind a sample is depends on where it is (above or below a
 * parabola), with overlap near the line, so no classifier gets every new sample right.
 *
 * The classifier: logistic regression on one feature per training row, a bump exp(−d²/r²) centred on that row
 * (d is the distance to it, r the radius you choose). Small r: each row only reaches its own few hundredths of
 * the plane, so the model can memorise every training row. Large r: the bumps overlap into a smooth boundary.
 * Trained by the course engine: Linear + bceWithLogits + AdamW, full batch, from zero.
 *
 * Two ways to split the 450 rows 6 : 2 : 2 into training, validation and test:
 *   "row"   shuffle the rows (what the report did): a sample's three rows land in different parts, so most
 *           validation and test rows have a near-copy in training;
 *   "item"  shuffle the samples, keep a sample's three rows together.
 * FRESH is 2000 samples the model never meets in any split: what it would meet after launch. Only a lesson can
 * have this; it is how the experiment shows which report was honest.
 */
import { AdamW, Linear, bceWithLogits, noGrad, rng, tensor } from "@/engine"

export const DATA_RECIPE = {
  items: 150,
  repeats: 3,
  /** std of the measurement noise between a sample's rows */
  jitter: 0.005,
  /** how sharply the kind changes across the parabola x₂ = 1.2·x₁² − 0.5 (larger: less overlap) */
  sharp: 6,
  seed: 7,
  splitSeed: 11,
  fresh: 2000,
  freshSeed: 999,
} as const

export type Kind = 0 | 1
export interface Row {
  x: [number, number]
  y: Kind
  /** which sample this row is a measurement of */
  item: number
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))
/** P(kind 1) at a point: the rule the data was drawn from. */
export const truth = (x1: number, x2: number) => sigmoid(DATA_RECIPE.sharp * (x2 - (1.2 * x1 * x1 - 0.5)))

function drawSamples(n: number, seed: number): { x: [number, number]; y: Kind }[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    const x1 = r.uniform(-1, 1)
    const x2 = r.uniform(-1, 1)
    return { x: [x1, x2] as [number, number], y: (r.next() < truth(x1, x2) ? 1 : 0) as Kind }
  })
}

function makeRows(): Row[] {
  const r = rng(DATA_RECIPE.seed + 1000)
  const rows: Row[] = []
  drawSamples(DATA_RECIPE.items, DATA_RECIPE.seed).forEach((s, item) => {
    for (let k = 0; k < DATA_RECIPE.repeats; k++)
      rows.push({ x: [s.x[0] + r.normal(0, DATA_RECIPE.jitter), s.x[1] + r.normal(0, DATA_RECIPE.jitter)], y: s.y, item })
  })
  return rows
}

/** The 450 rows, three per sample. */
export const ROWS: Row[] = makeRows()
/** 2000 new samples, one row each: what the model would meet after launch. */
export const FRESH: Row[] = drawSamples(DATA_RECIPE.fresh, DATA_RECIPE.freshSeed).map((s, i) => ({ ...s, item: -1 - i }))

// ── the two splits ───────────────────────────────────────────────────────────
export type SplitMode = "row" | "item"
export type Part = "train" | "val" | "test"
export interface Split {
  train: number[]
  val: number[]
  test: number[]
}
export const SPLIT_RATIO = { train: 0.6, val: 0.2, test: 0.2 } as const

function cut<T>(xs: T[]): [T[], T[], T[]] {
  const a = Math.round(xs.length * SPLIT_RATIO.train)
  const b = a + Math.round(xs.length * SPLIT_RATIO.val)
  return [xs.slice(0, a), xs.slice(a, b), xs.slice(b)]
}

function makeSplits(): Record<SplitMode, Split> {
  const r = rng(DATA_RECIPE.splitSeed)
  const [rt, rv, rs] = cut(r.shuffle(ROWS.map((_, i) => i)))
  const [it, iv] = cut(r.shuffle(Array.from({ length: DATA_RECIPE.items }, (_, i) => i))).map((g) => new Set(g))
  const all = ROWS.map((_, i) => i)
  return {
    row: { train: rt.sort((a, b) => a - b), val: rv.sort((a, b) => a - b), test: rs.sort((a, b) => a - b) },
    item: {
      train: all.filter((i) => it.has(ROWS[i].item)),
      val: all.filter((i) => iv.has(ROWS[i].item)),
      test: all.filter((i) => !it.has(ROWS[i].item) && !iv.has(ROWS[i].item)),
    },
  }
}
export const SPLITS: Record<SplitMode, Split> = makeSplits()

/** Rows of `part` whose sample also has a row in training: the model has seen a near-copy of them. */
export function seenInTraining(mode: SplitMode, part: Exclude<Part, "train">): number[] {
  const s = SPLITS[mode]
  const inTrain = new Set(s.train.map((i) => ROWS[i].item))
  return s[part].filter((i) => inTrain.has(ROWS[i].item))
}

/** For each row in `idx`, the training row closest to it (index and distance). */
export function nearestTrain(mode: SplitMode, idx: number[]): { i: number; j: number; d: number }[] {
  const tr = SPLITS[mode].train
  return idx.map((i) => {
    let best = -1
    let bd = Infinity
    for (const j of tr) {
      const d = Math.hypot(ROWS[i].x[0] - ROWS[j].x[0], ROWS[i].x[1] - ROWS[j].x[1])
      if (d < bd) {
        bd = d
        best = j
      }
    }
    return { i, j: best, d: bd }
  })
}

// ── the classifier ───────────────────────────────────────────────────────────
/** The radii the experiment offers, smallest (memorises) to largest (smooth). */
export const RADII = [0.04, 0.07, 0.12, 0.2, 0.35, 0.6, 1] as const
export type Radius = (typeof RADII)[number]
export const TRAINING = { steps: 100, lr: 0.1 } as const

export interface Model {
  mode: SplitMode
  radius: number
  /** the training rows' points, x₁ y₁ x₂ y₂ …: one bump on each */
  centers: Float32Array
  w: Float32Array
  b: number
}

/** The features of points `xs`: row i, column j is exp(−|xᵢ − cⱼ|² / r²). */
export function bumps(xs: readonly (readonly [number, number])[], centers: Float32Array, r: number): Float32Array {
  const m = centers.length / 2
  const out = new Float32Array(xs.length * m)
  const k = 1 / (r * r)
  for (let i = 0; i < xs.length; i++) {
    const [a, b] = xs[i]
    for (let j = 0; j < m; j++) {
      const dx = a - centers[2 * j]
      const dy = b - centers[2 * j + 1]
      out[i * m + j] = Math.exp(-(dx * dx + dy * dy) * k)
    }
  }
  return out
}

/**
 * Training one model, a few steps at a time (so a widget can spread it over frames). Every step is the engine's:
 * Linear → bceWithLogits → backward → AdamW.
 */
export class Training {
  readonly mode: SplitMode
  readonly radius: number
  done = 0
  private readonly lin: Linear
  private readonly opt: AdamW
  private readonly xt: ReturnType<typeof tensor>
  private readonly y: number[]
  private readonly centers: Float32Array

  constructor(mode: SplitMode, radius: number) {
    this.mode = mode
    this.radius = radius
    const tr = SPLITS[mode].train
    this.centers = Float32Array.from(tr.flatMap((i) => ROWS[i].x))
    this.y = tr.map((i) => ROWS[i].y)
    this.xt = tensor(bumps(tr.map((i) => ROWS[i].x), this.centers, radius), [tr.length, tr.length])
    this.lin = new Linear(tr.length, 1, rng(0))
    this.lin.W.data.fill(0)
    this.lin.b!.data.fill(0)
    this.opt = new AdamW(this.lin.parameters(), { lr: TRAINING.lr, weightDecay: 0 })
  }

  get finished() {
    return this.done >= TRAINING.steps
  }

  /** Up to `n` more steps; returns whether training is finished. */
  step(n: number): boolean {
    for (let k = 0; k < n && !this.finished; k++) {
      this.opt.zeroGrad()
      bceWithLogits(this.lin.forward(this.xt), this.y).backward()
      this.opt.step()
      this.done++
    }
    return this.finished
  }

  model(): Model {
    return { mode: this.mode, radius: this.radius, centers: this.centers, w: Float32Array.from(this.lin.W.data), b: this.lin.b!.data[0] }
  }
}

const models = new Map<string, Model>()
const key = (mode: SplitMode, radius: number) => `${mode}:${radius}`

/** A trained model if it is already in the cache. */
export const cachedModel = (mode: SplitMode, radius: number) => models.get(key(mode, radius))
export function storeModel(m: Model) {
  models.set(key(m.mode, m.radius), m)
}

/** Train (or fetch) the model for this split and radius, all at once. */
export function trainModel(mode: SplitMode, radius: number): Model {
  const hit = cachedModel(mode, radius)
  if (hit) return hit
  const t = new Training(mode, radius)
  t.step(TRAINING.steps)
  const m = t.model()
  storeModel(m)
  return m
}

/**
 * Share of the new samples that sit outside every bump: at each of them, every training row's feature is below
 * `level` of its peak, so the score is little more than b. The smaller the radius, the more of them.
 */
export function outsideBumps(mode: SplitMode, radius: number, level = 0.1): number {
  const tr = SPLITS[mode].train
  const centers = Float32Array.from(tr.flatMap((i) => ROWS[i].x))
  const f = bumps(
    FRESH.map((r) => r.x),
    centers,
    radius,
  )
  const m = tr.length
  let out = 0
  for (let i = 0; i < FRESH.length; i++) {
    let mx = 0
    for (let j = 0; j < m; j++) mx = Math.max(mx, f[i * m + j])
    if (mx < level) out++
  }
  return out / FRESH.length
}

/**
 * Among the new samples outside every bump (see `outsideBumps`), how many have a score whose sign differs from the
 * sign of b: there the sum of the many small bump terms has already pushed the score to the other side.
 */
export function outsideFlipped(mode: SplitMode, radius: number, level = 0.1): { outside: number; flipped: number } {
  const m = trainModel(mode, radius)
  const f = bumps(
    FRESH.map((r) => r.x),
    m.centers,
    radius,
  )
  const z = logits(m, FRESH.map((r) => r.x))
  const n = m.w.length
  let outside = 0
  let flipped = 0
  for (let i = 0; i < FRESH.length; i++) {
    let mx = 0
    for (let j = 0; j < n; j++) mx = Math.max(mx, f[i * n + j])
    if (mx >= level) continue
    outside++
    if (z[i] > 0 !== m.b > 0) flipped++
  }
  return { outside, flipped }
}

/** The model's score (a logit) for each point: above 0 means kind 1. */
export function logits(m: Model, xs: readonly (readonly [number, number])[]): Float32Array {
  const f = bumps(xs, m.centers, m.radius)
  const n = m.w.length
  const out = new Float32Array(xs.length)
  for (let i = 0; i < xs.length; i++) {
    let z = m.b
    for (let j = 0; j < n; j++) z += f[i * n + j] * m.w[j]
    out[i] = z
  }
  return out
}

/** Forward pass through the engine (the same Linear the training used); for the tests. */
export function engineLogits(m: Model, xs: readonly (readonly [number, number])[]): Float32Array {
  const n = m.w.length
  const lin = new Linear(n, 1, rng(0))
  lin.W.data.set(m.w)
  lin.b!.data[0] = m.b
  return noGrad(() => lin.forward(tensor(bumps(xs, m.centers, m.radius), [xs.length, n])).data)
}

export const predict = (z: number): Kind => (z > 0 ? 1 : 0)

/** Share of `rows` the model gets right. */
export function accuracyOn(m: Model, rows: readonly Row[]): number {
  const z = logits(
    m,
    rows.map((r) => r.x),
  )
  let ok = 0
  rows.forEach((r, i) => {
    if (predict(z[i]) === r.y) ok++
  })
  return ok / rows.length
}

export interface Scores {
  train: number
  val: number
  test: number
  fresh: number
}

const scored = new Map<string, Scores>()
/** Accuracy on each part of the model's own split, and on the fresh samples. */
export function scores(m: Model): Scores {
  const k = key(m.mode, m.radius)
  const hit = scored.get(k)
  if (hit) return hit
  const s = SPLITS[m.mode]
  const at = (idx: number[]) => accuracyOn(
    m,
    idx.map((i) => ROWS[i]),
  )
  const out = { train: at(s.train), val: at(s.val), test: at(s.test), fresh: accuracyOn(m, FRESH) }
  scored.set(k, out)
  return out
}

/** Validation accuracy at every radius for one split, training whatever is not cached yet. */
export function sweep(mode: SplitMode): { radius: Radius; scores: Scores }[] {
  return RADII.map((radius) => ({ radius, scores: scores(trainModel(mode, radius)) }))
}

/** The radius the validation set picks: highest validation accuracy; a tie goes to the larger (smoother) radius. */
export function pickByValidation(rows: { radius: number; scores: Scores }[]): number {
  let best = rows[0]
  for (const r of rows) if (r.scores.val >= best.scores.val) best = r
  return best.radius
}

/**
 * The report the lesson starts from: rows shuffled, and of the seven radii the one validation liked best.
 * Written down so the film and the text need not train all seven first; the tests check it is the pick.
 */
export const REPORT = { mode: "row" as SplitMode, radius: 0.07 }
/** What validation picks once a sample's three rows stay together (the Predict's answer); checked by the tests. */
export const HONEST = { mode: "item" as SplitMode, radius: 0.6 }

// ── 「如果标签是抛硬币」: picking the best of many by one score ─────────────────
export const COIN = { classifiers: 100, val: 60, test: 60, seed: 21 } as const

/**
 * Labels by coin flip, so nothing can be learned: no classifier can beat 50% on new data. Make `classifiers`
 * random straight-line classifiers, score each on a validation set, keep the best, then score that one on a test
 * set it was not picked with. Returns every validation accuracy, the pick, and its test accuracy.
 */
export function coinFlipPick(seed: number = COIN.seed) {
  const r = rng(seed)
  const pts = (n: number) => Array.from({ length: n }, () => ({ x: [r.uniform(-1, 1), r.uniform(-1, 1)] as const, y: r.next() < 0.5 ? 1 : 0 }))
  const val = pts(COIN.val)
  const test = pts(COIN.test)
  const lines = Array.from({ length: COIN.classifiers }, () => {
    const a = r.uniform(0, 2 * Math.PI)
    return { nx: Math.cos(a), ny: Math.sin(a), c: r.uniform(-0.5, 0.5) }
  })
  const acc = (l: (typeof lines)[number], set: typeof val) => set.filter((p) => (p.x[0] * l.nx + p.x[1] * l.ny > l.c ? 1 : 0) === p.y).length / set.length
  const valAcc = lines.map((l) => acc(l, val))
  let best = 0
  valAcc.forEach((v, i) => {
    if (v > valAcc[best]) best = i
  })
  const testAcc = lines.map((l) => acc(l, test))
  return { valAcc, testAcc, best, bestVal: valAcc[best], bestTest: testAcc[best], meanVal: valAcc.reduce((a, b) => a + b, 0) / valAcc.length }
}
