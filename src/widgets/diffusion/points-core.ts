/** The 2-D models: two shapes, a noise-prediction net (diffusion) and two velocity nets (straight paths, and reflowed). */
import { rng, type MLP } from "@/engine"
import weights from "./points-weights.json"
import { forward, gaussians, inputs, loadNet, type PackedLayer } from "./diffusion-net"

export type Shape = "moons" | "ring"
export const SHAPES: { value: Shape; label: string }[] = [
  { value: "moons", label: "月牙" },
  { value: "ring", label: "环" },
]
const COND: Record<Shape | "none", number> = { moons: 0, ring: 1, none: 2 }

const nets = new Map<string, MLP>()
function net(name: "eps" | "vel" | "reflow"): MLP {
  let n = nets.get(name)
  if (!n) nets.set(name, (n = loadNet((weights as Record<string, PackedLayer[]>)[name])))
  return n
}

export const NOISE = 0.06

/** The skeleton of a shape at s in [0, 1): what train.py samples around. */
export function onShape(shape: Shape, s: number): [number, number] {
  if (shape === "ring") return [1.1 * Math.cos(s * 2 * Math.PI), 1.1 * Math.sin(s * 2 * Math.PI)]
  const t = ((s * 2) % 1) * Math.PI
  return s < 0.5 ? [Math.cos(t) - 0.5, Math.sin(t) - 0.25] : [0.5 - Math.cos(t), 0.25 - Math.sin(t)]
}

/** n real points of a shape, flat [x0, y0, x1, y1, …]. */
export function realPoints(shape: Shape, n: number, seed: number): Float32Array {
  const r = rng(seed)
  const out = new Float32Array(2 * n)
  for (let i = 0; i < n; i++) {
    const [x, y] = onShape(shape, r.next())
    out[2 * i] = x + NOISE * r.normal(0, 1)
    out[2 * i + 1] = y + NOISE * r.normal(0, 1)
  }
  return out
}

/** The noise the eps net reads off noisy points at noise level u (0 clean, 1 pure noise). */
export function predictNoise(x: Float32Array, u: number, shape: Shape | "none"): Float32Array {
  return forward(net("eps"), inputs(x, 2, u, COND[shape], 3), x.length / 2)
}

export type Spacing = "even" | "noisy" | "clean"
export const START_U = 0.98

/** The N + 1 noise levels a sampler walks through, from START_U down to 0. */
export function levels(steps: number, spacing: Spacing): number[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = i / steps
    return START_U * (spacing === "even" ? 1 - s : spacing === "noisy" ? 1 - s * s : (1 - s) * (1 - s))
  })
}

const clamp = (v: number, lim: number) => (v > lim ? lim : v < -lim ? -lim : v)

export function mixCoefficients(u: number) {
  const a = (u * Math.PI) / 2
  return { c: Math.cos(a), s: Math.sin(a) }
}

/** One deterministic (DDIM) step from level u to level next, given the predicted noise. */
export function ddimStep(x: Float32Array, eps: Float32Array, u: number, next: number, lim = 2.5): Float32Array {
  const { c, s } = mixCoefficients(u)
  const mix = mixCoefficients(next)
  return x.map((v, i) => {
    const x0 = clamp((v - s * eps[i]) / c, lim)
    return mix.c * x0 + mix.s * eps[i]
  })
}

export const startNoise = (n: number, seed: number) => gaussians(2 * n, seed)

/** Every frame of a diffusion sampling run: frames[0] is the noise, frames[steps] the result. */
export function diffusionFrames(shape: Shape, steps: number, spacing: Spacing, n: number, seed: number): Float32Array[] {
  const u = levels(steps, spacing)
  const frames = [startNoise(n, seed)]
  for (let i = 0; i < steps; i++) frames.push(ddimStep(frames[i], predictNoise(frames[i], u[i], shape), u[i], u[i + 1]))
  return frames
}

/** Every frame of a flow-matching run: plain Euler steps of the learned velocity from t = 0 to 1. */
export function flowFrames(which: "vel" | "reflow", shape: Shape, steps: number, n: number, seed: number): Float32Array[] {
  const frames = [startNoise(n, seed)]
  for (let i = 0; i < steps; i++) {
    const x = frames[i]
    const v = forward(net(which), inputs(x, 2, i / steps, COND[shape], 3), n)
    frames.push(x.map((p, j) => p + v[j] / steps))
  }
  return frames
}

const skeleton = new Map<Shape, [number, number][]>()
export const bones = (shape: Shape) => {
  let s = skeleton.get(shape)
  if (!s) skeleton.set(shape, (s = Array.from({ length: 80 }, (_, i) => onShape(shape, i / 80))))
  return s
}

export const DISTANCE_HINT = "形状距离越小越好。蓝点找最近的虚线点，虚线点也找最近的蓝点。两边各算平均距离，再取平均，既看贴得近不近，也看铺得全不全。"

/**
 * How far a set of points is from a shape, in the plot's units: the average of "each point to the nearest spot of
 * the shape" (are they on it?) and "each spot of the shape to the nearest point" (is all of it covered?).
 */
export function shapeDistance(points: Float32Array, shape: Shape): number {
  const n = points.length / 2
  const b = bones(shape)
  const near = new Float32Array(b.length).fill(Infinity)
  let on = 0
  for (let i = 0; i < n; i++) {
    let best = Infinity
    for (let k = 0; k < b.length; k++) {
      const d = Math.hypot(points[2 * i] - b[k][0], points[2 * i + 1] - b[k][1])
      if (d < best) best = d
      if (d < near[k]) near[k] = d
    }
    on += best
  }
  return (on / n + near.reduce((s, d) => s + d, 0) / b.length) / 2
}

/**
 * Guided sampling: eps = eps(no shape) + guidance · (eps(shape) − eps(no shape)). 0 ignores the shape asked for,
 * 1 is plain conditional, above 1 pushes further.
 */
export function guidedPoints(shape: Shape, guidance: number, steps: number, n: number, seed: number): Float32Array {
  const u = levels(steps, "even")
  let x = startNoise(n, seed)
  for (let i = 0; i < steps; i++) {
    const plain = predictNoise(x, u[i], "none")
    const cond = predictNoise(x, u[i], shape)
    x = ddimStep(x, plain.map((v, k) => v + guidance * (cond[k] - v)), u[i], u[i + 1])
  }
  return x
}

/** How near to the shape a point has to be to count: two and a half times the data's own noise. */
export const NEAR = 0.15

/** Share of the points that sit on the shape, and share of the shape that has a point beside it. */
export function onAndCovered(points: Float32Array, shape: Shape): { on: number; covered: number } {
  const n = points.length / 2
  const b = bones(shape)
  const seen = new Set<number>()
  let on = 0
  for (let i = 0; i < n; i++) {
    let best = Infinity
    for (let k = 0; k < b.length; k++) {
      const d = Math.hypot(points[2 * i] - b[k][0], points[2 * i + 1] - b[k][1])
      if (d < best) best = d
      if (d < NEAR) seen.add(k)
    }
    if (best < NEAR) on++
  }
  return { on: on / n, covered: seen.size / b.length }
}
