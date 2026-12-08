/**
 * Tensor operations, each with its forward and its hand-written backward.
 * Shapes: a "batch of rows" is [N, C] row-major; N = batch × time for sequences.
 * Sums accumulate in JS doubles and are stored as float32.
 */
import { matmulABt, transpose } from "./kernels.ts"
import { result, type Tensor } from "./tensor.ts"

function rowsCols(x: Tensor): [number, number] {
  const C = x.shape[x.shape.length - 1]
  return [x.size / C, C]
}

/** y = x Wᵀ + b. x [N, I], W [O, I] (PyTorch's nn.Linear layout), b [O] or null → y [N, O]. */
export function linear(x: Tensor, W: Tensor, b: Tensor | null): Tensor {
  const [N, I] = rowsCols(x)
  const O = W.shape[0]
  if (W.shape[1] !== I) throw new Error(`linear: x has ${I} columns, W expects ${W.shape[1]}`)
  // #region linear-forward
  const y = matmulABt(x.data, W.data, N, O, I) // y[n][o] = Σ_i x[n][i] · W[o][i]
  if (b) for (let n = 0; n < N; n++) for (let o = 0; o < O; o++) y[n * O + o] += b.data[o]
  // #endregion
  const parents = b ? [x, W, b] : [x, W]
  return result(y, [...x.shape.slice(0, -1), O], parents, (out) => {
    const dy = out.grad!
    // #region linear-backward
    if (x.requiresGrad) addInto(x.g(), matmulABt(dy, transpose(W.data, O, I), N, I, O)) // ∂L/∂x = dy · W
    if (W.requiresGrad) addInto(W.g(), matmulABt(transpose(dy, N, O), transpose(x.data, N, I), O, I, N)) // ∂L/∂W = dyᵀ · x
    if (b && b.requiresGrad) {
      const db = b.g()
      for (let n = 0; n < N; n++) for (let o = 0; o < O; o++) db[o] += dy[n * O + o] // ∂L/∂b = Σ_n dy
    }
    // #endregion
  })
}

function addInto(target: Float32Array, src: Float32Array): void {
  for (let i = 0; i < target.length; i++) target[i] += src[i]
}

/** Elementwise a + b (same shape). */
export function add(a: Tensor, b: Tensor): Tensor {
  if (a.size !== b.size) throw new Error("add: shapes differ")
  const y = new Float32Array(a.size)
  for (let i = 0; i < y.length; i++) y[i] = a.data[i] + b.data[i]
  return result(y, a.shape, [a, b], (out) => {
    const dy = out.grad!
    if (a.requiresGrad) {
      const da = a.g()
      for (let i = 0; i < dy.length; i++) da[i] += dy[i]
    }
    if (b.requiresGrad) {
      const db = b.g()
      for (let i = 0; i < dy.length; i++) db[i] += dy[i]
    }
  })
}

/** Row lookup: table [V, C], ids (length N) → [N, C]. */
export function embedding(table: Tensor, ids: ArrayLike<number>): Tensor {
  const [V, C] = table.shape
  const N = ids.length
  const y = new Float32Array(N * C)
  // #region embedding
  for (let n = 0; n < N; n++) {
    const id = ids[n]
    if (id < 0 || id >= V) throw new Error(`embedding: id ${id} outside [0, ${V})`)
    y.set(table.data.subarray(id * C, id * C + C), n * C)
  }
  // #endregion
  return result(y, [N, C], [table], (out) => {
    const dy = out.grad!
    const dt = table.g()
    for (let n = 0; n < N; n++) {
      const off = ids[n] * C
      for (let c = 0; c < C; c++) dt[off + c] += dy[n * C + c]
    }
  })
}

/** Pick rows of x [N, C] → [rows.length, C]. */
export function takeRows(x: Tensor, rows: ArrayLike<number>): Tensor {
  const [, C] = rowsCols(x)
  const y = new Float32Array(rows.length * C)
  for (let r = 0; r < rows.length; r++) y.set(x.data.subarray(rows[r] * C, rows[r] * C + C), r * C)
  return result(y, [rows.length, C], [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < C; c++) dx[rows[r] * C + c] += dy[r * C + c]
  })
}

/** Layer normalization over the last dimension (biased variance, like PyTorch), then × w + b. */
export function layerNorm(x: Tensor, w: Tensor, b: Tensor, eps = 1e-5): Tensor {
  const [N, C] = rowsCols(x)
  const X = x.data
  const y = new Float32Array(N * C)
  const xhat = new Float32Array(N * C)
  const rstd = new Float32Array(N)
  for (let n = 0; n < N; n++) {
    const off = n * C
    // #region layer-norm
    let mean = 0
    for (let c = 0; c < C; c++) mean += X[off + c]
    mean /= C
    let variance = 0
    for (let c = 0; c < C; c++) variance += (X[off + c] - mean) ** 2
    variance /= C
    const r = 1 / Math.sqrt(variance + eps)
    for (let c = 0; c < C; c++) {
      xhat[off + c] = (X[off + c] - mean) * r
      y[off + c] = xhat[off + c] * w.data[c] + b.data[c]
    }
    // #endregion
    rstd[n] = r
  }
  return result(y, x.shape, [x, w, b], (out) => {
    const dy = out.grad!
    const dx = x.requiresGrad ? x.g() : null
    const dw = w.requiresGrad ? w.g() : null
    const db = b.requiresGrad ? b.g() : null
    for (let n = 0; n < N; n++) {
      const off = n * C
      // dxhat = dy · w ; dx = rstd · (dxhat − mean(dxhat) − xhat · mean(dxhat · xhat))
      let meanD = 0
      let meanDX = 0
      for (let c = 0; c < C; c++) {
        const d = dy[off + c] * w.data[c]
        meanD += d
        meanDX += d * xhat[off + c]
        if (dw) dw[c] += dy[off + c] * xhat[off + c]
        if (db) db[c] += dy[off + c]
      }
      meanD /= C
      meanDX /= C
      if (dx) {
        for (let c = 0; c < C; c++) {
          const d = dy[off + c] * w.data[c]
          dx[off + c] += rstd[n] * (d - meanD - xhat[off + c] * meanDX)
        }
      }
    }
  })
}

const GELU_K = Math.sqrt(2 / Math.PI)

/** GELU, tanh approximation (as in GPT-2; PyTorch nn.GELU(approximate="tanh")). */
export function gelu(x: Tensor): Tensor {
  const X = x.data
  const y = new Float32Array(x.size)
  const th = new Float32Array(x.size) // tanh(·) kept for the backward pass
  for (let i = 0; i < y.length; i++) {
    // #region gelu
    const v = X[i]
    th[i] = Math.tanh(GELU_K * (v + 0.044715 * v * v * v))
    y[i] = 0.5 * v * (1 + th[i])
    // #endregion
  }
  return result(y, x.shape, [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    for (let i = 0; i < dy.length; i++) {
      const v = X[i]
      const t = th[i]
      const dt = (1 - t * t) * GELU_K * (1 + 3 * 0.044715 * v * v)
      dx[i] += dy[i] * (0.5 * (1 + t) + 0.5 * v * dt)
    }
  })
}

export function relu(x: Tensor): Tensor {
  const y = new Float32Array(x.size)
  for (let i = 0; i < y.length; i++) y[i] = x.data[i] > 0 ? x.data[i] : 0
  return result(y, x.shape, [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    // #region relu-backward
    for (let i = 0; i < dy.length; i++) if (x.data[i] > 0) dx[i] += dy[i] // slope 1 where the input was positive, 0 elsewhere
    // #endregion
  })
}

export function tanh(x: Tensor): Tensor {
  const y = new Float32Array(x.size)
  for (let i = 0; i < y.length; i++) y[i] = Math.tanh(x.data[i])
  return result(y, x.shape, [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    for (let i = 0; i < dy.length; i++) dx[i] += dy[i] * (1 - y[i] * y[i])
  })
}

export function sigmoid(x: Tensor): Tensor {
  const y = new Float32Array(x.size)
  for (let i = 0; i < y.length; i++) y[i] = 1 / (1 + Math.exp(-x.data[i]))
  return result(y, x.shape, [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    for (let i = 0; i < dy.length; i++) dx[i] += dy[i] * y[i] * (1 - y[i])
  })
}

/** Softmax of one row of logits, in place into `out` (subtracts the max first so exp never overflows). */
// #region softmax
export function softmaxRow(logits: ArrayLike<number>, out: Float32Array | number[], from = 0, n = logits.length): void {
  let max = -Infinity
  for (let i = 0; i < n; i++) if (logits[from + i] > max) max = logits[from + i]
  let sum = 0
  for (let i = 0; i < n; i++) {
    const e = Math.exp(logits[from + i] - max)
    out[from + i] = e
    sum += e
  }
  for (let i = 0; i < n; i++) out[from + i] /= sum
}
// #endregion

/** Softmax over the last dimension. */
export function softmax(x: Tensor): Tensor {
  const [N, C] = rowsCols(x)
  const y = new Float32Array(x.size)
  for (let n = 0; n < N; n++) softmaxRow(x.data, y, n * C, C)
  return result(y, x.shape, [x], (out) => {
    const dy = out.grad!
    const dx = x.g()
    for (let n = 0; n < N; n++) {
      let dot = 0
      for (let c = 0; c < C; c++) dot += dy[n * C + c] * y[n * C + c]
      for (let c = 0; c < C; c++) dx[n * C + c] += y[n * C + c] * (dy[n * C + c] - dot)
    }
  })
}

/** Mean cross-entropy of logits [N, V] against integer targets (length N). Returns a 1-element tensor. */
export function crossEntropy(logits: Tensor, targets: ArrayLike<number>): Tensor {
  const [N, V] = rowsCols(logits)
  if (targets.length !== N) throw new Error(`crossEntropy: ${N} rows but ${targets.length} targets`)
  const probs = new Float32Array(N * V)
  let total = 0
  for (let n = 0; n < N; n++) {
    // #region cross-entropy
    softmaxRow(logits.data, probs, n * V, V) // p = softmax(logits)
    const p = probs[n * V + targets[n]]
    const rowLoss = -Math.log(p) // this position's loss: −log p(correct token)
    // #endregion
    // p can underflow to 0 when one logit is ~100 above the rest; logsumexp − logit is the same number, computed safely
    total += p > 0 ? rowLoss : stableRowLoss(logits.data, n * V, V, targets[n])
  }
  const loss = new Float32Array([total / N])
  return result(loss, [1], [logits], (out) => {
    const g = out.grad![0] / N
    const dl = logits.g()
    // ∂loss/∂logit = (softmax − onehot) / N
    for (let n = 0; n < N; n++) {
      for (let v = 0; v < V; v++) dl[n * V + v] += g * probs[n * V + v]
      dl[n * V + targets[n]] -= g
    }
  })
}

/** −log softmax(row)[target] as logsumexp − logit (finite even when the probability underflows). */
function stableRowLoss(L: Float32Array, off: number, V: number, target: number): number {
  let max = -Infinity
  for (let v = 0; v < V; v++) max = Math.max(max, L[off + v])
  let s = 0
  for (let v = 0; v < V; v++) s += Math.exp(L[off + v] - max)
  return max + Math.log(s) - L[off + target]
}

/** Mean squared error against fixed targets. */
export function mse(pred: Tensor, target: ArrayLike<number>): Tensor {
  const N = pred.size
  // #region mse
  let total = 0
  for (let i = 0; i < N; i++) total += (pred.data[i] - target[i]) ** 2 // squared error of each prediction
  const loss = total / N // their mean
  // #endregion
  return result(new Float32Array([loss]), [1], [pred], (out) => {
    const g = out.grad![0]
    const dp = pred.g()
    // #region mse-backward
    for (let i = 0; i < N; i++) dp[i] += (g * 2 * (pred.data[i] - target[i])) / N // ∂L/∂ŷᵢ = 2(ŷᵢ − yᵢ)/N
    // #endregion
  })
}

/** Mean binary cross-entropy on logits z with labels y in {0, 1} (logistic regression). */
export function bceWithLogits(z: Tensor, y: ArrayLike<number>): Tensor {
  const N = z.size
  let total = 0
  for (let i = 0; i < N; i++) {
    const v = z.data[i]
    // log(1 + e^v) − y v, written so large |v| doesn't overflow
    total += Math.max(v, 0) - v * y[i] + Math.log1p(Math.exp(-Math.abs(v)))
  }
  return result(new Float32Array([total / N]), [1], [z], (out) => {
    const g = out.grad![0] / N
    const dz = z.g()
    for (let i = 0; i < N; i++) dz[i] += g * (1 / (1 + Math.exp(-z.data[i])) - y[i])
  })
}

export interface Attention {
  /** [B·T, C] output, heads concatenated */
  y: Tensor
  /** attention weights after softmax, [B, nHead, T, T]; masked (future) entries are 0 */
  att: Float32Array
  /** scaled scores q·k/√d before softmax, [B, nHead, T, T], masked entries −Infinity; only when asked for */
  scores: Float32Array | null
}

/**
 * Causal multi-head self-attention on a fused qkv [B·T, 3C] (q | k | v along the last axis; head h uses
 * channels h·hs … (h+1)·hs of each, the same split as nanoGPT's c_attn). Position t attends to 0…t.
 */
export function causalSelfAttention(qkv: Tensor, B: number, T: number, nHead: number, keepScores = false): Attention {
  const C3 = qkv.shape[qkv.shape.length - 1]
  const C = C3 / 3
  const hs = C / nHead
  if (!Number.isInteger(hs)) throw new Error(`attention: ${C} channels don't split into ${nHead} heads`)
  const scale = 1 / Math.sqrt(hs)
  const X = qkv.data
  const att = new Float32Array(B * nHead * T * T)
  const scores = keepScores ? new Float32Array(B * nHead * T * T).fill(-Infinity) : null
  const y = new Float32Array(B * T * C)
  for (let b = 0; b < B; b++) {
    for (let h = 0; h < nHead; h++) {
      for (let t = 0; t < T; t++) {
        const q = (b * T + t) * C3 + h * hs // where this position's query starts
        const row = ((b * nHead + h) * T + t) * T // where its row of weights starts
        // #region attention-scores
        let max = -Infinity
        for (let s = 0; s <= t; s++) { // causal mask: only positions 0…t
          const k = (b * T + s) * C3 + C + h * hs
          let dot = 0
          for (let i = 0; i < hs; i++) dot += X[q + i] * X[k + i]
          att[row + s] = dot * scale // score = q·k / √d
          if (att[row + s] > max) max = att[row + s]
        }
        // #endregion
        if (scores) for (let s = 0; s <= t; s++) scores[row + s] = att[row + s]
        // #region attention-softmax
        let sum = 0
        for (let s = 0; s <= t; s++) {
          att[row + s] = Math.exp(att[row + s] - max)
          sum += att[row + s]
        }
        for (let s = 0; s <= t; s++) att[row + s] /= sum
        // #endregion
        // #region attention-mix
        const out = (b * T + t) * C + h * hs
        for (let s = 0; s <= t; s++) {
          const v = (b * T + s) * C3 + 2 * C + h * hs
          for (let i = 0; i < hs; i++) y[out + i] += att[row + s] * X[v + i] // y_t = Σ_s weight_ts · v_s
        }
        // #endregion
      }
    }
  }
  const yT = result(y, [B * T, C], [qkv], (out) => {
    const dy = out.grad!
    const dX = qkv.g()
    const datt = new Float32Array(T)
    for (let b = 0; b < B; b++) {
      for (let h = 0; h < nHead; h++) {
        for (let t = 0; t < T; t++) {
          const q = (b * T + t) * C3 + h * hs
          const row = ((b * nHead + h) * T + t) * T
          const o = (b * T + t) * C + h * hs
          // through the mix: ∂/∂weight_ts = dy_t · v_s ; ∂/∂v_s += weight_ts · dy_t
          let dot = 0
          for (let s = 0; s <= t; s++) {
            const v = (b * T + s) * C3 + 2 * C + h * hs
            let d = 0
            for (let i = 0; i < hs; i++) {
              d += dy[o + i] * X[v + i]
              dX[v + i] += att[row + s] * dy[o + i]
            }
            datt[s] = d
            dot += d * att[row + s]
          }
          // through the softmax, then the scaled dot product
          for (let s = 0; s <= t; s++) {
            const dscore = att[row + s] * (datt[s] - dot) * scale
            const k = (b * T + s) * C3 + C + h * hs
            for (let i = 0; i < hs; i++) {
              dX[q + i] += dscore * X[k + i]
              dX[k + i] += dscore * X[q + i]
            }
          }
        }
      }
    }
  })
  return { y: yT, att, scores }
}
