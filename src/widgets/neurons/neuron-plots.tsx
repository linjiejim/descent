import { THREE_GATES, gate, type Gate } from "./neuron"

/*
 * Small SVG helpers for the two experiments of neurons/neuron: a frame in world units mapped to user units (the same
 * scale on both axes where the picture is a plane), and a gate's curve sampled into a path that stays inside it.
 */

export interface Frame {
  x: [number, number]
  y: [number, number]
  /** User units per world unit, horizontally and vertically. */
  ux: number
  uy: number
  pad: { l: number; r: number; t: number; b: number }
}

export function frameOf(f: Frame) {
  const W = (f.x[1] - f.x[0]) * f.ux + f.pad.l + f.pad.r
  const H = (f.y[1] - f.y[0]) * f.uy + f.pad.t + f.pad.b
  const sx = (v: number) => f.pad.l + (v - f.x[0]) * f.ux
  const sy = (v: number) => f.pad.t + (f.y[1] - v) * f.uy
  return { W, H, sx, sy }
}

export type Mapped = ReturnType<typeof frameOf>

const fx = (v: number) => v.toFixed(2)

/**
 * y = g(z(x)) over the frame's x range as a path, cut where it leaves the frame vertically (so a ReLU or a bare
 * weighted sum that runs off the top is drawn up to the edge, not past it). The step gate jumps exactly at the
 * threshold: its two sides are drawn as separate runs, with no line across the jump (it has no values in between);
 * the caller marks the end points.
 */
export function curvePath(f: Frame, m: Mapped, y: (x: number) => number, jumpAt: number | null = null, n = 240): string {
  const xs: number[] = []
  for (let i = 0; i <= n; i++) xs.push(f.x[0] + ((f.x[1] - f.x[0]) * i) / n)
  if (jumpAt !== null && jumpAt > f.x[0] && jumpAt < f.x[1]) {
    xs.push(jumpAt - 1e-9, jumpAt + 1e-9)
    xs.sort((a, b) => a - b)
  }
  const [lo, hi] = f.y
  let d = ""
  let pen = false
  let prev: [number, number] | null = null
  for (const x of xs) {
    const v = y(x)
    // across the jump (the two samples straddle the threshold or one sits on it, and the output really jumps): lift the pen
    if (jumpAt !== null && prev && prev[0] <= jumpAt && x >= jumpAt && prev[0] !== x && Math.abs(v - prev[1]) > 0.5) {
      pen = false
      prev = null
    }
    if (!Number.isFinite(v)) {
      pen = false
      prev = null
      continue
    }
    const inside = v >= lo - 1e-9 && v <= hi + 1e-9
    if (inside) {
      if (!pen && prev && !(prev[1] >= lo && prev[1] <= hi)) {
        // came in through the top or bottom edge: start on the edge
        const edge = prev[1] > hi ? hi : lo
        const t = (edge - prev[1]) / (v - prev[1])
        d += `M${fx(m.sx(prev[0] + (x - prev[0]) * t))} ${fx(m.sy(edge))}`
        pen = true
      }
      d += `${pen ? "L" : "M"}${fx(m.sx(x))} ${fx(m.sy(v))}`
      pen = true
    } else if (pen && prev) {
      // leaving through the top or bottom edge: end on the edge
      const edge = v > hi ? hi : lo
      const t = (edge - prev[1]) / (v - prev[1])
      d += `L${fx(m.sx(prev[0] + (x - prev[0]) * t))} ${fx(m.sy(edge))}`
      pen = false
    }
    prev = [x, v]
  }
  return d
}

/** The gate options as the Segmented controls list them. */
export const gateOptions = (withNone: boolean) => (withNone ? (["none", ...THREE_GATES] as Gate[]) : (THREE_GATES as Gate[]))

/** A gate's output for weight w, bias b at input x: the curve experiment one draws. */
export const oneInput = (g: Gate, w: number, b: number) => (x: number) => gate(g, w * x + b)
