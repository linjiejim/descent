import * as React from "react"
import { FRAME, POINTS, readPoint, type Model } from "./classification"
import { CLASS_COLORS, WRONG_C } from "./classification-format"

/*
 * The plane both experiments of generalize/classification draw on: the sixty points (A circles, B squares, C
 * triangles), and behind them the class the model picks at every spot (worked out once per quarter-unit cell, at the
 * cell's centre, so near a boundary the tint is an approximation), tinted by how large the largest probability
 * is there (pale where the classes are close, strong where one takes nearly all of it). Optionally a probe the reader
 * drags, and rings on the points the model gets wrong.
 */

const UNIT = 32
const PAD = { left: 24, right: 8, top: 8, bottom: 22 }
const [X0, X1] = FRAME.x
const [Y0, Y1] = FRAME.y
export const PLANE_W = PAD.left + (X1 - X0) * UNIT + PAD.right
export const PLANE_H = PAD.top + (Y1 - Y0) * UNIT + PAD.bottom
export const sx = (x: number) => PAD.left + (x - X0) * UNIT
export const sy = (y: number) => PAD.top + (Y1 - y) * UNIT
const wx = (u: number) => X0 + (u - PAD.left) / UNIT
const wy = (u: number) => Y1 - (u - PAD.top) / UNIT

/** The tint behind a spot: its picked class, opacity from 0.04 (a three-way tie) up to 0.42 (one class takes it all). */
export function tint(maxP: number) {
  return 0.04 + 0.38 * Math.max(0, (maxP - 1 / 3) / (2 / 3))
}

const CELL = 0.25

function Shading({ model, scale }: { model: Model; scale: number }) {
  const cells = React.useMemo(() => {
    const out: { x: number; y: number; k: number; o: number }[] = []
    for (let x = X0; x < X1 - 1e-9; x += CELL)
      for (let y = Y0; y < Y1 - 1e-9; y += CELL) {
        const r = readPoint(model, x + CELL / 2, y + CELL / 2, scale)
        out.push({ x, y, k: r.pick, o: tint(r.probs[r.pick]) })
      }
    return out
  }, [model, scale])
  return (
    <g aria-hidden shapeRendering="crispEdges">
      {cells.map((c, i) => (
        <rect key={i} x={sx(c.x)} y={sy(c.y + CELL)} width={CELL * UNIT + 0.4} height={CELL * UNIT + 0.4} fill={CLASS_COLORS[c.k]} fillOpacity={c.o} />
      ))}
    </g>
  )
}

/** A data point's mark: A a circle, B a square, C a triangle, so colour is not the only signal. */
export function Mark({ x, y, k, r = 4.6, opacity = 1 }: { x: number; y: number; k: number; r?: number; opacity?: number }) {
  const common = { fill: CLASS_COLORS[k], stroke: "var(--background)", strokeWidth: 1.2, opacity }
  if (k === 0) return <circle cx={x} cy={y} r={r} {...common} />
  if (k === 1) return <rect x={x - r * 0.88} y={y - r * 0.88} width={r * 1.76} height={r * 1.76} {...common} />
  const h = r * 1.25
  return <path d={`M${x} ${y - h}L${x + h * 0.95} ${y + h * 0.65}L${x - h * 0.95} ${y + h * 0.65}Z`} {...common} />
}

function Axes() {
  const ticks = [-4, -2, 0, 2, 4]
  return (
    <g aria-hidden>
      <rect x={sx(X0)} y={sy(Y1)} width={(X1 - X0) * UNIT} height={(Y1 - Y0) * UNIT} fill="none" stroke="var(--border)" />
      <line x1={sx(0)} x2={sx(0)} y1={sy(Y0)} y2={sy(Y1)} stroke="var(--border)" />
      <line x1={sx(X0)} x2={sx(X1)} y1={sy(0)} y2={sy(0)} stroke="var(--border)" />
      {ticks.map((v) => (
        <text key={`x${v}`} x={sx(v)} y={PLANE_H - 6} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {String(v).replace("-", "−")}
        </text>
      ))}
      {ticks.map((v) => (
        <text key={`y${v}`} x={PAD.left - 5} y={sy(v) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {String(v).replace("-", "−")}
        </text>
      ))}
    </g>
  )
}

export function ClassifyPlane({
  model,
  scale = 1,
  probe,
  onProbe,
  onPick,
  wrong,
  selected,
  label,
}: {
  model: Model
  scale?: number
  probe?: { x: number; y: number }
  /** dragging the probe: world coordinates, not yet snapped */
  onProbe?: (x: number, y: number) => void
  /** a click on data point i */
  onPick?: (i: number) => void
  /** ring these points (the ones the model gets wrong) */
  wrong?: readonly boolean[]
  /** the data point the probe sits on, if any */
  selected?: number
  label: string
}) {
  const svg = React.useRef<SVGSVGElement>(null)
  const dragging = React.useRef(false)
  const at = (e: React.PointerEvent) => {
    const el = svg.current
    if (!el || !onProbe) return
    const box = el.getBoundingClientRect()
    onProbe(wx(((e.clientX - box.left) / box.width) * PLANE_W), wy(((e.clientY - box.top) / box.height) * PLANE_H))
  }
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${PLANE_W} ${PLANE_H}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={label}
      onPointerMove={(e) => dragging.current && at(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <Shading model={model} scale={scale} />
      <Axes />
      {POINTS.map((p, i) => (
        <g key={i}>
          {wrong?.[i] && <circle cx={sx(p.x)} cy={sy(p.y)} r={8.5} fill="none" stroke={WRONG_C} strokeWidth={1.6} />}
          <Mark x={sx(p.x)} y={sy(p.y)} k={p.label} />
          {onPick && (
            <circle cx={sx(p.x)} cy={sy(p.y)} r={7} fill="transparent" style={{ cursor: "pointer" }} aria-hidden onClick={() => onPick(i)} />
          )}
        </g>
      ))}
      {selected !== undefined && <circle cx={sx(POINTS[selected].x)} cy={sy(POINTS[selected].y)} r={9} fill="none" stroke="var(--foreground)" strokeWidth={1.4} />}
      {probe && (
        <>
          <circle cx={sx(probe.x)} cy={sy(probe.y)} r={6} fill="var(--background)" stroke="var(--foreground)" strokeWidth={2} />
          <circle cx={sx(probe.x)} cy={sy(probe.y)} r={1.8} fill="var(--foreground)" />
          {onProbe && (
            <circle
              cx={sx(probe.x)}
              cy={sy(probe.y)}
              r={16}
              fill="var(--foreground)"
              fillOpacity={0.08}
              stroke="var(--foreground)"
              strokeOpacity={0.35}
              style={{ cursor: "grab", touchAction: "none" }}
              aria-hidden
              onPointerDown={(e) => {
                dragging.current = true
                ;(e.target as Element).setPointerCapture?.(e.pointerId)
                at(e)
              }}
              onPointerMove={(e) => dragging.current && at(e)}
              onPointerUp={() => (dragging.current = false)}
            />
          )}
        </>
      )}
    </svg>
  )
}
