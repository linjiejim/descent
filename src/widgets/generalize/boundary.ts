/*
 * 决策边界与特征: everything the experiments, the text and the film compute, from the trained weights
 * (boundary-weights.ts, made by scripts/data/generalize/train-boundary.ts with the course's engine).
 *
 * A trained classifier gives each class a score; it picks the class with the higher one. Only the difference of the
 * two scores matters, z = s₁ − s₀ = Σ (W₁ⱼ − W₀ⱼ)·featureⱼ + (b₁ − b₀): class 1 where z > 0, class 0 where z < 0,
 * and the decision boundary is where z = 0. The tests check that z here picks the same class as the engine's forward
 * pass for every point, so the page's numbers are the engine's.
 */
import { isolines, sampleGrid, type Pt } from "@/widgets/fit/isolines"
import { DATASETS, FEATURE_SETS, SPIRAL_TURN, dataset, modelKey, type DatasetId, type FeatureSetId } from "./boundary-data"
import { BEST_LINE, LONG_RUN, MODELS, SNAPSHOTS, TRAINING } from "./boundary-weights"

export * from "./boundary-data"
export { BEST_LINE, LONG_RUN, TRAINING }

// ---------- a trained classifier ----------

export interface Classifier {
  data: DatasetId
  features: FeatureSetId
  /** W₁ − W₀: the weight of each feature in the score difference */
  w: number[]
  /** b₁ − b₀ */
  c: number
}

/** The score difference of a Linear(d, 2)'s weights. */
export function fromWeights(data: DatasetId, features: FeatureSetId, W: number[][], b: number[]): Classifier {
  return { data, features, w: W[1].map((v, j) => v - W[0][j]), c: b[1] - b[0] }
}

const cache = new Map<string, Classifier>()
/** The trained classifier for one data set and one feature set. */
export function classifier(data: DatasetId, features: FeatureSetId): Classifier {
  const key = modelKey(data, features)
  let m = cache.get(key)
  if (!m) {
    const t = MODELS[key]
    if (!t) throw new Error(`no trained model ${key}: add it to MODEL_KEYS and rerun scripts/data/generalize/train-boundary.ts`)
    cache.set(key, (m = fromWeights(data, features, t.W, t.b)))
  }
  return m
}

/** The same training run at the steps the film shows (boundary-weights.ts SNAPSHOTS). */
export function snapshots(data: DatasetId, features: FeatureSetId): { step: number; m: Classifier }[] {
  return (SNAPSHOTS[modelKey(data, features)] ?? []).map((s) => ({ step: s.step, m: fromWeights(data, features, s.W, s.b) }))
}

/** Both class scores of the trained model at (x₁, x₂), straight from its Linear(d, 2) weights: [s₀, s₁]. */
export function scoresAt(data: DatasetId, features: FeatureSetId, x1: number, x2: number): [number, number] {
  const t = MODELS[modelKey(data, features)]
  const f = FEATURE_SETS[features].f(x1, x2)
  const s = (k: number) => t.b[k] + t.W[k].reduce((acc, w, j) => acc + w * f[j], 0)
  return [s(0), s(1)]
}

/** z = s₁ − s₀ at the point (x₁, x₂): positive means class 1. */
export function score(m: Classifier, x1: number, x2: number): number {
  const f = FEATURE_SETS[m.features].f(x1, x2)
  let z = m.c
  for (let j = 0; j < f.length; j++) z += m.w[j] * f[j]
  return z
}

export const predict = (m: Classifier, x1: number, x2: number) => (score(m, x1, x2) > 0 ? 1 : 0)

/** σ(z): softmax over two scores is the logistic function of their difference. The probability of class 1. */
export const prob1 = (z: number) => 1 / (1 + Math.exp(-z))

export interface Fit {
  /** points put in their own class */
  right: number
  n: number
  accuracy: number
  /** mean cross-entropy, −log of the probability given to the right class */
  loss: number
  /** indices of the points put in the other class */
  wrong: number[]
}

const fitCache = new Map<Classifier, Fit>()
/** How the classifier does on the 200 points it was trained on. */
export function fitOf(m: Classifier): Fit {
  let f = fitCache.get(m)
  if (f) return f
  const { points, labels } = dataset(m.data)
  let right = 0
  let loss = 0
  const wrong: number[] = []
  points.forEach(([a, b], i) => {
    const z = score(m, a, b)
    const signed = labels[i] === 1 ? z : -z
    // −log σ(signed), written so a large |z| neither overflows nor rounds to log(0)
    loss += Math.max(-signed, 0) + Math.log1p(Math.exp(-Math.abs(signed)))
    if ((z > 0 ? 1 : 0) === labels[i]) right++
    else wrong.push(i)
  })
  f = { right, n: points.length, accuracy: right / points.length, loss: loss / points.length, wrong }
  fitCache.set(m, f)
  return f
}

// ---------- what the plots show ----------

export interface Frame {
  x: [number, number]
  y: [number, number]
}

/** Each set's plot window: its points with a margin, widened to 4 : 3 so both axes share one scale. */
export const FRAMES: Record<DatasetId, Frame> = (() => {
  const out = {} as Record<DatasetId, Frame>
  for (const id of Object.keys(DATASETS) as DatasetId[]) {
    const { points } = dataset(id)
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    const pad = 0.15
    // the ring and the spirals are centred on the origin: keep it in the middle of the plot
    const centred = id !== "moons"
    const ax = Math.max(...xs.map(Math.abs))
    const ay = Math.max(...ys.map(Math.abs))
    let x0 = centred ? -ax - pad : Math.min(...xs) - pad
    let x1 = centred ? ax + pad : Math.max(...xs) + pad
    let y0 = centred ? -ay - pad : Math.min(...ys) - pad
    let y1 = centred ? ay + pad : Math.max(...ys) + pad
    const w = x1 - x0
    const h = y1 - y0
    if (w / h < 4 / 3) {
      const grow = ((h * 4) / 3 - w) / 2
      x0 -= grow
      x1 += grow
    } else {
      const grow = ((w * 3) / 4 - h) / 2
      y0 -= grow
      y1 += grow
    }
    const r = (v: number) => Math.round(v * 100) / 100
    out[id] = { x: [r(x0), r(x1)], y: [r(y0), r(y1)] }
  }
  return out
})()

/** Sampling density of the boundary and the shading: a grid of GRID_X × GRID_Y cells over the frame. */
export const GRID_X = 96
export const GRID_Y = 72

export interface Picture {
  /** where z = 0, polylines in data units */
  boundary: Pt[][]
  /** the predicted class at the centre of each cell, row by row from the bottom (j along x₂, i along x₁) */
  cells: Uint8Array
}

const pictureCache = new Map<Classifier, Picture>()
/** The boundary and the shaded regions of a classifier over its data's frame. A few milliseconds, then cached. */
export function picture(m: Classifier): Picture {
  let p = pictureCache.get(m)
  if (p) return p
  const fr = FRAMES[m.data]
  const g = sampleGrid((a, b) => score(m, a, b), fr.x, fr.y, GRID_X, GRID_Y)
  const boundary = isolines(g, 0)
  const cells = new Uint8Array(GRID_X * GRID_Y)
  const dx = (fr.x[1] - fr.x[0]) / GRID_X
  const dy = (fr.y[1] - fr.y[0]) / GRID_Y
  for (let j = 0; j < GRID_Y; j++) for (let i = 0; i < GRID_X; i++) cells[j * GRID_X + i] = predict(m, fr.x[0] + (i + 0.5) * dx, fr.y[0] + (j + 0.5) * dy)
  p = { boundary, cells }
  pictureCache.set(m, p)
  return p
}

// ---------- the line of a classifier with only x₁, x₂ ----------

/** For features (x₁, x₂): the boundary w₁x₁ + w₂x₂ + c = 0 as a segment across the frame, or null if it misses it. */
export function lineAcross(m: Classifier, fr: Frame): [Pt, Pt] | null {
  if (m.features !== "linear" && m.features !== "spiral") throw new Error("lineAcross: only for two features")
  return segmentInFrame(m.w[0], m.w[1], m.c, fr)
}

/** The line w₁·u + w₂·v + c = 0 cut to a frame, or null when it misses the frame. */
export function segmentInFrame(w1: number, w2: number, c: number, fr: Frame): [Pt, Pt] | null {
  const pts: Pt[] = []
  const add = (p: Pt) => {
    if (p[0] >= fr.x[0] - 1e-9 && p[0] <= fr.x[1] + 1e-9 && p[1] >= fr.y[0] - 1e-9 && p[1] <= fr.y[1] + 1e-9 && !pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)) pts.push(p)
  }
  if (Math.abs(w2) > 1e-12) for (const x of fr.x) add([x, -(w1 * x + c) / w2])
  if (Math.abs(w1) > 1e-12) for (const y of fr.y) add([-(w2 * y + c) / w1, y])
  return pts.length >= 2 ? [pts[0], pts[1]] : null
}

// ---------- 「把点抬起来」: the ring lifted by its squared distance from the centre ----------

/** The height each point is lifted to: x₁² + x₂². */
export const lift = (x1: number, x2: number) => x1 * x1 + x2 * x2

/** The first experiment's plane: height = c + k·x₁. Below it (closer to the centre) counts as the inner disc. */
export interface Plane {
  c: number
  k: number
}

/** Its sliders. */
export const PLANE_RANGE = { c: { min: 0, max: 1.6, step: 0.01 }, k: { min: -1, max: 1, step: 0.05 } } as const
export const PLANE_START: Plane = { c: 1, k: 0 }

/** Inner disc (class 1) when the point, lifted, is below the plane. */
export const liftPredict = (p: Plane, x1: number, x2: number) => (lift(x1, x2) < p.c + p.k * x1 ? 1 : 0)

/**
 * Where the plane cuts the lifted points, seen from above: x₁² + x₂² = c + k·x₁, i.e. the circle
 * (x₁ − k/2)² + x₂² = c + k²/4. Null when the plane is under the bowl everywhere (c + k²/4 ≤ 0).
 */
export function planeCircle(p: Plane): { cx: number; cy: number; r: number } | null {
  const r2 = p.c + (p.k * p.k) / 4
  return r2 > 0 ? { cx: p.k / 2, cy: 0, r: Math.sqrt(r2) } : null
}

/** How a plane does on the ring's 200 points. */
export function liftFit(p: Plane): { right: number; n: number; accuracy: number; wrong: number[] } {
  const { points, labels } = dataset("circles")
  const wrong: number[] = []
  points.forEach(([a, b], i) => {
    if (liftPredict(p, a, b) !== labels[i]) wrong.push(i)
  })
  return { right: points.length - wrong.length, n: points.length, accuracy: (points.length - wrong.length) / points.length, wrong }
}

/**
 * With a level plane (k = 0), the heights at which it separates everything: above the highest inner point and below
 * the lowest point of the ring.
 */
export const LEVEL_GAP = (() => {
  const { points, labels } = dataset("circles")
  let inner = 0
  let outer = Infinity
  points.forEach(([a, b], i) => {
    const h = lift(a, b)
    if (labels[i] === 1) inner = Math.max(inner, h)
    else outer = Math.min(outer, h)
  })
  return { low: inner, high: outer }
})()

/** For the film: the trained 「x₁、x₂、x₁² + x₂²」 classifier's boundary, seen from above, is a circle too. */
export function radiusCircle(m: Classifier): { cx: number; cy: number; r: number } {
  if (m.features !== "radius") throw new Error("radiusCircle: only for the features x₁, x₂, x₁² + x₂²")
  const [w1, w2, w3] = m.w
  // w₃(x₁² + x₂²) + w₁x₁ + w₂x₂ + c = 0
  const cx = -w1 / (2 * w3)
  const cy = -w2 / (2 * w3)
  return { cx, cy, r: Math.sqrt(cx * cx + cy * cy - m.c / w3) }
}

/** For the film: the trained radius model's plane over (x₁, x₂), as the height it cuts at. */
export function radiusPlaneHeight(m: Classifier, x1: number, x2: number): number {
  const [w1, w2, w3] = m.w
  return -(w1 * x1 + w2 * x2 + m.c) / w3
}

// ---------- the spirals unrolled ----------

/** A point's phase along the spirals, wrapped to (−π/2, 3π/2]: one spiral near 0, the other near π. */
export function unrolledPhase(x1: number, x2: number): number {
  const p = Math.atan2(x2, x1) - SPIRAL_TURN * Math.hypot(x1, x2)
  const twoPi = 2 * Math.PI
  let q = ((p % twoPi) + twoPi) % twoPi // [0, 2π)
  if (q > 1.5 * Math.PI) q -= twoPi
  return q
}
