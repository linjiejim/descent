import * as React from "react"
import { trace } from "@/lab"
import { LEVELS, contour } from "./chain"
import { headPath, type Plane, type PlaneFrame } from "./plane"

/*
 * Colours and small SVG parts both experiments of math/chain-rule draw with (the film uses the same colours).
 * Everything is cut to its frame by geometry, not only by a clip path: a clipped-away ellipse still counts toward the
 * element's box, and the layout check (and a phone) would see it sticking out of the card.
 */

/** 甲 and 乙 as in math/vectors: blue and teal. */
export const JIA_C = trace.data
export const YI_C = trace.second
/** The gradient, as in fit/gradient-descent. */
export const GRAD_C = trace.fourth
/** A direction to walk in, and the slope along it. */
export const DIR_C = trace.third
/** The function's value and its contours. */
export const F_C = trace.loss
/** A layer's slope. */
export const SLOPE_C = trace.weights
/** The nudge that checks the slopes. */
export const NUDGE_C = trace.good

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** The part of a segment inside `r` (Liang–Barsky), or null. */
export function clipSegment(x1: number, y1: number, x2: number, y2: number, r: Box): [number, number, number, number] | null {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  const edges: [number, number][] = [
    [-dx, x1 - r.left],
    [dx, r.right - x1],
    [-dy, y1 - r.top],
    [dy, r.bottom - y1],
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const t = q / p
    if (p < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
    if (t0 > t1) return null
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy]
}

const f2 = (v: number) => v.toFixed(2)

/** A polyline in screen units, cut to `r`, as one path. */
export function clippedPath(pts: [number, number][], r: Box): string {
  let d = ""
  let pen = ""
  for (let i = 1; i < pts.length; i++) {
    const c = clipSegment(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], r)
    if (!c) {
      pen = ""
      continue
    }
    const s = `${f2(c[0])} ${f2(c[1])}`
    if (pen !== s) d += `M${s}`
    pen = `${f2(c[2])} ${f2(c[3])}`
    d += `L${pen}`
  }
  return d
}

/** The plotted area of a plane frame, in screen units. */
export function frameBox(f: PlaneFrame, p: Plane): Box {
  return { left: p.sx(f.x[0]), right: p.sx(f.x[1]), top: p.sy(f.y[1]), bottom: p.sy(f.y[0]) }
}

/** The contour f = level, in screen units, cut to the frame. */
export function contourPath(level: number, f: PlaneFrame, p: Plane): string {
  return clippedPath(
    contour(level).map(([a, b]) => [p.sx(a), p.sy(b)]),
    frameBox(f, p),
  )
}

/** The lesson's contours, thin; `strong` (the one through the point) dashed and heavier. */
export function Contours({ f, p, strong }: { f: PlaneFrame; p: Plane; strong?: number }) {
  return (
    <g aria-hidden fill="none" stroke={F_C}>
      {LEVELS.map((L) => (
        <path key={L} d={contourPath(L, f, p)} strokeWidth={1} opacity={0.45} />
      ))}
      {strong !== undefined && strong > 1.0001 && <path d={contourPath(strong, f, p)} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.9} />}
    </g>
  )
}

/** An arrow between two screen points; a dot when it has (almost) no length. */
export function Arrow({ x1, y1, x2, y2, color, width = 2.5, head = 10, opacity = 1, q }: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number; head?: number; opacity?: number; q?: string }) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 1.5) return <circle data-q={q} cx={x1} cy={y1} r={width * 1.4} fill={color} opacity={opacity} />
  const h = Math.min(head, len * 0.6)
  const k = Math.max(0, (len - h * 0.8) / len)
  return (
    <g data-q={q} opacity={opacity}>
      <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * k} y2={y1 + (y2 - y1) * k} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={headPath(x1, y1, x2, y2, h)} fill={color} />
    </g>
  )
}

/** Plot scales for a small graph: world (x, y) to screen, with margins [left, right, top, bottom]. */
export function graphScales(W: number, H: number, m: [number, number, number, number], x: [number, number], y: [number, number]) {
  const [l, r, t, b] = m
  const sx = (v: number) => l + ((v - x[0]) / (x[1] - x[0])) * (W - l - r)
  const sy = (v: number) => H - b - ((v - y[0]) / (y[1] - y[0])) * (H - t - b)
  const box: Box = { left: l, right: W - r, top: t, bottom: H - b }
  return { sx, sy, box }
}

/** A tangent of slope `k` through (x0, y0) in world units, `half` world units either side, cut to the box. */
export function tangentPath(sx: (v: number) => number, sy: (v: number) => number, box: Box, x0: number, y0: number, k: number, half: number): string {
  const c = clipSegment(sx(x0 - half), sy(y0 - k * half), sx(x0 + half), sy(y0 + k * half), box)
  return c ? `M${f2(c[0])} ${f2(c[1])}L${f2(c[2])} ${f2(c[3])}` : ""
}

/** A function's curve over [x0, x1] in world units, cut to the box. */
export function curvePath(fn: (x: number) => number, x0: number, x1: number, sx: (v: number) => number, sy: (v: number) => number, box: Box, n = 120): string {
  const pts: [number, number][] = Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n
    const y = fn(x)
    // keep far-off points at sane coordinates before they are clipped
    return [sx(x), Math.max(-5000, Math.min(5000, sy(y)))]
  })
  return clippedPath(pts, box)
}

export function ScreenText(props: React.SVGProps<SVGTextElement>) {
  return <text fontSize={12} fill="var(--muted-foreground)" {...props} />
}
