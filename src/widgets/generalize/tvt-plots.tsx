import * as React from "react"
import { trace } from "@/lab"
import { ROWS, logits, type Kind, type Model } from "./tvt"

/*
 * The plane of 「怎么算学会了」: the samples as dots, and behind them where the classifier says each kind is. Plain SVG
 * in user units (300 × 300, both axes the same scale); the parent decides how wide it is.
 */

/** The two kinds, in the experiments and the film alike. */
export const KIND_COLORS: Record<Kind, string> = { 0: trace.data, 1: trace.fourth }
export const KIND_NAMES: Record<Kind, string> = { 0: "甲类", 1: "乙类" }
/** A validation row whose sample also sits in training. */
export const SEEN_COLOR = trace.error

export const PLANE = { size: 300, pad: 8, lo: -1.1, hi: 1.1 } as const
const span = PLANE.size - 2 * PLANE.pad
export const px = (v: number) => PLANE.pad + ((v - PLANE.lo) / (PLANE.hi - PLANE.lo)) * span
export const py = (v: number) => PLANE.size - PLANE.pad - ((v - PLANE.lo) / (PLANE.hi - PLANE.lo)) * span

/** Cells across the plane for the regions. */
const CELLS = 50

const regionCache = new WeakMap<Model, [string, string]>()
/** Where the model says kind 0 and kind 1, as two paths of cells. */
export function regionPaths(m: Model): [string, string] {
  const hit = regionCache.get(m)
  if (hit) return hit
  const step = (PLANE.hi - PLANE.lo) / CELLS
  const centers: [number, number][] = []
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) centers.push([PLANE.lo + (i + 0.5) * step, PLANE.lo + (j + 0.5) * step])
  const z = logits(m, centers)
  const w = span / CELLS
  const d: [string, string] = ["", ""]
  for (let j = 0; j < CELLS; j++)
    for (let i = 0; i < CELLS; i++) {
      const k = z[j * CELLS + i] > 0 ? 1 : 0
      // one cell, a hair wider so neighbours meet without seams
      d[k] += `M${(PLANE.pad + i * w).toFixed(2)} ${(PLANE.pad + (CELLS - 1 - j) * w).toFixed(2)}h${(w + 0.3).toFixed(2)}v${(w + 0.3).toFixed(2)}h${(-(w + 0.3)).toFixed(2)}z`
    }
  regionCache.set(m, d)
  return d
}

export function Plane({
  model,
  train,
  val,
  seen,
  label,
  children,
}: {
  model?: Model
  /** row indices drawn as filled dots */
  train: number[]
  /** row indices drawn as rings */
  val: number[]
  /** validation rows to circle: their sample is also in training */
  seen?: number[]
  label: string
  children?: React.ReactNode
}) {
  const regions = model ? regionPaths(model) : null
  return (
    <svg viewBox={`0 0 ${PLANE.size} ${PLANE.size}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={PLANE.pad} y={PLANE.pad} width={span} height={span} fill="none" stroke="var(--border)" />
      {regions && (
        <g>
          <path d={regions[0]} fill={KIND_COLORS[0]} opacity={0.16} />
          <path d={regions[1]} fill={KIND_COLORS[1]} opacity={0.2} />
        </g>
      )}
      {train.map((i) => (
        <circle key={i} cx={px(ROWS[i].x[0])} cy={py(ROWS[i].x[1])} r={2.4} fill={KIND_COLORS[ROWS[i].y]} />
      ))}
      {val.map((i) => (
        <circle key={i} cx={px(ROWS[i].x[0])} cy={py(ROWS[i].x[1])} r={3.6} fill="var(--background)" fillOpacity={0.6} stroke={KIND_COLORS[ROWS[i].y]} strokeWidth={1.4} />
      ))}
      {seen?.map((i) => (
        <circle key={`s${i}`} cx={px(ROWS[i].x[0])} cy={py(ROWS[i].x[1])} r={6.5} fill="none" stroke={SEEN_COLOR} strokeWidth={1.3} />
      ))}
      {children}
    </svg>
  )
}
