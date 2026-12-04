/**
 * One attention head, written to be read rather than to be fast: plain arrays, one vector at a time, no index
 * arithmetic. Lessons show its `attention-head` region in their code view and call it for the numbers they show.
 * It computes the same thing as causalSelfAttention (ops.ts) for a single head and a single position; a test
 * holds the two to the same numbers on the same weights.
 *
 * Matrices are arrays of rows in PyTorch's nn.Linear layout: W has one row per output number, so W·x is
 * `matVec(W, x)`. The paper writes the same thing as x times a matrix (Q = XW^Q); W here is that matrix transposed.
 */

export type Vec = number[]
/** Rows of numbers: W[o] is the row that makes output number o. */
export type Mat = number[][]

export function dot(a: Vec, b: Vec): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

/** W·x: one dot product per row of W. */
export function matVec(W: Mat, x: Vec): Vec {
  return W.map((row) => dot(row, x))
}

/** Numbers → weights that are positive and add up to 1 (the max is subtracted first so exp never overflows). */
export function softmaxVec(scores: Vec): Vec {
  const max = Math.max(...scores)
  const e = scores.map((s) => Math.exp(s - max))
  const sum = e.reduce((a, b) => a + b, 0)
  return e.map((x) => x / sum)
}

function addScaled(acc: Vec, w: number, v: Vec): Vec {
  return acc.map((a, i) => a + w * v[i])
}

export interface HeadResult {
  /** every position's query, key and value */
  q: Vec[]
  k: Vec[]
  v: Vec[]
  /** position t's dot product with positions 0…t: q_t·k_j */
  dots: Vec
  /** the same divided by √d_k */
  scores: Vec
  /** softmax of the scores */
  weights: Vec
  /** Σ_j weights_j · v_j */
  out: Vec
}

/**
 * Scaled dot-product attention for one head, from the point of view of position `t` (default: the last one),
 * which sees positions 0…t (the causal mask): softmax(q·kᵀ / √d_k) · V.
 */
export function attentionHead(xs: Vec[], Wq: Mat, Wk: Mat, Wv: Mat, t = xs.length - 1): HeadResult {
  // #region attention-head
  const q = xs.map((x) => matVec(Wq, x)) // query: what this position looks for
  const k = xs.map((x) => matVec(Wk, x)) // key: what this position is
  const v = xs.map((x) => matVec(Wv, x)) // value: what this position hands over
  const dk = q[t].length
  const dots = k.slice(0, t + 1).map((kj) => dot(q[t], kj)) // q·k
  const scores = dots.map((s) => s / Math.sqrt(dk)) // ÷ √d_k
  const weights = softmaxVec(scores) // positive, add up to 1
  let out = v[0].map(() => 0)
  weights.forEach((w, j) => (out = addScaled(out, w, v[j]))) // out = Σ_j w_j · v_j
  // #endregion
  return { q, k, v, dots, scores, weights, out }
}
