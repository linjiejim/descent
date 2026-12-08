import * as React from "react"
import { cuts, leaves, type Point } from "./trees"
import { GRID, shading, treeAt, type Setting } from "./trees-lab"
import { CLASS_C, CUT_C } from "./trees-format"

/*
 * The plane both experiments of classic/trees draw on: the training points (class 0 teal circles, class 1 pink
 * triangles) on their disc, and behind them what the model says at every spot. One tree: its leaves as rectangles,
 * tinted by the class most of the leaf's training points have, and its cuts as lines. A forest or a boosting: a grid
 * of cells tinted by the share of the vote (or the boosted sum) for class 1, pale near one half.
 */

const R = 130
const PAD = { left: 22, right: 10, top: 10, bottom: 22 }
export const PLANE_W = PAD.left + 2 * R + PAD.right
export const PLANE_H = PAD.top + 2 * R + PAD.bottom
const CX = PAD.left + R
const CY = PAD.top + R
export const sx = (x1: number) => CX + x1 * R
export const sy = (x2: number) => CY - x2 * R
const fx = (v: number) => v.toFixed(1)

/** How strongly a spot is tinted: 6% of the class colour at a half-half vote, up to 42% when one class takes it all. */
export const tintOf = (share: number) => 0.06 + 0.36 * Math.abs(2 * share - 1)
const classOf = (share: number) => (share >= 0.5 ? 1 : 0)
/** The share rounded to steps of 0.05, never across one half: the colour's class is the real share's class. */
const quant = (v: number) => {
  const q = Math.round(v * 20) / 20
  return v < 0.5 ? Math.min(q, 0.475) : Math.max(q, 0.5)
}
/**
 * The tint as an opaque colour (the class colour mixed into the background), so neighbouring cells that overlap by
 * a hair to hide the seams do not darken where they overlap.
 */
export const tintFill = (share: number) => `color-mix(in oklab, ${CLASS_C[classOf(share)]} ${Math.round(tintOf(share) * 100)}%, var(--background))`

/** A data point's mark: class 0 a circle, class 1 a triangle. */
export function Mark({ x, y, k, r = 3.6, opacity = 1 }: { x: number; y: number; k: number; r?: number; opacity?: number }) {
  const common = { fill: CLASS_C[k], stroke: "var(--background)", strokeWidth: 1, opacity }
  if (k === 0) return <circle cx={x} cy={y} r={r} {...common} />
  const h = r * 1.3
  return <path d={`M${fx(x)} ${fx(y - h)}L${fx(x + h * 0.95)} ${fx(y + h * 0.65)}L${fx(x - h * 0.95)} ${fx(y + h * 0.65)}Z`} {...common} />
}

function LeafShading({ setting }: { setting: Setting }) {
  const ls = React.useMemo(() => leaves(treeAt(setting.deg ?? 0), setting.depth), [setting.deg, setting.depth])
  return (
    <g aria-hidden shapeRendering="crispEdges">
      {ls.map((l) => (
        <rect key={l.id} x={fx(sx(l.box.x1[0]))} y={fx(sy(l.box.x2[1]))} width={fx((l.box.x1[1] - l.box.x1[0]) * R)} height={fx((l.box.x2[1] - l.box.x2[0]) * R)} style={{ fill: tintFill(l.value) }} />
      ))}
    </g>
  )
}

/** Cells merged into runs along each row where the tint does not change (20 steps of the share). */
function GridShading({ setting }: { setting: Setting }) {
  const runs = React.useMemo(() => {
    const g = shading(setting)
    const out: { row: number; c0: number; c1: number; q: number }[] = []
    for (let row = 0; row < GRID; row++) {
      let c0 = 0
      for (let c = 1; c <= GRID; c++) {
        if (c === GRID || quant(g[row * GRID + c]) !== quant(g[row * GRID + c0])) {
          out.push({ row, c0, c1: c, q: quant(g[row * GRID + c0]) })
          c0 = c
        }
      }
    }
    return out
  }, [setting])
  const cell = (2 * R) / GRID
  return (
    <g aria-hidden shapeRendering="crispEdges">
      {runs.map((r, i) => (
        <rect key={i} x={fx(PAD.left + r.c0 * cell)} y={fx(PAD.top + r.row * cell)} width={fx((r.c1 - r.c0) * cell + 0.4)} height={fx(cell + 0.4)} style={{ fill: tintFill(r.q) }} />
      ))}
    </g>
  )
}

function Cuts({ setting }: { setting: Setting }) {
  const cs = React.useMemo(() => cuts(treeAt(setting.deg ?? 0), setting.depth), [setting.deg, setting.depth])
  return (
    <g aria-hidden>
      {cs.map((c, i) => (
        <path
          key={i}
          d={`M${fx(sx(c.from[0]))} ${fx(sy(c.from[1]))}L${fx(sx(c.to[0]))} ${fx(sy(c.to[1]))}`}
          stroke={CUT_C}
          strokeOpacity={c.depth === 0 ? 0.75 : 0.45}
          strokeWidth={c.depth === 0 ? 1.6 : 1}
        />
      ))}
    </g>
  )
}

export function TreePlane({ setting, points, label }: { setting: Setting; points: Point[]; label: string }) {
  const clip = React.useId()
  return (
    <svg viewBox={`0 0 ${PLANE_W} ${PLANE_H}`} className="block h-auto w-full select-none" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <circle cx={CX} cy={CY} r={R} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {setting.model === "tree" ? <LeafShading setting={setting} /> : <GridShading setting={setting} />}
        {setting.model === "tree" && <Cuts setting={setting} />}
      </g>
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--border)" />
      <text x={sx(1)} y={PLANE_H - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        x₁ →
      </text>
      <text x={4} y={sy(1) + 4} fontSize={12} fill="var(--muted-foreground)">
        ↑ x₂
      </text>
      {points.map((p, i) => (
        <Mark key={i} x={sx(p.x1)} y={sy(p.x2)} k={p.y} />
      ))}
    </svg>
  )
}
