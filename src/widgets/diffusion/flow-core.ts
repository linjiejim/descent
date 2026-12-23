/** 流匹配与少步采样: the same noise and the same shape, walked along diffusion paths, straight paths, and reflowed ones. */
import { diffusionFrames, flowFrames, shapeDistance, type Shape } from "./points-core"

export type Path = "diffusion" | "straight" | "reflow"
export const PATH_NAMES: Record<Path, string> = { diffusion: "扩散路径", straight: "直线路径", reflow: "拉直过一次" }
export const N_POINTS = 200
export const SEED = 1
/** How many of the points also draw where they have been. */
export const TRACED = 24

export function walk(path: Path, shape: Shape, steps: number) {
  const frames = path === "diffusion" ? diffusionFrames(shape, steps, "even", N_POINTS, SEED) : flowFrames(path === "straight" ? "vel" : "reflow", shape, steps, N_POINTS, SEED)
  return { frames, end: frames[steps], distance: shapeDistance(frames[steps], shape) }
}

/** How much longer a traced point's route is than the straight line between its two ends, over all of them: 1 is straight. */
export function bend(frames: Float32Array[]): number {
  let sum = 0
  let chord = 0
  for (let p = 0; p < TRACED; p++) {
    let len = 0
    for (let i = 1; i < frames.length; i++) len += Math.hypot(frames[i][2 * p] - frames[i - 1][2 * p], frames[i][2 * p + 1] - frames[i - 1][2 * p + 1])
    const last = frames[frames.length - 1]
    sum += len
    chord += Math.hypot(last[2 * p] - frames[0][2 * p], last[2 * p + 1] - frames[0][2 * p + 1])
  }
  return sum / chord
}

export function tracePath(frames: Float32Array[], cx: number, cy: number, scale: number, upTo = frames.length - 1): string {
  let d = ""
  const at = (f: Float32Array, p: number) => `${(cx + Math.max(-2.4, Math.min(2.4, f[2 * p])) * scale).toFixed(1)} ${(cy - Math.max(-1.8, Math.min(1.8, f[2 * p + 1])) * scale).toFixed(1)}`
  for (let p = 0; p < TRACED; p++) {
    d += `M${at(frames[0], p)}`
    for (let i = 1; i <= upTo; i++) d += `L${at(frames[i], p)}`
  }
  return d
}
