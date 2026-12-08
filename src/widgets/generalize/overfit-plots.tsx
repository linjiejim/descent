import * as React from "react"
import { trace } from "@/lab"
import { clippedPath } from "@/widgets/fit/plots"
import { NEW_X, NEW_Y, TRAIN_X, TRAIN_Y, evalPoly, truth } from "./overfit"

/*
 * The picture both experiments of 「过拟合」 draw: the training points (filled), the new points (hollow), the fitted
 * curve, and on request the curve the data was drawn from (dashed). Plain SVG in user units; the parent sets the
 * width. A curve that shoots off is cut at the frame by geometry (clippedPath), so nothing sticks out of the card.
 */

/** The lesson's colours: what was trained on, what is new, the model. The film uses the same. */
export const OVERFIT_COLORS = {
  train: trace.data,
  test: trace.fourth,
  fit: trace.weights,
  truth: trace.theory,
} as const

export const CURVE_FRAME = { W: 320, H: 220, m: [30, 10, 10, 26] as const, x: [0, 1] as const, y: [-2.4, 2.4] as const }

export function curveScales() {
  const f = CURVE_FRAME
  const [l, r, t, b] = f.m
  const sx = (v: number) => l + ((v - f.x[0]) / (f.x[1] - f.x[0])) * (f.W - l - r)
  const sy = (v: number) => f.H - b - ((v - f.y[0]) / (f.y[1] - f.y[0])) * (f.H - t - b)
  return { sx, sy, box: { left: l, right: f.W - r, top: t, bottom: f.H - b } }
}

const SAMPLES = 360

/** y = fn(x) across 0…1 as a path cut to the frame. */
export function curvePath(fn: (x: number) => number): string {
  const { sx, sy, box } = curveScales()
  const pts = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const x = i / SAMPLES
    return [sx(x), sy(fn(x))] as const
  })
  return clippedPath(pts, box)
}

/** Where the curve leaves the frame (it is cut there): x of each exit and whether it goes up or down. */
export function curveExits(coef: readonly number[] | null): { x: number; up: boolean }[] {
  if (!coef) return []
  const [lo, hi] = CURVE_FRAME.y
  const out: { x: number; up: boolean }[] = []
  let prev = evalPoly(coef, 0)
  if (prev > hi || prev < lo) out.push({ x: 0, up: prev > hi })
  for (let i = 1; i <= SAMPLES; i++) {
    const x = i / SAMPLES
    const y = evalPoly(coef, x)
    const was = prev > hi ? 1 : prev < lo ? -1 : 0
    const now = y > hi ? 1 : y < lo ? -1 : 0
    if (now !== 0 && now !== was) out.push({ x, up: now > 0 })
    prev = y
  }
  return out
}

export function CurvePlot({ coef, n, showTruth, label, showNew = true }: { coef: readonly number[] | null; n: number; showTruth: boolean; label: string; showNew?: boolean }) {
  const f = CURVE_FRAME
  const { sx, sy, box } = curveScales()
  const fitD = React.useMemo(() => (coef ? curvePath((x) => evalPoly(coef, x)) : ""), [coef])
  const truthD = React.useMemo(() => curvePath(truth), [])
  const exits = React.useMemo(() => curveExits(coef), [coef])
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={box.left} y={box.top} width={box.right - box.left} height={box.bottom - box.top} fill="none" stroke="var(--border)" />
      <line x1={box.left} y1={sy(0)} x2={box.right} y2={sy(0)} stroke="var(--border)" strokeDasharray="2 3" />
      {[0, 0.5, 1].map((x) => (
        <text key={x} x={sx(x)} y={f.H - 8} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {x}
        </text>
      ))}
      {[-2, 0, 2].map((y) => (
        <text key={y} x={box.left - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {y === 0 ? "0" : y > 0 ? String(y) : `−${-y}`}
        </text>
      ))}
      {showTruth && <path d={truthD} fill="none" stroke={OVERFIT_COLORS.truth} strokeWidth={1.5} strokeDasharray="5 4" />}
      {showNew &&
        NEW_X.map((x, i) => (
          <circle key={`n${i}`} cx={sx(x)} cy={sy(NEW_Y[i])} r={2.6} fill="var(--background)" stroke={OVERFIT_COLORS.test} strokeOpacity={0.8} strokeWidth={1.1} />
        ))}
      {fitD && <path d={fitD} fill="none" stroke={OVERFIT_COLORS.fit} strokeWidth={2} strokeLinejoin="round" />}
      {exits.map((e, i) => (
        <path key={`x${i}`} d={e.up ? `M${sx(e.x) - 4} ${box.top + 7}L${sx(e.x)} ${box.top + 1}L${sx(e.x) + 4} ${box.top + 7}Z` : `M${sx(e.x) - 4} ${box.bottom - 7}L${sx(e.x)} ${box.bottom - 1}L${sx(e.x) + 4} ${box.bottom - 7}Z`} fill={OVERFIT_COLORS.fit} />
      ))}
      {TRAIN_X.slice(0, n).map((x, i) => (
        <circle key={`t${i}`} cx={sx(x)} cy={sy(TRAIN_Y[i])} r={n > 24 ? 3.25 : 4.5} fill={OVERFIT_COLORS.train} stroke="var(--background)" strokeWidth={1} />
      ))}
    </svg>
  )
}

/** The legend under the curve picture: one line, the same words as the lesson. */
export function CurveLegend({ n, showTruth, showNew = true, cut = false }: { n: number; showTruth: boolean; showNew?: boolean; cut?: boolean }) {
  const item = (color: string, text: string, hollow?: boolean, dashed?: boolean) => (
    <span className="inline-flex items-center gap-1.5">
      <svg width="16" height="10" aria-hidden className="shrink-0">
        {dashed ? <line x1="1" y1="5" x2="15" y2="5" stroke={color} strokeWidth={1.5} strokeDasharray="4 3" /> : hollow === undefined ? <line x1="1" y1="5" x2="15" y2="5" stroke={color} strokeWidth={2} /> : <circle cx="8" cy="5" r="3.5" fill={hollow ? "var(--background)" : color} stroke={color} strokeWidth={1.25} />}
      </svg>
      {text}
    </span>
  )
  return (
    <p className="m-0 mt-1 flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground">
      {item(OVERFIT_COLORS.train, `训练点 ${n} 个`, false)}
      {showNew && item(OVERFIT_COLORS.test, `新数据 ${NEW_X.length} 个`, true)}
      {item(OVERFIT_COLORS.fit, "拟合出的曲线")}
      {showTruth && item(OVERFIT_COLORS.truth, "生成数据的曲线", undefined, true)}
      {cut && <span>▲▼ 曲线飞出画框，超出的部分没画</span>}
    </p>
  )
}
