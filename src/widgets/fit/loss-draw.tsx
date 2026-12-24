import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { trace } from "@/lab"
import { errorsAt, type Line } from "./loss"
import { LEVELS, MAP_FRAME, clippedPath, scales, type Frame } from "./plots"

/*
 * The pictures of fit/loss's two experiments: points with lines through them, each error as a segment or as a
 * square whose side is the error; and the loss surface of any twelve points with the path the knobs took.
 */

export const LINE_COLORS = [trace.second, trace.fourth] as const

/** Every round of 「两条线，谁错得少」fits in 0 ≤ y ≤ 6. */
export const ROUND_FRAME: Frame = { W: 300, H: 232, m: [24, 16, 8, 24], x: [0, 3.2], y: [0, 6] }

export interface Drawn extends Line {
  color: string
  /** written at the line's end */
  name?: string
  dashed?: boolean
}

export interface ErrorsOf {
  line: Line
  color: string
  as: "square" | "segment"
}

/** Where to write the two names so they sit on their own lines and do not touch each other. */
function namePlaces(f: Frame, lines: readonly Drawn[]) {
  const { sx, sy, top, bottom } = scales(f)
  const named = lines.filter((l) => l.name)
  if (!named.length) return []
  // the end where the lines are furthest apart
  const gap = (x: number) => Math.abs(named[0].w * x + named[0].b - (named[named.length - 1].w * x + named[named.length - 1].b))
  const x = gap(0.08) > gap(3.02) ? 0.08 : 3.02
  const places = named.map((l) => ({ name: l.name!, color: l.color, x: sx(x), y: sy(l.w * x + l.b) }))
  places.sort((a, b) => a.y - b.y)
  const clamp = (y: number) => Math.max(top + 12, Math.min(bottom - 3, y))
  places.forEach((p) => (p.y = clamp(p.y + 4)))
  if (places.length === 2 && places[1].y - places[0].y < 16) {
    const mid = Math.max(top + 20, Math.min(bottom - 11, (places[0].y + places[1].y) / 2))
    places[0].y = mid - 8
    places[1].y = mid + 8
  }
  return places
}

export function PointsPlot({ xs, ys, lines, errors, frame = ROUND_FRAME, label }: { xs: readonly number[]; ys: readonly number[]; lines: Drawn[]; errors?: ErrorsOf; frame?: Frame; label: string }) {
  const { sx, sy, left, right, top, bottom } = scales(frame)
  const box = { left, right, top, bottom }
  const clip = React.useId()
  const errs = errors ? errorsAt(errors.line.w, errors.line.b, ys, xs) : []
  const largest = errs.reduce((k, e, i) => (Math.abs(e) > Math.abs(errs[k]) ? i : k), 0)
  const yOf = (v: number) => Math.max(top, Math.min(bottom, sy(v)))
  // a prediction outside the picture cannot be drawn to size: an arrow to the edge says so instead
  const off = errs.map((e, i) => ys[i] + e > frame.y[1] || ys[i] + e < frame.y[0])
  const plot = (
    <svg viewBox={`0 0 ${frame.W} ${frame.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <line x1={left} y1={sy(0)} x2={right} y2={sy(0)} stroke="var(--border)" />
      <line x1={left} y1={top} x2={left} y2={bottom} stroke="var(--border)" />
      {[0, 1, 2, 3].map((x) => (
        <text key={x} x={sx(x)} y={frame.H - 8} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {x}
        </text>
      ))}
      {[0, 2, 4, 6].map((y) => (
        <text key={y} x={left - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {y}
        </text>
      ))}
      {errors?.as === "square" &&
        xs.map((x, i) => {
          // one side is the error itself, so the area grows with the error squared; the biggest one is outlined thick
          if (off[i]) return null
          const from = sy(ys[i])
          const to = sy(ys[i] + errs[i])
          const side = Math.abs(to - from)
          if (side < 0.3) return null
          const flip = sx(x) + side > right
          const down = to > from
          return (
            <rect
              key={i}
              data-square={i}
              data-largest={i === largest || undefined}
              x={flip ? Math.max(left, sx(x) - side) : sx(x)}
              y={Math.min(from, to)}
              width={side}
              height={side}
              fill={errors.color}
              fillOpacity={i === largest ? 0.28 : 0.16}
              stroke={errors.color}
              strokeWidth={i === largest ? 2.75 : 1}
              // grows out of its own data point
              className={cn(
                "[transform-box:fill-box] transition-[scale] duration-(--duration-slow) ease-out starting:scale-0 motion-reduce:transition-none",
                flip ? (down ? "origin-top-right" : "origin-bottom-right") : down ? "origin-top-left" : "origin-bottom-left",
              )}
            />
          )
        })}
      <g clipPath={`url(#${clip})`}>
        {errors?.as === "segment" && xs.map((x, i) => off[i] ? null : <path key={i} data-error={i} d={clippedPath([[sx(x), sy(ys[i])], [sx(x), sy(ys[i] + errs[i])]], box)} stroke={errors.color} strokeWidth={i === largest ? 4 : 2.25} />)}
        {lines.map((l, i) => (
          <path key={i} data-line={l.name ?? "best"} d={clippedPath([[sx(frame.x[0]), sy(l.w * frame.x[0] + l.b)], [sx(frame.x[1]), sy(l.w * frame.x[1] + l.b)]], box)} fill="none" stroke={l.color} strokeWidth={2} strokeDasharray={l.dashed ? "5 4" : undefined} />
        ))}
      </g>
      {errors &&
        xs.map((x, i) => {
          if (!off[i]) return null
          const up = errs[i] > 0
          const end = up ? top : bottom
          const back = up ? end + 7 : end - 7
          return (
            <g key={i} data-off={i}>
              <path d={`M${sx(x)} ${yOf(ys[i])}L${sx(x)} ${back}`} stroke={errors.color} strokeWidth={2.25} />
              <path d={`M${sx(x)} ${end}L${sx(x) - 4} ${back}L${sx(x) + 4} ${back}Z`} fill={errors.color} />
            </g>
          )
        })}
      {xs.map((x, i) => (
        <circle key={i} data-point={i} cx={sx(x)} cy={yOf(ys[i])} r={3.5} fill={trace.data} />
      ))}
      {namePlaces(frame, lines).map((p) => (
        <text key={p.name} x={p.x} y={p.y} textAnchor={p.x > (left + right) / 2 ? "end" : "start"} fontSize={14} fontWeight={600} fill={p.color} stroke="var(--sunken)" strokeWidth={4} paintOrder="stroke">
          {p.name}
        </text>
      ))}
    </svg>
  )
  return (
    <>
      {plot}
      {errors && off.some(Boolean) && <p className="m-0 text-caption text-muted-foreground">箭头表示预测超出图外，损失按完整误差计算</p>}
    </>
  )
}

/**
 * The mean squared error of any points over (w, b) (the contours' shape depends on the x's and the best line only), as contours at the same gaps above the lowest loss as
 * 梯度下降's map (for the course's twelve points it is the same picture), with the path the knobs took.
 */
export function BowlMap({ xs, best, trail, label }: { xs: readonly number[]; best: Line; trail: readonly Line[]; label: string }) {
  const f = MAP_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const box = { left, right, top, bottom }
  const clip = React.useId()
  // L − L_min = m·Δw² + 2x̄·Δw·Δb + Δb², with m the mean of x²: an ellipse, along the two eigenvectors
  const n = xs.length
  const m = xs.reduce((s, x) => s + x * x, 0) / n
  const xBar = xs.reduce((s, x) => s + x, 0) / n
  const half = Math.hypot((m - 1) / 2, xBar)
  const values = [(m + 1) / 2 - half, (m + 1) / 2 + half]
  const axes = values.map((v) => {
    const len = Math.hypot(xBar, v - m)
    return [xBar / len, (v - m) / len] as const
  })
  const contour = (gap: number) => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * 2 * Math.PI
      const u = Math.sqrt(gap / values[0]) * Math.cos(a)
      const v = Math.sqrt(gap / values[1]) * Math.sin(a)
      pts.push([sx(best.w + u * axes[0][0] + v * axes[1][0]), sy(best.b + u * axes[0][1] + v * axes[1][1])])
    }
    return clippedPath(pts, box)
  }
  const path = trail.map((l) => [sx(l.w), sy(l.b)] as const)
  const [ex, ey] = path[path.length - 1]
  const [cx, cy] = [sx(best.w), sy(best.b)]
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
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
          <path key={e} data-contour={e} d={contour(e)} fill="none" stroke={trace.loss} strokeOpacity={0.45} />
        ))}
        <path data-cross d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx - 5} ${cy + 5}L${cx + 5} ${cy - 5}`} stroke="var(--foreground)" strokeWidth={1.5} />
        {path.length > 1 && <path data-trail d={clippedPath(path, box)} fill="none" stroke={trace.weights} strokeWidth={1.5} strokeLinejoin="round" />}
        <circle cx={ex} cy={ey} r={4.5} fill={trace.weights} stroke="var(--background)" strokeWidth={1} />
      </g>
    </svg>
  )
}
