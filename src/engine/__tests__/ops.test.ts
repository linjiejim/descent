/** Every tensor op's backward against finite differences, plus a few forward values worked out by hand. */
import { describe, expect, it } from "vitest"
import { MLP, Linear } from "../nn.ts"
import {
  add,
  bceWithLogits,
  causalSelfAttention,
  crossEntropy,
  embedding,
  gelu,
  layerNorm,
  linear,
  mse,
  relu,
  sigmoid,
  softmax,
  takeRows,
  tanh,
} from "../ops.ts"
import { rng, type Rng } from "../rng.ts"
import { param, tensor, type Tensor } from "../tensor.ts"
import { gradCheck } from "./gradcheck.ts"

const randn = (r: Rng, shape: number[], std = 1, name = "") =>
  param(Float32Array.from({ length: shape.reduce((a, b) => a * b, 1) }, () => r.normal(0, std)), shape, name)

/** Away from 0 so relu's kink is never inside ±eps. */
const awayFromZero = (r: Rng, shape: number[]) =>
  param(Float32Array.from({ length: shape.reduce((a, b) => a * b, 1) }, () => (r.next() < 0.5 ? -1 : 1) * r.uniform(0.1, 1.5)), shape)

const TOL = 1e-3

describe("op gradients (finite differences)", () => {
  const cases: [string, (r: Rng) => { f: () => Tensor; inputs: Tensor[]; eps?: number; tol?: number }][] = [
    ["linear with bias", (r) => {
      const x = randn(r, [5, 7]), W = randn(r, [6, 7]), b = randn(r, [6])
      return { f: () => linear(x, W, b), inputs: [x, W, b] }
    }],
    ["linear, odd sizes past the 4×4 tiles", (r) => {
      const x = randn(r, [9, 11]), W = randn(r, [13, 11])
      return { f: () => linear(x, W, null), inputs: [x, W] }
    }],
    ["add", (r) => {
      const a = randn(r, [3, 4]), b = randn(r, [3, 4])
      return { f: () => add(a, b), inputs: [a, b] }
    }],
    ["embedding (repeated ids accumulate)", (r) => {
      const table = randn(r, [5, 3])
      return { f: () => embedding(table, [1, 3, 1, 0, 1]), inputs: [table] }
    }],
    ["takeRows", (r) => {
      const x = randn(r, [4, 3])
      return { f: () => takeRows(x, [3, 0, 3]), inputs: [x] }
    }],
    ["layerNorm", (r) => {
      const x = randn(r, [4, 8], 2), w = randn(r, [8]), b = randn(r, [8])
      return { f: () => layerNorm(x, w, b), inputs: [x, w, b], eps: 1e-3 }
    }],
    ["gelu", (r) => {
      const x = randn(r, [3, 7], 2)
      return { f: () => gelu(x), inputs: [x], eps: 1e-3 }
    }],
    ["relu", (r) => {
      const x = awayFromZero(r, [3, 7])
      return { f: () => relu(x), inputs: [x] }
    }],
    ["tanh", (r) => {
      const x = randn(r, [3, 7])
      return { f: () => tanh(x), inputs: [x], eps: 1e-3 }
    }],
    ["sigmoid", (r) => {
      const x = randn(r, [3, 7], 2)
      return { f: () => sigmoid(x), inputs: [x], eps: 1e-3 }
    }],
    ["softmax", (r) => {
      const x = randn(r, [3, 6], 2)
      return { f: () => softmax(x), inputs: [x], eps: 1e-3 }
    }],
    ["crossEntropy", (r) => {
      const x = randn(r, [6, 5], 2)
      return { f: () => crossEntropy(x, [0, 4, 2, 2, 1, 3]), inputs: [x], eps: 1e-2 }
    }],
    ["mse", (r) => {
      const x = randn(r, [6])
      return { f: () => mse(x, [0.5, -1, 2, 0, 0.3, 1]), inputs: [x] }
    }],
    ["bceWithLogits", (r) => {
      const x = randn(r, [6], 2)
      return { f: () => bceWithLogits(x, [1, 0, 1, 1, 0, 0]), inputs: [x] }
    }],
    ["causal self-attention (2 sequences, 3 heads)", (r) => {
      const qkv = randn(r, [2 * 5, 3 * 6])
      return { f: () => causalSelfAttention(qkv, 2, 5, 3).y, inputs: [qkv], eps: 1e-3 }
    }],
    ["Linear + MLP (gelu)", (r) => {
      const mlp = new MLP([4, 8, 8, 3], r, "gelu")
      const x = randn(r, [5, 4])
      return { f: () => mlp.forward(x), inputs: [x, ...mlp.parameters()], eps: 1e-3 }
    }],
    ["Linear + MLP (tanh) under a cross-entropy", (r) => {
      const mlp = new MLP([2, 6, 2], r, "tanh")
      const x = randn(r, [4, 2])
      return { f: () => crossEntropy(mlp.forward(x), [0, 1, 1, 0]), inputs: mlp.parameters() }
    }],
    ["logistic regression", (r) => {
      const lin = new Linear(3, 1, r)
      const x = randn(r, [8, 3])
      return { f: () => bceWithLogits(lin.forward(x), [1, 0, 0, 1, 1, 0, 1, 0]), inputs: lin.parameters() }
    }],
  ]
  for (const [name, make] of cases) {
    it(name, () => {
      const r = rng(7)
      const { f, inputs, eps, tol } = make(r)
      const res = gradCheck(f, inputs, r, { eps })
      expect(res.checked).toBeGreaterThan(0)
      expect(res.relErr, `relErr ${res.relErr}, maxAbsErr ${res.maxAbsErr}`).toBeLessThan(tol ?? TOL)
    })
  }
})

describe("op forward values", () => {
  it("linear computes x Wᵀ + b", () => {
    const y = linear(tensor([1, 2, 3, 4, 5, 6], [2, 3]), tensor([1, 0, -1, 2, 1, 0], [2, 3]), tensor([10, 20], [2]))
    expect(Array.from(y.data)).toEqual([1 - 3 + 10, 2 + 2 + 20, 4 - 6 + 10, 8 + 5 + 20])
  })

  it("softmax rows sum to 1 and survive huge logits", () => {
    const y = softmax(tensor([1000, 1000, 0, -1e4, 0, 1e4], [2, 3]))
    expect(y.data[0]).toBeCloseTo(0.5, 6)
    expect(y.data[5]).toBe(1)
    expect([...y.data].every(Number.isFinite)).toBe(true)
  })

  it("cross-entropy of uniform logits is ln V; stays finite when a probability underflows", () => {
    expect(crossEntropy(tensor(new Array(8).fill(0), [1, 8]), [3]).item()).toBeCloseTo(Math.log(8), 6)
    const l = crossEntropy(tensor([200, 0, 0], [1, 3]), [1]).item()
    expect(l).toBeCloseTo(200, 3)
  })

  it("layerNorm gives mean 0, variance 1 (biased) before w and b", () => {
    const one = tensor([1, 1, 1, 1], [4])
    const zero = tensor([0, 0, 0, 0], [4])
    const y = layerNorm(tensor([1, 2, 3, 4], [1, 4]), one, zero)
    const m = y.data.reduce((a, b) => a + b, 0) / 4
    const v = y.data.reduce((a, b) => a + (b - m) ** 2, 0) / 4
    expect(m).toBeCloseTo(0, 6)
    expect(v).toBeCloseTo(1 / (1 + 1e-5 / 1.25), 5)
  })

  it("attention is causal: the first position only sees itself, and rows of weights sum to 1", () => {
    const r = rng(3)
    const qkv = tensor(Float32Array.from({ length: 4 * 3 * 4 }, () => r.normal()), [4, 12])
    const { att, y } = causalSelfAttention(qkv, 1, 4, 2)
    for (let h = 0; h < 2; h++) {
      for (let t = 0; t < 4; t++) {
        let sum = 0
        for (let s = 0; s < 4; s++) {
          const w = att[(h * 4 + t) * 4 + s]
          if (s > t) expect(w).toBe(0)
          sum += w
        }
        expect(sum).toBeCloseTo(1, 6)
      }
    }
    // position 0's output for head 0 is exactly its own value vector
    for (let i = 0; i < 2; i++) expect(y.data[i]).toBeCloseTo(qkv.data[8 + i], 6)
  })
})
