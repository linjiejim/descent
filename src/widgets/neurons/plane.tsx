import * as React from "react"
import { trace } from "@/lab"
import type { Dataset } from "./depth"
import type { Partition, Pt } from "./regions"
import { boundary, sides } from "./regions"

/*
 * The picture both experiments of neurons/depth share the colours of: the two kinds of points, the part of the
 * plane the network puts in each class (tinted), its creases (first layer and later layers apart) and the
 * decision boundary. Drawn from regions.ts's exact pieces, so what is straight here is straight in the network.
 */

/** Class 0 and class 1, in every picture and in the film. */
export const CLASS_C = [trace.data, trace.third] as const
/** First-layer creases (always straight) and the later layers' (they can turn). */
export const CREASE_C = [trace.weights, trace.fourth] as const
export const BOUNDARY_C = "var(--foreground)"

export const PLANE_SIZE = 300

const fx = (v: number) => v.toFixed(1)

export function planeScale(data: Dataset, size = PLANE_SIZE) {
  const { x0, x1, y0, y1 } = data.box
  const sx = (x: number) => ((x - x0) / (x1 - x0)) * size
  const sy = (y: number) => size - ((y - y0) / (y1 - y0)) * size
  return { sx, sy }
}

function polysPath(polys: Pt[][], sx: (x: number) => number, sy: (y: number) => number) {
  return polys.map((p) => `M${p.map(([x, y]) => `${fx(sx(x))} ${fx(sy(y))}`).join("L")}Z`).join("")
}

export function NetPlane({
  data,
  part,
  wrong,
  label,
}: {
  data: Dataset
  part: Partition
  /** Indices of the points the network gets wrong (outlined). */
  wrong: Set<number>
  label: string
}) {
  const { sx, sy } = planeScale(data)
  const { one, zero } = React.useMemo(() => sides(part.pieces), [part])
  const edge = React.useMemo(() => boundary(part.pieces), [part])
  const creasePaths = React.useMemo(() => {
    const d = ["", ""]
    for (const c of part.creases) d[c.layer === 0 ? 0 : 1] += `M${fx(sx(c.a[0]))} ${fx(sy(c.a[1]))}L${fx(sx(c.b[0]))} ${fx(sy(c.b[1]))}`
    return d
  }, [part, sx, sy])
  const edgePath = edge.map(([a, b]) => `M${fx(sx(a[0]))} ${fx(sy(a[1]))}L${fx(sx(b[0]))} ${fx(sy(b[1]))}`).join("")
  return (
    <svg viewBox={`0 0 ${PLANE_SIZE} ${PLANE_SIZE}`} className="block h-auto w-full" role="img" aria-label={label}>
      <path d={polysPath(zero, sx, sy)} fill={CLASS_C[0]} fillOpacity={0.13} />
      <path d={polysPath(one, sx, sy)} fill={CLASS_C[1]} fillOpacity={0.13} />
      <path d={creasePaths[0]} stroke={CREASE_C[0]} strokeWidth={1} fill="none" strokeOpacity={0.85} />
      <path d={creasePaths[1]} stroke={CREASE_C[1]} strokeWidth={1} fill="none" strokeOpacity={0.9} />
      <path d={edgePath} stroke={BOUNDARY_C} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {data.points.map(([x, y], i) => (
        <circle
          key={i}
          cx={fx(sx(x))}
          cy={fx(sy(y))}
          r={wrong.has(i) ? 3.4 : 2.6}
          fill={CLASS_C[data.labels[i]]}
          stroke={wrong.has(i) ? trace.error : "var(--background)"}
          strokeWidth={wrong.has(i) ? 1.6 : 0.6}
        />
      ))}
      <rect x={0.5} y={0.5} width={PLANE_SIZE - 1} height={PLANE_SIZE - 1} fill="none" stroke="var(--border)" />
    </svg>
  )
}

/** The legend under the picture. */
export function PlaneLegend({ depth }: { depth: number }) {
  const item = (swatch: React.ReactNode, text: string) => (
    <span className="inline-flex items-center gap-1.5">
      {swatch}
      {text}
    </span>
  )
  const line = (color: string, w = 2) => (
    <svg width="18" height="8" aria-hidden="true">
      <line x1="1" y1="4" x2="17" y2="4" stroke={color} strokeWidth={w} />
    </svg>
  )
  const dot = (color: string) => (
    <svg width="10" height="10" aria-hidden="true">
      <circle cx="5" cy="5" r="4" fill={color} />
    </svg>
  )
  return (
    <p className="m-0 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
      {item(dot(CLASS_C[0]), "一类点")}
      {item(dot(CLASS_C[1]), "另一类点")}
      {item(
        <svg width="14" height="10" aria-hidden="true">
          <rect x="0" y="1" width="6" height="8" fill={CLASS_C[0]} fillOpacity={0.3} />
          <rect x="7" y="1" width="6" height="8" fill={CLASS_C[1]} fillOpacity={0.3} />
        </svg>,
        "底色：网络判成这一类的地方",
      )}
      {item(line(CREASE_C[0], 1.5), depth > 1 ? "第 1 层的折痕" : "折痕")}
      {depth > 1 && item(line(CREASE_C[1], 1.5), "后面几层的折痕")}
      {item(line(BOUNDARY_C, 2.5), "分界线")}
      {item(
        <svg width="10" height="10" aria-hidden="true">
          <circle cx="5" cy="5" r="3.5" fill="none" stroke={trace.error} strokeWidth="1.6" />
        </svg>,
        "分错的点",
      )}
    </p>
  )
}
