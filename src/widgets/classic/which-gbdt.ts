/*
 * Gradient-boosted decision trees, small enough to train in the reader's browser: the 「树模型集成」 of the
 * 「什么时候不需要深度学习」 lesson. The engine has no trees, so they live here.
 *
 * Each round fits one regression tree to the current gradients of the loss and adds a shrunken copy of it to the
 * running prediction. Trees are grown level by level with the exact greedy split of XGBoost (Chen & Guestrin 2016,
 * second-order form): a split's gain is G_L²/(H_L+λ) + G_R²/(H_R+λ) − G²/(H+λ), a leaf's value −G/(H+λ),
 * where G and H are the sums of the loss's first and second derivatives over the leaf's rows.
 *   squared error:  g = ŷ − y,  h = 1
 *   logistic loss:  g = p − y,  h = p(1 − p),  p = σ(ŷ)
 * Every column is presorted once; a level scans each column's sorted rows once, so a level costs columns × rows.
 * Deterministic: no sampling of rows or columns, ties broken by column order.
 */

export type Task = "regression" | "classification"

export interface BoostOptions {
  /** rounds (trees) */
  rounds: number
  /** depth of each tree: 3 → at most 8 leaves */
  depth: number
  /** shrinkage: each tree's leaves are multiplied by it */
  eta: number
  /** L2 on the leaf values (XGBoost's λ) */
  lambda: number
  /** fewest rows a leaf may hold */
  minLeaf: number
}

export const BOOST_DEFAULTS: BoostOptions = { rounds: 150, depth: 3, eta: 0.1, lambda: 1, minLeaf: 5 }

export interface Node {
  /** column split on, −1 for a leaf */
  col: number
  thr: number
  left: number
  right: number
  value: number
}

export interface Boosted {
  task: Task
  base: number
  trees: Node[][]
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

function treeValue(tree: Node[], row: ArrayLike<number>): number {
  let k = 0
  while (tree[k].col >= 0) k = row[tree[k].col] < tree[k].thr ? tree[k].left : tree[k].right
  return tree[k].value
}

/** The raw score: a value for regression, a logit for classification. */
export function boostedScore(m: Boosted, row: ArrayLike<number>): number {
  let s = m.base
  for (const t of m.trees) s += treeValue(t, row)
  return s
}

/** Prediction: the value (regression) or the probability of class 1 (classification). */
export function boostedPredict(m: Boosted, row: ArrayLike<number>): number {
  const s = boostedScore(m, row)
  return m.task === "classification" ? sigmoid(s) : s
}

/**
 * Train, one round per step of the generator (so a page can spread the work over frames). The last value is the
 * model. `X` is rows of numbers, `y` the targets (0 / 1 for classification).
 */
export function* boostSteps(X: number[][], y: number[], task: Task, opts: BoostOptions = BOOST_DEFAULTS): Generator<number, Boosted> {
  const n = X.length
  const d = X[0].length
  const mean = y.reduce((a, b) => a + b, 0) / n
  const base = task === "classification" ? Math.log(Math.max(1e-6, mean) / Math.max(1e-6, 1 - mean)) : mean
  const model: Boosted = { task, base, trees: [] }
  const score = new Float64Array(n).fill(base)
  const g = new Float64Array(n)
  const h = new Float64Array(n)
  // presort every column once
  const sorted: Int32Array[] = []
  for (let c = 0; c < d; c++) {
    const idx = Array.from({ length: n }, (_, i) => i)
    idx.sort((a, b) => X[a][c] - X[b][c] || a - b)
    sorted.push(Int32Array.from(idx))
  }
  const nodeOf = new Int32Array(n)

  for (let round = 0; round < opts.rounds; round++) {
    for (let i = 0; i < n; i++) {
      if (task === "classification") {
        const p = sigmoid(score[i])
        g[i] = p - y[i]
        h[i] = Math.max(p * (1 - p), 1e-12)
      } else {
        g[i] = score[i] - y[i]
        h[i] = 1
      }
    }
    const tree = growTree(X, g, h, sorted, nodeOf, opts)
    for (const node of tree) if (node.col < 0) node.value *= opts.eta
    for (let i = 0; i < n; i++) score[i] += treeValue(tree, X[i])
    model.trees.push(tree)
    yield round + 1
  }
  return model
}

/** Train to the end in one go. */
export function boost(X: number[][], y: number[], task: Task, opts: BoostOptions = BOOST_DEFAULTS): Boosted {
  const it = boostSteps(X, y, task, opts)
  for (;;) {
    const r = it.next()
    if (r.done) return r.value
  }
}

function growTree(X: number[][], g: Float64Array, h: Float64Array, sorted: Int32Array[], nodeOf: Int32Array, opts: BoostOptions): Node[] {
  const n = X.length
  const d = X[0].length
  const { lambda, minLeaf } = opts
  const nodes: Node[] = [{ col: -1, thr: 0, left: -1, right: -1, value: 0 }]
  nodeOf.fill(0)
  const leafValue = (G: number, H: number) => -G / (H + lambda)
  const score = (G: number, H: number) => (G * G) / (H + lambda)
  // the nodes still open at this level, by index into `nodes`
  let open = [0]
  {
    let G = 0
    let H = 0
    for (let i = 0; i < n; i++) {
      G += g[i]
      H += h[i]
    }
    nodes[0].value = leafValue(G, H)
  }
  for (let level = 0; level < opts.depth && open.length; level++) {
    const slotOf = new Int32Array(nodes.length).fill(-1)
    open.forEach((k, s) => (slotOf[k] = s))
    const m = open.length
    const totG = new Float64Array(m)
    const totH = new Float64Array(m)
    const totN = new Int32Array(m)
    for (let i = 0; i < n; i++) {
      const s = slotOf[nodeOf[i]]
      if (s < 0) continue
      totG[s] += g[i]
      totH[s] += h[i]
      totN[s]++
    }
    const best = Array.from({ length: m }, () => ({ gain: 1e-9, col: -1, thr: 0 }))
    const GL = new Float64Array(m)
    const HL = new Float64Array(m)
    const NL = new Int32Array(m)
    const last = new Float64Array(m)
    for (let c = 0; c < d; c++) {
      GL.fill(0)
      HL.fill(0)
      NL.fill(0)
      last.fill(Number.NaN)
      const col = sorted[c]
      for (let j = 0; j < n; j++) {
        const i = col[j]
        const s = slotOf[nodeOf[i]]
        if (s < 0) continue
        const v = X[i][c]
        // a split between the previous value in this node and this one
        if (NL[s] >= minLeaf && totN[s] - NL[s] >= minLeaf && v > last[s]) {
          const gain = score(GL[s], HL[s]) + score(totG[s] - GL[s], totH[s] - HL[s]) - score(totG[s], totH[s])
          if (gain > best[s].gain) best[s] = { gain, col: c, thr: (last[s] + v) / 2 }
        }
        GL[s] += g[i]
        HL[s] += h[i]
        NL[s]++
        last[s] = v
      }
    }
    const next: number[] = []
    const children = new Map<number, [number, number]>()
    open.forEach((k, s) => {
      const b = best[s]
      if (b.col < 0) return
      const L = nodes.length
      nodes.push({ col: -1, thr: 0, left: -1, right: -1, value: 0 }, { col: -1, thr: 0, left: -1, right: -1, value: 0 })
      Object.assign(nodes[k], { col: b.col, thr: b.thr, left: L, right: L + 1 })
      children.set(k, [L, L + 1])
      next.push(L, L + 1)
    })
    // route the rows, and give each child its leaf value
    const cg = new Map<number, [number, number]>()
    for (let i = 0; i < n; i++) {
      const k = nodeOf[i]
      const ch = children.get(k)
      if (!ch) continue
      const to = X[i][nodes[k].col] < nodes[k].thr ? ch[0] : ch[1]
      nodeOf[i] = to
      const acc = cg.get(to) ?? [0, 0]
      acc[0] += g[i]
      acc[1] += h[i]
      cg.set(to, acc)
    }
    for (const k of next) {
      const [G, H] = cg.get(k) ?? [0, 0]
      nodes[k].value = leafValue(G, H)
    }
    open = next
  }
  return nodes
}
