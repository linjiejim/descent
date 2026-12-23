/**
 * Rotary position embedding (Su et al. 2021), one pair of dimensions, written to be read: a query at position m
 * is turned by m·θ, a key at position n by n·θ, and their dot product then depends on n − m only.
 */
import { dot } from "./attention-head.ts"

export type Vec2 = [number, number]

/** Turn (x, y) by `angle` radians, counter-clockwise. */
export function rotate2([x, y]: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c * x - s * y, s * x + c * y]
}

/** q at position m and k at position n, each turned by position × theta, then dotted. */
export function ropeDot(q: Vec2, k: Vec2, m: number, n: number, theta: number): number {
  return dot(rotate2(q, m * theta), rotate2(k, n * theta))
}
