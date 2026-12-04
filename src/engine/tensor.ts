/**
 * Tensors and reverse-mode autograd.
 *
 * A Tensor is a Float32Array plus a shape (row-major). Each operation in ops.ts computes its output and,
 * when gradients are on, attaches a `backwardFn` that knows how to push the output's grad into its inputs'
 * grads. `loss.backward()` sorts the graph and calls those functions from the loss back to the parameters.
 * Operations are coarse (a whole linear layer, a whole attention) with hand-written backward, so a GPT
 * step is a few dozen nodes, not millions.
 */

let gradEnabled = true

/** Run fn without recording a graph (inference, sampling, evaluation). */
export function noGrad<T>(fn: () => T): T {
  const prev = gradEnabled
  gradEnabled = false
  try {
    return fn()
  } finally {
    gradEnabled = prev
  }
}

export function isGradEnabled(): boolean {
  return gradEnabled
}

export class Tensor {
  data: Float32Array
  readonly shape: number[]
  /** same length as data; allocated on first use */
  grad: Float32Array | null = null
  readonly requiresGrad: boolean
  readonly parents: Tensor[]
  backwardFn: (() => void) | null
  name: string

  constructor(data: Float32Array, shape: number[], requiresGrad = false, parents: Tensor[] = [], backwardFn: (() => void) | null = null, name = "") {
    const size = shape.reduce((a, b) => a * b, 1)
    if (data.length !== size) throw new Error(`Tensor: data has ${data.length} numbers but shape [${shape}] needs ${size}`)
    this.data = data
    this.shape = shape
    this.requiresGrad = requiresGrad
    this.parents = parents
    this.backwardFn = backwardFn
    this.name = name
  }

  get size(): number {
    return this.data.length
  }

  /** Grad buffer, created (zeroed) the first time something writes to it. */
  g(): Float32Array {
    if (!this.grad) this.grad = new Float32Array(this.data.length)
    return this.grad
  }

  zeroGrad(): void {
    if (this.grad) this.grad.fill(0)
  }

  /** The single number in a one-element tensor (a loss). */
  item(): number {
    return this.data[0]
  }

  /**
   * Backpropagate from this tensor into every tensor that requires grad. From a loss (one number) no argument
   * is needed; from anything bigger, pass the upstream gradient ∂L/∂this.
   */
  backward(seed?: ArrayLike<number>): void {
    if (!seed && this.size !== 1) throw new Error("backward() starts from a single number (the loss), or pass the upstream gradient")
    if (seed) this.g().set(seed)
    else this.g()[0] = 1
    // #region backward
    const order = topoSort(this) // everything this depends on, inputs first
    for (let i = order.length - 1; i >= 0; i--) {
      order[i].backwardFn?.() // each op pushes its output's grad into its inputs' grads
    }
    // #endregion
  }
}

/** Every tensor that `root` depends on and that needs a grad, inputs before outputs. */
export function topoSort(root: Tensor): Tensor[] {
  const order: Tensor[] = []
  const seen = new Set<Tensor>()
  const stack: [Tensor, boolean][] = [[root, false]]
  while (stack.length) {
    const [t, done] = stack.pop()!
    if (done) {
      order.push(t)
      continue
    }
    if (seen.has(t) || !t.requiresGrad) continue
    seen.add(t)
    stack.push([t, true])
    for (const p of t.parents) if (!seen.has(p)) stack.push([p, false])
  }
  return order
}

/** A trainable tensor (leaf that requires grad). */
export function param(data: Float32Array, shape: number[], name = ""): Tensor {
  return new Tensor(data, shape, true, [], null, name)
}

/** A constant tensor (no grad). */
export function tensor(data: ArrayLike<number>, shape: number[]): Tensor {
  return new Tensor(Float32Array.from(data), shape)
}

export function zeros(shape: number[]): Tensor {
  return new Tensor(new Float32Array(shape.reduce((a, b) => a * b, 1)), shape)
}

/**
 * Build an op's output. If grads are on and any input needs one, the output joins the graph with `backward`;
 * otherwise it is a plain constant and `backward` is never kept.
 */
export function result(data: Float32Array, shape: number[], parents: Tensor[], backward: (out: Tensor) => void): Tensor {
  const needs = gradEnabled && parents.some((p) => p.requiresGrad)
  if (!needs) return new Tensor(data, shape)
  const out = new Tensor(data, shape, true, parents)
  out.backwardFn = () => {
    if (out.grad) backward(out)
  }
  return out
}
