/**
 * Optimizers. Both follow PyTorch's update rules exactly (torch.optim.SGD and torch.optim.AdamW, defaults
 * noted below), so a lesson's numbers match what the same code would do in PyTorch.
 */
import type { Tensor } from "./tensor.ts"

/** Parameters with their own weight decay (like a PyTorch param group). */
export interface ParamGroup {
  params: Tensor[]
  weightDecay?: number
}

function groups(params: Tensor[] | ParamGroup[], defaultDecay: number): { params: Tensor[]; weightDecay: number }[] {
  if (params.length === 0) return []
  if ("params" in params[0]) return (params as ParamGroup[]).map((g) => ({ params: g.params, weightDecay: g.weightDecay ?? defaultDecay }))
  return [{ params: params as Tensor[], weightDecay: defaultDecay }]
}

export interface Optimizer {
  lr: number
  step(): void
  zeroGrad(): void
}

export interface SGDOptions {
  lr: number
  /** default 0 (plain gradient descent) */
  momentum?: number
  /** L2 added to the gradient (PyTorch SGD's weight_decay), default 0 */
  weightDecay?: number
}

/** Stochastic gradient descent, optionally with momentum (PyTorch's form: buf = μ·buf + g, p −= lr·buf; dampening 0, no Nesterov). */
export class SGD implements Optimizer {
  lr: number
  readonly momentum: number
  private readonly groups: { params: Tensor[]; weightDecay: number }[]
  private readonly buffers = new Map<Tensor, Float32Array>()

  constructor(params: Tensor[] | ParamGroup[], opts: SGDOptions) {
    this.lr = opts.lr
    this.momentum = opts.momentum ?? 0
    this.groups = groups(params, opts.weightDecay ?? 0)
  }

  step(): void {
    for (const { params, weightDecay } of this.groups) {
      for (const p of params) {
        if (!p.grad) continue
        if (this.momentum === 0 && weightDecay === 0) {
          sgdStep(p.data, p.grad, this.lr)
          continue
        }
        let buf = this.buffers.get(p)
        const first = !buf
        if (!buf) this.buffers.set(p, (buf = new Float32Array(p.size)))
        for (let i = 0; i < p.size; i++) {
          const g = p.grad[i] + weightDecay * p.data[i]
          buf[i] = this.momentum === 0 || first ? g : this.momentum * buf[i] + g
          p.data[i] -= this.lr * buf[i]
        }
      }
    }
  }

  zeroGrad(): void {
    for (const g of this.groups) for (const p of g.params) p.zeroGrad()
  }
}

/** One plain gradient-descent step: every parameter moves a little against its gradient. */
// #region sgd-step
export function sgdStep(params: Float32Array, grads: Float32Array, lr: number): void {
  for (let i = 0; i < params.length; i++) {
    params[i] -= lr * grads[i]
  }
}
// #endregion

export interface AdamWOptions {
  lr: number
  /** default 0.9 */
  beta1?: number
  /** default 0.999 */
  beta2?: number
  /** default 1e-8 */
  eps?: number
  /** decoupled weight decay, default 0.01 (PyTorch's default); groups can override */
  weightDecay?: number
}

/**
 * AdamW (Loshchilov & Hutter), as torch.optim.AdamW computes it:
 *   p ← p − lr·wd·p ;  m ← β1 m + (1−β1) g ;  v ← β2 v + (1−β2) g² ;
 *   p ← p − lr/(1−β1ᵗ) · m / (√v / √(1−β2ᵗ) + ε)
 */
export class AdamW implements Optimizer {
  lr: number
  readonly beta1: number
  readonly beta2: number
  readonly eps: number
  t = 0
  private readonly groups: { params: Tensor[]; weightDecay: number }[]
  private readonly state = new Map<Tensor, { m: Float32Array; v: Float32Array }>()

  constructor(params: Tensor[] | ParamGroup[], opts: AdamWOptions) {
    this.lr = opts.lr
    this.beta1 = opts.beta1 ?? 0.9
    this.beta2 = opts.beta2 ?? 0.999
    this.eps = opts.eps ?? 1e-8
    this.groups = groups(params, opts.weightDecay ?? 0.01)
  }

  step(): void {
    this.t++
    const { lr, beta1, beta2, eps, t } = this
    const bc1 = 1 - beta1 ** t
    const bc2 = Math.sqrt(1 - beta2 ** t)
    for (const { params, weightDecay } of this.groups) {
      for (const p of params) {
        if (!p.grad) continue
        let s = this.state.get(p)
        if (!s) this.state.set(p, (s = { m: new Float32Array(p.size), v: new Float32Array(p.size) }))
        const { m, v } = s
        const w = p.data
        const g = p.grad
        // #region adamw-step
        for (let i = 0; i < w.length; i++) {
          w[i] *= 1 - lr * weightDecay // decoupled weight decay
          m[i] = beta1 * m[i] + (1 - beta1) * g[i] // running mean of the gradient
          v[i] = beta2 * v[i] + (1 - beta2) * g[i] * g[i] // running mean of its square
          w[i] -= ((lr / bc1) * m[i]) / (Math.sqrt(v[i]) / bc2 + eps)
        }
        // #endregion
      }
    }
  }

  zeroGrad(): void {
    for (const g of this.groups) for (const p of g.params) p.zeroGrad()
  }
}

/** Scale all grads down so their global L2 norm is at most maxNorm (torch.nn.utils.clip_grad_norm_). Returns the norm before clipping. */
export function clipGradNorm(params: Tensor[], maxNorm: number): number {
  let sq = 0
  for (const p of params) if (p.grad) for (let i = 0; i < p.grad.length; i++) sq += p.grad[i] * p.grad[i]
  const norm = Math.sqrt(sq)
  const coef = maxNorm / (norm + 1e-6)
  if (coef < 1) for (const p of params) if (p.grad) for (let i = 0; i < p.grad.length; i++) p.grad[i] *= coef
  return norm
}
