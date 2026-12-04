/**
 * Small building blocks on top of the tensor ops: a linear layer and an MLP. Linear regression is a
 * Linear(nIn, 1) with mse; logistic regression is a Linear(nIn, 1) with bceWithLogits (or Linear(nIn, k)
 * with crossEntropy for k classes).
 */
import { gelu, linear, relu, tanh } from "./ops.ts"
import type { Rng } from "./rng.ts"
import { param, type Tensor } from "./tensor.ts"

export class Linear {
  readonly W: Tensor
  readonly b: Tensor | null

  /**
   * PyTorch's default nn.Linear init: weight and bias ~ U(−1/√nIn, 1/√nIn).
   * Pass `std` to draw weights from N(0, std) and start the bias at 0 instead (the GPT init).
   */
  constructor(nIn: number, nOut: number, random: Rng, opts: { bias?: boolean; std?: number; name?: string } = {}) {
    const bound = 1 / Math.sqrt(nIn)
    const draw = opts.std !== undefined ? () => random.normal(0, opts.std) : () => random.uniform(-bound, bound)
    const name = opts.name ?? "linear"
    this.W = param(Float32Array.from({ length: nOut * nIn }, draw), [nOut, nIn], `${name}.weight`)
    this.b = opts.bias === false ? null : param(Float32Array.from({ length: nOut }, opts.std !== undefined ? () => 0 : () => random.uniform(-bound, bound)), [nOut], `${name}.bias`)
  }

  forward(x: Tensor): Tensor {
    return linear(x, this.W, this.b)
  }

  parameters(): Tensor[] {
    return this.b ? [this.W, this.b] : [this.W]
  }
}

export type Activation = "relu" | "tanh" | "gelu"

const ACT = { relu, tanh, gelu }

/** Fully connected network: sizes = [nIn, hidden..., nOut]; the last layer has no activation (it gives logits or a value). */
export class MLP {
  readonly layers: Linear[]
  readonly activation: Activation

  constructor(sizes: number[], random: Rng, activation: Activation = "relu") {
    this.activation = activation
    this.layers = sizes.slice(0, -1).map((n, i) => new Linear(n, sizes[i + 1], random, { name: `layers.${i}` }))
  }

  // #region mlp-forward
  forward(x: Tensor): Tensor {
    let h = x
    this.layers.forEach((layer, i) => {
      h = layer.forward(h)
      if (i < this.layers.length - 1) h = ACT[this.activation](h)
    })
    return h
  }
  // #endregion

  parameters(): Tensor[] {
    return this.layers.flatMap((l) => l.parameters())
  }
}
