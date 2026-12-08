import * as React from "react"
import { fixed, formatCount, sig, trace } from "@/lab"
import { GRID_X, TRUE_CURVE } from "./regularization"

/*
 * Shared pieces of the two 「正则化与容量」 experiments: the colours, the formatters (the prose, the readouts and the
 * film print every number through these), and the data plot the fitted curves are drawn on.
 */

export const COLOR = {
  points: trace.data,
  fit: trace.weights,
  truth: trace.theory,
  test: trace.loss,
  train: trace.data,
  bias: trace.second,
  variance: trace.third,
} as const

/** An error, a bias² or a variance: three decimals below 10 ("0.132", "7.357"), three figures above ("55.6"). */
export function fErr(v: number): string {
  if (!Number.isFinite(v)) return "—"
  if (v < 1e-9) return "0"
  if (v < 10) return fixed(v, 3)
  if (v < 1000) return sig(v, 3)
  return formatCount(Math.round(v))
}

/** A training error: a tiny positive one is "< 0.001", never "0.000" (only a true zero is 0). */
export function fTrain(v: number): string {
  if (v > 1e-9 && v < 1e-3) return "< 0.001"
  return fErr(v)
}

/** A sum of squared weights: three figures ("2.47", "385", "14.5"). */
export function fNorm(v: number): string {
  if (v < 1e-9) return "0"
  if (v >= 1000) return formatCount(Math.round(v))
  return sig(v, 3)
}

/** The regularisation strength as the slider shows it: 关, 0.00001 … 10. */
export function fLambda(v: number): string {
  if (v === 0) return "关"
  if (v >= 1) return String(v)
  return v.toFixed(Math.round(-Math.log10(v)))
}

// ── the data plot ───────────────────────────────────────────────────────────────────────────────────────────

/** The plot's frame in data units and in pixels (viewBox). */
export const DATA_FRAME = { x: [-1, 1] as const, y: [-2.5, 2.5] as const, W: 360, H: 240, pad: { l: 30, r: 10, t: 10, b: 24 } }

export function dataScales() {
  const f = DATA_FRAME
  const left = f.pad.l
  const right = f.W - f.pad.r
  const top = f.pad.t
  const bottom = f.H - f.pad.b
  const sx = (x: number) => left + ((x - f.x[0]) / (f.x[1] - f.x[0])) * (right - left)
  const sy = (y: number) => bottom - ((y - f.y[0]) / (f.y[1] - f.y[0])) * (bottom - top)
  return { sx, sy, left, right, top, bottom }
}

/**
 * A curve sampled on GRID_X as an SVG path, cut where it leaves the frame (so a wild fit runs off the edge instead
 * of being squashed against it).
 */
export function curvePath(values: ArrayLike<number>, xs: readonly number[] = GRID_X): string {
  const { sx, sy } = dataScales()
  return clippedCurve(values, xs, DATA_FRAME.y[0], DATA_FRAME.y[1], (x, y) => `${sx(x).toFixed(2)} ${sy(y).toFixed(2)}`)
}

/**
 * A polyline through (xs[i], values[i]) kept to lo ≤ y ≤ hi: each segment is cut where it crosses the band, so a
 * curve that runs off the frame leaves it on the edge and comes back where it re-enters. `at` places a point.
 */
export function clippedCurve(values: ArrayLike<number>, xs: ArrayLike<number>, lo: number, hi: number, at: (x: number, y: number) => string): string {
  let d = ""
  let pen = ""
  for (let i = 1; i < xs.length; i++) {
    const a = values[i - 1]
    const b = values[i]
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      pen = ""
      continue
    }
    // the part of the segment with lo ≤ y ≤ hi, as a parameter range [t0, t1]
    let t0 = 0
    let t1 = 1
    if (a === b) {
      if (a < lo || a > hi) {
        pen = ""
        continue
      }
    } else {
      const ta = (lo - a) / (b - a)
      const tb = (hi - a) / (b - a)
      t0 = Math.max(t0, Math.min(ta, tb))
      t1 = Math.min(t1, Math.max(ta, tb))
      if (t0 > t1) {
        pen = ""
        continue
      }
    }
    const x0 = xs[i - 1] + t0 * (xs[i] - xs[i - 1])
    const x1 = xs[i - 1] + t1 * (xs[i] - xs[i - 1])
    const p0 = at(x0, a + t0 * (b - a))
    const p1 = at(x1, a + t1 * (b - a))
    if (pen !== p0) d += `M${p0}`
    d += `L${p1}`
    pen = t1 < 1 ? "" : p1
  }
  return d
}

/** The frame, ticks and the hidden curve; children draw the fits and points on top. */
export function DataPlot({ label, children, truth = true }: { label: string; children?: React.ReactNode; truth?: boolean }) {
  const f = DATA_FRAME
  const { sx, sy, left, right, top, bottom } = dataScales()
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="var(--border)" />
      <line x1={left} y1={sy(0)} x2={right} y2={sy(0)} stroke="var(--border)" strokeDasharray="2 3" />
      {[-1, -0.5, 0, 0.5, 1].map((x) => (
        <text key={x} x={sx(x)} y={f.H - 8} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {fixed(x, x === 0 ? 0 : 1)}
        </text>
      ))}
      {[-2, 0, 2].map((y) => (
        <text key={y} x={left - 5} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {fixed(y, 0)}
        </text>
      ))}
      {truth && <path d={curvePath(TRUE_CURVE)} fill="none" stroke={COLOR.truth} strokeWidth={1.5} strokeDasharray="5 4" />}
      {children}
    </svg>
  )
}

/** Data points. */
export function Points({ x, y, r = 3.5 }: { x: readonly number[]; y: readonly number[]; r?: number }) {
  const { sx, sy } = dataScales()
  return (
    <>
      {x.map((xi, i) => (
        <circle key={i} cx={sx(xi)} cy={sy(Math.max(DATA_FRAME.y[0], Math.min(DATA_FRAME.y[1], y[i])))} r={r} fill={COLOR.points} stroke="var(--background)" strokeWidth={1} />
      ))}
    </>
  )
}

/** Where the training x sit, as ticks on the bottom edge (they are the same in every draw). */
export function XTicks({ x }: { x: readonly number[] }) {
  const { sx, bottom } = dataScales()
  return (
    <>
      {x.map((xi, i) => (
        <line key={i} x1={sx(xi)} y1={bottom} x2={sx(xi)} y2={bottom - 7} stroke={COLOR.points} strokeWidth={1.5} />
      ))}
    </>
  )
}

/** Log ticks for the error charts. */
export const P_TICKS = [1, 10, 100, 400]
export const ERR_AXIS = { min: 0.001, max: 100, log: true, ticks: [0.001, 0.01, 0.1, 1, 10, 100] }
/** Values the log axis can't show (0, a train error of 1e−30) sit on its bottom edge. */
export const onAxis = (v: number) => Math.max(ERR_AXIS.min, Math.min(ERR_AXIS.max * 10, v))
