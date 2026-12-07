/*
 * classic/trees: the data, the tree learner and the two ensembles the lesson and its film run on. Everything is
 * computed here, in the reader's browser (or in Node for the tests): nothing is typed in.
 *
 * The data: points spread evenly over a disc in two features (x₁, x₂), each labelled by a rule made of two rectangles
 * cut along the features (a band across x₁, a block on the right), with one label in ten flipped at random (noise no
 * model can learn). A training set the models learn from and a test set they never see, from separate seeds. The
 * disc is there so the data can be turned by any angle and stay the same data: same distances, same labels.
 *
 * The learner is CART for a 0/1 target: at every node, try every candidate feature and every threshold between two
 * neighbouring values, keep the cut that leaves the smallest sum of squared deviations from the two sides' means.
 * For labels 0 and 1 that is the same cut Gini impurity picks (Gini = 2p(1 − p), the variance is p(1 − p)), so one
 * routine grows the classification trees and the boosting's regression trees. A node's value is the mean of its
 * targets: for labels, the fraction of class 1. Trees are grown once to MAX_DEPTH and read to any shallower depth
 * by stopping early (the greedy cuts above a depth do not depend on how deep the tree is allowed to go).
 */
import { rng, type Rng } from "@/engine"

// ── the data ──────────────────────────────────────────────────────────────────

export interface Point {
  x1: number
  x2: number
  /** 0 or 1, after the noise */
  y: number
  /** the rule's label, before the noise */
  clean: number
}

/** How the data is made. Seeds are fixed so every reader sees the same points. */
export const DATA_RECIPE = { nTrain: 240, nTest: 2000, noise: 0.1, trainSeed: 11, testSeed: 12 } as const

/** The rule behind the labels: class 1 inside either rectangle (cut along x₁ and x₂, in the unrotated frame). */
export const RULE: { x1: [number, number]; x2: [number, number] }[] = [
  { x1: [-0.55, -0.05], x2: [-1, 1] },
  { x1: [0.35, 1], x2: [-0.1, 0.6] },
]

export function ruleLabel(x1: number, x2: number): number {
  for (const r of RULE) if (x1 > r.x1[0] && x1 <= r.x1[1] && x2 > r.x2[0] && x2 <= r.x2[1]) return 1
  return 0
}

/** Turn a point by `deg` degrees counter-clockwise about the centre. */
export function rotate(x1: number, x2: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [c * x1 - s * x2, s * x1 + c * x2]
}

/** n points spread evenly over the unit disc, labelled by the rule, one in ten flipped; turned by `deg`. */
export function makeData(n: number, seed: number, deg = 0, noise: number = DATA_RECIPE.noise): Point[] {
  const r = rng(seed)
  const out: Point[] = []
  for (let i = 0; i < n; i++) {
    // even over the disc: radius √u, angle uniform
    const rad = Math.sqrt(r.next())
    const th = r.uniform(0, 2 * Math.PI)
    const x1 = rad * Math.cos(th)
    const x2 = rad * Math.sin(th)
    const clean = ruleLabel(x1, x2)
    const y = r.next() < noise ? 1 - clean : clean
    const [a, b] = rotate(x1, x2, deg)
    out.push({ x1: a, x2: b, y, clean })
  }
  return out
}

const dataCache = new Map<string, Point[]>()
function cached(key: string, make: () => Point[]) {
  let d = dataCache.get(key)
  if (!d) {
    d = make()
    dataCache.set(key, d)
  }
  return d
}
/** The training set, turned by `deg`: the same points and labels at every angle. */
export const trainSet = (deg = 0) => cached(`train:${deg}`, () => makeData(DATA_RECIPE.nTrain, DATA_RECIPE.trainSeed, deg))
/** The test set, turned by `deg`. */
export const testSet = (deg = 0) => cached(`test:${deg}`, () => makeData(DATA_RECIPE.nTest, DATA_RECIPE.testSeed, deg))

/** Columns for the learner: x[f][i]. */
export function columns(pts: Point[]): [Float64Array, Float64Array] {
  return [Float64Array.from(pts, (p) => p.x1), Float64Array.from(pts, (p) => p.x2)]
}

// ── one tree ──────────────────────────────────────────────────────────────────

/** Trees are grown to this depth and read to any shallower one. */
export const MAX_DEPTH = 16

/** A tree in flat arrays. Node 0 is the root; a leaf has feature −1. */
export interface Tree {
  feature: Int8Array
  threshold: Float64Array
  left: Int32Array
  right: Int32Array
  /** mean target of the node's training samples (for labels: the fraction of class 1) */
  value: Float64Array
  /** training samples that reached the node (with repeats, for a bootstrap sample) */
  count: Int32Array
  depth: Int8Array
  size: number
}

export interface GrowOptions {
  maxDepth: number
  /** how many features each cut may choose from, drawn at random per node; 2 = both, every time */
  mtry: number
  /** draws the features when mtry is less than the number of features */
  rng?: Rng
}

/**
 * Grow one CART tree on `sample` (indices into the columns, repeats allowed) for targets `y`. Depth first, left
 * before right, so a seeded rng gives the same tree every time.
 */
/** The sample's feature values and its positions sorted by each feature: work every tree on the same sample can share. */
export interface Presorted {
  xs: Float64Array[]
  sorted: Int32Array[]
}
export function presort(x: Float64Array[], sample: ArrayLike<number>): Presorted {
  const m = sample.length
  const xs = x.map((col) => Float64Array.from({ length: m }, (_, k) => col[sample[k]]))
  const sorted = xs.map((col) => Int32Array.from({ length: m }, (_, k) => k).sort((a, b) => col[a] - col[b] || a - b))
  return { xs, sorted }
}

export function growTree(x: Float64Array[], y: ArrayLike<number>, sample: ArrayLike<number>, opts: GrowOptions, pre?: Presorted): Tree {
  const nF = x.length
  const m = sample.length
  const cap = 2 * m + 1
  const t: Tree = {
    feature: new Int8Array(cap).fill(-1),
    threshold: new Float64Array(cap),
    left: new Int32Array(cap).fill(-1),
    right: new Int32Array(cap).fill(-1),
    value: new Float64Array(cap),
    count: new Int32Array(cap),
    depth: new Int8Array(cap),
    size: 0,
  }
  // the sample's positions sorted by each feature once; every node owns the same range [lo, hi) of each list, and a
  // cut splits each range in place, keeping it sorted (the classic presorted CART)
  const p = pre ?? presort(x, sample)
  const xs = p.xs
  // the cuts reorder these lists in place: work on copies when they are shared
  const sorted = pre ? pre.sorted.map((o) => o.slice()) : p.sorted
  const ys = Float64Array.from({ length: m }, (_, k) => y[sample[k]])
  const goLeft = new Uint8Array(m)
  const scratch = new Int32Array(m)
  const feats = Array.from({ length: nF }, (_, f) => f)

  const node = (lo: number, hi: number, depth: number): number => {
    const id = t.size++
    const n = hi - lo
    const any = sorted[0]
    let s = 0
    let ss = 0
    for (let k = lo; k < hi; k++) {
      const v = ys[any[k]]
      s += v
      ss += v * v
    }
    t.value[id] = s / n
    t.count[id] = n
    t.depth[id] = depth
    const sse = ss - (s * s) / n
    if (depth >= opts.maxDepth || n < 2 || sse <= 1e-12) return id

    let cand = feats
    if (opts.mtry < nF) {
      const r = opts.rng ?? rng(0)
      cand = feats.slice()
      for (let i = 0; i < opts.mtry; i++) {
        const j = i + r.int(nF - i)
        const tmp = cand[i]
        cand[i] = cand[j]
        cand[j] = tmp
      }
      cand = cand.slice(0, opts.mtry)
    }

    let bestGain = 1e-12
    let bestF = -1
    let bestT = 0
    for (const f of cand) {
      const col = xs[f]
      const ord = sorted[f]
      let sl = 0
      for (let k = lo; k < hi - 1; k++) {
        sl += ys[ord[k]]
        const a = col[ord[k]]
        const b = col[ord[k + 1]]
        if (b <= a) continue
        const nl = k + 1 - lo
        const nr = n - nl
        const sr = s - sl
        // the drop in the sum of squared deviations from cutting here
        const gain = (sl * sl) / nl + (sr * sr) / nr - (s * s) / n
        if (gain > bestGain + 1e-12) {
          bestGain = gain
          bestF = f
          bestT = (a + b) / 2
        }
      }
    }
    if (bestF < 0) return id

    // which positions go left, then a stable split of every feature's range
    const col = xs[bestF]
    let nl = 0
    for (let k = lo; k < hi; k++) {
      const pos = sorted[0][k]
      goLeft[pos] = col[pos] <= bestT ? 1 : 0
      nl += goLeft[pos]
    }
    for (let f = 0; f < nF; f++) {
      const ord = sorted[f]
      let a = lo
      let b = 0
      for (let k = lo; k < hi; k++) {
        const pos = ord[k]
        if (goLeft[pos]) ord[a++] = pos
        else scratch[b++] = pos
      }
      for (let k = 0; k < b; k++) ord[a + k] = scratch[k]
    }
    t.feature[id] = bestF
    t.threshold[id] = bestT
    t.left[id] = node(lo, lo + nl, depth + 1)
    t.right[id] = node(lo + nl, hi, depth + 1)
    return id
  }
  node(0, m, 0)
  return t
}

/** The node a point ends in, reading the tree no deeper than `depth`. */
export function leafOf(t: Tree, x1: number, x2: number, depth: number = MAX_DEPTH): number {
  let id = 0
  while (t.feature[id] >= 0 && t.depth[id] < depth) id = (t.feature[id] === 0 ? x1 : x2) <= t.threshold[id] ? t.left[id] : t.right[id]
  return id
}

/** The tree's value at a point: for a classification tree, the fraction of class 1 in its leaf. */
export const treeValue = (t: Tree, x1: number, x2: number, depth: number = MAX_DEPTH) => t.value[leafOf(t, x1, x2, depth)]

/** The leaves of the tree read to `depth`, each with its box in the plane. */
export interface Leaf {
  id: number
  value: number
  count: number
  box: { x1: [number, number]; x2: [number, number] }
}
export function leaves(t: Tree, depth: number, frame: [number, number] = [-1, 1]): Leaf[] {
  const out: Leaf[] = []
  const walk = (id: number, b: Leaf["box"]) => {
    if (t.feature[id] < 0 || t.depth[id] >= depth) {
      out.push({ id, value: t.value[id], count: t.count[id], box: b })
      return
    }
    const th = t.threshold[id]
    if (t.feature[id] === 0) {
      walk(t.left[id], { x1: [b.x1[0], Math.min(b.x1[1], th)], x2: b.x2 })
      walk(t.right[id], { x1: [Math.max(b.x1[0], th), b.x1[1]], x2: b.x2 })
    } else {
      walk(t.left[id], { x1: b.x1, x2: [b.x2[0], Math.min(b.x2[1], th)] })
      walk(t.right[id], { x1: b.x1, x2: [Math.max(b.x2[0], th), b.x2[1]] })
    }
  }
  walk(0, { x1: [frame[0], frame[1]], x2: [frame[0], frame[1]] })
  return out
}

/** The cuts of the tree read to `depth`, in the order they were made (depth first), each as a segment in its box. */
export interface Cut {
  feature: number
  threshold: number
  depth: number
  /** the segment the cut draws: along x₂ at x₁ = threshold, or along x₁ at x₂ = threshold */
  from: [number, number]
  to: [number, number]
}
export function cuts(t: Tree, depth: number, frame: [number, number] = [-1, 1]): Cut[] {
  const out: Cut[] = []
  const walk = (id: number, b: Leaf["box"]) => {
    if (t.feature[id] < 0 || t.depth[id] >= depth) return
    const th = t.threshold[id]
    if (t.feature[id] === 0) {
      out.push({ feature: 0, threshold: th, depth: t.depth[id], from: [th, b.x2[0]], to: [th, b.x2[1]] })
      walk(t.left[id], { x1: [b.x1[0], th], x2: b.x2 })
      walk(t.right[id], { x1: [th, b.x1[1]], x2: b.x2 })
    } else {
      out.push({ feature: 1, threshold: th, depth: t.depth[id], from: [b.x1[0], th], to: [b.x1[1], th] })
      walk(t.left[id], { x1: b.x1, x2: [b.x2[0], th] })
      walk(t.right[id], { x1: b.x1, x2: [th, b.x2[1]] })
    }
  }
  walk(0, { x1: [frame[0], frame[1]], x2: [frame[0], frame[1]] })
  return out
}

/** How many leaves the tree has when read to `depth`. */
export function leafCount(t: Tree, depth: number): number {
  let n = 0
  const walk = (id: number) => {
    if (t.feature[id] < 0 || t.depth[id] >= depth) n++
    else {
      walk(t.left[id])
      walk(t.right[id])
    }
  }
  walk(0)
  return n
}

// ── the three models ──────────────────────────────────────────────────────────

export type ModelKind = "tree" | "forest" | "boost"

/** The forest's settings: Breiman's random forest, one feature drawn per cut (of two), every tree on a bootstrap sample. */
export const FOREST = { maxTrees: 200, mtry: 1, seed: 101 } as const
/** The boosting's settings: least-squares boosting on the 0/1 labels, each tree's step scaled by the learning rate. */
export const BOOST = { maxTrees: 200, learningRate: 0.1 } as const

/** One tree on the whole training set, every cut free to use either feature. */
export function singleTree(pts: Point[]): Tree {
  const x = columns(pts)
  const y = Float64Array.from(pts, (p) => p.y)
  return growTree(
    x,
    y,
    Int32Array.from(pts, (_, i) => i),
    { maxDepth: MAX_DEPTH, mtry: 2 },
  )
}

/** FOREST.maxTrees trees, each on its own bootstrap sample (n draws with replacement), grown to MAX_DEPTH. */
export function forestTrees(pts: Point[], count: number = FOREST.maxTrees): Tree[] {
  const x = columns(pts)
  const y = Float64Array.from(pts, (p) => p.y)
  const n = pts.length
  const all = presort(
    x,
    Int32Array.from({ length: n }, (_, i) => i),
  )
  const times = new Int32Array(n)
  const start = new Int32Array(n)
  const out: Tree[] = []
  for (let k = 0; k < count; k++) {
    const r = rng(FOREST.seed * 1000 + k)
    // the bootstrap sample: n draws with replacement, kept as how many times each point was drawn
    times.fill(0)
    for (let i = 0; i < n; i++) times[r.int(n)]++
    // the sample listed point by point, and sorted by each feature straight from the whole set's sorted order
    const sample = new Int32Array(n)
    let at = 0
    for (let i = 0; i < n; i++) {
      start[i] = at
      for (let c = 0; c < times[i]; c++) sample[at++] = i
    }
    const pre: Presorted = {
      xs: x.map((col) => Float64Array.from(sample, (i) => col[i])),
      sorted: all.sorted.map((ord) => {
        const o = new Int32Array(n)
        let j = 0
        for (const i of ord) for (let c = 0; c < times[i]; c++) o[j++] = start[i] + c
        return o
      }),
    }
    out.push(growTree(x, y, sample, { maxDepth: MAX_DEPTH, mtry: FOREST.mtry, rng: r }, pre))
  }
  return out
}

/** How many times tree k's bootstrap sample drew each of n training points (0 for the points it left out). */
export function bootstrapTimes(n: number, k: number): Int32Array {
  const r = rng(FOREST.seed * 1000 + k)
  const times = new Int32Array(n)
  for (let i = 0; i < n; i++) times[r.int(n)]++
  return times
}

export interface Boosted {
  /** the starting prediction: the mean label */
  base: number
  trees: Tree[]
  depth: number
}

/**
 * Least-squares gradient boosting (Friedman's LS_Boost with shrinkage): start from the mean label; each round fits a
 * regression tree of depth `depth` to what is still missing (label − current prediction, the negative gradient of
 * half the squared error) and adds the learning rate times its leaf values. A point is class 1 when the sum is at
 * least 0.5.
 */
export function boostTrees(pts: Point[], depth: number, count: number = BOOST.maxTrees): Boosted {
  const x = columns(pts)
  const y = Float64Array.from(pts, (p) => p.y)
  const n = pts.length
  let base = 0
  for (const v of y) base += v
  base /= n
  const F = new Float64Array(n).fill(base)
  const r = new Float64Array(n)
  const all = Int32Array.from({ length: n }, (_, i) => i)
  const pre = presort(x, all)
  const trees: Tree[] = []
  for (let m = 0; m < count; m++) {
    for (let i = 0; i < n; i++) r[i] = y[i] - F[i]
    const t = growTree(x, r, all, { maxDepth: depth, mtry: 2 }, pre)
    trees.push(t)
    for (let i = 0; i < n; i++) F[i] += BOOST.learningRate * treeValue(t, x[0][i], x[1][i])
  }
  return { base, trees, depth }
}

/** A tree's vote at a point: 1, 0, or ½ when its leaf is split evenly. */
export const vote = (p: number) => (p > 0.5 ? 1 : p < 0.5 ? 0 : 0.5)

/** The share of the first `count` trees voting class 1, each read to `depth`. */
export function forestShare(trees: Tree[], count: number, depth: number, x1: number, x2: number): number {
  let v = 0
  for (let k = 0; k < count; k++) v += vote(treeValue(trees[k], x1, x2, depth))
  return v / count
}

/** The boosted sum after the first `count` trees. */
export function boostScore(b: Boosted, count: number, x1: number, x2: number): number {
  let F = b.base
  for (let k = 0; k < count; k++) F += BOOST.learningRate * treeValue(b.trees[k], x1, x2)
  return F
}

/** Accuracy: the share of points whose class `predict` gets right. */
export function accuracy(pts: Point[], predict: (x1: number, x2: number) => number): number {
  let ok = 0
  for (const p of pts) if (predict(p.x1, p.x2) === p.y) ok++
  return ok / pts.length
}

/** The best any model could do on the test set: the share of test labels the noise left alone. */
export const cleanShare = (pts: Point[]) => pts.filter((p) => p.y === p.clean).length / pts.length
