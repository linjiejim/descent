import * as React from "react"
import type { Fn } from "./derivatives"

/*
 * The flat x–y picture both experiments of math/derivatives draw a curve on: plain SVG in user units, the parent
 * decides how wide. Everything is cut to the plotted area by geometry, not a clip path: a clipped-away line still
 * counts toward the element's box, and the layout check (and a phone) would see it sticking out of the card.
 */

export interface CurveFrame {
  W: number
  H: number
  /** margins: left, right, top, bottom */
  m: [number, number, number, number]
  x: [number, number]
  y: [number, number]
}

export function frameScales(f: CurveFrame) {
  const [l, r, t, b] = f.m
  const sx = (v: number) => l + ((v - f.x[0]) / (f.x[1] - f.x[0])) * (f.W - l - r)
  const sy = (v: number) => f.H - b - ((v - f.y[0]) / (f.y[1] - f.y[0])) * (f.H - t - b)
  return { sx, sy, left: l, right: f.W - r, top: t, bottom: f.H - b }
}

export type Scales = ReturnType<typeof frameScales>

/** Keep far-off points at sane SVG coordinates before they are cut. */
const sane = (v: number) => (Number.isFinite(v) ? Math.max(-1e5, Math.min(1e5, v)) : 0)

/** The part of a segment inside the plotted area (Liang–Barsky), or null. */
export function cut(x1: number, y1: number, x2: number, y2: number, s: Scales): [number, number, number, number] | null {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  const edges: [number, number][] = [
    [-dx, x1 - s.left],
    [dx, s.right - x1],
    [-dy, y1 - s.top],
    [dy, s.bottom - y1],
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

const n2 = (v: number) => v.toFixed(2)

/** y = f(x) over [a, b], sampled, cut to the plotted area (a path that breaks where the curve leaves it). */
export function curvePath(fn: Fn, a: number, b: number, s: Scales, samples = 240): string {
  let d = ""
  let px = sane(s.sx(a))
  let py = sane(s.sy(fn(a)))
  let open = false
  for (let i = 1; i <= samples; i++) {
    const x = a + ((b - a) * i) / samples
    const qx = sane(s.sx(x))
    const qy = sane(s.sy(fn(x)))
    const c = cut(px, py, qx, qy, s)
    if (c) {
      const [x1, y1, x2, y2] = c
      const joined = open && Math.abs(x1 - px) < 1e-6 && Math.abs(y1 - py) < 1e-6
      d += `${joined ? "" : `M${n2(x1)} ${n2(y1)}`}L${n2(x2)} ${n2(y2)}`
      open = Math.abs(x2 - qx) < 1e-6 && Math.abs(y2 - qy) < 1e-6
    } else open = false
    px = qx
    py = qy
  }
  return d
}

/** The straight line through (x0, y0) with slope k, across the whole plotted x range, cut to the area. */
export function linePath(x0: number, y0: number, k: number, f: CurveFrame, s: Scales): string {
  const a = f.x[0]
  const b = f.x[1]
  const c = cut(sane(s.sx(a)), sane(s.sy(y0 + k * (a - x0))), sane(s.sx(b)), sane(s.sy(y0 + k * (b - x0))), s)
  return c ? `M${n2(c[0])} ${n2(c[1])}L${n2(c[2])} ${n2(c[3])}` : ""
}

/** A segment between two points in data units, cut to the area. */
export function segPath(x1: number, y1: number, x2: number, y2: number, s: Scales): string {
  const c = cut(sane(s.sx(x1)), sane(s.sy(y1)), sane(s.sx(x2)), sane(s.sy(y2)), s)
  return c ? `M${n2(c[0])} ${n2(c[1])}L${n2(c[2])} ${n2(c[3])}` : ""
}

export const inside = (s: Scales, px: number, py: number) => px >= s.left - 0.5 && px <= s.right + 0.5 && py >= s.top - 0.5 && py <= s.bottom + 0.5

/** Grid lines at the given values, the axes (x = 0, y = 0) a little stronger, labels on the left and bottom. */
export function Axes({ s, xs, ys, fmt = (v) => String(v).replace("-", "−"), labels = true }: { s: Scales; xs: number[]; ys: number[]; fmt?: (v: number) => string; labels?: boolean }) {
  return (
    <g aria-hidden>
      {xs.map((v) => (
        <line key={`x${v}`} x1={s.sx(v)} x2={s.sx(v)} y1={s.top} y2={s.bottom} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} />
      ))}
      {ys.map((v) => (
        <line key={`y${v}`} x1={s.left} x2={s.right} y1={s.sy(v)} y2={s.sy(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} />
      ))}
      {labels &&
        xs.map((v) => (
          <text key={`xl${v}`} x={s.sx(v)} y={s.bottom + 14} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {fmt(v)}
          </text>
        ))}
      {labels &&
        ys.map((v) => (
          <text key={`yl${v}`} x={s.left - 5} y={s.sy(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {fmt(v)}
          </text>
        ))}
      <rect x={s.left} y={s.top} width={s.right - s.left} height={s.bottom - s.top} fill="none" stroke="var(--border)" strokeWidth={0.75} />
    </g>
  )
}

/** A dot in data units, drawn only when it is on the picture. */
export function Dot({ s, x, y, r = 4.5, ...rest }: { s: Scales; x: number; y: number; r?: number } & React.SVGProps<SVGCircleElement>) {
  const px = s.sx(x)
  const py = s.sy(y)
  if (!Number.isFinite(px) || !Number.isFinite(py) || !inside(s, px, py)) return null
  return <circle cx={px} cy={py} r={r} {...rest} />
}
