/** The chapter's shared plumbing: int16 weights (scripts/data/diffusion/train.py) into the engine's MLP, and one batched forward. */
import { MLP, Tensor, noGrad, rng } from "@/engine"

export interface PackedLayer {
  in: number
  out: number
  w: { scale: number; data: string }
  b: { scale: number; data: string }
}

export function unpack(t: { scale: number; data: string }): Float32Array {
  const bin = atob(t.data)
  const out = new Float32Array(bin.length / 2)
  for (let i = 0; i < out.length; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)
    if (v >= 32768) v -= 65536
    out[i] = v * t.scale
  }
  return out
}

export function loadNet(layers: PackedLayer[]): MLP {
  const net = new MLP([layers[0].in, ...layers.map((l) => l.out)], rng(0), "gelu")
  layers.forEach((l, i) => {
    net.layers[i].W.data.set(unpack(l.w))
    net.layers[i].b!.data.set(unpack(l.b))
  })
  return net
}

export function forward(net: MLP, input: Float32Array, rows: number): Float32Array {
  return noGrad(() => net.forward(new Tensor(input, [rows, input.length / rows])).data)
}

const FREQS = [0.25, 0.5, 1, 2]

/** The 8 numbers that tell a net how noisy its input is (u in 0..1); the same as features() in train.py. */
export function timeFeatures(u: number): number[] {
  return [...FREQS.map((f) => Math.sin(u * f * 2 * Math.PI)), ...FREQS.map((f) => Math.cos(u * f * 2 * Math.PI))]
}

/** Rows of [x (dim numbers), time features, one-hot condition]. `classes` 0 means no condition input. */
export function inputs(x: Float32Array, dim: number, u: number, cond: number, classes: number): Float32Array {
  const rows = x.length / dim
  const width = dim + 8 + classes
  const out = new Float32Array(rows * width)
  const feat = timeFeatures(u)
  for (let r = 0; r < rows; r++) {
    out.set(x.subarray(r * dim, (r + 1) * dim), r * width)
    out.set(feat, r * width + dim)
    if (classes) out[r * width + dim + 8 + cond] = 1
  }
  return out
}

/** Seeded standard normal numbers. */
export function gaussians(n: number, seed: number): Float32Array {
  const r = rng(seed)
  return Float32Array.from({ length: n }, () => r.normal(0, 1))
}
