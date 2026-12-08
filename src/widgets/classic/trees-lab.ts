/*
 * What the two experiments of classic/trees (and its film) read off the models in trees.ts: the trained models,
 * cached per angle (and per depth for boosting), the accuracy curves, the shading of the plane, and the numbers the
 * text quotes. Everything is computed on first use and kept: training a forest of 200 trees takes ~20 ms, a
 * boosting run ~10 ms, a curve a few ms, so a slider move never retrains what it has already seen.
 */
import {
  BOOST,
  FOREST,
  MAX_DEPTH,
  accuracy,
  boostScore,
  bootstrapTimes,
  columns,
  growTree,
  boostTrees,
  forestShare,
  forestTrees,
  leafCount,
  singleTree,
  testSet,
  trainSet,
  treeValue,
  vote,
  type Boosted,
  type Point,
  type Tree,
} from "./trees"

export type Which = "train" | "test"
export const pointsOf = (which: Which, deg = 0): Point[] => (which === "train" ? trainSet(deg) : testSet(deg))

// ── trained models, cached ────────────────────────────────────────────────────

const memo = new Map<string, unknown>()
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make())
  return memo.get(key) as T
}

export const treeAt = (deg = 0): Tree => once(`tree:${deg}`, () => singleTree(trainSet(deg)))
export const forestAt = (deg = 0): Tree[] => once(`forest:${deg}`, () => forestTrees(trainSet(deg)))
export const boostAt = (depth: number, deg = 0): Boosted => once(`boost:${deg}:${depth}`, () => boostTrees(trainSet(deg), depth))

// ── the three models, as one thing the experiments can ask ────────────────────

export type ModelKind = "tree" | "forest" | "boost"
export interface Setting {
  model: ModelKind
  /** how deep every tree is read */
  depth: number
  /** how many trees (ignored for one tree) */
  count: number
  /** the data turned by this many degrees */
  deg?: number
}

/** The class a setting predicts at a point. */
export function predict(s: Setting, x1: number, x2: number): number {
  const deg = s.deg ?? 0
  if (s.model === "tree") return vote(treeValue(treeAt(deg), x1, x2, s.depth))
  if (s.model === "forest") return forestShare(forestAt(deg), s.count, s.depth, x1, x2) >= 0.5 ? 1 : 0
  return boostScore(boostAt(s.depth, deg), s.count, x1, x2) >= 0.5 ? 1 : 0
}

// ── accuracy curves ───────────────────────────────────────────────────────────

/** One tree's accuracy read to depth 1 … MAX_DEPTH: index d − 1. */
export function treeCurve(which: Which, deg = 0): number[] {
  return once(`treeCurve:${which}:${deg}`, () => {
    const t = treeAt(deg)
    const pts = pointsOf(which, deg)
    return Array.from({ length: MAX_DEPTH }, (_, i) => {
      let ok = 0
      for (const p of pts) if (vote(treeValue(t, p.x1, p.x2, i + 1)) === p.y) ok++
      return ok / pts.length
    })
  })
}

/**
 * Every forest tree's vote at every point, at every depth at once: walking a point down a tree to its deepest leaf
 * passes the node it would stop at for each shallower depth. Bit d − 1 of `one` is set when the tree read to depth d
 * votes class 1 there, bit d − 1 of `half` when its leaf is split evenly. Indexed [tree × n + point].
 */
function forestVotes(which: Which, deg: number): { one: Uint16Array; half: Uint16Array } {
  return once(`forestVotes:${which}:${deg}`, () => {
    const trees = forestAt(deg)
    const pts = pointsOf(which, deg)
    const n = pts.length
    const one = new Uint16Array(trees.length * n)
    const half = new Uint16Array(trees.length * n)
    for (let k = 0; k < trees.length; k++) {
      const t = trees[k]
      for (let i = 0; i < n; i++) {
        const { x1, x2 } = pts[i]
        let id = 0
        let o = 0
        let h = 0
        for (let d = 1; d <= MAX_DEPTH; d++) {
          // the node a tree read to depth d stops at: step down while the node is a cut above depth d
          if (t.feature[id] >= 0 && t.depth[id] < d) id = (t.feature[id] === 0 ? x1 : x2) <= t.threshold[id] ? t.left[id] : t.right[id]
          const v = vote(t.value[id])
          if (v === 1) o |= 1 << (d - 1)
          else if (v === 0.5) h |= 1 << (d - 1)
        }
        one[k * n + i] = o
        half[k * n + i] = h
      }
    }
    return { one, half }
  })
}

/** The forest's accuracy with its first 1 … maxTrees trees, every tree read to `depth`: index k − 1. */
export function forestCurve(which: Which, depth: number, deg = 0): number[] {
  return once(`forestCurve:${which}:${depth}:${deg}`, () => {
    const { one, half } = forestVotes(which, deg)
    const pts = pointsOf(which, deg)
    const n = pts.length
    const bit = 1 << (depth - 1)
    // votes counted in halves so a split leaf's ½ stays an integer
    const votes = new Int32Array(n)
    const out: number[] = []
    for (let k = 0; k * n < one.length; k++) {
      let ok = 0
      for (let i = 0; i < n; i++) {
        votes[i] += one[k * n + i] & bit ? 2 : half[k * n + i] & bit ? 1 : 0
        // class 1 when at least half of the k + 1 trees vote for it
        const cls = votes[i] >= k + 1 ? 1 : 0
        if (cls === pts[i].y) ok++
      }
      out.push(ok / n)
    }
    return out
  })
}

/** The boosting's accuracy after 1 … maxTrees trees of depth `depth`: index k − 1. */
export function boostCurve(which: Which, depth: number, deg = 0): number[] {
  return once(`boostCurve:${which}:${depth}:${deg}`, () => {
    const b = boostAt(depth, deg)
    const pts = pointsOf(which, deg)
    const F = new Float64Array(pts.length).fill(b.base)
    const out: number[] = []
    for (let k = 0; k < b.trees.length; k++) {
      let ok = 0
      for (let i = 0; i < pts.length; i++) {
        F[i] += BOOST.learningRate * treeValue(b.trees[k], pts[i].x1, pts[i].x2)
        if ((F[i] >= 0.5 ? 1 : 0) === pts[i].y) ok++
      }
      out.push(ok / pts.length)
    }
    return out
  })
}

/** A setting's accuracy on the training or the test set, read off the cached curves. */
export function accuracyOf(s: Setting, which: Which): number {
  const deg = s.deg ?? 0
  if (s.model === "tree") return treeCurve(which, deg)[s.depth - 1]
  if (s.model === "forest") return forestCurve(which, s.depth, deg)[s.count - 1]
  return boostCurve(which, s.depth, deg)[s.count - 1]
}

/** Leaves of the one tree read to `depth`. */
export const leavesAt = (depth: number, deg = 0) => leafCount(treeAt(deg), depth)

// ── the plane's shading ───────────────────────────────────────────────────────

/** The plane is a G × G grid of cells over [−1, 1]²; row 0 is the top (x₂ = 1). */
export const GRID = 48
const cellX = (i: number) => -1 + ((i + 0.5) * 2) / GRID
/** How many cell centres lie at or below `v` along an axis (cells are ordered from −1 up). */
const below = (v: number) => Math.max(0, Math.min(GRID, Math.floor(((v + 1) * GRID) / 2 - 0.5) + 1))

/**
 * Add `weight × f(leaf value)` to every cell of `grid` (indexed [row][col] with row 0 at the top), for the tree read
 * to `depth`. Each leaf paints its box of cells, so a tree costs one pass over the grid, not one walk per cell.
 */
function paint(t: Tree, depth: number, grid: Float64Array, weight: number, f: (v: number) => number) {
  const walk = (id: number, c0: number, c1: number, r0: number, r1: number) => {
    // c: columns along x₁ (left to right); r: x₂ cells counted from the bottom
    if (c0 >= c1 || r0 >= r1) return
    if (t.feature[id] < 0 || t.depth[id] >= depth) {
      const add = weight * f(t.value[id])
      for (let r = r0; r < r1; r++) {
        const row = (GRID - 1 - r) * GRID
        for (let c = c0; c < c1; c++) grid[row + c] += add
      }
      return
    }
    const cut = below(t.threshold[id])
    if (t.feature[id] === 0) {
      walk(t.left[id], c0, Math.min(c1, Math.max(c0, cut)), r0, r1)
      walk(t.right[id], Math.max(c0, Math.min(c1, cut)), c1, r0, r1)
    } else {
      walk(t.left[id], c0, c1, r0, Math.min(r1, Math.max(r0, cut)))
      walk(t.right[id], c0, c1, Math.max(r0, Math.min(r1, cut)), r1)
    }
  }
  walk(0, 0, GRID, 0, GRID)
}

/**
 * The share of the vote for class 1 in every cell (0 … 1): one tree's leaf fraction, the forest's share of votes,
 * the boosting's sum clipped to 0 … 1. Row 0 is the top.
 */
export function shading(s: Setting): Float64Array {
  const deg = s.deg ?? 0
  const grid = new Float64Array(GRID * GRID)
  if (s.model === "tree") paint(treeAt(deg), s.depth, grid, 1, (v) => v)
  else if (s.model === "forest") {
    const trees = forestAt(deg)
    // Sum whole and half votes exactly, as forestShare does, before dividing.
    for (let k = 0; k < s.count; k++) paint(trees[k], s.depth, grid, 1, vote)
    for (let i = 0; i < grid.length; i++) grid[i] /= s.count
  } else {
    const b = boostAt(s.depth, deg)
    grid.fill(b.base)
    for (let k = 0; k < s.count; k++) paint(b.trees[k], MAX_DEPTH, grid, BOOST.learningRate, (v) => v)
    for (let i = 0; i < grid.length; i++) grid[i] = Math.max(0, Math.min(1, grid[i]))
  }
  return grid
}
export const cellCentre = (row: number, col: number): [number, number] => [cellX(col), cellX(GRID - 1 - row)]

// ── the numbers the text and the film quote ───────────────────────────────────

/** Depth and count of "every tree grown out" in the text: deep enough that every leaf is pure. */
export const DEEP = MAX_DEPTH
/** The boosting the text talks about: trees of depth 3. */
export const BOOST_DEPTH = 3
/** The boosting's two counts the text compares. */
export const BOOST_FEW = 20
export const BOOST_MANY = BOOST.maxTrees
/** The forest's two counts the text compares. */
export const FOREST_FEW = 10
export const FOREST_MANY = FOREST.maxTrees
/** The angle the second experiment's prediction asks about. */
export const TURN = 45

/** The depth (1 … MAX_DEPTH) at which one tree does best on the test set (the shallowest, on a tie). */
export function bestTreeDepth(deg = 0): number {
  const c = treeCurve("test", deg)
  let best = 0
  for (let i = 1; i < c.length; i++) if (c[i] > c[best] + 1e-12) best = i
  return best + 1
}

/** How deep the one tree really grows: its longest way from the root to a leaf (the slider's top is a cap, not this). */
export function grownDepth(deg = 0): number {
  const t = treeAt(deg)
  let m = 0
  for (let id = 0; id < t.size; id++) m = Math.max(m, t.depth[id])
  return m
}

/** The shallowest depth at which one tree gets every training point right. */
export function pureDepth(deg = 0): number {
  const c = treeCurve("train", deg)
  return c.findIndex((a) => a >= 1) + 1
}

// ── one tree, again and again: how unstable it is ─────────────────────────────

/** How many times the lesson redraws the training set to show one tree's wobble. */
export const BOOT_TRIES = 8

/**
 * Plain CART (both features at every cut, like the single tree) on the k-th bootstrap sample of the training set:
 * the same draws the forest's k-th tree uses, without the forest's random choice of feature.
 */
export const bootTree = (k: number): Tree =>
  once(`bootTree:${k}`, () => {
    const pts = trainSet()
    const times = bootstrapTimes(pts.length, k)
    const sample: number[] = []
    times.forEach((c, i) => {
      for (let j = 0; j < c; j++) sample.push(i)
    })
    return growTree(
      columns(pts),
      Float64Array.from(pts, (p) => p.y),
      sample,
      { maxDepth: MAX_DEPTH, mtry: 2 },
    )
  })

/** Test accuracy of the BOOT_TRIES redrawn trees, each cut all the way down. */
export const bootTestAccuracies = (): number[] => once("bootTests", () => Array.from({ length: BOOT_TRIES }, (_, k) => accuracy(testSet(), (a, b) => vote(treeValue(bootTree(k), a, b)))))

/** The share of the training points a forest tree's bootstrap sample leaves out, averaged over the forest. */
export const leftOutShare = (): number =>
  once("leftOut", () => {
    const n = trainSet().length
    let s = 0
    for (let k = 0; k < FOREST.maxTrees; k++) s += bootstrapTimes(n, k).filter((c) => c === 0).length / n
    return s / FOREST.maxTrees
  })

// ── the first cut, in detail ──────────────────────────────────────────────────

/** Gini impurity of a node with `ones` of `n` points in class 1: 2p(1 − p). */
export const gini = (ones: number, n: number) => (n ? 2 * (ones / n) * (1 - ones / n) : 0)

export interface RootCut {
  feature: number
  threshold: number
  n: number
  ones: number
  left: { n: number; ones: number }
  right: { n: number; ones: number }
  before: number
  after: number
}

/** The one tree's first cut on the unturned training set, with the impurity before and after. */
export function rootCut(): RootCut {
  return once("rootCut", () => {
    const t = treeAt()
    const pts = trainSet()
    const f = t.feature[0]
    const th = t.threshold[0]
    const side = (p: Point) => (f === 0 ? p.x1 : p.x2) <= th
    const L = pts.filter(side)
    const R = pts.filter((p) => !side(p))
    const ones = (ps: Point[]) => ps.filter((p) => p.y === 1).length
    const left = { n: L.length, ones: ones(L) }
    const right = { n: R.length, ones: ones(R) }
    const after = (left.n * gini(left.ones, left.n) + right.n * gini(right.ones, right.n)) / pts.length
    return { feature: f, threshold: th, n: pts.length, ones: ones(pts), left, right, before: gini(ones(pts), pts.length), after }
  })
}

/**
 * Weighted Gini after cutting the training set at `threshold` along `feature`: the curve chapter 2 of the film
 * sweeps. NaN where one side would be empty.
 */
export function giniAfterCut(feature: number, threshold: number): number {
  const pts = trainSet()
  let nl = 0
  let ol = 0
  let ot = 0
  for (const p of pts) {
    ot += p.y
    if ((feature === 0 ? p.x1 : p.x2) <= threshold) {
      nl++
      ol += p.y
    }
  }
  const nr = pts.length - nl
  if (!nl || !nr) return NaN
  return (nl * gini(ol, nl) + nr * gini(ot - ol, nr)) / pts.length
}
