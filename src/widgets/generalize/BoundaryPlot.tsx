import * as React from "react"
import { trace } from "@/lab"
import { clippedPath, type Rect } from "@/widgets/fit/plots"
import type { Pt } from "@/widgets/fit/isolines"
import { DATASETS, GRID_X, GRID_Y, dataset, type DatasetId, type Frame } from "./boundary"

/*
 * The picture both experiments draw: a data set's 200 points in their two classes (colour and shape), the plane
 * shaded by the class the model would give each spot, the decision boundary as a dark line, and the points the model
 * gets wrong ringed in red. Plain SVG in user units, both axes on one scale (the frames are 4 : 3, like the box).
 */

/** Class 0 and class 1, on the page and in the film. */
export const CLASS_COLOR = [trace.data, trace.fourth] as const
export const WRONG_COLOR = trace.error
export const BOUNDARY_COLOR = "var(--foreground)"

export const PLOT = { W: 400, H: 300 } as const

export function plotScales(fr: Frame, W: number = PLOT.W, H: number = PLOT.H) {
  const sx = (v: number) => ((v - fr.x[0]) / (fr.x[1] - fr.x[0])) * W
  const sy = (v: number) => H - ((v - fr.y[0]) / (fr.y[1] - fr.y[0])) * H
  const box: Rect = { left: 0, right: W, top: 0, bottom: H }
  return { sx, sy, box }
}

/** One point: a disc for class 0, a square for class 1, so colour is never the only signal. */
export function Mark({ x, y, cls, r = 3.6, o = 1 }: { x: number; y: number; cls: number; r?: number; o?: number }) {
  const color = CLASS_COLOR[cls]
  return cls === 0 ? (
    <circle cx={x} cy={y} r={r} fill={color} fillOpacity={0.85 * o} stroke={color} strokeOpacity={o} strokeWidth={0.8} />
  ) : (
    <rect x={x - r * 0.9} y={y - r * 0.9} width={r * 1.8} height={r * 1.8} fill={color} fillOpacity={0.85 * o} stroke={color} strokeOpacity={o} strokeWidth={0.8} />
  )
}

/** The shaded regions: the cells of `cells` merged into one path per class. */
export function regionPaths(cells: Uint8Array, W: number, H: number): [string, string] {
  const cw = W / GRID_X
  const ch = H / GRID_Y
  const d = ["", ""]
  for (let j = 0; j < GRID_Y; j++) {
    // runs of one class along a row become one rectangle
    let i = 0
    while (i < GRID_X) {
      const c = cells[j * GRID_X + i]
      let k = i
      while (k + 1 < GRID_X && cells[j * GRID_X + k + 1] === c) k++
      const x = i * cw
      const y = H - (j + 1) * ch
      d[c] += `M${x.toFixed(2)} ${y.toFixed(2)}h${((k - i + 1) * cw).toFixed(2)}v${ch.toFixed(2)}h${(-(k - i + 1) * cw).toFixed(2)}z`
      i = k + 1
    }
  }
  return [d[0], d[1]]
}

/** Polylines in data units, drawn on the plot (cut to the box). */
export function linesPath(lines: Pt[][], fr: Frame, W: number = PLOT.W, H: number = PLOT.H): string {
  const { sx, sy, box } = plotScales(fr, W, H)
  return lines.map((l) => clippedPath(l.map(([a, b]) => [sx(a), sy(b)] as const), box)).join("")
}

export function BoundaryPlot({
  data,
  frame,
  cells,
  boundary,
  wrong,
  label,
  children,
}: {
  data: DatasetId
  frame: Frame
  /** the predicted class per grid cell (picture().cells), or a region the parent shades itself */
  cells?: Uint8Array
  /** an SVG path in plot units */
  boundary?: string
  wrong: number[]
  label: string
  children?: React.ReactNode
}) {
  const { points, labels } = dataset(data)
  const { sx, sy } = plotScales(frame)
  const regions = React.useMemo(() => (cells ? regionPaths(cells, PLOT.W, PLOT.H) : null), [cells])
  const bad = new Set(wrong)
  return (
    <svg viewBox={`0 0 ${PLOT.W} ${PLOT.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={0} y={0} width={PLOT.W} height={PLOT.H} fill="none" stroke="var(--border)" />
      {regions && (
        <>
          <path d={regions[0]} fill={CLASS_COLOR[0]} fillOpacity={0.1} />
          <path d={regions[1]} fill={CLASS_COLOR[1]} fillOpacity={0.14} />
        </>
      )}
      {children}
      {boundary && <path d={boundary} fill="none" stroke={BOUNDARY_COLOR} strokeWidth={2} strokeLinejoin="round" />}
      {points.map(([a, b], i) => (
        <Mark key={i} x={sx(a)} y={sy(b)} cls={labels[i]} />
      ))}
      {points.map(([a, b], i) => (bad.has(i) ? <circle key={`w${i}`} cx={sx(a)} cy={sy(b)} r={6.5} fill="none" stroke={WRONG_COLOR} strokeWidth={1.5} /> : null))}
    </svg>
  )
}

/** The legend under a plot: which mark is which class, and the red ring. */
export function ClassLegend({ data, showWrong = true }: { data: DatasetId; showWrong?: boolean }) {
  const names = DATASETS[data].classes
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {names.map((n, cls) => (
        <span key={cls} className="inline-flex items-center gap-1">
          <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
            <Mark x={6} y={6} cls={cls} r={4} />
          </svg>
          {n}
        </span>
      ))}
      {showWrong && (
        <span className="inline-flex items-center gap-1">
          <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden>
            <circle cx={7} cy={7} r={5.5} fill="none" stroke={WRONG_COLOR} strokeWidth={1.5} />
          </svg>
          分错的点
        </span>
      )}
    </span>
  )
}
