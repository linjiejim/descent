import * as React from "react"
import { trace } from "@/lab"
import { BEST, LANDSCAPE, XS, YS } from "./descent"

/*
 * The two pictures this lesson draws: the data with a line through it, and the loss surface over (w, b) as
 * contours. Both are plain SVG in user units; the parent decides how wide they are. The contour plot uses the
 * same scale on both axes, so the gradient really is at right angles to the contour lines it crosses.
 */

export interface Frame {
  W: number
  H: number
  /** margins: left, right, top, bottom */
  m: [number, number, number, number]
  x: [number, number]
  y: [number, number]
}

export function scales(f: Frame) {
  const [l, r, t, b] = f.m
  const sx = (v: number) => l + ((v - f.x[0]) / (f.x[1] - f.x[0])) * (f.W - l - r)
  const sy = (v: number) => f.H - b - ((v - f.y[0]) / (f.y[1] - f.y[0])) * (f.H - t - b)
  return { sx, sy, left: l, right: f.W - r, top: t, bottom: f.H - b }
}

/** Keep far-off points (a diverging run) at sane SVG coordinates before they are clipped. */
const clampPx = (v: number) => Math.max(-5000, Math.min(5000, v))

export interface Rect {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * The part of a segment inside `r` (Liang–Barsky), or null. Everything this lesson draws is cut to its frame by
 * geometry, not only by a clip path: a clipped-away ellipse still counts toward the element's box, and the layout
 * check (and a phone) would see it sticking out of the card.
 */
export function clipSegment(x1: number, y1: number, x2: number, y2: number, r: Rect): [number, number, number, number] | null {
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

/** An SVG path through `pts`, cut to `r`: pieces outside are dropped, so the path's box stays inside. */
export function clippedPath(pts: readonly (readonly [number, number])[], r: Rect): string {
  let d = ""
  let pen: [number, number] | null = null
  for (let i = 1; i < pts.length; i++) {
    const c = clipSegment(clampPx(pts[i - 1][0]), clampPx(pts[i - 1][1]), clampPx(pts[i][0]), clampPx(pts[i][1]), r)
    if (!c) {
      pen = null
      continue
    }
    const [a, b, e, f] = c
    if (!pen || Math.abs(pen[0] - a) > 0.01 || Math.abs(pen[1] - b) > 0.01) d += `M${a.toFixed(1)} ${b.toFixed(1)}`
    d += `L${e.toFixed(1)} ${f.toFixed(1)}`
    pen = [e, f]
  }
  return d
}

/** The contour where the loss is `gap` above its lowest value: an ellipse round the best (w, b), as a cut path. */
export function contourPath(gap: number): string {
  const { sx, sy, left, right, top, bottom } = scales(MAP_FRAME)
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  const pts: [number, number][] = []
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * 2 * Math.PI
    const u = rf * Math.cos(a)
    const v = rs * Math.sin(a)
    pts.push([sx(BEST.w + u * fw + v * tw), sy(BEST.b + u * fb + v * tb)])
  }
  return clippedPath(pts, { left, right, top, bottom })
}

// ---------- data and line ----------

export const DATA_FRAME: Frame = { W: 300, H: 230, m: [30, 10, 10, 28], x: [0, 3.2], y: [-1, 6] }

export function DataPlot({
  lines,
  residuals,
  className,
  label,
  children,
}: {
  /** lines y = w·x + b to draw; the first is solid, the rest dashed */
  lines: { w: number; b: number; color: string; q?: string; dashed?: boolean }[]
  /** draw each point's error against the first line */
  residuals?: { color: string; q?: string }
  className?: string
  label: string
  children?: React.ReactNode
}) {
  const f = DATA_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const clip = React.useId()
  const line0 = lines[0]
  const box = { left, right, top, bottom }
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className={className ?? "block h-auto w-full"} role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <line x1={left} y1={sy(0)} x2={right} y2={sy(0)} stroke="var(--border)" />
      <line x1={left} y1={top} x2={left} y2={bottom} stroke="var(--border)" />
      {[0, 1, 2, 3].map((x) => (
        <text key={x} x={sx(x)} y={f.H - 10} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {x}
        </text>
      ))}
      {[0, 2, 4, 6].map((y) => (
        <text key={y} x={left - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {y}
        </text>
      ))}
      <text x={right} y={f.H - 10} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        x
      </text>
      <text x={left + 6} y={top + 10} fontSize={12} fill="var(--muted-foreground)">
        y
      </text>
      <g clipPath={`url(#${clip})`}>
        {residuals &&
          XS.map((x, i) => (
            <path key={`e${i}`} data-q={residuals.q} d={clippedPath([[sx(x), sy(YS[i])], [sx(x), sy(line0.w * x + line0.b)]], box)} stroke={residuals.color} strokeWidth={1.5} />
          ))}
        {lines.map((l, i) => (
          <path
            key={i}
            data-q={l.q}
            d={clippedPath([[sx(f.x[0]), sy(l.w * f.x[0] + l.b)], [sx(f.x[1]), sy(l.w * f.x[1] + l.b)]], box)}
            fill="none"
            stroke={l.color}
            strokeWidth={1.75}
            strokeDasharray={l.dashed ? "5 4" : undefined}
          />
        ))}
        {children}
        {XS.map((x, i) => (
          <circle key={`p${i}`} data-q="data" cx={sx(x)} cy={sy(YS[i])} r={3.5} fill={trace.data} stroke={trace.data} />
        ))}
      </g>
    </svg>
  )
}

// ---------- the loss surface ----------

/** w from −2 to 5 and b from −3.5 to 4.5, 35 px per unit on both axes (245 × 280 inside the margins), exactly. */
export const MAP_FRAME: Frame = { W: 279, H: 314, m: [26, 8, 8, 26], x: [-2, 5], y: [-3.5, 4.5] }

/** The plotting area of the loss map. */
export function mapBox(): Rect {
  const { left, right, top, bottom } = scales(MAP_FRAME)
  return { left, right, top, bottom }
}

/** Loss levels drawn, as the gap above the lowest loss. */
export const LEVELS = [0.05, 0.2, 0.5, 1, 2, 4, 8, 16, 32, 64]

export function LossMap({ className, label, children }: { className?: string; label: string; children?: React.ReactNode }) {
  const f = MAP_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const clip = React.useId()
  const cx = sx(BEST.w)
  const cy = sy(BEST.b)
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className={className ?? "block h-auto w-full"} role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="var(--border)" />
      {[-2, -1, 0, 1, 2, 3, 4, 5].map((w) => (
        <text key={w} x={sx(w)} y={f.H - 10} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {w}
        </text>
      ))}
      {[-3, -2, -1, 0, 1, 2, 3, 4].map((b) => (
        <text key={b} x={left - 5} y={sy(b) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {b}
        </text>
      ))}
      <text x={right - 4} y={bottom - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        w
      </text>
      <text x={left + 5} y={top + 14} fontSize={12} fill="var(--muted-foreground)">
        b
      </text>
      <g clipPath={`url(#${clip})`}>
        {LEVELS.map((e) => (
          <path key={e} d={contourPath(e)} fill="none" stroke={trace.loss} strokeOpacity={0.4} />
        ))}
        <path d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx - 5} ${cy + 5}L${cx + 5} ${cy - 5}`} stroke="var(--foreground)" strokeWidth={1.5} />
        {children}
      </g>
    </svg>
  )
}

/** A straight arrow in screen units with a filled head, all paths so linked highlighting recolours it. */
export function Arrow({ x1, y1, x2, y2, color, q, dashed, width = 1.75, box }: { x1: number; y1: number; x2: number; y2: number; color: string; q?: string; dashed?: boolean; width?: number; box?: Rect }) {
  if (box) {
    const c = clipSegment(clampPx(x1), clampPx(y1), clampPx(x2), clampPx(y2), box)
    if (!c) return null
    // running off the frame: draw the shaft to the edge, no head
    if (Math.abs(c[2] - x2) > 0.5 || Math.abs(c[3] - y2) > 0.5) return <path data-q={q} d={`M${c[0].toFixed(1)} ${c[1].toFixed(1)}L${c[2].toFixed(1)} ${c[3].toFixed(1)}`} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "4 3" : undefined} fill="none" />
  }
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (!(len > 0.5)) return null
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const h = Math.min(8, len * 0.6)
  const bx = x2 - ux * h
  const by = y2 - uy * h
  const head = `M${x2.toFixed(1)} ${y2.toFixed(1)}L${(bx - uy * h * 0.45).toFixed(1)} ${(by + ux * h * 0.45).toFixed(1)}L${(bx + uy * h * 0.45).toFixed(1)} ${(by - ux * h * 0.45).toFixed(1)}Z`
  return (
    <g data-q={q}>
      <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "4 3" : undefined} fill="none" />
      <path d={head} fill={color} stroke={color} strokeWidth={1} />
    </g>
  )
}

export { clampPx }
