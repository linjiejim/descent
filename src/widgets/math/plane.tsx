import * as React from "react"
import type { Vec } from "./vectors"

/*
 * The flat plane both experiments of math/vectors draw on: plain SVG in user units, the same scale on both axes (so a
 * right angle on screen is a right angle), integer grid lines, arrows from the origin. The parent decides how wide
 * it is.
 */

export interface PlaneFrame {
  /** World range shown, x and y. */
  x: [number, number]
  y: [number, number]
  /** User units per world unit. */
  unit: number
  /** Margin round the plotted area, user units. */
  pad: number
}

export function planeOf(f: PlaneFrame) {
  const W = (f.x[1] - f.x[0]) * f.unit + 2 * f.pad
  const H = (f.y[1] - f.y[0]) * f.unit + 2 * f.pad
  const sx = (v: number) => f.pad + (v - f.x[0]) * f.unit
  const sy = (v: number) => H - f.pad - (v - f.y[0]) * f.unit
  /** User units back to world units (for dragging). */
  const wx = (u: number) => f.x[0] + (u - f.pad) / f.unit
  const wy = (u: number) => f.y[0] + (H - f.pad - u) / f.unit
  return { W, H, sx, sy, wx, wy }
}

export type Plane = ReturnType<typeof planeOf>

/** Integer grid lines and the two axes. */
export function Grid({ f, p }: { f: PlaneFrame; p: Plane }) {
  const xs: number[] = []
  const ys: number[] = []
  for (let v = Math.ceil(f.x[0]); v <= f.x[1]; v++) xs.push(v)
  for (let v = Math.ceil(f.y[0]); v <= f.y[1]; v++) ys.push(v)
  const [x0, x1] = [p.sx(f.x[0]), p.sx(f.x[1])]
  const [y0, y1] = [p.sy(f.y[0]), p.sy(f.y[1])]
  return (
    <g aria-hidden>
      {xs.map((v) => (
        <line key={`x${v}`} x1={p.sx(v)} x2={p.sx(v)} y1={y0} y2={y1} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} opacity={v === 0 ? 1 : 0.7} />
      ))}
      {ys.map((v) => (
        <line key={`y${v}`} x1={x0} x2={x1} y1={p.sy(v)} y2={p.sy(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} opacity={v === 0 ? 1 : 0.7} />
      ))}
    </g>
  )
}

/** An arrowhead at (x2, y2) pointing away from (x1, y1), `h` long. */
export function headPath(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  const f = (v: number) => v.toFixed(2)
  return `M${f(x2)} ${f(y2)}L${f(bx - uy * h * 0.45)} ${f(by + ux * h * 0.45)}L${f(bx + uy * h * 0.45)} ${f(by - ux * h * 0.45)}Z`
}

/** An arrow from the origin to v. A zero vector is a dot. */
export function VecArrow({ p, v, color, width = 2.5, head = 10, opacity = 1 }: { p: Plane; v: Vec; color: string; width?: number; head?: number; opacity?: number }) {
  const x0 = p.sx(0)
  const y0 = p.sy(0)
  const x1 = p.sx(v[0])
  const y1 = p.sy(v[1])
  const len = Math.hypot(x1 - x0, y1 - y0)
  if (len < 1) return <circle cx={x0} cy={y0} r={width * 1.6} fill={color} opacity={opacity} />
  const h = Math.min(head, len * 0.6)
  const k = Math.max(0, (len - h * 0.8) / len)
  return (
    <g opacity={opacity}>
      <line x1={x0} y1={y0} x2={x0 + (x1 - x0) * k} y2={y0 + (y1 - y0) * k} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={headPath(x0, y0, x1, y1, h)} fill={color} />
    </g>
  )
}

/**
 * A label just past an arrow's tip, along its direction; `side` moves it off the arrow's line (user units,
 * positive is to the left of the arrow, counter-clockwise), for arrows that lie along another one.
 */
export function TipLabel({ p, v, children, color, dist = 14, side = 0 }: { p: Plane; v: Vec; children: React.ReactNode; color: string; dist?: number; side?: number }) {
  const n = Math.hypot(v[0], v[1])
  const ux = n === 0 ? 1 : v[0] / n
  const uy = n === 0 ? 0 : v[1] / n
  return (
    <text x={p.sx(v[0]) + ux * dist - uy * side} y={p.sy(v[1]) - uy * dist - ux * side + 4.5} textAnchor="middle" fontSize={13} fontWeight={600} fill={color}>
      {children}
    </text>
  )
}

/** The whole line through the origin along v, cut to the frame. */
export function LineThrough({ f, p, v, ...rest }: { f: PlaneFrame; p: Plane; v: Vec } & React.SVGProps<SVGLineElement>) {
  const n = Math.hypot(v[0], v[1])
  if (n === 0) return null
  // far enough to cross the frame both ways, then cut to it
  const reach = Math.hypot(f.x[1] - f.x[0], f.y[1] - f.y[0])
  const ux = v[0] / n
  const uy = v[1] / n
  const ts: number[] = []
  for (const [d, lo, hi] of [
    [ux, f.x[0], f.x[1]],
    [uy, f.y[0], f.y[1]],
  ] as const) {
    if (Math.abs(d) < 1e-12) {
      if (0 < lo || 0 > hi) return null
      continue
    }
    const a = lo / d
    const b = hi / d
    ts.push(Math.min(a, b), Math.max(a, b))
  }
  const t0 = Math.max(-reach, ...ts.filter((_, i) => i % 2 === 0))
  const t1 = Math.min(reach, ...ts.filter((_, i) => i % 2 === 1))
  if (t1 <= t0) return null
  return <line x1={p.sx(ux * t0)} y1={p.sy(uy * t0)} x2={p.sx(ux * t1)} y2={p.sy(uy * t1)} {...rest} />
}

/** An arc between the directions of a and b, radius r (user units), on the side of the smaller angle. */
export function AngleArc({ p, a, b, r, ...rest }: { p: Plane; a: Vec; b: Vec; r: number } & React.SVGProps<SVGPathElement>) {
  if (Math.hypot(a[0], a[1]) === 0 || Math.hypot(b[0], b[1]) === 0) return null
  const da = Math.atan2(a[1], a[0])
  let d = Math.atan2(b[1], b[0]) - da
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  if (Math.abs(d) < 1e-6) return null
  const x0 = p.sx(0)
  const y0 = p.sy(0)
  const pt = (t: number) => [x0 + r * Math.cos(t), y0 - r * Math.sin(t)] as const
  const [sx, sy] = pt(da)
  const [ex, ey] = pt(da + d)
  // screen y points down, so a counter-clockwise turn in the world is a sweep-flag 0 arc on screen
  return <path d={`M${sx.toFixed(2)} ${sy.toFixed(2)}A${r} ${r} 0 0 ${d > 0 ? 0 : 1} ${ex.toFixed(2)} ${ey.toFixed(2)}`} fill="none" {...rest} />
}

/** Where the label of an angle arc goes: on the bisector, `r` from the origin. */
export function bisector(a: Vec, b: Vec): Vec {
  const da = Math.atan2(a[1], a[0])
  let d = Math.atan2(b[1], b[0]) - da
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  const m = da + d / 2
  return [Math.cos(m), Math.sin(m)]
}
